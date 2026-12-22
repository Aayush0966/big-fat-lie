// Big Fat Lie game engine for Vercel serverless + Redis.
// Rooms are plain JSON; phase deadlines advance lazily in `tick()`.

const { randomUUID } = require('node:crypto');
const categories = require('./questions');
const { isAiConfigured } = require('./ai');

const themes = [{ id: 'mix', n: 'Everything', d: 'A mix of all the themes.' }, ...categories.map(({ id, n, d }) => ({ id, n, d }))];
const questions = categories.flatMap(({ id, questions: qs }) => qs.map(([prompt, answer]) => ({ category: id, prompt, answer })));
const knownPrompts = new Set(questions.map(q => q.prompt));
const COL = ['#ff4f5e', '#ffc83d', '#3ee0a8', '#6bb8ff', '#c58bff', '#ff9a3d', '#ff7ac8', '#9be000'];
const ROUND_COUNT = 6;
const WRITE_MS = 60000, VOTE_MS = 35000, HURRY_WRITE_MS = 15000, HURRY_VOTE_MS = 10000, HIJACK_MS = 45000;
const REVEAL_FACE_MS = 1500, REVEAL_PICKS_MS = 3200, REVEAL_REST_BONUS_MS = 1600, BOARD_MS = 10000;

const BUFFS = {
  bluff: { id: 'bluff', icon: '🎭', name: 'Double Bluff', desc: 'Fooling players pays 2× lie points!' },
  bounty: { id: 'bounty', icon: '🎯', name: 'Truth Bounty', desc: 'Spotting the truth pays 2× truth points!' },
  underdog: { id: 'underdog', icon: '🚀', name: 'Underdog Boost', desc: 'Anyone trailing 1st place earns 2× points!' },
  lone: { id: 'lone', icon: '🐺', name: 'Lone Wolf', desc: 'Only player to find the truth? +500 bonus!' },
};

const shuffle = items => {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

const numbers = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const norm = s => {
  const key = String(s).normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]/gu, '');
  const number = numbers.indexOf(key);
  return number < 0 ? key : String(number);
};

const available = (r, cat) => {
  if (cat === 'custom') return (r.custom?.questions || []).filter(q => !r.used.includes(q.prompt));
  return questions.filter(q => !r.used.includes(q.prompt) && (cat === 'mix' || q.category === cat));
};

// Merge a player's localStorage LRU history into the room so unseen questions
// come first and seen ones only return after every unseen one is played.
function mergeSeen(r, list) {
  if (!Array.isArray(list) || !list.length) return;
  r.seen = r.seen || {};
  const slice = list.slice(-250);
  slice.forEach((prompt, idx) => {
    if (!knownPrompts.has(prompt)) return;
    const weight = idx + 1;
    r.seen[prompt] = Math.max(r.seen[prompt] || 0, weight);
  });
}

function pickDeck(r, cat, count) {
  const pool = available(r, cat);
  if (cat === 'custom') return shuffle(pool).slice(0, count);
  const seen = r.seen || {};
  const fresh = shuffle(pool.filter(q => !seen[q.prompt]));
  if (fresh.length >= count) return fresh.slice(0, count);
  const rotated = shuffle(pool.filter(q => seen[q.prompt])).sort((a, b) => (seen[a.prompt] || 0) - (seen[b.prompt] || 0));
  return [...fresh, ...rotated].slice(0, count);
}

const multiplier = r => r.i >= Math.max(0, r.qs.length - 2) ? 2 : 1;
// `id` is public: every player sees it in the room state. `key` is the player's
// secret, returned only to them, and is what proves who sent a request.
const newPlayer = (name, color) => ({ id: randomUUID().slice(0, 8), key: randomUUID(), name, score: 0, fooled: 0, truths: 0, boostLeft: 1, color });
const findPlayer = (r, { pid, key }) => r.players.find(p => p.id === pid && p.key === key);
const findHost = (r, credentials) => {
  const p = findPlayer(r, credentials);
  return p?.id === r.vip ? p : undefined;
};
// First colour no current player is using, so a leave + join never duplicates one.
const freeColor = r => COL.find(c => !r.players.some(p => p.color === c)) || COL[r.players.length % COL.length];
const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');

