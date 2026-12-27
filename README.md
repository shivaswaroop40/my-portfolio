# shivu.io

Personal site and portfolio of Shiva Swaroop N K, a cloud infrastructure
engineer in Stockholm. Plain HTML and CSS, no build step.

## How it works

- **`public/`** — the whole site: static HTML/CSS/JS, optimized photos, and the
  machine-readable routes (`agent.md`, `llms.txt`, `resume.json`).
  The home page is a still life of things that link to each section. Work,
  Projects, Labs, Talks, Photos, Music, For recruiters and Keep the tala are separate
  pages (`work.html` and so on, served at `/work`). There is no build step, so
  the nav strip and footer are repeated in each file: change them in index,
  work, projects, labs, talks, photos, music, recruiters, tala and agent.html.
- **`worker/index.js`** — a Cloudflare Worker in front of the assets. It handles
  **agent mode** (AI agents, crawlers, and CLI clients get markdown, detected via
  User-Agent, `Accept: text/markdown`, `?format=md`, or Cloudflare's verified-bot
  classification), the `www` → apex and `/blog` → Notion redirects, and
  security/caching headers.
- **`wrangler.jsonc`** — Workers config; `public/` is served as static assets
  with `run_worker_first` so every request passes through the worker.
- **`pictures/`** — original full-resolution photos (source of truth). The web
  versions in `public/photos/` are resized to 1400px:
  `sips -Z 1400 -s format jpeg -s formatOptions 75 pictures/IMG_X.JPG --out public/photos/img_x.jpg`.
  sips keeps the location and camera data, so strip it before committing:
  `jpegtran -copy none -outfile public/photos/img_x.jpg public/photos/img_x.jpg`.
  The grid shows a smaller copy and the full file opens on click. Make the small one the
  same way with `-Z 900` into `public/photos/thumb/img_x.jpg`, and strip it too. The `srcset` on each image lets
  sharp phone screens take the full file when the small one would look soft.
  Web photos must carry no EXIF.

## Agent mode

```
curl https://shivu.io/              # markdown (curl counts as an agent)
curl https://shivu.io/llms.txt      # llms.txt index
curl https://shivu.io/resume.json   # CV, JSON Resume schema
https://shivu.io/agent              # human-readable explainer
```

Agent responses carry `X-Agent-Mode: active`. `?format=html` forces HTML for
any client; `?format=md` forces markdown.

## Develop & deploy

```bash
npx wrangler dev      # local dev at http://localhost:8787
npx wrangler deploy   # deploy to Cloudflare (shivu.io)
```

CI: pushes to `main` deploy via `.github/workflows/deploy.yml`
(needs `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` repo secrets).

## Keep the tala

"Keep the tala" is a call-and-response mridangam rhythm game at `/tala` and on
the 404 page (`public/tala.js`, `public/tala.css`). It is not in the menu. The
way in is a "Psst. Do you wanna play a game?" bubble pinned to the bottom right of the Music page. Four quick
taps on the music note or typing "tala" on the home page still open it. Today's
phrase is the same for every visitor on a given UTC day. The Today and All time boards are shared
across visitors through `/api/tala/scores`, stored in the `Leaderboard` Durable
Object in `worker/scores.js`. Scores come from the browser, so they can be
faked.

How the game feels is tuned in the `FEEL` block at the top of `public/tala.js`: each
switch turns one part off (graded hits, practice hints, the turn cue, the ending, the
chime) and each number is a starting point. Nothing in `FEEL` changes the timing
windows or the points, so the leaderboard stays comparable. The patterns come from
[Second Nature](https://github.com/threepointone/second-nature).
