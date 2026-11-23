// Big Fat Lie game engine, rewritten for serverless.
//
// Differences from the original single-server version:
// - Rooms are plain JSON and live in external storage (lib/store.js),
//   never in process memory, so any Vercel instance can serve any request.
// - No setTimeout and no SSE push. Every phase has an `end` timestamp and
//   `tick()` lazily advances the game whenever a request arrives after a
//   deadline. Clients poll /api/state about once a second.
// - Game rules, scoring and timings are unchanged from the original.

const categories = require('../questions');
const themes = [{ id: 'mix', n: 'Everything', d: 'A mix of all the themes.' }, ...categories.map(({ id, n, d }) => ({ id, n, d }))];
const questions = categories.flatMap(({ id, questions: qs }) => qs.map(([prompt, answer, ...decoys]) => ({ category: id, prompt, answer, decoys })));
const COL = ['#ff4f5e', '#ffc83d', '#3ee0a8', '#6bb8ff', '#c58bff', '#ff9a3d', '#ff7ac8', '#9be000'];
const ROUND_COUNT = 6;
const WRITE_MS = 60000, VOTE_MS = 35000, REVEAL_FACE_MS = 1500, REVEAL_PICKS_MS = 3200, BOARD_MS = 10000;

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
const available = (r, cat) => questions.filter(q => !r.used.includes(q.prompt) && (cat == 'mix' || q.category == cat));
const multiplier = r => r.i >= Math.max(0, r.qs.length - 2) ? 2 : 1;
const newPlayer = (name, color) => ({ id: Math.random().toString(36).slice(2, 9), name, score: 0, fooled: 0, color });
const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');

function lobby(r) {
  r.phase = 'lobby'; r.qs = []; r.i = -1; r.end = 0;
  r.players.forEach(p => { p.score = 0; p.fooled = 0; });
  if (!available(r, r.cat).length) r.cat = 'mix';
}
function write(r, now) {
  r.i++;
  if (r.i >= r.qs.length) { r.phase = 'final'; r.end = 0; return; }
  r.used.push(r.qs[r.i].prompt);
  r.phase = 'write'; r.lies = {}; r.votes = {};
  r.end = now + WRITE_MS;
}
function vote(r, now) {
  const { answer, decoys } = r.qs[r.i], o = [{ text: answer, truth: true, by: null }];
  Object.entries(r.lies).forEach(([by, text]) => o.push({ text, truth: false, by }));
  const used = new Set(o.map(option => norm(option.text)));
  const target = o.length > 1 ? 5 : 4;
  for (const text of shuffle(decoys)) {
    if (o.length >= target) break;
    const key = norm(text);
    if (used.has(key)) continue;
    used.add(key);
    o.push({ text, truth: false, by: null });
  }
  r.opts = shuffle(o).map((x, id) => ({ ...x, id }));
  r.phase = 'vote'; r.end = now + VOTE_MS;
}
function reveal(r, now) {
  const m = multiplier(r), gain = {};
  r.players.forEach(p => gain[p.id] = 0);
  const rev = r.opts.map(o => ({ text: o.text, truth: o.truth, by: o.by && r.players.find(p => p.id == o.by)?.name, voters: [] }));
  r.players.forEach(p => {
    const k = r.votes[p.id];
    if (k == null) return;
    rev[k].voters.push({ name: p.name, color: p.color });
    if (r.opts[k].truth) gain[p.id] += 500 * m;
    else if (r.opts[k].by) { const author = r.players.find(x => x.id == r.opts[k].by); if (author) { gain[author.id] += 250 * m; author.fooled++; } }
  });
  r.players.forEach(p => p.score += gain[p.id]);
  r.rev = { opts: rev.sort((a, b) => Number(a.truth) - Number(b.truth)), gain, index: 0, showPicks: false };
  r.phase = 'reveal'; r.end = now + REVEAL_FACE_MS;
}
// Advance past any deadlines that have passed. Loops because one long gap
// (e.g. a backgrounded tab) can cross several reveal steps at once.
function tick(r, now = Date.now()) {
  for (let guard = 0; guard < 100; guard++) {
    if (r.phase == 'write' && r.end && now >= r.end) { vote(r, now); continue; }
    if (r.phase == 'vote' && r.end && now >= r.end) { reveal(r, now); continue; }
    if (r.phase == 'reveal' && r.end && now >= r.end) {
      const rev = r.rev;
      if (rev.index >= rev.opts.length) { write(r, now); continue; }
      if (!rev.showPicks) { rev.showPicks = true; r.end = now + REVEAL_PICKS_MS; continue; }
      rev.index++; rev.showPicks = false;
      r.end = now + (rev.index >= rev.opts.length ? BOARD_MS : REVEAL_FACE_MS);
      continue;
    }
    break;
  }
}
function view(r, pid, now = Date.now()) {
  const v = {
    phase: r.phase, code: r.code, vip: r.vip, cat: r.cat, i: r.i, n: r.qs.length, m: multiplier(r), end: r.end, now,
    q: r.qs[r.i]?.prompt,
    players: r.players.map(p => ({ id: p.id, name: p.name, score: p.score, fooled: p.fooled, color: p.color, done: r.phase == 'write' ? !!r.lies[p.id] : r.phase == 'vote' ? r.votes[p.id] != null : false })),
  };
  if (r.phase == 'lobby' || r.phase == 'final') v.themes = themes.map(t => ({ ...t, left: available(r, t.id).length }));
  if (r.phase == 'vote') v.opts = r.opts.filter(o => o.by !== pid).map(o => ({ id: o.id, text: o.text }));
  if (r.phase == 'reveal') {
    const { opts, index, showPicks, gain } = r.rev, answer = opts[index];
    v.rev = answer ? { index, count: opts.length, text: answer.text, picks: showPicks ? answer : null } : { index, count: opts.length, gain };
  }
  return v;
}