function activePlayers(r) {
  const authorId = r.qs[r.i]?.byAuthor;
  return authorId ? r.players.filter(p => p.id !== authorId) : r.players;
}

function hurry(r, now, ms) {
  const target = now + ms;
  if (r.end > target) {
    r.end = target;
    r.hurry = true;
  }
}

function lobby(r) {
  r.phase = 'lobby'; r.qs = []; r.i = -1; r.end = 0; r.hurry = false; r.boosts = {}; r.finale = null;
  r.players.forEach(p => { p.score = 0; p.fooled = 0; p.truths = 0; p.boostLeft = 1; });
  if (r.cat === 'custom' && !available(r, 'custom').length) {
    r.custom = null;
    r.cat = 'mix';
  }
  if (!available(r, r.cat).length) r.cat = 'mix';
}

function startHijack(r, now) {
  const minScore = Math.min(...r.players.map(p => p.score));
  const pool = r.players.filter(p => p.score === minScore);
  const chosen = pool[Math.random() * pool.length | 0];
  r.finale = { authorId: chosen.id, submitted: false };
  r.phase = 'hijack';
  r.hurry = false;
  r.end = now + HIJACK_MS;
}

function write(r, now) {
  // Before the final question, give a random bottom-ranked player a secret
  // chance to hijack and write the Finale question & answer.
  if (!r.finale && r.qs.length >= 2 && r.i + 1 === r.qs.length - 1) {
    startHijack(r, now);
    return;
  }
  if (r.finale && !r.finale.submitted) r.finale = null;
  r.i++;
  if (r.i >= r.qs.length) { r.phase = 'final'; r.end = 0; r.hurry = false; return; }
  const prompt = r.qs[r.i].prompt;
  if (!r.qs[r.i].byAuthor) {
    r.used.push(prompt);
    r.seen = r.seen || {};
    r.seen[prompt] = now;
  }
  r.phase = 'write'; r.lies = {}; r.votes = {}; r.boosts = {}; r.hurry = false;
  r.end = now + WRITE_MS;
}

function vote(r, now) {
  // House adds one truth option; any player submission matching the truth is
  // silently merged (never leaked during write) so the truth only appears once.
  const { answer } = r.qs[r.i];
  const truthKey = norm(answer);
  const o = [{ text: answer, truth: true, by: null }];
  Object.entries(r.lies).forEach(([by, text]) => {
    if (norm(text) !== truthKey) o.push({ text, truth: false, by });
  });
  r.opts = shuffle(o).map((x, id) => ({ ...x, id }));
  r.phase = 'vote'; r.hurry = false;
  r.end = now + VOTE_MS;
}

