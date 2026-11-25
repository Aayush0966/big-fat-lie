// Shared Vercel serverless handler behind every /api/<action>.js function.

const { store } = require('./store');
const { actions, tick, view } = require('./game');
const { generateQuestions } = require('./ai');

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body || '{}'); } catch { return {}; } }
  let data = '';
  for await (const chunk of req) data += chunk;
  try { return JSON.parse(data || '{}'); } catch { return {}; }
}

module.exports = action => async (req, res) => {
  try {
    const now = Date.now();

    if (req.method === 'GET' && action === 'state') {
      const url = new URL(req.url, 'http://x');
      const code = String(url.searchParams.get('code') || req.query?.code || '').toUpperCase();
      const pid = url.searchParams.get('pid') || req.query?.pid || undefined;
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

    if (req.method === 'POST' && action === 'customcat') {
      const b = await readBody(req);
      const code = String(b.code || '').toUpperCase();
      const topic = String(b.topic || '').trim().slice(0, 60);
      if (!code) return res.status(404).json({ err: 'Room not found. Check the code.' });
      if (!topic) return res.status(200).json({ err: 'Enter a custom theme first.' });

      // Read room metadata without holding the Redis lock during the Gemini call.
      const prep = await store.withLock(code, async () => {
        const room = await store.getRoom(code);
        if (!room) return { missing: true };
        if (room.phase !== 'lobby' || room.vip !== b.pid) return { denied: true };
        return { exclude: [...room.used, ...Object.keys(room.seen || {})] };
      });
      if (prep.missing) return res.status(404).json({ err: 'Room not found. Check the code.' });
      if (prep.denied) return res.status(200).json({ err: 'Only the host can set a custom theme in the lobby.' });

      let generated;
      try {
        generated = await generateQuestions(topic, prep.exclude);
      } catch (e) {
        return res.status(200).json({ err: e.message || 'Could not generate questions.' });
      }

      const saved = await store.withLock(code, async () => {
        const room = await store.getRoom(code);
        if (!room) return null;
        if (room.phase !== 'lobby' || room.vip !== b.pid) return { err: 'Game already started.' };
        room.custom = { topic, questions: generated };
        room.cat = 'custom';
        await store.saveRoom(room);
        return { ok: 1, topic, count: generated.length };
      });
      if (!saved) return res.status(404).json({ err: 'Room not found. Check the code.' });
      return res.status(200).json(saved);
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
        if (r.deleted) await store.deleteRoom(code);
        else if (r.dirty || JSON.stringify(room) !== before) await store.saveRoom(room);
        return r;
      });
      if (!out) return res.status(404).json({ err: 'Room not found. Check the code.' });
      if (out.err) return res.status(200).json({ err: out.err });
      return res.status(200).json(out.body || { ok: 1 });
    }

    return res.status(404).json({ err: 'Not found.' });
  } catch {
    return res.status(500).json({ err: 'Server error. Try again.' });
  }
};
