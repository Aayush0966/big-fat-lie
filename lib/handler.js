// Shared handler behind every /api/* function file (api/host.js, api/state.js,
// ...). Each function file pins its own action, so routing never depends on
// rewrites or query parameters surviving the Vercel router — the previous
// vercel.json rewrite version lost the action and 404'd every call.

const { store } = require('./store');
const { actions, tick, view } = require('../lib/game');

const KNOWN = new Set([...Object.keys(actions), 'state']);

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body || '{}'); } catch { return {}; } }
  let data = '';
  for await (const chunk of req) data += chunk;
  try { return JSON.parse(data || '{}'); } catch { return {}; }
}

function resolveAction(req, url, fixed) {
  if (fixed) return fixed;
  const fromQuery = (req.query && req.query.action) || url.searchParams.get('action');
  if (KNOWN.has(fromQuery)) return fromQuery;
  const seg = url.pathname.split('/').filter(Boolean);
  for (let i = seg.length - 1; i >= 0; i--) if (KNOWN.has(seg[i])) return seg[i];
  return null;
}

module.exports = fixed => async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const action = resolveAction(req, url, fixed);
    const now = Date.now();

    if (req.method === 'GET' && action === 'state') {
      const code = String(url.searchParams.get('code') || (req.query && req.query.code) || '').toUpperCase();
      const pid = url.searchParams.get('pid') || (req.query && req.query.pid) || undefined;
      if (!code) return res.status(400).json({ err: 'Room not found. Check the code.' });
      const out = await store.withLock(code, async () => {
        const room = await store.getRoom(code);
        if (!room) return null;
        const before = JSON.stringify(room);
        tick(room, now);
        if (JSON.stringify(room) !== before) await store.saveRoom(room);
        return view(room, pid, now);
      });
      if (!out) return res.status(404).json({ err: 'Room not found. Check the code.' });
      return res.status(200).json(out);
    }

    if (req.method === 'POST' && action && actions[action]) {
      const b = await readBody(req);
      if (action === 'host') {
        const r = await actions.host(b, { store });
        return res.status(r.status || 200).json(r.body);
      }
      const code = String(b.code || '').toUpperCase();
      if (!code) return res.status(404).json({ err: 'Room not found. Check the code.' });
      const out = await store.withLock(code, async () => {
        const room = await store.getRoom(code);
        if (!room) return null;
        const before = JSON.stringify(room);
        tick(room, now);
        const r = await actions[action](b, { room, store, now });
        if (r.deleted) await store.deleteRoom(code);
        else if (r.dirty || JSON.stringify(room) !== before) await store.saveRoom(room);
        return r;
      });
      if (!out) return res.status(404).json({ err: 'Room not found. Check the code.' });
      if (out.err) return res.status(200).json({ err: out.err });
      return res.status(200).json(out.body || { ok: 1 });
    }

    return res.status(404).json({ err: 'Not found.' });
  } catch (e) {
    return res.status(500).json({ err: 'Server error. Try again.' });
  }
};
