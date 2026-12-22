<div align="center">
  <img src="public/cover.webp" alt="Big Fat Lie" width="560" />

# Big Fat Lie

A Fibbage-style bluffing game for 2 to 8 friends. Write a lie good enough to fool<br />
everyone, then find the truth hiding among theirs.

**[Play it → bigfatlie.lowkeybuilds.dev](https://bigfatlie.lowkeybuilds.dev)**

</div>

## How to play

1. One person taps **Host a new game** and shares the invite link or the 4-letter code. Everyone else joins on their own phone.
2. The host picks a category (12 built in, or a custom AI theme) and starts once two or more players are in.
3. Each question has a blank. Everyone writes a believable fake answer.
4. All the lies and the real answer are shown together. Pick the one you think is true.
5. You score 500 for finding the truth and 250 for every player your lie fooled. Six questions per game; the last two score double.

**Twists:** the middle questions carry a random bonus rule, everyone gets one 2× boost to spend on a vote, and before the finale a player in last place may get to write the final question.

## Tech stack

Plain HTML, CSS and JavaScript with no dependencies. Vercel serverless functions in `api/` run the game, Upstash Redis (REST) stores the rooms, and Google Gemini writes custom-theme questions.

## How it works

- **Rooms in Redis** under `bfl:room:<code>`, expiring three hours after the last write.
- **Polling.** Clients read `/api/state` at most every two seconds, pause when the tab is hidden, and check the final screen every ten seconds for a rematch.
- **Lazy deadlines.** Phase timers advance on the next request. A normal state read costs one Redis `GET`; only due transitions take a write lock, and a request fails rather than overwrite newer data.
- **Private player keys.** Joining returns a secret key that only that player's browser holds. Player ids are public, so every action is checked against the key.
- **Server-only secrets.** Redis and Gemini credentials live in server environment variables and never reach the browser.

## Getting started

Requires Node.js 18 or newer, the [Vercel CLI](https://vercel.com/docs/cli) and an [Upstash](https://upstash.com) Redis database (rooms need Redis, also locally).

```bash
git clone https://github.com/Aayush0966/big-fat-lie.git
cd big-fat-lie
cp .env.example .env   # then fill it in
npm run dev            # vercel dev, at http://localhost:3000
```

| Variable | Needed for |
| --- | --- |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rooms (required). `KV_REST_API_URL` and `KV_REST_API_TOKEN` also work. |
| `GEMINI_API_KEY` | Custom AI themes in the lobby (optional). `GEMINI_MODEL` overrides `gemini-2.5-flash`. |

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | The game and its API with `vercel dev` |
| `npm test` | Rules and API tests, with Redis mocked |
| `npm run check` | Syntax check of every JavaScript file |

## Deploy

Import the repo in Vercel and set the same variables. `vercel.json` serves `public/` as static files.

## Project structure

```
api/             One serverless function per action: host, join, lie, vote, next, state…
lib/game.js      Game rules and scoring
lib/handler.js   Request handling shared by the functions
lib/store.js     Upstash Redis store with a write lock
lib/ai.js        Gemini custom-theme questions
lib/rate-limit.js  Per-network limit on custom themes
lib/questions.js The built-in question bank (12 categories, 144 questions)
public/          The game client: index.html, app.js, audio.js, style.css, icons
test/            Tests for the rules and the API
```

## License

[MIT](LICENSE) © Aayush Budhathoki. QR codes are drawn with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT).
