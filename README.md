# Big Fat Lie
A Fibbage-style bluffing game. No dependencies.

## Deploy on Vercel
The game runs on Vercel as static files in `public/` plus serverless functions
in `api/`. Connect the **same Upstash Redis database** used by the other
party games. Rooms use `bfl:room:<code>` and expire three hours after the
last write. Clients poll `/api/state` no more than once every two seconds,
pause when hidden, and check the final screen every ten seconds for rematches.
Phase deadlines advance lazily on requests; the usual state read costs one
Redis GET and only due transitions take a write lock. If another update
holds the lock too long, the request fails rather than overwriting newer data.

Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel (or
`KV_REST_API_URL` and `KV_REST_API_TOKEN` as fallbacks). Credentials belong in
server environment variables, never public client code. Big Fat Lie requires
Redis credentials to host rooms, including locally.

The [Upstash free tier](https://upstash.com/pricing/redis) shares 500K monthly
commands, 250 MB of data, and 10 GB of monthly bandwidth across these games.
[Free databases archive after at least 30 inactive days](https://upstash.com/docs/redis/help/faq);
one Redis request every few weeks keeps an otherwise idle database active.

Optional: add `GEMINI_API_KEY` in Vercel Project Settings → Environment
Variables to enable Custom AI Themes in the lobby (uses `gemini-2.5-flash`
by default, overridable with `GEMINI_MODEL`).

## How to play
1. Open the deployed site. One person taps **Host a new game**.
2. The host shares the invite link (or the 4-letter code). Everyone else opens it and taps **Join game**.
3. The host starts once two or more are in. 6 questions, last two score double.

Everyone plays on their own device. Scoring: 500 for the truth, 250 per player fooled by your lie.
