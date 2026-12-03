// Room storage for Big Fat Lie on Vercel using Upstash Redis REST API.
// Connect an Upstash Redis database to the Vercel project (Storage tab) to
// provide UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN (or KV_REST_API_*).

const { randomUUID } = require('node:crypto');

const redisCredentials = [
  [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
  [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
].map(pair => pair.map(value => value?.trim())).find(([url, token]) => url && token);
const ROOM_TTL_SECONDS = 60 * 60 * 3; // rooms live for 3 hours, refreshed on save
const LOCK_TTL_MS = 4000;
const roomKey = code => `bfl:room:${code}`;
const unlockIfOwned = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end";
// Commit and release atomically. A slow request cannot overwrite a newer
// room after its own lease expires, or release the replacement owner's lock.
const commitIfOwned = `
  if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
  if ARGV[2] == 'save' then
    redis.call('SET', KEYS[2], ARGV[3], 'EX', ARGV[4])
  else
    redis.call('DEL', KEYS[2])
  end
  redis.call('DEL', KEYS[1])
  return 1
`;

async function redis(...command) {
  if (!redisCredentials) {
    throw new Error('Set both UPSTASH_REDIS_REST_* or both KV_REST_API_* Redis credentials.');
  }
  const [url, token] = redisCredentials;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(3000),
    redirect: 'error',
  });
  if (!res.ok) throw new Error(`Redis ${command[0]} failed: HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(`Redis ${command[0]} failed: ${data.error}`);
  return data.result;
}

const store = {
  async getRoom(code) {
    const raw = await redis('GET', roomKey(code));
    return raw ? JSON.parse(raw) : null;
  },
  async createRoom(room) {
    const result = await redis('SET', roomKey(room.code), JSON.stringify(room), 'NX', 'EX', String(ROOM_TTL_SECONDS));
    return result === 'OK';
  },
  // Serialize actions per room across serverless instances.
  async withLock(code, fn) {
    const key = `bfl:lock:${code}`;
    const token = randomUUID();
    let acquired = false;
    const retryUntil = performance.now() + 3000;
    do {
      acquired = (await redis('SET', key, token, 'NX', 'PX', String(LOCK_TTL_MS))) === 'OK';
      if (!acquired && performance.now() < retryUntil) await new Promise(r => setTimeout(r, 100));
    } while (!acquired && performance.now() < retryUntil);
    if (!acquired) throw new Error('Room is busy, try again.');
    let released = false;
    async function commit(operation, value = '') {
      const result = await redis('EVAL', commitIfOwned, '2', key, roomKey(code), token, operation, value, String(ROOM_TTL_SECONDS));
      if (result !== 1) throw new Error('Room lock expired, try again.');
      released = true;
    }

    try {
      return await fn({
        saveRoom: room => commit('save', JSON.stringify(room)),
        deleteRoom: () => commit('delete'),
      });
    } finally {
      if (!released) await redis('EVAL', unlockIfOwned, '1', key, token).catch(() => {});
    }
  },
};

module.exports = { store };
