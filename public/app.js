const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const qt = q => esc(q).replace('______', '_____');
const vib = n => navigator.vibrate && navigator.vibrate(n);

const main = $('main');
const modalBackdrop = $('modal-backdrop');

let pid = sessionStorage.pid;
let code = sessionStorage.code;
let state = null;
let clockOffset = 0;
let lastKey = '';
let lastChipsHTML = '';
let lastTickSec = -1;
let seenPlayers = new Set();
let toastTimer = null;
let pollTimer = null;
let busy = false;
let pendingCat = null;
let catLockUntil = 0;
let useBoost = false;
let boardAnimCleanup = null;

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
    .catch(() => ({ err: 'Cannot reach the game server.' }));

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}

function showErr(msg) {
  const el = $('er');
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
  area.style.cssText = 'position:fixed;opacity:0';
  document.body.append(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  area.remove();
  return ok;
}

function inviteUrl(roomCode) {
  return `${location.origin}/?c=${encodeURIComponent(roomCode)}`;
}

function getInviteParam() {
  const raw = new URLSearchParams(location.search).get('c') || '';
  return raw.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4);
}

function clearInviteParam() {
  if (new URLSearchParams(location.search).has('c')) {
    history.replaceState(null, '', location.pathname);
  }
}

function extractCode(raw) {
  const str = String(raw || '').trim();
  const match = str.match(/[?&]c=([a-zA-Z]{4})/i);
  if (match) return match[1].toUpperCase();
  return str.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4);
}

function savedName() {
  try { return localStorage.bfl_name || ''; } catch { return ''; }
}

function saveName(name) {
  try { localStorage.bfl_name = name; } catch {}
}

