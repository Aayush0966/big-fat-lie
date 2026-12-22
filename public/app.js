const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = () => window.matchMedia('(pointer: fine)').matches;
const vib = n => { try { navigator.vibrate && navigator.vibrate(n); } catch {} };
const fmt = n => Number(n || 0).toLocaleString();
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SESSION_TTL = 3 * 60 * 60 * 1000;
const PHASE_MS = { write: 60000, vote: 35000, hijack: 45000 };

const main = $('main');
const modalBackdrop = $('modal-backdrop');

let pid = sessionStorage.pid;
let playerKey = sessionStorage.playerKey;
let code = sessionStorage.code;
let state = null;
let clockOffset = 0;
let lastKey = '';
let lastPhaseKey = '';
let lastChipsHTML = '';
let lastTickSec = -1;
let seenPlayers = new Set();
let toastTimer = null;
let pollTimer = null;
let pollFails = 0;
let busy = false;
let pendingCat = null;
let catLockUntil = 0;
let useBoost = false;
let qrOpen = false;
let boardAnimCleanup = null;
let wakeLock = null;

const icon = {
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="stroke" d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="stroke" d="M12 3v12M7.5 7.5L12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect class="stroke" x="8" y="8" width="12" height="12" rx="2.5"/><path class="stroke" d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  qr: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="stroke" d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/></svg>',
  crown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-2 11H5z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="stroke" d="M15 5l-7 7 7 7"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7zM19 15l.9 2.6 2.6.9-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9z"/></svg>',
};

const api = (action, body) =>
  fetch('/api/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
    .then(r => r.json())
    .then(r => {
      if (window.pollNow) setTimeout(window.pollNow, 60);
      return r;
    })
    .catch(() => ({ err: 'Can’t reach the game server. Check your connection and try again.' }));

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}

function showErr(msg, id = 'er') {
  const el = $(id);
  if (el) {
    el.textContent = msg;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  } else {
    toast(msg);
  }
  vib(80);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(area);
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  area.remove();
  return ok;
}

const inviteUrl = roomCode => `${location.origin}/?c=${encodeURIComponent(roomCode)}`;

function getInviteParam() {
  const raw = new URLSearchParams(location.search).get('c') || '';
  return raw.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4);
}

function clearInviteParam() {
  if (new URLSearchParams(location.search).has('c')) history.replaceState(null, '', location.pathname);
}

function extractCode(raw) {
  const str = String(raw || '').trim();
  const match = str.match(/[?&]c=([a-zA-Z]{4})/i);
  if (match) return match[1].toUpperCase();
  return str.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4);
}

