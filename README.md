# Big Fat Lie
A Fibbage-style bluffing game. No dependencies.

## Deploy on Vercel
The game runs on Vercel as static files in `public/` plus serverless functions
in `api/`. Rooms are stored in Upstash Redis so any serverless instance can
serve any player, and clients poll `/api/state` once a second. Phase deadlines
are stored as timestamps and advanced lazily on each request — no long-running
server, timers, or in-memory state.

One-time setup on Vercel: open the project → Storage → Create Database →
Upstash Redis → connect it to this project. That sets
`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` automatically;
redeploy once and multiplayer works.

Optional: add `GEMINI_API_KEY` in Vercel Project Settings → Environment
Variables to enable Custom AI Themes in the lobby (uses `gemini-2.5-flash`
by default, overridable with `GEMINI_MODEL`).

## How to play
1. Open the deployed site. One person taps **Host a new game**.
2. The host shares the invite link (or the 4-letter code). Everyone else opens it and taps **Join game**.
3. The host starts once two or more are in. 6 questions, last two score double.

Everyone plays on their own device. Scoring: 500 for the truth, 250 per player fooled by your lie.