function getSeenPrompts() {
  try {
    const arr = JSON.parse(localStorage.bfl_seen || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function rememberPrompt(prompt) {
  if (!prompt) return;
  try {
    const next = getSeenPrompts().filter(p => p !== prompt);
    next.push(prompt);
    localStorage.bfl_seen = JSON.stringify(next.slice(-250));
  } catch {}
}

function syncMuteBtn() {
  $('mu').textContent = A.on ? 'Sound on' : 'Sound off';
  $('mu').classList.toggle('off', !A.on);
}
syncMuteBtn();

function renderChips(s) {
  return s.players.map(p => {
    const isNew = !seenPlayers.has(p.id);
    seenPlayers.add(p.id);
    const isHost = p.id === s.vip;
    const isMe = p.id === pid;
    return `<div class="chip${p.done ? ' done' : ''}${isNew ? ' new' : ''}" style="--c:${p.color}">
      <span class="chip-dot"></span>
      <span>${esc(p.name)}</span>
      ${p.done ? '<span class="chip-tag">✓</span>' : ''}
      ${isMe ? '<span class="chip-tag">you</span>' : ''}
      ${isHost ? '<span class="chip-tag">host</span>' : ''}
    </div>`;
  }).join('');
}

function syncChips(s) {
  const el = $('chips');
  if (!el) return;
  const html = renderChips(s);
  if (html !== lastChipsHTML) {
    lastChipsHTML = html;
    el.innerHTML = html;
  }
}

function confetti() {
  if (reducedMotion()) return;
  const colors = ['#ffc928', '#ff7ac3', '#00c882', '#2653ff', '#ff4438'];
  for (let i = 0; i < 48; i++) {
    const d = document.createElement('span');
    d.className = 'cf';
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = `left:${Math.random() * 100}vw;--color:${colors[i % colors.length]};--size:${6 + Math.random() * 9}px;--drift:${Math.random() * 30 - 15}vw;--spin:${(i % 2 ? 1 : -1) * 720}deg;animation-delay:${Math.random()}s`;
    document.body.append(d);
    setTimeout(() => d.remove(), 4200);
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

function standingRowHTML(p, rank, score, pct, deltaRank, gainVal, boosted, showFooled) {
  const medals = { 1: '🥇', 2: '🥈', 3: '🥉' };
  const rankClass = rank <= 3 ? `r${rank}` : '';
  const used2x = boosted && boosted[p.id];
  return `<div class="standing-row${p.id === pid ? ' self' : ''}" data-pid="${esc(p.id)}" style="--c:${p.color}">
    <div class="standing-fill" style="--pct:${pct}%"></div>
    <div class="standing-left">
      <span class="rank-medal ${rankClass}">${medals[rank] || rank}</span>
      <div>
        <div class="standing-name">
          <span class="chip-dot" style="--c:${p.color};display:inline-block;vertical-align:middle;margin-right:6px"></span>${esc(p.name)}
        </div>
        <div class="standing-meta">
          ${p.id === pid ? '<span class="chip-tag">you</span>' : ''}
          ${deltaRank > 0 ? `<span class="climb-pill">▲ ${deltaRank}</span>` : deltaRank < 0 ? `<span class="climb-pill down">▼ ${Math.abs(deltaRank)}</span>` : ''}
          ${used2x ? '<span class="badge badge-gold" style="padding:1px 6px;font-size:.7rem">⚡ 2×</span>' : ''}
          ${showFooled && p.fooled ? `<span class="chip-tag">🎭 ${p.fooled} fooled</span>` : ''}
        </div>
      </div>
    </div>
    <div class="standing-right">
      <span class="standing-score">${score.toLocaleString()}</span>
      ${gainVal > 0 ? `<span class="gain-pill pop">+${gainVal.toLocaleString()}</span>` : ''}
    </div>
  </div>`;
}

function leaderboard(players, gain, boosted) {
  const animate = Boolean(gain) && !reducedMotion();
  const nextList = ranked(players);
  const prevList = gain ? ranked(players, p => p.score - (gain[p.id] || 0)) : nextList;
  const prevRankMap = new Map(prevList.map(p => [p.id, p.rank]));
  const nextRankMap = new Map(nextList.map(p => [p.id, p.rank]));

  const initialList = animate ? prevList : nextList;
  const topScore = Math.max(1, ...(animate ? initialList.map(p => p.score - (gain[p.id] || 0)) : nextList.map(p => p.score)));
  const title = gain ? 'Standings' : 'Final standings';

  const rows = initialList.map(p => {
    const score = animate ? p.score - (gain[p.id] || 0) : p.score;
    const pct = Math.round((score / topScore) * 100);
    const delta = animate ? 0 : (gain ? prevRankMap.get(p.id) - nextRankMap.get(p.id) : 0);
    return standingRowHTML(p, p.rank, score, pct, delta, gain ? (gain[p.id] || 0) : 0, boosted, !gain);
  }).join('');

  return `<section class="card">
    <div class="card-header">
      <h2 id="board-title">${title}</h2>
      <span class="badge badge-gold">${players.length} players</span>
    </div>
    <div class="standings-list" id="standings-list" aria-labelledby="board-title">${rows}</div>
  </section>`;
}

function animateStandings(players, gain, boosted) {
  if (boardAnimCleanup) { boardAnimCleanup(); boardAnimCleanup = null; }
  if (!gain || reducedMotion()) return;
  const listEl = $('standings-list');
  if (!listEl) return;

  const nextList = ranked(players);
  const prevRankMap = new Map(ranked(players, p => p.score - (gain[p.id] || 0)).map(p => [p.id, p.rank]));
  const finalTop = Math.max(1, nextList[0]?.score || 0);
  const medals = { 1: '🥇', 2: '🥈', 3: '🥉' };

  let rafId = 0;
  const timers = [];

  // Phase 1: Count scores up and glide progress bars smoothly.
  const t1 = setTimeout(() => {
    const duration = 850;
    const start = performance.now();
    listEl.querySelectorAll('.standing-row').forEach(row => {
      const p = players.find(x => x.id === row.dataset.pid);
      if (!p) return;
      const fill = row.querySelector('.standing-fill');
      if (fill) fill.style.setProperty('--pct', `${Math.round((p.score / finalTop) * 100)}%`);
    });

    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      listEl.querySelectorAll('.standing-row').forEach(row => {
        const p = players.find(x => x.id === row.dataset.pid);
        if (!p) return;
        const g = gain[p.id] || 0;
        if (!g) return;
        const oldScore = p.score - g;
        const cur = Math.round(oldScore + g * eased);
        const scoreEl = row.querySelector('.standing-score');
        if (scoreEl) scoreEl.textContent = cur.toLocaleString();
      });
      if (t < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }, 180);
  timers.push(t1);

  // Phase 2: FLIP reorder rows so climbing/falling players slide smoothly.
  const t2 = setTimeout(() => {
    if (!listEl.isConnected) return;
    const rowById = new Map();
    const firstRects = new Map();
    listEl.querySelectorAll('.standing-row').forEach(row => {
      rowById.set(row.dataset.pid, row);
      firstRects.set(row.dataset.pid, row.getBoundingClientRect().top);
    });

    nextList.forEach(p => {
      const row = rowById.get(p.id);
      if (!row) return;
      const prevRank = prevRankMap.get(p.id);
      const delta = prevRank - p.rank;
      const medal = row.querySelector('.rank-medal');
      if (medal) {
        medal.className = `rank-medal ${p.rank <= 3 ? `r${p.rank}` : ''}`;
        medal.textContent = medals[p.rank] || p.rank;
      }
      const meta = row.querySelector('.standing-meta');
      if (meta) {
        const used2x = boosted && boosted[p.id];
        meta.innerHTML = `
          ${p.id === pid ? '<span class="chip-tag">you</span>' : ''}
          ${delta > 0 ? `<span class="climb-pill">▲ ${delta}</span>` : delta < 0 ? `<span class="climb-pill down">▼ ${Math.abs(delta)}</span>` : ''}
          ${used2x ? '<span class="badge badge-gold" style="padding:1px 6px;font-size:.7rem">⚡ 2×</span>' : ''}`;
      }
      row.classList.toggle('rising', delta > 0);
      listEl.appendChild(row);
    });

    const moved = [];
    nextList.forEach(p => {
      const row = rowById.get(p.id);
      if (!row) return;
      const firstTop = firstRects.get(p.id);
      const lastTop = row.getBoundingClientRect().top;
      const dy = firstTop - lastTop;
      if (Math.abs(dy) > 0.5) {
        row.style.transition = 'none';
        row.style.transform = `translateY(${dy}px)`;
        moved.push(row);
      }
    });

    if (moved.length) {
      void listEl.offsetHeight;
      moved.forEach(row => {
        row.style.transition = 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)';
        row.style.transform = 'translateY(0)';
      });
      const t3 = setTimeout(() => {
        moved.forEach(row => { row.classList.remove('rising'); row.style.transition = ''; row.style.transform = ''; });
      }, 600);
      timers.push(t3);
    }
  }, 1100);
  timers.push(t2);

  boardAnimCleanup = () => {
    timers.forEach(clearTimeout);
    if (rafId) cancelAnimationFrame(rafId);
  };
}

function renderVerdictDetails(x, s, truthBase, foolBase) {
  const authorPlayer = x.by ? s.players.find(p => p.name === x.by) : null;
  const fooledVoters = x.by ? x.voters.filter(v => v.name !== x.by) : [];
  const pts = x.truth ? truthBase : fooledVoters.length * foolBase;

  let bannerHTML = '';
  if (x.truth) {
    bannerHTML = `<div class="verdict-banner truth">
      <div class="verdict-author">✓ THE TRUTH</div>
      ${x.voters.length ? `<span class="verdict-pts">+${truthBase.toLocaleString()} each</span>` : ''}
    </div>`;
  } else {
    bannerHTML = `<div class="verdict-banner lie">
      <div class="verdict-author">
        ${authorPlayer ? `<span class="chip-dot" style="--c:${authorPlayer.color}"></span>` : ''}
        <span>🎭 Lied by ${esc(x.by || 'the house')}</span>
      </div>
      ${pts > 0 ? `<span class="verdict-pts">${esc(x.by)} +${pts.toLocaleString()}</span>` : '<span class="badge">0 fooled</span>'}
    </div>`;
  }

  let caughtHTML = '';
  if (x.voters.length) {
    const pills = x.voters.map(v => {
      const isSelf = !x.truth && v.name === x.by;
      const tag = x.truth
        ? '<span class="caught-tag smart">Nailed it</span>'
        : isSelf
          ? '<span class="caught-tag self">Own lie</span>'
          : '<span class="caught-tag fooled">Got caught!</span>';
      return `<span class="caught-pill" style="--c:${v.color}">
        <span class="chip-dot" style="--c:${v.color}"></span>
        <span>${esc(v.name)}</span>
        ${tag}
      </span>`;
    }).join('');

    caughtHTML = `<div class="caught-box">
      <span class="kicker">${x.truth ? 'Who spotted it' : 'Who got caught'}</span>
      <div class="caught-grid">${pills}</div>
    </div>`;
  } else {
    caughtHTML = `<p class="muted center">${x.truth ? 'Nobody spotted the truth!' : 'Nobody fell for this lie!'}</p>`;
  }

  return `${bannerHTML}${caughtHTML}`;
}

function updateHeaderControls(inRoom, roomCode) {
  $('lv').style.display = inRoom ? '' : 'none';
  const pill = $('room-pill');
  if (inRoom && roomCode) {
    pill.style.display = '';
    pill.textContent = `Room ${roomCode}`;
  } else {
    pill.style.display = 'none';
  }
}

function home(view) {
  document.body.classList.remove('stage');
  const inv = getInviteParam();
  view = view || (inv ? 'join' : 'start');
  state = null;
  lastKey = '';
  lastChipsHTML = '';
  pendingCat = null;
  catLockUntil = 0;
  useBoost = false;
  seenPlayers.clear();
  updateHeaderControls(false);
  $('prog').innerHTML = '';
  $('timer').style.display = 'none';
  $('tb').style.display = 'none';

  if (view === 'start') {
    main.innerHTML = `
      <section class="card hero">
        <img class="mascot" src="/big-fat-lie-icon.png" alt="Big Fat Lie mascot">
        <div class="hero-copy">
          <div><span class="badge badge-pink">Party bluffing game</span></div>
          <h1>Fool your friends with fake facts.</h1>
          <p class="muted">Invent a believable lie for a weird true question, spot the real answer, and use round buffs to take the lead.</p>
        </div>
      </section>
      <div class="steps-row">
        <div class="step-pill"><b>1. Bluff</b>Write a convincing fake answer</div>
        <div class="step-pill"><b>2. Spot</b>Pick the real truth (+500 pts)</div>
        <div class="step-pill"><b>3. Buff</b>Double points &amp; 1× ⚡ 2× Boost</div>
      </div>
      <div class="actions-grid">
        <button type="button" class="btn primary" data-a="host">Host a game</button>
        <button type="button" class="btn" data-a="join">Join with code</button>
      </div>`;
    return;
  }

  const isHost = view === 'host';
  const prefillName = esc(savedName());

  main.innerHTML = `
    <section class="card">
      <button type="button" class="link-btn" data-a="back">← Back to menu</button>
      <div>
        <h2>${isHost ? 'Host a new room' : 'Join a room'}</h2>
        <p class="muted">${isHost ? 'Create a room and share the invite link with friends.' : 'Enter your name and the 4-letter code (or paste an invite link).'}</p>
      </div>
      ${!isHost && inv ? `
        <div class="invite-banner">
          <span>Invited to room <b>${esc(inv)}</b></span>
          <button type="button" class="link-btn" data-a="clear-invite">Use another code</button>
        </div>` : ''}
      <div class="field">
        <label class="field-head" for="nm">
          <span>Your name</span>
          <span class="counter" id="nm-count">${prefillName.length}/14</span>
        </label>
        <input id="nm" maxlength="14" value="${prefillName}" placeholder="e.g. Alex" autocomplete="nickname" data-go="ok">
      </div>
      ${!isHost && !inv ? `
        <div class="field">
          <label class="field-head" for="cd"><span>Room code or invite link</span></label>
          <input id="cd" class="code-input" placeholder="ABCD or paste invite URL" autocomplete="off" data-go="ok">
        </div>` : ''}
      <p class="err" id="er"></p>
      <div class="actions-grid">
        <button type="button" class="btn" data-a="back">Back to menu</button>
        <button type="button" class="btn primary" id="ok" data-a="${isHost ? 'create' : 'enter'}">${isHost ? 'Create room' : 'Join game'}</button>
      </div>
    </section>`;

  const nm = $('nm');
  nm.addEventListener('input', () => {
    $('nm-count').textContent = `${nm.value.length}/14`;
  });
  const cd = $('cd');
  if (cd) {
    cd.addEventListener('input', () => {
      if (cd.value.includes('c=')) cd.value = extractCode(cd.value);
    });
  }
  (prefillName && cd ? cd : nm).focus();
}

function resetToMenu(message) {
  if (boardAnimCleanup) { boardAnimCleanup(); boardAnimCleanup = null; }
  clearInterval(pollTimer);
  sessionStorage.removeItem('pid');
  sessionStorage.removeItem('code');
  pid = null;
  code = null;
  A.stop();
  clearInviteParam();
  closeLeaveModal();
  home('start');
  if (message) toast(message);
}

function connect() {
  clearInterval(pollTimer);
  const poll = async () => {
    try {
      const r = await fetch(`/api/state?code=${encodeURIComponent(code)}&pid=${encodeURIComponent(pid)}`);
      if (r.status === 404) {
        resetToMenu('That game is no longer running.');
        return;
      }
      if (r.ok) onState(await r.json());
    } catch {}
  };
  window.pollNow = poll;
  poll();
  pollTimer = setInterval(poll, 1000);
}

function lockedInHTML(title, s) {
  const ready = s.players.filter(p => p.done).length;
  const total = s.isHijacked ? Math.max(1, s.players.length - 1) : s.players.length;
  return `<section class="card card-mint center">
    <span class="badge badge-green" style="margin:0 auto">✓ Ready</span>
    <h2>${title}</h2>
    <p class="muted" id="ready-count">Waiting on others (${ready}/${total} ready).</p>
  </section>`;
}

function updateLobbyThemeUI(catId) {
  if (!state || !state.themes) return;
  const isCustom = catId === 'custom' && state.custom;
  const cat = isCustom
    ? { n: `✨ ${state.custom.topic}`, d: 'Custom AI-generated questions.', left: state.custom.left, unseen: state.custom.left }
    : state.themes.find(c => c.id === catId);
  if (!cat) return;
  document.querySelectorAll('.cat').forEach(btn => {
    const on = btn.dataset.v === catId;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  const detail = $('theme-detail');
  if (detail) {
    detail.innerHTML = `
      <div>
        <strong>${esc(cat.n)}</strong>
        <p class="muted">${esc(cat.d)}</p>
      </div>
      <span class="badge badge-green">${cat.unseen ? `${cat.unseen} unseen` : cat.left ? `${cat.left} rotated` : 'Played'}</span>`;
  }
}

function syncHurryBanner(s) {
  $('tb').classList.toggle('hurry', Boolean(s.hurry));
  const banner = $('hurry-pill');
  if (!banner) return;
  const active = Boolean(s.hurry) && (s.phase === 'write' || s.phase === 'vote');
  banner.style.display = active ? 'inline-flex' : 'none';
}

function sceneKey(s) {
  return s.phase + s.i + (
    s.phase === 'lobby'
      ? s.cat + s.players.length + s.vip + (s.custom ? `:${s.custom.topic}:${s.custom.left}` : '')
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
    resetToMenu();
    return;
  }

  updateHeaderControls(true, s.code);
  $('prog').innerHTML = s.i >= 0 && s.phase !== 'final'
    ? Array.from({ length: s.n }, (_, j) => `<i class="${j < s.i ? 'f' : j === s.i ? 'c' : ''}"></i>`).join('')
    : '';

  syncChips(s);
  syncHurryBanner(s);

  const key = sceneKey(s);
  if (key !== lastKey) {
    lastKey = key;
    renderScene(s, me);
  } else if ((s.phase === 'write' || s.phase === 'vote') && (me.done || s.isAuthor)) {
    const act = $('act');
    if (act && !act.dataset.locked) {
      act.dataset.locked = '1';
      act.innerHTML = lockedInHTML(s.phase === 'write' ? 'Lie locked in!' : 'Vote locked in!', s);
    } else if (act && act.dataset.locked) {
      const readyEl = $('ready-count');
      if (readyEl) {
        const total = s.isHijacked ? Math.max(1, s.players.length - 1) : s.players.length;
        const ready = s.players.filter(p => p.done).length;
        const txt = s.isAuthor
          ? `Players getting fooled (${ready}/${total} ready).`
          : `Waiting on others (${ready}/${total} ready).`;
        if (readyEl.textContent !== txt) readyEl.textContent = txt;
      }
    }
  }
}

function renderScene(s, me) {
  if (boardAnimCleanup) { boardAnimCleanup(); boardAnimCleanup = null; }
  const vip = s.vip === pid;
  const q = qt(s.q || '');
  document.body.classList.toggle('stage', s.phase === 'reveal' || s.phase === 'final' || (s.phase === 'hijack' && !s.isAuthor));

  const buffBanner = s.buff
    ? `<div class="buff-strip">
        <span class="buff-strip-icon" aria-hidden="true">${s.buff.icon}</span>
        <div><b>${esc(s.buff.name)}:</b> ${esc(s.buff.desc)}</div>
      </div>`
    : '';

  const head = `<section class="card question-card">
    <div class="card-header">
      <span class="kicker">Question ${s.i + 1} of ${s.n}</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${s.isHijacked ? '<span class="badge badge-pink">📡 Hijacked Finale</span>' : ''}
        ${s.m > 1 ? '<span class="badge badge-gold">2× Double points</span>' : ''}
      </div>
    </div>
    <h2 class="question-text">${q}</h2>
    ${buffBanner}
  </section>`;

  if (s.phase === 'lobby') {
    const isCustom = s.cat === 'custom' && s.custom;
    const cat = isCustom
      ? { n: `✨ ${s.custom.topic}`, d: 'Custom AI-generated questions.', left: s.custom.left, unseen: s.custom.left }
      : s.themes.find(c => c.id === s.cat);
    const host = s.players.find(p => p.id === s.vip);
    const link = inviteUrl(s.code);
    const prevTopic = $('ai-topic') ? $('ai-topic').value : (s.custom?.topic || '');

    main.innerHTML = `
      <section class="card card-sky">
        <div class="card-header">
          <div>
            <span class="kicker">Invite friends</span>
            <h2>Share the room</h2>
          </div>
          <span class="badge badge-blue">${s.players.length} / 8 players</span>
        </div>
        <div class="invite-code-row">
          <div class="code-tiles" data-a="copy-code" title="Tap to copy room code">
            ${[...s.code].map(c => `<i>${c}</i>`).join('')}
          </div>
          <p class="muted" style="flex:1;min-width:150px">Tap code <b>${s.code}</b> or send the invite link below.</p>
        </div>
        <div class="invite-url-box">
          <input id="inv-url" readonly value="${link}" data-sel aria-label="Invite link">
        </div>
        <div class="actions-grid">
          <button type="button" class="btn gold" id="copy-link-btn" data-a="copy">Copy invite link</button>
          ${navigator.share ? '<button type="button" class="btn" data-a="share">Share invite</button>' : '<button type="button" class="btn" data-a="copy-code">Copy code</button>'}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <span class="kicker">Players</span>
            <h2>Who’s in</h2>
          </div>
        </div>
        <div class="chips" id="chips">${renderChips(s)}</div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <span class="kicker">Theme</span>
            <h2>${vip ? 'Pick a theme' : 'Chosen theme'}</h2>
          </div>
          <span class="badge badge-pink">${s.themes.length} themes</span>
        </div>
        ${vip
          ? `<div class="theme-grid">
              ${s.themes.map(c => `
                <button type="button" class="btn cat${c.id === s.cat ? ' on' : ''}" data-a="cat" data-v="${c.id}" aria-pressed="${c.id === s.cat}" ${c.left ? '' : 'disabled'}>
                  <span class="cat-name">${esc(c.n)}</span>
                  <span class="cat-count">${c.unseen ? c.unseen : (c.left ? '↻' : 0)}</span>
                </button>`).join('')}
              ${s.custom && s.custom.left ? `
                <button type="button" class="btn cat${s.cat === 'custom' ? ' on' : ''}" data-a="cat" data-v="custom" aria-pressed="${s.cat === 'custom'}">
                  <span class="cat-name">✨ ${esc(s.custom.topic)}</span>
                  <span class="cat-count">${s.custom.left}</span>
                </button>` : ''}
            </div>
            <div class="ai-box">
              <div class="card-header">
                <span class="kicker">✨ Custom AI Theme (Gemini)</span>
                ${!s.aiEnabled ? '<span class="badge">Needs GEMINI_API_KEY</span>' : ''}
              </div>
              <div class="ai-row">
                <input id="ai-topic" maxlength="60" value="${esc(prevTopic)}" placeholder="e.g. 90s Cartoons, Anime, Office Chaos…" autocomplete="off" data-go="ai-go">
                <button type="button" class="btn pink" id="ai-go" data-a="customcat">${s.custom ? 'Regenerate' : 'Generate'}</button>
              </div>
              <p class="err" id="ai-er" style="min-height:0"></p>
            </div>`
          : ''}
        <div class="theme-detail" id="theme-detail">
          <div>
            <strong>${esc(cat.n)}</strong>
            <p class="muted">${esc(cat.d)}</p>
          </div>
          <span class="badge badge-green">${cat.unseen ? `${cat.unseen} unseen` : cat.left ? `${cat.left} rotated` : 'Played'}</span>
        </div>
        ${!vip ? `<p class="muted">${esc(host.name)} chooses the theme.</p>` : ''}
      </section>

      ${vip
        ? `<button type="button" class="btn primary" data-a="start" ${s.players.length < 2 ? 'disabled' : ''}>Start game (6 questions)</button>
           ${s.players.length < 2 ? '<p class="muted center">Waiting for at least 1 more player to join…</p>' : ''}`
        : `<p class="muted center">Waiting for <b>${esc(host.name)}</b> to start the game…</p>`}
      <button type="button" class="btn ghost" data-a="ask-leave">← Back to menu</button>`;
    lastChipsHTML = $('chips')?.innerHTML || '';
    return;
  }

  if (s.phase === 'hijack') {
    A.ding();
    if (s.isAuthor) {
      main.innerHTML = `
        <section class="card secret-card">
          <div class="card-header">
            <span class="badge badge-green">🤫 Shhh! Secret mission</span>
            <span class="badge badge-gold">Finale Round</span>
          </div>
          <h2>You’ve been selected!</h2>
          <p class="muted">Keep quiet—write your own Finale question and true answer. Everyone else thinks the broadcast was hijacked!</p>
          <div class="field">
            <label class="field-head" for="fp">
              <span>Your question (just type <b>_</b> for the blank)</span>
              <span class="counter" id="fp-count">0/130</span>
            </label>
            <input id="fp" maxlength="130" placeholder="e.g. The weirdest thing in my fridge is _." autocomplete="off">
            <button type="button" class="blank-chip-btn" data-a="insert-blank">+ Insert _ blank</button>
            <div class="blank-preview" id="fp-prev" hidden></div>
          </div>
          <div class="field">
            <label class="field-head" for="fa">
              <span>The true answer</span>
              <span class="counter" id="fa-count">0/40</span>
            </label>
            <input id="fa" maxlength="40" placeholder="e.g. Pickled mango" autocomplete="off" data-go="fgo">
          </div>
          <p class="muted"><b>Scoring tip:</b> Earn <b>+750 pts</b> if at least 1 player guesses right AND 1 gets fooled (or +300 if everyone gets it)!</p>
          <p class="err" id="er"></p>
          <button type="button" class="btn primary" id="fgo" data-a="finale">Launch Finale Question</button>
        </section>`;
      const fp = $('fp');
      const fa = $('fa');
      const fpPrev = $('fp-prev');
      fp.addEventListener('input', () => {
        $('fp-count').textContent = `${fp.value.length}/130`;
        if (/_/.test(fp.value)) {
          fpPrev.hidden = false;
          fpPrev.textContent = `Preview: ${fp.value.trim().replace(/_+/, '_____')}`;
        } else {
          fpPrev.hidden = true;
        }
      });
      fa.addEventListener('input', () => { $('fa-count').textContent = `${fa.value.length}/40`; });
      fp.focus();
    } else {
      main.innerHTML = `
        <section class="card hijack-alert">
          <span class="badge badge-red">🚨 BROADCAST INTERRUPTED</span>
          <div class="radar-bars" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
          <h2>Someone hijacked the Finale!</h2>
          <p>A mystery rogue player in this room just locked the host out of the control booth and is writing the final question right now…</p>
          <p class="stage-note">Stay sharp. Trust nobody. Incoming in seconds!</p>
        </section>`;
    }
    return;
  }

  if (s.phase === 'write') {
    if (!s.isHijacked) rememberPrompt(s.q);
    useBoost = false;
    A.ding();
    const total = s.isHijacked ? Math.max(1, s.players.length - 1) : s.players.length;
    const ready = s.players.filter(p => p.done).length;
    main.innerHTML = `
      <span class="hurry-pill" id="hurry-pill" style="display:${s.hurry ? 'inline-flex' : 'none'}">⚡ Hurry! Last player</span>
      ${head}
      <div id="act" ${me.done || s.isAuthor ? 'data-locked="1"' : ''}>
        ${s.isAuthor
          ? `<section class="card card-gold center">
              <span class="badge badge-green" style="margin:0 auto">🤫 Your Finale is live!</span>
              <h2>Watch them sweat</h2>
              <p class="muted" id="ready-count">Players getting fooled (${ready}/${total} ready).</p>
            </section>`
          : me.done
            ? lockedInHTML('Lie locked in!', s)
            : `<section class="card">
                <div class="field">
                  <label class="field-head" for="li">
                    <span>Write a lie that fits the blank</span>
                    <span class="counter" id="li-count">0/40</span>
                  </label>
                  <input id="li" maxlength="40" placeholder="Make it believable…" autocomplete="off" data-go="sb">
                </div>
                <p class="err" id="er"></p>
                <button type="button" class="btn primary" id="sb" data-a="lie">Submit lie</button>
              </section>`}
      </div>
      <section class="card card-gold">
        <span class="kicker">Players</span>
        <div class="chips" id="chips">${renderChips(s)}</div>
      </section>`;
    lastChipsHTML = $('chips')?.innerHTML || '';

    if (!me.done && !s.isAuthor) {
      const li = $('li');
      li.addEventListener('input', () => {
        $('li-count').textContent = `${li.value.length}/40`;
      });
      li.focus();
    }
    return;
  }

  if (s.phase === 'vote') {
    useBoost = false;
    A.ding();
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const total = s.isHijacked ? Math.max(1, s.players.length - 1) : s.players.length;
    const ready = s.players.filter(p => p.done).length;
    main.innerHTML = `
      <span class="hurry-pill" id="hurry-pill" style="display:${s.hurry ? 'inline-flex' : 'none'}">⚡ Hurry! Last voter</span>
      ${head}
      <div id="act" ${me.done || s.isAuthor ? 'data-locked="1"' : ''}>
        ${s.isAuthor
          ? `<section class="card card-gold center">
              <span class="badge badge-green" style="margin:0 auto">🤫 You wrote this!</span>
              <h2>They’re voting now…</h2>
              <p class="muted" id="ready-count">Players getting fooled (${ready}/${total} ready).</p>
            </section>`
          : me.done
            ? lockedInHTML('Vote locked in!', s)
            : `<section class="card">
                <div class="card-header">
                  <span class="kicker">One of these is true</span>
                  ${s.boostLeft > 0 ? '<span class="badge badge-gold">⚡ 1× 2× Boost ready</span>' : ''}
                </div>
                ${s.boostLeft > 0 ? `
                  <button type="button" class="boost-toggle" id="boost-btn" data-a="toggle-boost" aria-pressed="false">
                    <span>⚡ Use 2× Boost this round</span>
                    <span class="badge">OFF</span>
                  </button>` : ''}
                <div class="options-list">
                  ${s.opts.map((o, idx) => `
                    <button type="button" class="btn opt" data-a="vote" data-v="${o.id}">
                      <span class="opt-letter">${letters[idx] || idx + 1}</span>
                      <span>${esc(o.text)}</span>
                    </button>`).join('')}
                </div>
              </section>`}
      </div>
      <section class="card card-gold">
        <span class="kicker">Players</span>
        <div class="chips" id="chips">${renderChips(s)}</div>
      </section>`;
    lastChipsHTML = $('chips')?.innerHTML || '';
    return;
  }

  if (s.phase === 'reveal') {
    const R = s.rev;
    if (R.gain) {
      main.innerHTML = `
        <div class="center">
          <span class="kicker stage-kicker">Round ${s.i + 1} of ${s.n} · Results</span>
          ${R.finaleAuthor ? `<div style="margin-top:6px"><span class="badge badge-pink">📡 Hijacked Finale by ${esc(R.finaleAuthor)}${R.authorBonus ? ` (+${R.authorBonus} bonus)` : ''}</span></div>` : ''}
        </div>
        ${leaderboard(s.players, R.gain, R.boosted)}
        ${vip
          ? `<button type="button" class="btn gold" data-a="next">${s.i + 1 === s.n ? 'See final standings' : 'Next question'}</button>`
          : '<p class="stage-note center">Next question coming right up…</p>'}`;
      if (R.gain[pid]) A.win();
      animateStandings(s.players, R.gain, R.boosted);
      window.scrollTo(0, 0);
      return;
    }

    if (!R.picks || $('picks')?.dataset.answer !== String(R.index)) {
      const stepDots = Array.from({ length: R.count }, (_, idx) =>
        `<span class="reveal-step ${idx < R.index ? 'done' : idx === R.index ? 'now' : ''}"></span>`
      ).join('');

      main.innerHTML = `
        <div class="reveal-steps" id="rev-steps" aria-label="Answer ${R.index + 1} of ${R.count}">${stepDots}</div>
        ${head}
        <section class="card answer-card" aria-live="polite">
          <div class="answer-face">
            <span class="kicker">Answer ${R.index + 1} of ${R.count}</span>
            <h2>${esc(R.text)}</h2>
          </div>
          <div id="picks" data-answer="${R.index}">
            <div class="suspense-bar">Revealing who picked this…</div>
          </div>
        </section>
        <div id="rest-lies"></div>`;
    }

    if (R.picks) {
      const x = R.picks;
      const card = document.querySelector('.answer-card');
      if (card) {
        card.classList.toggle('wrong', !x.truth);
        card.classList.toggle('right', !!x.truth);
      }

      $('picks').innerHTML = `<div class="picks">${renderVerdictDetails(x, s, R.truthBase || 500 * s.m, R.foolBase || 250 * s.m)}</div>`;

      if (R.rest && R.rest.length) {
        const steps = $('rev-steps');
        if (steps) {
          steps.innerHTML = Array.from({ length: R.count }, () => '<span class="reveal-step done"></span>').join('');
        }
        const restEl = $('rest-lies');
        if (restEl) {
          restEl.innerHTML = `
            <div class="rest-lies-wrap">
              <span class="kicker stage-kicker center">Remaining lies revealed</span>
              ${R.rest.map(item => `
                <div class="rest-lie-card">
                  <div class="rest-lie-text">“${esc(item.text)}”</div>
                  ${renderVerdictDetails(item, s, R.truthBase || 500 * s.m, R.foolBase || 250 * s.m)}
                </div>`).join('')}
            </div>`;
        }
      }

      x.truth ? A.truth() : A.stamp();
    } else {
      A.pop();
    }
    return;
  }

  if (s.phase === 'final') {
    const p = ranked(s.players);
    const winners = p.filter(x => x.rank === 1);
    const mostFooled = Math.max(...p.map(x => x.fooled));
    const bluffers = p.filter(x => x.fooled === mostFooled);
    const names = list => esc(list.map(x => x.name).join(' & '));
    const fresh = s.themes.find(t => t.id === 'mix').left;

    A.stop();
    A.fan();
    confetti();

    main.innerHTML = `
      <section class="card champion">
        <span class="trophy" aria-hidden="true">🏆</span>
        <div>
          <span class="kicker">${winners.length === 1 ? 'Game champion' : 'Joint champions'}</span>
          <h1>${names(winners)}</h1>
          <p><b>${winners[0].score.toLocaleString()} points</b>${winners.length > 1 ? ' each · Tied for first' : ''}</p>
        </div>
      </section>
      ${leaderboard(s.players)}
      ${mostFooled ? `
        <section class="card award">
          <span class="kicker">Best bluff${bluffers.length > 1 ? ' · Tie' : ''}</span>
          <h2>🎭 ${names(bluffers)}</h2>
          <p class="muted">Fooled other players <b>${mostFooled}</b> ${mostFooled === 1 ? 'time' : 'times'}${bluffers.length > 1 ? ' each' : ''}.</p>
        </section>` : ''}
      ${!fresh ? '<p class="stage-note center">You’ve played every question in this room.</p>' : ''}
      ${fresh && !vip ? '<p class="stage-note center">Waiting for the host to start another game, or return to the menu.</p>' : ''}
      <div class="actions-grid">
        <button type="button" class="btn ghost" data-a="ask-leave">Back to menu</button>
        ${fresh && vip ? '<button type="button" class="btn gold" data-a="rematch">Play again (lobby)</button>' : ''}
      </div>`;
    window.scrollTo(0, 0);
  }
}

function openLeaveModal() {
  const desc = $('modal-desc');
  if (state && state.players.length <= 1) {
    desc.textContent = 'You are the last player in this room. Leaving will close it and return you to the menu.';
  } else if (state && state.vip === pid) {
    desc.textContent = 'Host controls will pass to another player, and you will return to the main menu.';
  } else {
    desc.textContent = 'You will leave this room and return to the main menu.';
  }
  modalBackdrop.hidden = false;
}

function closeLeaveModal() {
  modalBackdrop.hidden = true;
}

async function login(action, btn) {
  if (busy) return;
  const name = $('nm').value.trim();
  const roomCode = $('cd') ? extractCode($('cd').value) : getInviteParam();
  saveName(name);
  busy = true;
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = action === 'host' ? 'Creating…' : 'Joining…';

  const r = await api(action, { name, code: roomCode, seen: getSeenPrompts() });
  busy = false;
  if (r.err) {
    btn.disabled = false;
    btn.textContent = label;
    return showErr(r.err);
  }

  pid = sessionStorage.pid = r.pid;
  code = sessionStorage.code = r.code;
  clearInviteParam();
  A.pop();
  if (action === 'host') A.music();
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
  const target = e.target;
  if (target.matches('[data-sel]')) return target.select();
  const btn = target.closest('[data-a]');
  if (!btn || btn.disabled) return;

  A.unlock();
  const a = btn.dataset.a;
  const v = btn.dataset.v;

  if (a === 'mute') { A.toggle(); syncMuteBtn(); }
  else if (a === 'host' || a === 'join') home(a);
  else if (a === 'back') { clearInviteParam(); home('start'); }
  else if (a === 'clear-invite') { clearInviteParam(); home('join'); }
  else if (a === 'create') login('host', btn);
  else if (a === 'enter') login('join', btn);
  else if (a === 'cat') {
    if (state && state.cat !== v) {
      pendingCat = v;
      catLockUntil = Date.now() + 2500;
      state.cat = v;
      lastKey = sceneKey(state);
      updateLobbyThemeUI(v);
      A.pop();
      api('setcat', { code, pid, cat: v });
    }
  }
  else if (a === 'customcat') {
    if (busy) return;
    const topic = ($('ai-topic')?.value || '').trim();
    const aiErr = $('ai-er');
    if (aiErr) aiErr.textContent = '';
    if (!topic) {
      if (aiErr) aiErr.textContent = 'Enter a custom theme first.';
      $('ai-topic')?.focus();
      return;
    }
    busy = true;
    const oldLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Generating…';
    const r = await api('customcat', { code, pid, topic });
    busy = false;
    if (btn.isConnected) {
      btn.disabled = false;
      btn.textContent = oldLabel;
    }
    if (r.err) {
      if ($('ai-er')) $('ai-er').textContent = r.err;
      else toast(r.err);
      return;
    }
    A.ding();
    toast(`Generated ${r.count} questions for “${r.topic}”!`);
  }
  else if (a === 'toggle-boost') {
    useBoost = !useBoost;
    btn.classList.toggle('active', useBoost);
    btn.setAttribute('aria-pressed', String(useBoost));
    btn.querySelector('.badge').textContent = useBoost ? '2× ON' : 'OFF';
    A.pop();
  }
  else if (a === 'copy' || a === 'copy-header') {
    const ok = await copyText(inviteUrl(code));
    toast(ok ? 'Invite link copied!' : 'Tap the link box to copy');
    if (ok && a === 'copy') {
      const old = btn.textContent;
      btn.textContent = '✓ Link copied!';
      setTimeout(() => { if (btn.isConnected) btn.textContent = old; }, 1800);
    }
  }
  else if (a === 'copy-code') {
    const ok = await copyText(code);
    toast(ok ? `Room code ${code} copied!` : `Room code: ${code}`);
  }
  else if (a === 'share') {
    navigator.share({ title: 'Big Fat Lie', text: `Join my Big Fat Lie room (${code})`, url: inviteUrl(code) }).catch(() => {});
  }
  else if (a === 'start') {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    A.ding();
    const r = await api('start', { code, pid });
    busy = false;
    if (r.err) { btn.disabled = false; showErr(r.err); }
  }
  else if (a === 'next' || a === 'rematch') {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    const r = await api(a, { code, pid });
    busy = false;
    if (r.err) { btn.disabled = false; showErr(r.err); }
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
    const r = await api('finale', { code, pid, prompt: $('fp')?.value, answer: $('fa')?.value });
    busy = false;
    if (r.err) { btn.disabled = false; return showErr(r.err); }
    A.ding();
  }
  else if (a === 'lie') {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    const r = await api('lie', { code, pid, text: $('li').value });
    busy = false;
    if (r.err) { btn.disabled = false; return showErr(r.err); }
    A.pop();
  }
  else if (a === 'vote') {
    if (busy) return;
    busy = true;
    document.querySelectorAll('.opt').forEach(x => {
      x.disabled = true;
      if (x === btn) x.classList.add('me');
    });
    const boostBtn = $('boost-btn');
    if (boostBtn) boostBtn.disabled = true;
    const r = await api('vote', { code, pid, opt: +v, boost: useBoost });
    busy = false;
    if (r.err) {
      document.querySelectorAll('.opt').forEach(x => { x.disabled = false; x.classList.remove('me'); });
      if (boostBtn) boostBtn.disabled = false;
      return showErr(r.err);
    }
    A.ding();
    vib(40);
  }
  else if (a === 'ask-leave') openLeaveModal();
  else if (a === 'cancel-leave') closeLeaveModal();
  else if (a === 'confirm-leave') {
    btn.disabled = true;
    await api('leave', { code, pid });
    btn.disabled = false;
    resetToMenu('Returned to menu.');
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !modalBackdrop.hidden) {
    closeLeaveModal();
    return;
  }
  const go = e.target.dataset && e.target.dataset.go;
  if (go && e.key === 'Enter') $(go)?.click();
});

setInterval(() => {
  const t = $('timer');
  const tb = $('tb');
  if (!state || !/hijack|write|vote/.test(state.phase) || !state.end) {
    t.style.display = 'none';
    tb.style.display = 'none';
    return;
  }
  const ms = Math.max(0, state.end - (Date.now() + clockOffset));
  const sec = Math.ceil(ms / 1000);
  const maxMs = state.phase === 'write' ? 60000 : state.phase === 'hijack' ? 45000 : 35000;
  t.style.display = 'inline-grid';
  tb.style.display = 'block';
  t.textContent = `${sec}s`;
  t.classList.toggle('hot', sec <= 10);
  tb.firstChild.style.width = `${(ms / maxMs) * 100}%`;
  if (sec <= 5 && sec > 0 && sec !== lastTickSec) A.tick();
  lastTickSec = sec;
}, 200);

const initialInvite = getInviteParam();
if (pid && code && (!initialInvite || initialInvite === code)) connect();
else home();