function reveal(r, now) {
  const m = multiplier(r);
  const q = r.qs[r.i] || {};
  const buff = q.buff || null;
  const authorId = q.byAuthor || null;
  const topScore = Math.max(0, ...r.players.map(p => p.score));
  const truthBase = 500 * m * (buff === 'bounty' ? 2 : 1);
  const foolBase = 250 * m * (buff === 'bluff' ? 2 : 1);

  const gain = {};
  const boosted = {};
  r.players.forEach(p => {
    gain[p.id] = 0;
    if (r.boosts?.[p.id]) boosted[p.id] = true;
  });

  const rev = r.opts.map(o => ({
    text: o.text,
    truth: o.truth,
    by: o.by && r.players.find(p => p.id === o.by)?.name,
    voters: [],
  }));

  const truthVoters = [];
  let fooledCount = 0;
  r.players.forEach(p => {
    const k = r.votes[p.id];
    if (k == null) return;
    rev[k].voters.push({ name: p.name, color: p.color });
    if (r.opts[k].truth) {
      gain[p.id] += truthBase;
      p.truths = (p.truths || 0) + 1;
      truthVoters.push(p.id);
    } else if (r.opts[k].by && r.opts[k].by !== p.id) {
      fooledCount++;
      const author = r.players.find(x => x.id === r.opts[k].by);
      if (author) {
        gain[author.id] += foolBase;
        author.fooled++;
      }
    }
  });

  if (buff === 'lone' && truthVoters.length === 1) {
    gain[truthVoters[0]] += 500 * m;
  }

  let authorBonus = 0;
  if (authorId && gain[authorId] != null) {
    if (truthVoters.length > 0 && fooledCount > 0) authorBonus = 750;
    else if (truthVoters.length > 0) authorBonus = 300;
    gain[authorId] += authorBonus;
  }

  r.players.forEach(p => {
    if (buff === 'underdog' && p.score < topScore && gain[p.id] > 0) gain[p.id] *= 2;
    if (boosted[p.id] && gain[p.id] > 0) gain[p.id] *= 2;
    p.score += gain[p.id];
  });

  // Never reveal truth first: 80% last, 20% second-last (when 3+ options exist).
  const lies = shuffle(rev.filter(o => !o.truth));
  const truth = rev.find(o => o.truth);
  const total = lies.length + (truth ? 1 : 0);
  const truthPos = total <= 1 ? 0 : total === 2 ? 1 : (Math.random() < 0.8 ? total - 1 : total - 2);
  const ordered = [...lies];
  if (truth) ordered.splice(truthPos, 0, truth);

  const finaleAuthor = authorId ? (r.players.find(p => p.id === authorId)?.name || null) : null;
  r.rev = { opts: ordered, gain, boosted, truthBase, foolBase, finaleAuthor, authorBonus, index: 0, showPicks: false };
  r.phase = 'reveal'; r.hurry = false;
  r.end = now + REVEAL_FACE_MS;
}

// Advance past any deadlines that have passed.
function tick(r, now = Date.now()) {
  for (let guard = 0; guard < 100; guard++) {
    if (r.phase === 'hijack' && r.end && now >= r.end) { write(r, now); continue; }
    if (r.phase === 'write' && r.end && now >= r.end) { vote(r, now); continue; }
    if (r.phase === 'vote' && r.end && now >= r.end) { reveal(r, now); continue; }
    if (r.phase === 'reveal' && r.end && now >= r.end) {
      const rev = r.rev;
      if (rev.index >= rev.opts.length) { write(r, now); continue; }
      if (!rev.showPicks) {
        rev.showPicks = true;
        const hasRest = rev.opts[rev.index].truth && rev.index + 1 < rev.opts.length;
        r.end = now + REVEAL_PICKS_MS + (hasRest ? REVEAL_REST_BONUS_MS : 0);
        continue;
      }
      if (rev.opts[rev.index].truth) {
        rev.index = rev.opts.length;
        rev.showPicks = false;
        r.end = now + BOARD_MS;
        continue;
      }
      rev.index++; rev.showPicks = false;
      r.end = now + (rev.index >= rev.opts.length ? BOARD_MS : REVEAL_FACE_MS);
      continue;
    }
    break;
  }
}

