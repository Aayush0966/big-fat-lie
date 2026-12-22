const test = require('node:test');
const assert = require('node:assert/strict');
const { actions, tick, view, findPlayer } = require('../lib/game');
const categories = require('../lib/questions');

// Runs actions against one in-memory room, like the API handler does.
async function openRoom(names) {
  let room;
  const store = { createRoom: async created => { room = created; return true; } };
  const seats = [(await actions.host({ name: names[0] }, { store })).body];
  for (const name of names.slice(1)) seats.push((await actions.join({ name }, { room })).body);
  const send = (action, seat, extra) => actions[action]({ ...seat, ...extra }, { room, now: Date.now() });
  return { room, seats, send };
}

test('the room state never contains a player key', async () => {
  const { room, seats } = await openRoom(['Ana', 'Ben']);
  for (const viewer of [room.players[0], room.players[1], undefined]) {
    const json = JSON.stringify(view(room, viewer));
    for (const seat of seats) assert.ok(!json.includes(seat.key));
  }
});

test('knowing a player id is not enough to act as them', async () => {
  const { room, seats: [host, guest], send } = await openRoom(['Ana', 'Ben']);
  const stolen = { pid: host.pid, key: guest.key };

  assert.equal(findPlayer(room, { pid: host.pid }), undefined);
  assert.deepEqual(await send('start', stolen), {});
  assert.deepEqual(await send('setcat', stolen, { cat: 'food' }), {});
  assert.deepEqual(await send('leave', stolen), {});
  assert.equal(room.phase, 'lobby');
  assert.equal(room.players.length, 2);

  assert.deepEqual(await send('start', guest), {}, 'guests cannot start the game');
  assert.deepEqual(await send('start', host), { dirty: true });
  assert.equal(room.phase, 'write');
});

test('a round scores the truth and the lies that fooled someone', async () => {
  const { room, seats: [ana, ben, cy], send } = await openRoom(['Ana', 'Ben', 'Cy']);
  await send('start', ana);
  await send('lie', ana, { text: 'first lie' });
  await send('lie', ben, { text: 'second lie' });
  assert.match((await send('lie', cy, { text: 'Second LIE!' })).err, /already used/);
  await send('lie', cy, { text: 'third lie' });
  assert.equal(room.phase, 'vote');

  const truth = room.opts.find(o => o.truth).id;
  const lieBy = seat => room.opts.find(o => o.by === seat.pid).id;
  assert.match((await send('vote', ana, { opt: lieBy(ana) })).err, /your own lie/);
  await send('vote', ana, { opt: truth });
  await send('vote', ben, { opt: truth });
  await send('vote', cy, { opt: lieBy(ana) });

  assert.equal(room.phase, 'reveal');
  assert.deepEqual(room.players.map(p => p.score), [750, 500, 0]);
});

test('the true answer stays hidden while players vote', async () => {
  const { room, seats: [ana, ben], send } = await openRoom(['Ana', 'Ben']);
  await send('start', ana);
  await send('lie', ana, { text: 'one lie' });
  await send('lie', ben, { text: 'other lie' });
  const seen = view(room, room.players[0]);
  assert.equal(seen.opts.length, 3);
  for (const option of seen.opts) assert.deepEqual(Object.keys(option).sort(), ['id', 'mine', 'text']);
});

test('an abandoned round moves on when its timer runs out', async () => {
  const { room, seats: [ana], send } = await openRoom(['Ana', 'Ben']);
  await send('start', ana);
  tick(room, room.end);
  assert.equal(room.phase, 'vote');
  tick(room, room.end);
  assert.equal(room.phase, 'reveal');
});

test('every built-in question has one blank and a short answer', () => {
  const prompts = new Set();
  for (const { id, questions } of categories) {
    for (const [prompt, answer] of questions) {
      assert.equal(prompt.split('______').length, 2, `${id}: ${prompt}`);
      assert.ok(answer.length > 0 && answer.length <= 40, `${id}: ${answer}`);
      assert.ok(!prompts.has(prompt), `duplicate: ${prompt}`);
      prompts.add(prompt);
    }
  }
});
