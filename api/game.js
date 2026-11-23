// Single Vercel Function behind every /api/* route (see vercel.json rewrites).
// GET  /api/state?code=XXXX&pid=...  -> current room view (replaces SSE /events)
// POST /api/host|join|start|setcat|lie|vote|next|rematch  -> game actions

const { store } = require('../lib/store');
const { actions, tick, view } = require('../lib/game');

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body || '{}'); } catch { return {}; } }
  let data = '';
  for await (const chunk of req) data += chunk;
  try { return JSON.parse(data || '{}'); } catch { return {}; }
}

module.exports = async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const action = url.searchParams.get('action') || url.pathname.split('/').filter(Boolean).pop();
    const now = Date.now();

    if (req.method === 'GET' && action === 'state') {
      const code = String(url.searchParams.get('code') || '').toUpperCase();
      const pid = url.searchParams.get('pid') || undefined;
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

    if (req.method === 'POST' && actions[action]) {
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
        if (r.dirty || JSON.stringify(room) !== before) await store.saveRoom(room);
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