// The room as one player sees it. Pass no player for a viewer who isn't seated.
function view(r, me, now = Date.now()) {
  const pid = me?.id;
  const q = r.qs[r.i] || {};
  const buffId = q.buff;
  const isAuthor = r.phase === 'hijack'
    ? Boolean(me && r.finale?.authorId === pid)
    : Boolean(q.byAuthor && q.byAuthor === pid);

  const v = {
    phase: r.phase, code: r.code, vip: r.vip, cat: r.cat, i: r.i, n: r.qs.length,
    m: multiplier(r), buff: buffId ? BUFFS[buffId] : null,
    hurry: Boolean(r.hurry), end: r.end, now,
    isAuthor,
    isHijacked: Boolean(q.byAuthor),
    boostLeft: me ? (me.boostLeft ?? 0) : 0,
    boosted: Boolean(r.boosts?.[pid]),
    q: q.prompt,
    players: r.players.map(p => ({
      id: p.id, name: p.name, score: p.score, fooled: p.fooled, truths: p.truths || 0, color: p.color,
      done: r.phase === 'write' ? !!r.lies[p.id] : r.phase === 'vote' ? r.votes[p.id] != null : false,
    })),
  };
  if (r.phase === 'lobby' || r.phase === 'final') {
    const seen = r.seen || {};
    v.aiEnabled = isAiConfigured();
    v.custom = r.custom ? { topic: r.custom.topic, left: available(r, 'custom').length } : null;
    v.themes = themes.map(t => {
      const avail = available(r, t.id);
      return { ...t, left: avail.length, unseen: avail.filter(x => !seen[x.prompt]).length };
    });
  }
  // `mine` lets a player see (and not pick) their own lie.
  if (r.phase === 'vote') v.opts = r.opts.map(o => ({ id: o.id, text: o.text, mine: Boolean(pid) && o.by === pid }));
  if (r.phase === 'reveal') {
    const { opts, index, showPicks, gain, boosted, truthBase, foolBase, finaleAuthor, authorBonus } = r.rev;
    const answer = opts[index];
    v.rev = answer
      ? {
          index,
          count: opts.length,
          text: answer.text,
          truthBase,
          foolBase,
          finaleAuthor,
          authorBonus,
          picks: showPicks ? answer : null,
          rest: showPicks && answer.truth ? opts.slice(index + 1) : null,
        }
      : { index, count: opts.length, gain, boosted, finaleAuthor, authorBonus };
  }
  return v;
}

