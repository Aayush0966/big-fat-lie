// Shared Vercel serverless handler behind every /api/<action>.js function.

const { store } = require('./store');
const { actions, tick, view, findPlayer, findHost } = require('./game');
const { generateQuestions, AiError } = require('./ai');
const { RateLimiter, clientIp } = require('./rate-limit');

// Custom themes spend the shared Gemini quota, so each network gets a few a minute.
const themeLimiter = new RateLimiter({ max: 6, windowMs: 60_000 });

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
      const credentials = { pid: url.searchParams.get('pid'), key: req.headers['x-player-key'] };
      if (!code) return res.status(400).json({ err: 'Room not found. Check the code.' });
      const snapshot = await store.getRoom(code);
      if (!snapshot) return res.status(404).json({ err: 'Room not found. Check the code.' });
      // Most polls only need GET. A due phase may write, so reacquire the room
      // under its lock and recheck the deadline before applying the tick.
      if (!snapshot.end || now < snapshot.end) {
        return res.status(200).json(view(snapshot, findPlayer(snapshot, credentials), now));
      }
      const out = await store.withLock(code, async lease => {
        const room = await store.getRoom(code);
        if (!room) return null;
        const before = JSON.stringify(room);
        tick(room, now);
        if (JSON.stringify(room) !== before) await lease.saveRoom(room);
        return view(room, findPlayer(room, credentials), now);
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
      const room = await store.getRoom(code);
      if (!room) return res.status(404).json({ err: 'Room not found. Check the code.' });
      if (room.phase !== 'lobby' || !findHost(room, b)) {
        return res.status(200).json({ err: 'Only the host can set a custom theme in the lobby.' });
      }
      if (!themeLimiter.allow(clientIp(req), now)) {
        return res.status(200).json({ err: 'That’s a lot of themes. Try again in a minute.' });
      }
      const exclude = [...room.used, ...Object.keys(room.seen || {})];

      let generated;
      try {
        generated = await generateQuestions(topic, exclude);
      } catch (e) {
        console.error('[customcat]', e.message);
        const err = e instanceof AiError ? e.message : 'Could not make questions right now. Try again.';
        return res.status(200).json({ err });
      }

      const saved = await store.withLock(code, async lease => {
        const room = await store.getRoom(code);
        if (!room) return null;
        if (room.phase !== 'lobby' || !findHost(room, b)) return { err: 'Game already started.' };
        room.custom = { topic, questions: generated };
        room.cat = 'custom';
        await lease.saveRoom(room);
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
      const out = await store.withLock(code, async lease => {
        const room = await store.getRoom(code);
        if (!room) return null;
        const before = JSON.stringify(room);
        tick(room, now);
        const r = await actions[action](b, { room, store, now });
        if (r.deleted) await lease.deleteRoom();
        else if (r.dirty || JSON.stringify(room) !== before) await lease.saveRoom(room);
        return r;
      });
      if (!out) return res.status(404).json({ err: 'Room not found. Check the code.' });
      if (out.err) return res.status(200).json({ err: out.err });
      return res.status(200).json(out.body || { ok: 1 });
    }

    return res.status(404).json({ err: 'Not found.' });
  } catch (e) {
    console.error(`[${action}]`, e);
    return res.status(500).json({ err: 'Server error. Try again.' });
  }
};