const store = {
  get(k, fallback = '') { try { return localStorage[k] ?? fallback; } catch { return fallback; } },
  set(k, v) { try { localStorage[k] = v; } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

const savedName = () => store.get('bfl_name');
const saveName = name => store.set('bfl_name', name);

// Take a seat in a room: `pid` is public, `playerKey` proves the seat is ours.
function takeSeat(saved) {
  pid = sessionStorage.pid = saved.pid;
  playerKey = sessionStorage.playerKey = saved.playerKey;
  code = sessionStorage.code = saved.code;
}

// What every in-room request sends to identify the player.
const seat = () => ({ code, pid, key: playerKey });

function leaveSeat() {
  ['pid', 'playerKey', 'code'].forEach(k => sessionStorage.removeItem(k));
  pid = playerKey = code = null;
}

// Remember the room on this device so a closed tab or a phone that dropped
// the page can get back in.
function saveSession() {
  store.set('bfl_session', JSON.stringify({ pid, playerKey, code, t: Date.now() }));
}
function loadSession() {
  try {
    const s = JSON.parse(store.get('bfl_session', 'null'));
    if (s && s.pid && s.playerKey && s.code && Date.now() - s.t < SESSION_TTL) return s;
  } catch {}
  return null;
}
const clearSession = () => store.del('bfl_session');

function getSeenPrompts() {
  try {
    const arr = JSON.parse(store.get('bfl_seen', '[]'));
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function rememberPrompt(prompt) {
  if (!prompt) return;
  const next = getSeenPrompts().filter(p => p !== prompt);
  next.push(prompt);
  store.set('bfl_seen', JSON.stringify(next.slice(-250)));
}

function syncMuteBtn() {
  const b = $('mu');
  b.classList.toggle('off', !sound.on);
  b.setAttribute('aria-pressed', String(sound.on));
  b.setAttribute('aria-label', sound.on ? 'Sound on. Tap to mute' : 'Sound off. Tap to unmute');
}

async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      if (!wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {}
}

/* ---------- Shared bits ---------- */

const initial = name => esc((Array.from(String(name).trim())[0] || '?').toUpperCase());

function avatar(p, extra = '') {
  return `<span class="av ${extra}" style="--c:${p.color}" aria-hidden="true">${initial(p.name)}</span>`;
}

function questionHTML(q, fill, kind) {
  const safe = esc(q || '');
  const blank = fill != null
    ? `<span class="blank filled ${kind || ''}">${esc(fill)}</span>`
    : '<span class="blank" role="img" aria-label="blank"></span>';
  return /_{2,}/.test(safe) ? safe.replace(/_{2,}/, blank) : `${safe} ${blank}`;
}

function rosterHTML(s) {
  const tiles = s.players.map(p => {
    const isNew = !seenPlayers.has(p.id);
    seenPlayers.add(p.id);
    const isHost = p.id === s.vip;
    const isMe = p.id === pid;
    return `<li class="seat${isMe ? ' me' : ''}${isNew ? ' new' : ''}">
      <span class="seat-av">${avatar(p, 'av-lg')}${isHost ? `<span class="crown" title="Host">${icon.crown}</span>` : ''}</span>
      <span class="seat-name">${esc(p.name)}</span>
      <span class="seat-tag">${isMe ? 'You' : isHost ? 'Host' : ''}</span>
    </li>`;
  });
  const empty = Math.max(0, Math.min(8, Math.max(4, s.players.length + 1)) - s.players.length);
  for (let i = 0; i < empty; i++) {
    tiles.push('<li class="seat empty" aria-hidden="true"><span class="seat-av"><span class="av av-lg av-empty">?</span></span><span class="seat-name">Open seat</span><span class="seat-tag"></span></li>');
  }
  return tiles.join('');
}

function statusHTML(s) {
  return s.players.map(p => {
    const isNew = !seenPlayers.has(p.id);
    seenPlayers.add(p.id);
    return `<li class="who${p.done ? ' done' : ''}${p.id === pid ? ' me' : ''}${isNew ? ' new' : ''}">
      <span class="who-av">${avatar(p)}${p.done ? `<span class="who-check">${icon.check}</span>` : ''}</span>
      <span class="who-name">${p.id === pid ? 'You' : esc(p.name)}</span>
    </li>`;
  }).join('');
}

function syncChips(s) {
  const el = $('chips');
  if (!el) return;
  const html = el.dataset.kind === 'roster' ? rosterHTML(s) : statusHTML(s);
  if (html !== lastChipsHTML) {
    lastChipsHTML = html;
    el.innerHTML = html;
  }
}

function statusStrip(s, label) {
  return `<section class="status-strip" aria-label="${esc(label)}">
    <ul class="status" id="chips" data-kind="status">${statusHTML(s)}</ul>
  </section>`;
}

function confetti() {
  if (reducedMotion()) return;
  const colors = ['#ffc629', '#ff6b9a', '#2bd49a', '#5aa8ff', '#fff6e0', '#ff8a3d'];
  for (let i = 0; i < 60; i++) {
    const d = document.createElement('span');
    d.className = 'cf' + (i % 3 === 0 ? ' round' : i % 3 === 1 ? ' strip' : '');
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = `left:${Math.random() * 100}vw;--color:${colors[i % colors.length]};--size:${7 + Math.random() * 8}px;--drift:${Math.random() * 30 - 15}vw;--spin:${(i % 2 ? 1 : -1) * (360 + Math.random() * 720)}deg;animation-delay:${Math.random() * 0.9}s;animation-duration:${2.6 + Math.random() * 1.4}s`;
    document.body.append(d);
    setTimeout(() => d.remove(), 5200);
  }
}

function ranked(players, score = p => p.score) {
  const ordered = [...players].sort((a, b) => score(b) - score(a));
  let rank = 1;
  return ordered.map((p, i) => {
    if (i && score(p) < score(ordered[i - 1])) rank = i + 1;
    return { ...p, rank };
  });
}

/* ---------- Standings ---------- */

function moveTag(delta) {
  if (delta > 0) return `<span class="move up" aria-label="up ${delta}">▲ ${delta}</span>`;
  if (delta < 0) return `<span class="move down" aria-label="down ${-delta}">▼ ${-delta}</span>`;
  return '';
}

function rowMeta(p, delta, boosted, showStats) {
  const bits = [];
  if (p.id === pid) bits.push('<span class="tag tag-you">You</span>');
  bits.push(moveTag(delta));
  if (boosted && boosted[p.id]) bits.push(`<span class="tag tag-boost">${icon.bolt}2×</span>`);
  if (showStats && p.fooled) bits.push(`<span class="tag">Fooled ${p.fooled}</span>`);
  return bits.join('');
}

function standingRowHTML(p, rank, score, pct, deltaRank, gainVal, boosted, showStats) {
  return `<li class="row${p.id === pid ? ' me' : ''}" data-pid="${esc(p.id)}" style="--c:${p.color}">
    <span class="row-fill" style="--pct:${pct}%"></span>
    <span class="rank r${rank}">${rank}</span>
    ${avatar(p)}
    <span class="row-main">
      <span class="row-name">${esc(p.name)}</span>
      <span class="row-meta">${rowMeta(p, deltaRank, boosted, showStats)}</span>
    </span>
    <span class="row-score">
      <b class="score">${fmt(score)}</b>
      ${gainVal > 0 ? `<span class="gain">+${fmt(gainVal)}</span>` : ''}
    </span>
  </li>`;
}

function standingsList(players, gain, boosted, skip = 0) {
  const animate = Boolean(gain) && !reducedMotion();
  const nextList = ranked(players);
  const prevList = gain ? ranked(players, p => p.score - (gain[p.id] || 0)) : nextList;
  const prevRankMap = new Map(prevList.map(p => [p.id, p.rank]));
  const nextRankMap = new Map(nextList.map(p => [p.id, p.rank]));
  const initialList = animate ? prevList : nextList;
  const topScore = Math.max(1, ...(animate ? initialList.map(p => p.score - (gain[p.id] || 0)) : nextList.map(p => p.score)));

  return `<ol class="standings" id="standings-list">${initialList.slice(skip).map(p => {
    const score = animate ? p.score - (gain[p.id] || 0) : p.score;
    const pct = Math.round((score / topScore) * 100);
    const delta = animate ? 0 : (gain ? prevRankMap.get(p.id) - nextRankMap.get(p.id) : 0);
    return standingRowHTML(p, p.rank, score, pct, delta, gain ? (gain[p.id] || 0) : 0, boosted, !gain);
  }).join('')}</ol>`;
}

function animateStandings(players, gain, boosted) {
  if (boardAnimCleanup) { boardAnimCleanup(); boardAnimCleanup = null; }
  if (!gain || reducedMotion()) return;
  const listEl = $('standings-list');
  if (!listEl) return;

  const nextList = ranked(players);
  const prevRankMap = new Map(ranked(players, p => p.score - (gain[p.id] || 0)).map(p => [p.id, p.rank]));
  const finalTop = Math.max(1, nextList[0]?.score || 0);
  let rafId = 0;
  const timers = [];

  // Count scores up while the bars glide to their new length.
  timers.push(setTimeout(() => {
    const duration = 900;
    const start = performance.now();
    listEl.querySelectorAll('.row').forEach(row => {
      const p = players.find(x => x.id === row.dataset.pid);
      if (p) row.querySelector('.row-fill').style.setProperty('--pct', `${Math.round((p.score / finalTop) * 100)}%`);
    });
    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      listEl.querySelectorAll('.row').forEach(row => {
        const p = players.find(x => x.id === row.dataset.pid);
        const g = p && gain[p.id];
        if (!g) return;
        row.querySelector('.score').textContent = fmt(Math.round(p.score - g + g * eased));
      });
      if (t < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }, 250));

  // Then slide rows into their new order (FLIP).
  timers.push(setTimeout(() => {
    if (!listEl.isConnected) return;
    const rowById = new Map();
    const firstTops = new Map();
    listEl.querySelectorAll('.row').forEach(row => {
      rowById.set(row.dataset.pid, row);
      firstTops.set(row.dataset.pid, row.getBoundingClientRect().top);
    });
    nextList.forEach(p => {
      const row = rowById.get(p.id);
      if (!row) return;
      const delta = prevRankMap.get(p.id) - p.rank;
      const rank = row.querySelector('.rank');
      rank.className = `rank r${p.rank}`;
      rank.textContent = p.rank;
      row.querySelector('.row-meta').innerHTML = rowMeta(p, delta, boosted, false);
      row.classList.toggle('rising', delta > 0);
      listEl.appendChild(row);
    });
    const moved = [];
    nextList.forEach(p => {
      const row = rowById.get(p.id);
      if (!row) return;
      const dy = firstTops.get(p.id) - row.getBoundingClientRect().top;
      if (Math.abs(dy) > 0.5) {
        row.style.transition = 'none';
        row.style.transform = `translateY(${dy}px)`;
        moved.push(row);
      }
    });
    if (moved.length) {
      void listEl.offsetHeight;
      moved.forEach(row => {
        row.style.transition = 'transform .6s cubic-bezier(.22,1,.36,1)';
        row.style.transform = 'translateY(0)';
      });
      timers.push(setTimeout(() => moved.forEach(row => {
        row.classList.remove('rising');
        row.style.transition = '';
        row.style.transform = '';
      }), 650));
    }
  }, 1250));

  boardAnimCleanup = () => {
    timers.forEach(clearTimeout);
    if (rafId) cancelAnimationFrame(rafId);
  };
}

/* ---------- Reveal ---------- */

function voterChips(list, kind) {
  return `<ul class="voters">${list.map(v => `<li class="voter ${kind}">${avatar(v, 'av-sm')}<span>${v.name === state?.players.find(p => p.id === pid)?.name ? 'You' : esc(v.name)}</span></li>`).join('')}</ul>`;
}

function verdictHTML(x, s, truthBase, foolBase) {
  const author = x.by ? s.players.find(p => p.name === x.by) : null;
  const fooled = x.by ? x.voters.filter(v => v.name !== x.by) : [];
  const ownVotes = x.by ? x.voters.filter(v => v.name === x.by) : [];
  const isMine = author && author.id === pid;

  if (x.truth) {
    return `<div class="verdict truth">
      <p class="verdict-line">${x.voters.length ? `Spotted by ${x.voters.length === 1 ? 'one player' : `${x.voters.length} players`}` : 'Nobody found the truth'}</p>
      ${x.voters.length ? voterChips(x.voters, 'smart') : ''}
      ${x.voters.length ? `<span class="pts">+${fmt(truthBase)} each</span>` : ''}
    </div>`;
  }
  const pts = fooled.length * foolBase;
  return `<div class="verdict lie">
    <p class="verdict-line">${author ? avatar(author, 'av-sm') : ''}<span><b>${isMine ? 'Your' : `${esc(x.by || 'The house')}’s`}</b> lie</span></p>
    ${fooled.length
      ? `<p class="verdict-sub">${fooled.length === 1 ? 'Fooled one player' : `Fooled ${fooled.length} players`}</p>${voterChips(fooled, 'fooled')}<span class="pts">${isMine ? 'You' : esc(x.by)} +${fmt(pts)}</span>`
      : `<p class="verdict-sub">${ownVotes.length ? 'Only fooled themselves.' : 'Nobody fell for it.'}</p>`}
  </div>`;
}

/* ---------- Header / HUD ---------- */

function updateHeaderControls(inRoom, roomCode) {
  $('lv').hidden = !inRoom;
  $('room-pill').hidden = !(inRoom && roomCode);
  if (roomCode) $('room-code').textContent = roomCode;
  document.body.classList.toggle('in-room', Boolean(inRoom));
}

function updateHud(s) {
  const show = s && /hijack|write|vote|reveal/.test(s.phase) && s.n > 0;
  $('hud').hidden = !show;
  if (!show) return;
  const isLast = s.i + 1 >= s.n;
  const idx = s.phase === 'hijack' ? s.i + 1 : s.i;
  $('hud-label').textContent = s.phase === 'hijack'
    ? 'Finale incoming'
    : `${isLast ? 'Finale' : `Question ${s.i + 1}`} of ${s.n}`;
  const prog = Array.from({ length: s.n }, (_, j) => `<i class="${j < idx ? 'f' : j === idx ? 'c' : ''}${j >= s.n - 2 ? ' x2' : ''}"></i>`).join('');
  if ($('prog').innerHTML !== prog) $('prog').innerHTML = prog;
}

/* ---------- Home ---------- */

function home(view) {
  document.body.className = '';
  const inv = getInviteParam();
  view = view || (inv ? 'join' : 'start');
  state = null;
  lastKey = '';
  lastPhaseKey = '';
  lastChipsHTML = '';
  pendingCat = null;
  catLockUntil = 0;
  useBoost = false;
  qrOpen = false;
  seenPlayers.clear();
  updateHeaderControls(false);
  updateHud(null);
  $('timer').hidden = true;
  $('net').hidden = true;
  window.scrollTo(0, 0);

  if (view === 'start') {
    const prev = loadSession();
    document.body.classList.add('home');
    main.innerHTML = `
      <section class="hero">
        <div class="hero-art">
          <img class="mascot" src="/cover.webp" width="960" height="640" alt="Big Fat Lie cover art: a Pinocchio-like boy with a long nose and feathered hat holding two cards, on red">
        </div>
        <h1 class="wordmark" aria-label="Big Fat Lie"><span>Big Fat</span><span>Lie</span></h1>
        <p class="hero-sub">Make up a fake answer to a weird true fact. Spot the real one. Fool your friends.</p>
      </section>
      ${prev ? `
        <button type="button" class="rejoin" data-a="rejoin">
          <span class="rejoin-copy"><b>Back to room ${esc(prev.code)}</b><span>Your game may still be running</span></span>
          <span class="rejoin-go">Rejoin</span>
        </button>` : ''}
      <div class="home-actions">
        <button type="button" class="btn btn-primary btn-xl" data-a="host">Host a game</button>
        <button type="button" class="btn btn-xl" data-a="join">Join a game</button>
      </div>
      <section class="how" aria-labelledby="how-title">
        <h2 id="how-title">How a round works</h2>
        <ol class="how-steps">
          <li><b>Lie</b><span>Everyone writes a fake answer to the same strange question.</span></li>
          <li><b>Spot</b><span>Find the real answer hiding among the lies for <em>+500</em>.</span></li>
          <li><b>Fool</b><span>Earn <em>+250</em> for every friend who picks your lie.</span></li>
        </ol>
        <p class="how-foot">2–8 players, each on their own phone. Six questions; the last two score double.</p>
      </section>`;
    return;
  }

  const isHost = view === 'host';
  const prefillName = esc(savedName());

  main.innerHTML = `
    <section class="panel form-panel">
      <button type="button" class="back" data-a="back">${icon.back}<span>Back</span></button>
      <div class="form-head">
        <h2>${isHost ? 'Host a game' : 'Join a game'}</h2>
        <p class="muted">${isHost ? 'You’ll get a room code to share with everyone playing.' : 'Ask the host for the 4-letter room code, or open their invite link.'}</p>
      </div>
      ${!isHost && inv ? `
        <div class="invite-banner">
          <span class="invite-code" aria-label="Room ${esc(inv)}">${[...inv].map(c => `<i>${esc(c)}</i>`).join('')}</span>
          <span class="invite-copy">You’re invited to this room<button type="button" class="linkish" data-a="clear-invite">Use a different code</button></span>
        </div>` : ''}
      <div class="field">
        <label class="field-head" for="nm"><span>Your name</span><span class="counter" id="nm-count">${savedName().length}/14</span></label>
        <div class="name-row">
          <span class="av av-lg" id="nm-av" style="--c:${isHost ? '#ff4f5e' : '#5aa8ff'}" aria-hidden="true">${initial(savedName() || '?')}</span>
          <input id="nm" maxlength="14" value="${prefillName}" placeholder="e.g. Alex" autocomplete="nickname" autocapitalize="words" enterkeyhint="${!isHost && !inv ? 'next' : 'go'}" data-go="${!isHost && !inv ? 'cd' : 'ok'}" spellcheck="false">
        </div>
      </div>
      ${!isHost && !inv ? `
        <div class="field">
          <label class="field-head" for="cd"><span>Room code</span></label>
          <input id="cd" class="code-input" placeholder="ABCD" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" data-go="ok">
        </div>` : ''}
      <p class="err" id="er" role="alert"></p>
      <button type="button" class="btn btn-primary btn-xl" id="ok" data-a="${isHost ? 'create' : 'enter'}">${isHost ? 'Create room' : 'Join room'}</button>
    </section>`;

  const nm = $('nm');
  nm.addEventListener('input', () => {
    $('nm-count').textContent = `${nm.value.length}/14`;
    $('nm-av').textContent = Array.from(nm.value.trim())[0]?.toUpperCase() || '?';
  });
  const cd = $('cd');
  if (cd) {
    cd.addEventListener('input', () => {
      const next = extractCode(cd.value);
      if (cd.value !== next) cd.value = next;
    });
  }
  if (finePointer()) (prefillName && cd ? cd : nm).focus();
}

function resetToMenu(message) {
  if (boardAnimCleanup) { boardAnimCleanup(); boardAnimCleanup = null; }
  clearTimeout(pollTimer);
  window.pollNow = null;
  clearSession();
  leaveSeat();
  sound.stop();
  keepAwake(false);
  clearInviteParam();
  closeLeaveModal();
  home('start');
  if (message) toast(message);
}

function connect() {
  clearTimeout(pollTimer);
  pollFails = 0;
  saveSession();
  keepAwake(true);
  const roomCode = code;
  const playerId = pid;
  const MIN_POLL_MS = 2000;
  let lastPollAt = -Infinity;
  let inFlight = false;
  let requestedAgain = false;

  const active = () => window.pollNow === wake && code === roomCode && pid === playerId;
  const visible = () => document.visibilityState === 'visible';

  function schedule(delay) {
    if (!active() || !visible()) return;
    clearTimeout(pollTimer);
    pollTimer = setTimeout(poll, Math.max(delay, MIN_POLL_MS - (performance.now() - lastPollAt), 0));
  }

  function wake() {
    if (inFlight) requestedAgain = true;
    else schedule(0);
  }

  async function poll() {
    if (!active() || !visible() || inFlight) return;
    inFlight = true;
    requestedAgain = false;
    lastPollAt = performance.now();
    try {
      const r = await fetch(`/api/state?code=${encodeURIComponent(roomCode)}&pid=${encodeURIComponent(playerId)}`, {
        cache: 'no-store',
        headers: { 'X-Player-Key': playerKey },
      });
      if (!active()) return;
      if (r.status === 404) {
        resetToMenu('That game has ended.');
        return;
      }
      if (!r.ok) throw new Error();
      const next = await r.json();
      if (!active()) return;
      pollFails = 0;
      $('net').hidden = true;
      onState(next);
    } catch {
      if (active() && ++pollFails >= 3) $('net').hidden = false;
    } finally {
      inFlight = false;
      // The final screen remains a rematch lobby; check for the host less often.
      if (active()) schedule(requestedAgain ? 0 : state?.phase === 'final' ? 10000 : MIN_POLL_MS);
    }
  }

  window.pollNow = wake;
  wake();
}

function lockedInHTML(title, s, authorMode) {
  return `<section class="panel locked">
    <span class="locked-badge">${icon.check}</span>
    <h2>${title}</h2>
    <p class="muted" id="ready-count">${readyText(s, authorMode)}</p>
  </section>`;
}

function readyText(s, authorMode) {
  const total = s.isHijacked ? Math.max(1, s.players.length - 1) : s.players.length;
  const ready = s.players.filter(p => p.done).length;
  const left = Math.max(0, total - ready);
  if (authorMode) return left ? `${left} still deciding. Keep a straight face.` : 'Everyone’s in.';
  return left ? `Waiting on ${left} more ${left === 1 ? 'player' : 'players'}…` : 'Everyone’s in.';
}

function themeInfo(s, catId) {
  if (catId === 'custom' && s.custom) {
    return { n: s.custom.topic, d: 'Questions written by AI for your theme.', left: s.custom.left, unseen: s.custom.left, ai: true };
  }
  return s.themes.find(c => c.id === catId) || s.themes[0];
}

function themeDetailHTML(cat) {
  const note = cat.unseen ? `${cat.unseen} new ${cat.unseen === 1 ? 'question' : 'questions'}` : cat.left ? 'Replaying questions' : 'All played';
  return `<div class="theme-now-copy"><b>${cat.ai ? icon.sparkle : ''}${esc(cat.n)}</b><span>${esc(cat.d)}</span></div><span class="theme-now-note">${note}</span>`;
}

function updateLobbyThemeUI(catId) {
  if (!state || !state.themes) return;
  document.querySelectorAll('.cat').forEach(btn => {
    const on = btn.dataset.v === catId;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  const detail = $('theme-detail');
  if (detail) detail.innerHTML = themeDetailHTML(themeInfo(state, catId));
}

function syncLobby(s) {
  const count = $('pcount');
  if (count) count.textContent = `${s.players.length} of 8`;
  const start = $('start-btn');
  if (start) {
    start.disabled = s.players.length < 2;
    start.textContent = s.players.length < 2 ? 'Waiting for players' : `Start game · ${s.players.length} players`;
  }
  const hint = $('start-hint');
  if (hint) hint.hidden = s.players.length >= 2;
}

function syncHurry(s) {
  const active = Boolean(s.hurry) && (s.phase === 'write' || s.phase === 'vote');
  $('timer').classList.toggle('hurry', active);
  const el = $('hurry-pill');
  if (el) el.hidden = !active;
}

function sceneKey(s) {
  return s.phase + s.i + (
    s.phase === 'lobby'
      ? s.cat + s.vip + (s.custom ? `:${s.custom.topic}:${s.custom.left}` : '')
      : s.phase === 'hijack'
        ? '/' + Number(s.isAuthor)
        : s.phase === 'reveal'
          ? '/' + s.rev.index + '/' + Boolean(s.rev.picks)
          : ''
  );
}

function onState(s) {
  if (pendingCat && Date.now() < catLockUntil) {
    if (s.cat === pendingCat) {
      pendingCat = null;
      catLockUntil = 0;
    } else {
      s.cat = pendingCat;
    }
  } else {
    pendingCat = null;
  }

  state = s;
  clockOffset = s.now - Date.now();
  const me = s.players.find(p => p.id === pid);
  if (!me) {
    resetToMenu('You’re no longer in that room.');
    return;
  }

  updateHeaderControls(true, s.code);
  updateHud(s);
  syncChips(s);
  syncHurry(s);
  if (s.phase === 'lobby') syncLobby(s);

  const key = sceneKey(s);
  if (key !== lastKey) {
    lastKey = key;
    renderScene(s, me);
  } else if ((s.phase === 'write' || s.phase === 'vote') && (me.done || s.isAuthor)) {
    const act = $('act');
    if (act && !act.dataset.locked) {
      act.dataset.locked = '1';
      act.innerHTML = lockedInHTML(s.phase === 'write' ? 'Lie locked in' : 'Vote locked in', s);
    } else if (act) {
      const readyEl = $('ready-count');
      const txt = readyText(s, s.isAuthor);
      if (readyEl && readyEl.textContent !== txt) readyEl.textContent = txt;
    }
  }
}

/* ---------- Scenes ---------- */

function questionCard(s, opts = {}) {
  const badges = [];
  if (s.isHijacked) badges.push('<span class="badge badge-hijack">Written by a player</span>');
  if (s.m > 1) badges.push('<span class="badge badge-x2">Double points</span>');
  const buff = s.buff && !opts.noBuff
    ? `<div class="buff"><span class="buff-icon" aria-hidden="true">${s.buff.icon}</span><p><b>${esc(s.buff.name)}.</b> ${esc(s.buff.desc)}</p></div>`
    : '';
  return `<section class="q-card${opts.compact ? ' compact' : ''}">
    ${badges.length ? `<div class="q-badges">${badges.join('')}</div>` : ''}
    <p class="q-text">${questionHTML(s.q, opts.fill, opts.kind)}</p>
    ${buff}
  </section>`;
}

function renderScene(s, me) {
  if (boardAnimCleanup) { boardAnimCleanup(); boardAnimCleanup = null; }
  const vip = s.vip === pid;
  const phaseKey = s.phase + s.i + (s.phase === 'reveal' && s.rev.gain ? 'board' : '');
  const newPhase = phaseKey !== lastPhaseKey;
  lastPhaseKey = phaseKey;
  if (newPhase) window.scrollTo(0, 0);

  const stage = s.phase === 'reveal' || s.phase === 'final' || (s.phase === 'hijack' && !s.isAuthor);
  document.body.className = `in-room phase-${s.phase}${stage ? ' stage' : ''}`;

  if (s.phase === 'lobby') return renderLobby(s, vip);
  if (s.phase === 'hijack') return renderHijack(s);
  if (s.phase === 'write') return renderWrite(s, me);
  if (s.phase === 'vote') return renderVote(s, me);
  if (s.phase === 'reveal') return renderReveal(s, vip);
  if (s.phase === 'final') return renderFinal(s, vip);
}

function renderLobby(s, vip) {
  const cat = themeInfo(s, s.cat);
  const host = s.players.find(p => p.id === s.vip);
  const link = inviteUrl(s.code);
  const prevTopic = $('ai-topic') ? $('ai-topic').value : (s.custom?.topic || '');

  main.innerHTML = `
    <section class="panel room">
      <div class="room-top">
        <div>
          <h2>Room code</h2>
          <p class="muted">Everyone joins on their own phone.</p>
        </div>
        <button type="button" class="icon-btn icon-btn-soft${qrOpen ? ' on' : ''}" data-a="qr" aria-expanded="${qrOpen}" aria-controls="qr-box" aria-label="Show QR code">${icon.qr}</button>
      </div>
      <button type="button" class="code-tiles" data-a="copy-code" aria-label="Room code ${s.code}. Tap to copy">
        ${[...s.code].map(c => `<i>${c}</i>`).join('')}
      </button>
      <div class="qr-box" id="qr-box" ${qrOpen ? '' : 'hidden'}><div class="qr" id="qr"></div><p class="muted">Scan with a phone camera to join</p></div>
      <div class="room-actions">
        ${navigator.share
          ? `<button type="button" class="btn btn-primary" data-a="share">${icon.share}<span>Invite friends</span></button>`
          : `<button type="button" class="btn btn-primary" data-a="copy">${icon.copy}<span>Copy invite link</span></button>`}
        ${navigator.share ? `<button type="button" class="btn" data-a="copy">${icon.copy}<span>Copy link</span></button>` : ''}
      </div>
      <input class="sr-only" id="inv-url" readonly value="${esc(link)}" tabindex="-1" aria-hidden="true">
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2>Players</h2>
        <span class="count" id="pcount">${s.players.length} of 8</span>
      </div>
      <ul class="roster" id="chips" data-kind="roster">${rosterHTML(s)}</ul>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2>${vip ? 'Pick a theme' : 'Theme'}</h2>
      </div>
      ${vip ? `
        <div class="themes" role="group" aria-label="Themes">
          ${s.themes.map(c => `
            <button type="button" class="cat${c.id === s.cat ? ' on' : ''}" data-a="cat" data-v="${esc(c.id)}" aria-pressed="${c.id === s.cat}" ${c.left ? '' : 'disabled'}>
              <span class="cat-name">${esc(c.n)}</span>
              <span class="cat-count" aria-label="${c.unseen} new">${c.unseen ? c.unseen : (c.left ? '↻' : '0')}</span>
            </button>`).join('')}
          ${s.custom && s.custom.left ? `
            <button type="button" class="cat cat-ai${s.cat === 'custom' ? ' on' : ''}" data-a="cat" data-v="custom" aria-pressed="${s.cat === 'custom'}">
              <span class="cat-name">${icon.sparkle}${esc(s.custom.topic)}</span>
              <span class="cat-count">${s.custom.left}</span>
            </button>` : ''}
        </div>` : ''}
      <div class="theme-now" id="theme-detail">${themeDetailHTML(cat)}</div>
      ${vip ? `
        <div class="ai-box">
          <label for="ai-topic" class="ai-label">${icon.sparkle}<span>Or make your own theme with AI</span></label>
          <div class="ai-row">
            <input id="ai-topic" maxlength="60" value="${esc(prevTopic)}" placeholder="e.g. 90s cartoons, our office" autocomplete="off" enterkeyhint="go" data-go="ai-go" ${s.aiEnabled ? '' : 'disabled'}>
            <button type="button" class="btn btn-ink" id="ai-go" data-a="customcat" ${s.aiEnabled ? '' : 'disabled'}>${s.custom ? 'Remake' : 'Make'}</button>
          </div>
          ${s.aiEnabled ? '' : '<p class="muted small">Add a GEMINI_API_KEY to the server to turn this on.</p>'}
          <p class="err" id="ai-er" role="alert"></p>
        </div>` : `<p class="muted small">${esc(host.name)} picks the theme.</p>`}
    </section>

    <div class="dock">
      ${vip
        ? `<button type="button" class="btn btn-primary btn-xl" id="start-btn" data-a="start" ${s.players.length < 2 ? 'disabled' : ''}>${s.players.length < 2 ? 'Waiting for players' : `Start game · ${s.players.length} players`}</button>
           <p class="dock-note" id="start-hint" ${s.players.length < 2 ? '' : 'hidden'}>You need at least one more player to start.</p>`
        : `<p class="dock-wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>Waiting for ${esc(host.name)} to start</p>`}
    </div>`;
  lastChipsHTML = $('chips')?.innerHTML || '';
  if (qrOpen) drawQr();
}

function renderHijack(s) {
  sound.ding();
  if (s.isAuthor) {
    main.innerHTML = `
      <section class="panel secret">
        <div class="secret-head">
          <span class="secret-badge">Top secret</span>
          <h2>You get to write the finale</h2>
          <p class="muted">Nobody else knows it’s you. Write a question only you know the answer to, then watch everyone guess.</p>
        </div>
        <div class="field">
          <label class="field-head" for="fp"><span>Your question</span><span class="counter" id="fp-count">0/130</span></label>
          <textarea id="fp" maxlength="130" rows="3" placeholder="The weirdest thing in my fridge is _" autocomplete="off" enterkeyhint="next"></textarea>
          <div class="fp-tools">
            <button type="button" class="chip-btn" data-a="insert-blank">Insert blank</button>
            <span class="muted small">Type _ where the answer goes</span>
          </div>
          <div class="fp-preview" id="fp-prev" hidden></div>
        </div>
        <div class="field">
          <label class="field-head" for="fa"><span>The true answer</span><span class="counter" id="fa-count">0/40</span></label>
          <input id="fa" maxlength="40" placeholder="Pickled mango" autocomplete="off" enterkeyhint="send" data-go="fgo">
        </div>
        <p class="secret-tip">You score <b>+750</b> if at least one player finds the truth and at least one gets fooled, or <b>+300</b> if they only find it.</p>
        <p class="err" id="er" role="alert"></p>
        <button type="button" class="btn btn-primary btn-xl" id="fgo" data-a="finale">Send the finale</button>
      </section>`;
    const fp = $('fp');
    const fa = $('fa');
    const prev = $('fp-prev');
    fp.addEventListener('input', () => {
      $('fp-count').textContent = `${fp.value.length}/130`;
      const has = /_/.test(fp.value);
      prev.hidden = !has;
      if (has) prev.innerHTML = questionHTML(fp.value.trim().replace(/_+/, '______'));
    });
    fa.addEventListener('input', () => { $('fa-count').textContent = `${fa.value.length}/40`; });
    if (finePointer()) fp.focus();
    return;
  }
  main.innerHTML = `
    <section class="hijack">
      <div class="hijack-screen" aria-hidden="true">
        <svg class="trace" viewBox="0 0 300 80" preserveAspectRatio="none"><path d="M0 40 L30 40 L38 22 L46 58 L54 30 L60 46 L80 40 L110 40 L116 10 L124 72 L132 18 L140 60 L148 40 L180 40 L186 28 L194 54 L200 40 L230 40 L236 6 L244 76 L252 24 L258 50 L266 40 L300 40"/></svg>
      </div>
      <span class="hijack-tag">Signal interrupted</span>
      <h2>Someone has taken over the finale</h2>
      <p>One player is secretly writing the last question right now. Only they know the answer.</p>
      <p class="hijack-note">Trust nobody.</p>
    </section>`;
}

function renderWrite(s, me) {
  if (!s.isHijacked) rememberPrompt(s.q);
  useBoost = false;
  sound.ding();
  main.innerHTML = `
    <p class="hurry" id="hurry-pill" ${s.hurry ? '' : 'hidden'}>${icon.bolt}Hurry, everyone else is done</p>
    ${questionCard(s)}
    <div id="act" ${me.done || s.isAuthor ? 'data-locked="1"' : ''}>
      ${s.isAuthor
        ? lockedInHTML('Your finale is live', s, true)
        : me.done
          ? lockedInHTML('Lie locked in', s)
          : `<section class="panel write">
              <div class="field">
                <label class="field-head" for="li"><span>Your lie</span><span class="counter" id="li-count">0/40</span></label>
                <input id="li" maxlength="40" placeholder="Something that sounds true" autocomplete="off" autocorrect="off" enterkeyhint="send" data-go="sb">
              </div>
              <p class="err" id="er" role="alert"></p>
              <button type="button" class="btn btn-primary btn-xl" id="sb" data-a="lie">Submit lie</button>
              <p class="muted small center">Match the style of a real answer. Short and specific fools more people.</p>
            </section>`}
    </div>
    ${statusStrip(s, 'Who has written a lie')}`;
  lastChipsHTML = $('chips')?.innerHTML || '';
  const li = $('li');
  if (li) {
    li.addEventListener('input', () => { $('li-count').textContent = `${li.value.length}/40`; });
    if (finePointer()) li.focus();
  }
}

function renderVote(s, me) {
  useBoost = false;
  sound.ding();
  main.innerHTML = `
    <p class="hurry" id="hurry-pill" ${s.hurry ? '' : 'hidden'}>${icon.bolt}Hurry, last vote</p>
    ${questionCard(s, { compact: true })}
    <div id="act" ${me.done || s.isAuthor ? 'data-locked="1"' : ''}>
      ${s.isAuthor
        ? lockedInHTML('They’re voting on your question', s, true)
        : me.done
          ? lockedInHTML('Vote locked in', s)
          : `<section class="panel vote">
              <div class="panel-head"><h2>Which one is true?</h2></div>
              ${s.boostLeft > 0 ? `
                <button type="button" class="boost" id="boost-btn" data-a="toggle-boost" role="switch" aria-checked="false">
                  <span class="boost-icon">${icon.bolt}</span>
                  <span class="boost-copy"><b>Use your 2× boost</b><span>Doubles your points this round. One per game.</span></span>
                  <span class="switch" aria-hidden="true"><i></i></span>
                </button>` : ''}
              <ul class="opts">
                ${s.opts.map((o, idx) => `
                  <li><button type="button" class="opt${o.mine ? ' mine' : ''}" data-a="vote" data-v="${o.id}" ${o.mine ? 'disabled aria-disabled="true"' : ''}>
                    <span class="opt-key">${LETTERS[idx] || idx + 1}</span>
                    <span class="opt-text">${esc(o.text)}</span>
                    ${o.mine ? '<span class="opt-tag">Your lie</span>' : ''}
                  </button></li>`).join('')}
              </ul>
            </section>`}
    </div>
    ${statusStrip(s, 'Who has voted')}`;
  lastChipsHTML = $('chips')?.innerHTML || '';
}

function renderReveal(s, vip) {
  const R = s.rev;
  if (R.gain) {
    const myGain = R.gain[pid] || 0;
    const isLast = s.i + 1 === s.n;
    main.innerHTML = `
      <div class="stage-head">
        <h2>Standings</h2>
        <p>${isLast ? 'After the finale' : `After question ${s.i + 1} of ${s.n}`}</p>
        ${R.finaleAuthor ? `<p class="stage-badge">The finale was written by <b>${esc(R.finaleAuthor)}</b>${R.authorBonus ? ` (+${fmt(R.authorBonus)} bonus)` : ''}</p>` : ''}
      </div>
      <section class="panel board">${standingsList(s.players, R.gain, R.boosted)}</section>
      <div class="dock dock-stage">
        ${vip
          ? `<button type="button" class="btn btn-gold btn-xl" data-a="next">${isLast ? 'See who won' : 'Next question'}</button>`
          : `<p class="dock-wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>${isLast ? 'Final results coming up' : 'Next question coming up'}</p>`}
      </div>`;
    if (myGain) sound.win();
    animateStandings(s.players, R.gain, R.boosted);
    return;
  }

  const fresh = !R.picks || $('picks')?.dataset.answer !== String(R.index);
  if (fresh) {
    const steps = Array.from({ length: R.count }, (_, idx) => `<i class="${idx < R.index ? 'done' : idx === R.index ? 'now' : ''}"></i>`).join('');
    main.innerHTML = `
      <div class="reveal-steps" id="rev-steps" aria-label="Answer ${R.index + 1} of ${R.count}">${steps}</div>
      ${questionCard(s, { compact: true, noBuff: true, fill: R.text })}
      <section class="answer" id="answer-card" aria-live="polite">
        <p class="answer-label">Answer ${R.index + 1} of ${R.count}</p>
        <h2 class="answer-text">${esc(R.text)}</h2>
        <span class="stamp" id="stamp" hidden></span>
      </section>
      <div id="picks" data-answer="${R.index}">
        <p class="suspense"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>Truth or lie?</p>
      </div>
      <div id="rest-lies"></div>`;
  }

  if (!R.picks) { sound.pop(); return; }

  const x = R.picks;
  const truthBase = R.truthBase || 500 * s.m;
  const foolBase = R.foolBase || 250 * s.m;
  const card = $('answer-card');
  card.classList.add(x.truth ? 'is-truth' : 'is-lie');
  const stamp = $('stamp');
  stamp.textContent = x.truth ? 'Truth' : 'Lie';
  stamp.hidden = false;
  const blank = document.querySelector('.q-card .blank');
  if (blank) blank.classList.add(x.truth ? 'truth' : 'lie');
  $('picks').innerHTML = verdictHTML(x, s, truthBase, foolBase);

  if (R.rest && R.rest.length) {
    $('rev-steps').innerHTML = Array.from({ length: R.count }, () => '<i class="done"></i>').join('');
    $('rest-lies').innerHTML = `
      <section class="rest">
        <h3>The other lies</h3>
        <ul class="rest-list">
          ${R.rest.map(item => `<li class="rest-item"><p class="rest-text">${esc(item.text)}</p>${verdictHTML(item, s, truthBase, foolBase)}</li>`).join('')}
        </ul>
      </section>`;
  }
  vib(x.truth ? [30, 40, 30] : 60);
  x.truth ? sound.truth() : sound.stamp();
}

function renderFinal(s, vip) {
  const p = ranked(s.players);
  const winners = p.filter(x => x.rank === 1);
  const names = list => list.map(x => esc(x.name)).join(' & ');
  const mostFooled = Math.max(0, ...p.map(x => x.fooled || 0));
  const bluffers = p.filter(x => (x.fooled || 0) === mostFooled);
  const mostTruths = Math.max(0, ...p.map(x => x.truths || 0));
  const detectives = p.filter(x => (x.truths || 0) === mostTruths);
  const fresh = s.themes.find(t => t.id === 'mix').left || (s.custom && s.custom.left);
  const iWon = winners.some(w => w.id === pid);

  sound.stop();
  sound.fan();
  confetti();
  vib([60, 50, 60, 50, 120]);

  const top = p.slice(0, 3);
  const order = top.length === 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[1], top[0]] : top;
  const podium = order.map(x => `
    <li class="pod pod-${x.rank > 3 ? 3 : x.rank}${x.id === pid ? ' me' : ''}" style="--c:${x.color}">
      <span class="pod-who">${avatar(x, 'av-xl')}<span class="pod-name">${esc(x.name)}</span>${x.id === pid ? '<span class="pod-you">You</span>' : ''}<span class="pod-score">${fmt(x.score)}</span></span>
      <span class="pod-block"><b>${x.rank}</b></span>
    </li>`).join('');

  main.innerHTML = `
    <section class="final-head">
      <p class="final-kicker">${iWon ? (winners.length > 1 ? 'You tied for first' : 'You won!') : winners.length > 1 ? 'It’s a tie' : 'And the winner is'}</p>
      <h1 class="final-title">${names(winners)}</h1>
    </section>
    <ol class="podium" aria-label="Top three">${podium}</ol>
    ${p.length > 3 ? `<section class="panel board"><h2 class="sr-only">Everyone else</h2>${standingsList(s.players, null, null, 3)}</section>` : ''}
    <section class="awards">
      ${mostFooled ? `
        <div class="award award-bluff">
          <span class="award-icon" aria-hidden="true">🎭</span>
          <div><h3>Best liar</h3><p><b>${names(bluffers)}</b> fooled ${mostFooled === 1 ? 'one player' : `${mostFooled} players`}${bluffers.length > 1 ? ' each' : ''}.</p></div>
        </div>` : ''}
      ${mostTruths ? `
        <div class="award award-truth">
          <span class="award-icon" aria-hidden="true">🔍</span>
          <div><h3>Lie detector</h3><p><b>${names(detectives)}</b> found the truth ${mostTruths === 1 ? 'once' : `${mostTruths} times`}${detectives.length > 1 ? ' each' : ''}.</p></div>
        </div>` : ''}
    </section>
    <div class="dock dock-stage">
      ${fresh && vip ? '<button type="button" class="btn btn-gold btn-xl" data-a="rematch">Play again</button>' : ''}
      ${!fresh ? '<p class="dock-note">You’ve played every question in this room.</p>' : ''}
      ${fresh && !vip ? '<p class="dock-wait">The host can start another game.</p>' : ''}
      <button type="button" class="btn btn-ghost" data-a="ask-leave">Back to menu</button>
    </div>`;
}

/* ---------- QR ---------- */

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const el = document.createElement('script');
    el.src = src;
    el.onload = resolve;
    el.onerror = reject;
    document.head.append(el);
  });
}

async function drawQr() {
  const box = $('qr');
  if (!box || !code) return;
  try {
    await loadScript('/qrcode.min.js');
    const qr = qrcode(0, 'M');
    qr.addData(inviteUrl(code));
    qr.make();
    if ($('qr')) $('qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: `QR code to join room ${code}` });
  } catch {
    if ($('qr')) $('qr').textContent = 'Couldn’t draw the QR code. Share the link instead.';
  }
}

/* ---------- Leave modal ---------- */

function openLeaveModal() {
  const desc = $('modal-desc');
  if (state && state.players.length <= 1) desc.textContent = 'You’re the last player, so leaving closes the room.';
  else if (state && state.vip === pid) desc.textContent = 'Someone else becomes the host and you go back to the menu.';
  else desc.textContent = 'You’ll be removed from the room and go back to the menu.';
  modalBackdrop.hidden = false;
  modalBackdrop.querySelector('[data-a="cancel-leave"]').focus();
}

function closeLeaveModal() {
  modalBackdrop.hidden = true;
}

/* ---------- Actions ---------- */

async function login(action, btn) {
  if (busy) return;
  const name = $('nm').value.trim();
  const roomCode = $('cd') ? extractCode($('cd').value) : getInviteParam();
  if (!name) { $('nm').focus(); return showErr('Enter your name first.'); }
  if (action === 'join' && roomCode.length !== 4) { $('cd')?.focus(); return showErr('Room codes are 4 letters.'); }
  saveName(name);
  busy = true;
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = action === 'host' ? 'Creating room…' : 'Joining…';

  const r = await api(action, { name, code: roomCode, seen: getSeenPrompts() });
  busy = false;
  if (r.err) {
    btn.disabled = false;
    btn.textContent = label;
    return showErr(r.err);
  }

  takeSeat({ pid: r.pid, playerKey: r.key, code: r.code });
  clearInviteParam();
  document.activeElement?.blur?.();
  sound.pop();
  if (action === 'host') sound.music();
  connect();
}

$('brand').addEventListener('click', () => {
  if (pid && code) openLeaveModal();
  else {
    clearInviteParam();
    home('start');
  }
});

modalBackdrop.addEventListener('click', e => {
  if (e.target === modalBackdrop) closeLeaveModal();
});

document.addEventListener('click', async e => {
  const btn = e.target.closest('[data-a]');
  if (!btn || btn.disabled) return;

  sound.unlock();
  const a = btn.dataset.a;
  const v = btn.dataset.v;

  if (a === 'mute') { sound.toggle(); syncMuteBtn(); }
  else if (a === 'host' || a === 'join') home(a);
  else if (a === 'back') { clearInviteParam(); home('start'); }
  else if (a === 'clear-invite') { clearInviteParam(); home('join'); }
  else if (a === 'create') login('host', btn);
  else if (a === 'enter') login('join', btn);
  else if (a === 'rejoin') {
    const prev = loadSession();
    if (!prev) return home('start');
    takeSeat(prev);
    btn.disabled = true;
    connect();
  }
  else if (a === 'qr') {
    qrOpen = !qrOpen;
    $('qr-box').hidden = !qrOpen;
    btn.classList.toggle('on', qrOpen);
    btn.setAttribute('aria-expanded', String(qrOpen));
    if (qrOpen) drawQr();
  }
  else if (a === 'cat') {
    if (state && state.cat !== v) {
      pendingCat = v;
      catLockUntil = Date.now() + 2500;
      state.cat = v;
      lastKey = sceneKey(state);
      updateLobbyThemeUI(v);
      sound.pop();
      vib(10);
      api('setcat', { ...seat(), cat: v });
    }
  }
  else if (a === 'customcat') {
    if (busy) return;
    const topic = ($('ai-topic')?.value || '').trim();
    if (!topic) {
      showErr('Type a theme first, like “90s cartoons”.', 'ai-er');
      $('ai-topic')?.focus();
      return;
    }
    $('ai-er').textContent = '';
    busy = true;
    const oldLabel = btn.textContent;
    btn.disabled = true;
    btn.classList.add('loading');
    btn.textContent = 'Making…';
    const r = await api('customcat', { ...seat(), topic });
    busy = false;
    if (btn.isConnected) {
      btn.disabled = false;
      btn.classList.remove('loading');
      btn.textContent = oldLabel;
    }
    if (r.err) {
      if ($('ai-er')) showErr(r.err, 'ai-er');
      else toast(r.err);
      return;
    }
    sound.ding();
    toast(`Made ${r.count} questions about “${r.topic}”`);
  }
  else if (a === 'toggle-boost') {
    useBoost = !useBoost;
    btn.classList.toggle('on', useBoost);
    btn.setAttribute('aria-checked', String(useBoost));
    sound.pop();
    vib(15);
  }
  else if (a === 'copy' || a === 'copy-header') {
    const ok = await copyText(inviteUrl(code));
    toast(ok ? 'Invite link copied' : `Room code: ${code}`);
  }
  else if (a === 'copy-code') {
    const ok = await copyText(code);
    toast(ok ? `Room code ${code} copied` : `Room code: ${code}`);
    vib(10);
  }
  else if (a === 'share') {
    navigator.share({ title: 'Big Fat Lie', text: `Join my Big Fat Lie game. Room code ${code}.`, url: inviteUrl(code) }).catch(() => {});
  }
  else if (a === 'start') {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    sound.ding();
    const r = await api('start', seat());
    busy = false;
    if (r.err) { btn.disabled = false; toast(r.err); }
  }
  else if (a === 'next' || a === 'rematch') {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    const r = await api(a, seat());
    busy = false;
    if (r.err) { btn.disabled = false; toast(r.err); }
  }
  else if (a === 'insert-blank') {
    const fp = $('fp');
    if (fp) {
      const val = fp.value;
      const start = fp.selectionStart ?? val.length;
      const end = fp.selectionEnd ?? val.length;
      fp.value = val.slice(0, start) + '_' + val.slice(end);
      fp.dispatchEvent(new Event('input'));
      fp.focus();
      fp.setSelectionRange(start + 1, start + 1);
    }
  }
  else if (a === 'finale') {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    const r = await api('finale', { ...seat(), prompt: $('fp')?.value, answer: $('fa')?.value });
    busy = false;
    if (r.err) { btn.disabled = false; return showErr(r.err); }
    sound.ding();
  }
  else if (a === 'lie') {
    if (busy) return;
    const li = $('li');
    if (!li.value.trim()) { li.focus(); return showErr('Write a lie first.'); }
    busy = true;
    btn.disabled = true;
    const r = await api('lie', { ...seat(), text: li.value });
    busy = false;
    if (r.err) { btn.disabled = false; return showErr(r.err); }
    li.blur();
    sound.pop();
    vib(20);
  }
  else if (a === 'vote') {
    if (busy) return;
    busy = true;
    document.querySelectorAll('.opt').forEach(x => {
      x.disabled = true;
      if (x === btn) x.classList.add('picked');
    });
    const boostBtn = $('boost-btn');
    if (boostBtn) boostBtn.disabled = true;
    const r = await api('vote', { ...seat(), opt: +v, boost: useBoost });
    busy = false;
    if (r.err) {
      document.querySelectorAll('.opt:not(.mine)').forEach(x => { x.disabled = false; x.classList.remove('picked'); });
      if (boostBtn) boostBtn.disabled = false;
      return toast(r.err);
    }
    sound.ding();
    vib(40);
  }
  else if (a === 'ask-leave') openLeaveModal();
  else if (a === 'cancel-leave') closeLeaveModal();
  else if (a === 'confirm-leave') {
    btn.disabled = true;
    await api('leave', seat());
    btn.disabled = false;
    resetToMenu('You left the game.');
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !modalBackdrop.hidden) {
    closeLeaveModal();
    return;
  }
  const go = e.target.dataset && e.target.dataset.go;
  if (go && e.key === 'Enter' && !e.isComposing) {
    e.preventDefault();
    const target = $(go);
    if (!target) return;
    if (target.tagName === 'INPUT') target.focus();
    else target.click();
  }
});

// Phones pause timers in the background; catch up the moment the page is back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    clearTimeout(pollTimer);
    return;
  }
  if (!pid || !code) return;
  window.pollNow && window.pollNow();
  keepAwake(true);
});
window.addEventListener('pageshow', e => { if (e.persisted && window.pollNow) window.pollNow(); });

/* ---------- Timer ---------- */

const ARC = 2 * Math.PI * 18;
$('timer-arc').style.strokeDasharray = `${ARC}`;
setInterval(() => {
  const t = $('timer');
  if (!state || !/hijack|write|vote/.test(state.phase) || !state.end) {
    t.hidden = true;
    return;
  }
  const ms = Math.max(0, state.end - (Date.now() + clockOffset));
  const sec = Math.ceil(ms / 1000);
  const frac = Math.min(1, ms / (PHASE_MS[state.phase] || 60000));
  t.hidden = false;
  $('timer-num').textContent = sec;
  $('timer-arc').style.strokeDashoffset = `${ARC * (1 - frac)}`;
  t.classList.toggle('hot', sec <= 10);
  t.setAttribute('aria-label', `${sec} seconds left`);
  if (sec <= 5 && sec > 0 && sec !== lastTickSec) { sound.tick(); }
  lastTickSec = sec;
}, 200);

/* ---------- Boot ---------- */

syncMuteBtn();
const initialInvite = getInviteParam();
if (!pid || !playerKey || !code) {
  // A dropped tab can come back in through the saved session if it matches the link.
  const prev = loadSession();
  if (prev && initialInvite && prev.code === initialInvite) {
    takeSeat(prev);
  }
}
if (pid && playerKey && code && (!initialInvite || initialInvite === code)) connect();
else home();