const actions = {
  async host(b, { store }) {
    const n = String(b.name || '').trim().slice(0, 14);
    if (!n) return { status: 200, body: { err: 'Enter a name.' } };
    for (let attempt = 0; attempt < 10; attempt++) {
      const q = newPlayer(n, COL[0]);
      const room = { code: newCode(), phase: 'lobby', players: [q], vip: q.id, cat: 'mix', used: [], seen: {}, custom: null, finale: null, qs: [], i: -1, lies: {}, votes: {}, boosts: {}, opts: [], rev: null, end: 0, hurry: false };
      mergeSeen(room, b.seen);
      if (await store.createRoom(room)) return { status: 200, body: { pid: q.id, key: q.key, code: room.code } };
    }
    return { status: 503, body: { err: 'Could not create a room. Try again.' } };
  },
  async join(b, { room: r }) {
    const n = String(b.name || '').trim().slice(0, 14);
    if (r.phase !== 'lobby') return { err: 'This game has already started.' };
    if (!n) return { err: 'Enter a name.' };
    if (r.players.some(x => x.name.toLowerCase() === n.toLowerCase())) return { err: 'That name is taken.' };
    if (r.players.length >= 8) return { err: 'The room is full.' };
    mergeSeen(r, b.seen);
    const q = newPlayer(n, freeColor(r));
    r.players.push(q);
    return { body: { pid: q.id, key: q.key, code: r.code }, dirty: true };
  },
  async start(b, { room: r, now }) {
    if (r.phase === 'lobby' && r.players.length > 1 && findHost(r, b)) {
      const picked = pickDeck(r, r.cat, ROUND_COUNT);
      if (!picked.length) return { err: 'No fresh questions in this theme. Pick another.' };
      const buffPool = shuffle(Object.keys(BUFFS));
      let bi = 0;
      r.qs = picked.map((q, idx) => ({
        ...q,
        buff: idx > 0 && idx < picked.length - 2 ? buffPool[bi++ % buffPool.length] : null,
      }));
      r.i = -1;
      r.finale = null;
      r.players.forEach(x => { x.boostLeft = 1; });
      write(r, now);
      return { dirty: true };
    }
    return {};
  },
  async finale(b, { room: r, now }) {
    if (r.phase !== 'hijack' || !r.finale || findPlayer(r, b)?.id !== r.finale.authorId) return {};
    const rawPrompt = String(b.prompt || '').trim();
    const answer = String(b.answer || '').trim().slice(0, 40);
    if (!rawPrompt) return { err: 'Write a question first.' };
    if (!/_/.test(rawPrompt)) return { err: 'Include _ where the blank goes.' };
    const prompt = rawPrompt.replace(/_+/, '______').slice(0, 140);
    if (!answer || !norm(answer)) return { err: 'Write a valid answer.' };
    r.qs[r.i + 1] = { category: 'finale', prompt, answer, byAuthor: r.finale.authorId, buff: null };
    r.finale.submitted = true;
    write(r, now);
    return { dirty: true };
  },
  async setcat(b, { room: r }) {
    if (r.phase === 'lobby' && findHost(r, b)) {
      if (b.cat === 'custom' && available(r, 'custom').length) {
        r.cat = 'custom';
        return { dirty: true };
      }
      if (themes.some(t => t.id === b.cat) && available(r, b.cat).length) {
        r.cat = b.cat;
        return { dirty: true };
      }
    }
    return {};
  },
  async rematch(b, { room: r }) {
    if (r.phase === 'final' && findHost(r, b) && (available(r, 'mix').length || available(r, 'custom').length)) {
      lobby(r);
      return { dirty: true };
    }
    return {};
  },
  async next(b, { room: r, now }) {
    if (r.phase === 'reveal' && findHost(r, b) && r.rev.index === r.rev.opts.length) {
      write(r, now);
      return { dirty: true };
    }
    return {};
  },
  async lie(b, { room: r, now }) {
    const p = findPlayer(r, b);
    if (!p || r.phase !== 'write' || p.id === r.qs[r.i]?.byAuthor) return {};
    const t = String(b.text || '').trim().slice(0, 40);
    if (!t) return { err: 'Write something first.' };
    if (!norm(t)) return { err: 'Use at least one letter or number.' };
    const isTruth = norm(t) === norm(r.qs[r.i].answer);
    if (!isTruth && Object.values(r.lies).some(x => norm(x) === norm(t))) {
      return { err: 'Someone already used that lie — try another!' };
    }
    r.lies[p.id] = t;
    const pending = activePlayers(r).filter(x => !r.lies[x.id]).length;
    if (pending === 0) vote(r, now);
    else if (pending === 1) hurry(r, now, HURRY_WRITE_MS);
    return { dirty: true };
  },
  async leave(b, { room: r, now }) {
    const p = findPlayer(r, b);
    if (!p) return {};
    r.players = r.players.filter(x => x.id !== p.id);
    delete r.lies[p.id];
    delete r.votes[p.id];
    if (r.boosts) delete r.boosts[p.id];
    if (!r.players.length) return { deleted: true };
    if (r.vip === p.id) r.vip = r.players[0].id;
    if (r.phase === 'hijack' || r.phase === 'write' || r.phase === 'vote' || r.phase === 'reveal') {
      if (r.players.length < 2) { lobby(r); return { dirty: true }; }
      if (r.phase === 'hijack' && r.finale?.authorId === p.id) {
        r.finale = null;
        write(r, now);
      } else if (r.phase === 'write') {
        const pending = activePlayers(r).filter(x => !r.lies[x.id]).length;
        if (pending === 0) vote(r, now);
        else if (pending === 1) hurry(r, now, HURRY_WRITE_MS);
      } else if (r.phase === 'vote') {
        const pending = activePlayers(r).filter(x => r.votes[x.id] == null).length;
        if (pending === 0) reveal(r, now);
        else if (pending === 1) hurry(r, now, HURRY_VOTE_MS);
      }
    }
    return { dirty: true };
  },
  async vote(b, { room: r, now }) {
    const p = findPlayer(r, b);
    if (!p || r.phase !== 'vote' || p.id === r.qs[r.i]?.byAuthor || r.votes[p.id] != null) return {};
    const o = r.opts[b.opt];
    if (!o) return { err: 'Pick another answer.' };
    if (o.by === p.id) return { err: 'That’s your own lie. Pick another answer.' };
    r.votes[p.id] = o.id;
    if (b.boost && (p.boostLeft ?? 0) > 0) {
      r.boosts = r.boosts || {};
      r.boosts[p.id] = true;
      p.boostLeft = 0;
    }
    const pending = activePlayers(r).filter(x => r.votes[x.id] == null).length;
    if (pending === 0) reveal(r, now);
    else if (pending === 1) hurry(r, now, HURRY_VOTE_MS);
    return { dirty: true };
  },
};

module.exports = { actions, tick, view, findPlayer, findHost };