// Each action returns { status, body }. `room` may be mutated; the caller
// (api/game.js) loads, ticks, locks and saves around these.
const actions = {
  async host(b, { store }) {
    const n = String(b.name || '').trim().slice(0, 14);
    if (!n) return { status: 200, body: { err: 'Enter a name.' } };
    for (let attempt = 0; attempt < 10; attempt++) {
      const q = newPlayer(n, COL[0]);
      const room = { code: newCode(), phase: 'lobby', players: [q], vip: q.id, cat: 'mix', used: [], qs: [], i: -1, lies: {}, votes: {}, opts: [], rev: null, end: 0 };
      if (await store.createRoom(room)) return { status: 200, body: { pid: q.id, code: room.code } };
    }
    return { status: 503, body: { err: 'Could not create a room. Try again.' } };
  },
  async join(b, { room: r }) {
    const n = String(b.name || '').trim().slice(0, 14);
    if (r.phase != 'lobby') return { err: 'This game has already started.' };
    if (!n) return { err: 'Enter a name.' };
    if (r.players.some(x => x.name.toLowerCase() == n.toLowerCase())) return { err: 'That name is taken.' };
    if (r.players.length >= 8) return { err: 'The room is full.' };
    const q = newPlayer(n, COL[r.players.length]);
    r.players.push(q);
    return { body: { pid: q.id, code: r.code }, dirty: true };
  },
  async start(b, { room: r, now }) {
    const p = r.players.find(x => x.id == b.pid);
    if (r.phase == 'lobby' && r.players.length > 1 && p?.id == r.vip) {
      const deck = available(r, r.cat);
      if (!deck.length) return { err: 'No fresh questions in this theme. Pick another.' };
      r.qs = shuffle(deck).slice(0, ROUND_COUNT); r.i = -1;
      write(r, now);
      return { dirty: true };
    }
    return {};
  },
  async setcat(b, { room: r }) {
    const p = r.players.find(x => x.id == b.pid);
    if (r.phase == 'lobby' && p?.id == r.vip && themes.some(t => t.id == b.cat) && available(r, b.cat).length) {
      r.cat = b.cat;
      return { dirty: true };
    }
    return {};
  },
  async rematch(b, { room: r }) {
    const p = r.players.find(x => x.id == b.pid);
    if (r.phase == 'final' && p?.id == r.vip && available(r, 'mix').length) { lobby(r); return { dirty: true }; }
    return {};
  },
  async next(b, { room: r, now }) {
    const p = r.players.find(x => x.id == b.pid);
    if (r.phase == 'reveal' && p && p.id == r.vip && r.rev.index === r.rev.opts.length) { write(r, now); return { dirty: true }; }
    return {};
  },
  async lie(b, { room: r, now }) {
    const p = r.players.find(x => x.id == b.pid);
    if (!p || r.phase != 'write') return {};
    const t = String(b.text || '').trim().slice(0, 40);
    if (!t) return { err: 'Write something first.' };
    if (!norm(t)) return { err: 'Use at least one letter or number.' };
    if (norm(t) == norm(r.qs[r.i].answer)) return { err: 'Too close to the truth. Try another.' };
    if (Object.values(r.lies).some(x => norm(x) == norm(t))) return { err: 'Someone already wrote that. Be original.' };
    r.lies[p.id] = t;
    if (r.players.every(x => r.lies[x.id])) vote(r, now);
    return { dirty: true };
  },
  async leave(b, { room: r, now }) {
    const p = r.players.find(x => x.id == b.pid);
    if (!p) return {};
    r.players = r.players.filter(x => x.id !== p.id);
    delete r.lies[p.id];
    delete r.votes[p.id];
    if (!r.players.length) return { deleted: true };
    if (r.vip === p.id) r.vip = r.players[0].id;
    if (r.phase == 'write' || r.phase == 'vote' || r.phase == 'reveal') {
      if (r.players.length < 2) { lobby(r); return { dirty: true }; }
      if (r.phase == 'write' && r.players.every(x => r.lies[x.id])) vote(r, now);
      else if (r.phase == 'vote' && r.players.every(x => r.votes[x.id] != null)) reveal(r, now);
    }
    return { dirty: true };
  },
  async vote(b, { room: r, now }) {
    const p = r.players.find(x => x.id == b.pid);
    if (!p || r.phase != 'vote') return {};
    const o = r.opts[b.opt];
    if (!o || o.by == p.id) return { err: 'Pick another answer.' };
    r.votes[p.id] = o.id;
    if (r.players.every(x => r.votes[x.id] != null)) reveal(r, now);
    return { dirty: true };
  },
};

module.exports = { actions, tick, view };
