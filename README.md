# Big Fat Lie
A Fibbage-style bluffing game. No dependencies.

## Play online (Vercel)
The game is deployed on Vercel as static files in `public/` plus one
serverless function (`api/game.js`). Rooms are stored in Upstash Redis so
any serverless instance can serve any player, and clients poll
`/api/state` once a second instead of holding an SSE connection.
Phase deadlines are stored as timestamps and advanced lazily on each
request — no long-running server, timers or in-memory state.

One-time setup on Vercel: open the project → Storage → Create Database →
Upstash Redis → connect it to this project. That sets
`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` automatically;
redeploy once and multiplayer works. Without Redis the function falls
back to per-instance memory, which is fine for local dev only.

## Play locally
1. `node server.js` (or `npm start`)
2. Open the printed link. One person taps **Host a new game**.
3. The host shares the invite link (or the 4-letter code). Everyone else opens it and taps **Join game**.
4. The host starts once two or more are in. 6 questions, last two score double.

Everyone plays on their own device. Scoring: 500 for the truth, 250 per player fooled by your lie.
