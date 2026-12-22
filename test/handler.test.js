const test = require('node:test');
const assert = require('node:assert/strict');

process.env.UPSTASH_REDIS_REST_URL = 'https://redis.test';
process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';

// A tiny stand-in for the Redis REST API: just the commands lib/store.js sends.
const db = new Map();
function redisCommand([command, ...args]) {
  if (command === 'GET') return db.get(args[0]) ?? null;
  if (command === 'SET') {
    if (args.includes('NX') && db.has(args[0])) return null;
    db.set(args[0], args[1]);
    return 'OK';
  }
  // EVAL: either "commit and unlock" (two keys) or "unlock" (one key).
  const [, keyCount, lock, ...rest] = args;
  if (keyCount === '1') return db.delete(lock) ? 1 : 0;
  const [room, token, operation, value] = rest;
  if (db.get(lock) !== token) return 0;
  if (operation === 'save') db.set(room, value);
  else db.delete(room);
  db.delete(lock);
  return 1;
}
global.fetch = async (_url, { body }) => Response.json({ result: redisCommand(JSON.parse(body)) });

const handler = require('../lib/handler');

async function call(action, { method = 'POST', url = '/', headers = {}, body } = {}) {
  let status;
  let json;
  const res = { status(code) { status = code; return this; }, json(value) { json = value; } };
  await handler(action)({ method, url, headers, body }, res);
  return { status, json };
}

test('host, join and read the room over the API', async () => {
  const host = (await call('host', { body: { name: 'Ana' } })).json;
  const guest = (await call('join', { body: { name: 'Ben', code: host.code } })).json;
  assert.ok(host.key && guest.key && host.key !== guest.key);

  const url = `/api/state?code=${host.code}&pid=${host.pid}`;
  const { status, json } = await call('state', { method: 'GET', url, headers: { 'x-player-key': host.key } });
  assert.equal(status, 200);
  assert.deepEqual(json.players.map(p => p.name), ['Ana', 'Ben']);
  assert.ok(!JSON.stringify(json).includes(host.key));
});

test('a stranger cannot close or start someone else’s room', async () => {
  const host = (await call('host', { body: { name: 'Ana' } })).json;
  await call('leave', { body: { code: host.code, pid: host.pid, key: 'guess' } });
  const { status } = await call('state', { method: 'GET', url: `/api/state?code=${host.code}` });
  assert.equal(status, 200);
});

test('missing rooms answer 404', async () => {
  assert.equal((await call('state', { method: 'GET', url: '/api/state?code=ZZZZ' })).status, 404);
  assert.equal((await call('join', { body: { name: 'Ben', code: 'ZZZZ' } })).status, 404);
});

test('custom themes never show players a server setting', async () => {
  const host = (await call('host', { body: { name: 'Ana' } })).json;
  const { json } = await call('customcat', { body: { ...host, topic: 'cats' } });
  assert.equal(json.err, 'Custom themes aren’t available right now.');
});
