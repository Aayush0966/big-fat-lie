// Room storage for Big Fat Lie on Vercel using Upstash Redis REST API.
// Connect an Upstash Redis database to the Vercel project (Storage tab) to
// provide UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN (or KV_REST_API_*).

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const ROOM_TTL_SECONDS = 60 * 60 * 3; // rooms live for 3 hours, refreshed on save

async function redis(...command) {
  if (!REDIS_URL || !REDIS_TOKEN) {
    throw new Error('Missing Redis credentials (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN).');
  }
  const res = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  if (!res.ok) throw new Error(`Redis ${command[0]} failed: HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(`Redis ${command[0]} failed: ${data.error}`);
  return data.result;
}

const store = {
  async getRoom(code) {
    const raw = await redis('GET', `bfl:room:${code}`);
    return raw ? JSON.parse(raw) : null;
  },
  async createRoom(room) {
    const result = await redis('SET', `bfl:room:${room.code}`, JSON.stringify(room), 'NX', 'EX', String(ROOM_TTL_SECONDS));
    return result === 'OK';
  },
  async saveRoom(room) {
    await redis('SET', `bfl:room:${room.code}`, JSON.stringify(room), 'EX', String(ROOM_TTL_SECONDS));
  },
  async deleteRoom(code) {
    await redis('DEL', `bfl:room:${code}`);
  },
  // Serialize actions per room across serverless instances.
  async withLock(code, fn) {
    const key = `bfl:lock:${code}`;
    const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
    let acquired = false;
    for (let i = 0; i < 30 && !acquired; i++) {
      acquired = (await redis('SET', key, token, 'NX', 'PX', '4000')) === 'OK';
      if (!acquired) await new Promise(r => setTimeout(r, 100));
    }
    if (!acquired) throw new Error('Room is busy, try again.');
    try {
      return await fn();
    } finally {
      try {
        await redis('EVAL', `if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end`, '1', key, token);
      } catch {
        await redis('DEL', key).catch(() => {});
      }
    }
  },
};

module.exports = { store };
