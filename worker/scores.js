/**
 * Tala leaderboard: GET and POST /api/tala/scores.
 *
 * Scores are reported by the visitor's own browser, so they cannot be made
 * cheat-proof: anyone can POST a made-up number. The checks here keep the data
 * well formed and slow down casual spam, nothing more.
 *
 * There are two boards, all-time and today's (UTC). A post goes to both, unless it
 * says `"daily": false`: free play has its own phrases, so it stays off today's.
 * One Durable Object holds them, so every post in the world is handled in turn
 * and none can overwrite another.
 */

import { DurableObject } from 'cloudflare:workers';

const BOARD_KEY = 'board';
const DAY_PREFIX = 'day:';
const DAYS_KEPT = 2;
const DAY_MS = 86_400_000;
const BOARD_SIZE = 10;
const MAX_SCORE = 99999;
const MAX_BODY_BYTES = 200;
const NAME_PATTERN = /^[A-Z0-9 _-]{1,12}$/;
const POST_INTERVAL_MS = 10_000;

// Uppercase fragments. A name containing any of them is rejected.
const BLOCKED_NAMES = [];

function json(body, status = 200, extra = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...extra } });
}

function isCrossOrigin(request, url) {
  const origin = request.headers.get('origin');
  if (origin === null) return false;
  // Sandboxed pages send the literal string "null", which does not parse.
  return !URL.canParse(origin) || new URL(origin).host !== url.host;
}

// Counts bytes while reading, because Content-Length can be absent. An oversize
// body is still read to the end, without keeping it: abandoning it midway breaks
// the connection for the next request and crashes `wrangler dev`.
async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) return null;
  return new Blob(chunks).text();
}

async function parseEntry(request) {
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('content-type') || '')) {
    return { error: 'content type must be application/json' };
  }
  const text = await readBody(request);
  if (text === null) return { error: `body must be at most ${MAX_BODY_BYTES} bytes` };

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'body must be valid JSON' };
  }

  // Tested before uppercasing: some non-ASCII letters uppercase into A to Z.
  const trimmed = typeof data?.name === 'string' ? data.name.trim() : '';
  const name = /^[\x20-\x7e]+$/.test(trimmed) ? trimmed.toUpperCase() : '';
  if (!NAME_PATTERN.test(name)) {
    return { error: 'name must be 1 to 12 letters, digits, spaces, underscores or hyphens' };
  }
  if (BLOCKED_NAMES.some((blocked) => name.includes(blocked))) {
    return { error: 'pick another name' };
  }
  if (!Number.isInteger(data.score) || data.score < 0 || data.score > MAX_SCORE) {
    return { error: `score must be a whole number from 0 to ${MAX_SCORE}` };
  }
  const day = typeof data.day === 'string' ? data.day : null;
  return { entry: { name, score: data.score, daily: data.daily !== false, day } };
}

function utcDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

// Returns the board after the entry and the entry's rank on it. The same array
// comes back when the entry changes nothing.
function place(board, entry) {
  const best = board.find((row) => row.name === entry.name);
  if (best && best.score >= entry.score) {
    return { scores: board, rank: best.score === entry.score ? board.indexOf(best) + 1 : null };
  }

  // The new entry goes last so the stable sort leaves earlier ties ahead of it.
  const scores = [...board.filter((row) => row !== best), entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, BOARD_SIZE);
  const rank = scores.indexOf(entry) + 1;
  return rank ? { scores, rank } : { scores: board, rank: null };
}

export class Leaderboard extends DurableObject {
  // Kept in memory so that limiting costs no storage writes. The object is only
  // unloaded when idle, so at worst a quiet spell forgets a recent post.
  #lastPosts = new Map();

  #read(key) {
    return this.ctx.storage.kv.get(key) ?? [];
  }

  #place(key, entry) {
    const board = this.#read(key);
    const placed = place(board, entry);
    if (placed.scores !== board) this.ctx.storage.kv.put(key, placed.scores);
    return placed;
  }

  #pruneDays(now) {
    const oldest = DAY_PREFIX + utcDate(now - DAYS_KEPT * DAY_MS);
    for (const [key] of [...this.ctx.storage.kv.list({ prefix: DAY_PREFIX, end: oldest })]) {
      this.ctx.storage.kv.delete(key);
    }
  }

  boards() {
    const date = utcDate(Date.now());
    return { scores: this.#read(BOARD_KEY), today: { date, scores: this.#read(DAY_PREFIX + date) } };
  }

  remove(name) {
    for (const [key, rows] of [...this.ctx.storage.kv.list()]) {
      if (Array.isArray(rows)) this.ctx.storage.kv.put(key, rows.filter((row) => row.name !== name));
    }
  }

  // Has no awaits, which is what makes reading, changing and writing the boards
  // one step. Returns null when this visitor has to wait.
  submit(visitor, { name, score, daily, day }) {
    const now = Date.now();
    for (const [key, at] of this.#lastPosts) {
      if (now - at >= POST_INTERVAL_MS) this.#lastPosts.delete(key);
    }
    if (this.#lastPosts.has(visitor)) return null;
    this.#lastPosts.set(visitor, now);

    // Dated here, not on arrival, so that a post crossing midnight cannot carry
    // one day's date onto the next day's board.
    const date = utcDate(now);
    const entry = { name, score, at: date };
    this.#pruneDays(now);
    const dayKey = DAY_PREFIX + date;
    // A run on yesterday's phrase stays off today's board.
    const today = daily && (day === null || day === date) ? this.#place(dayKey, entry) : { scores: this.#read(dayKey), rank: null };
    return { ...this.#place(BOARD_KEY, entry), today: { date, ...today } };
  }
}

async function submitScore(request, url, leaderboard) {
  if (isCrossOrigin(request, url)) return json({ error: 'cross-origin posts are not allowed' }, 403);

  const { entry, error } = await parseEntry(request);
  if (error) return json({ error }, 400);

  const result = await leaderboard.submit(request.headers.get('cf-connecting-ip') || 'unknown', entry);
  if (!result) {
    return json({ error: 'one score every 10 seconds, try again shortly' }, 429, {
      'Retry-After': String(POST_INTERVAL_MS / 1000),
    });
  }
  return json(result);
}

// The owner's way to take a name off every board. Off until the secret is set
// with `wrangler secret put TALA_ADMIN_KEY`.
async function removeName(request, url, env) {
  const key = env.TALA_ADMIN_KEY;
  if (!key || request.headers.get('authorization') !== `Bearer ${key}`) {
    return json({ error: 'not allowed' }, 403);
  }
  const name = (url.searchParams.get('name') || '').toUpperCase();
  if (!name) return json({ error: 'name is required' }, 400);
  await env.LEADERBOARD.getByName('tala').remove(name);
  return json({ ok: true });
}

export async function handleScores(request, url, env) {
  if (request.method === 'DELETE' && env.LEADERBOARD) return removeName(request, url, env);
  if (request.method !== 'GET' && request.method !== 'POST') {
    return json({ error: 'method not allowed' }, 405, { Allow: 'GET, POST' });
  }
  if (!env.LEADERBOARD) return json({ error: 'leaderboard unavailable' }, 503);

  try {
    const leaderboard = env.LEADERBOARD.getByName('tala');
    if (request.method === 'POST') return await submitScore(request, url, leaderboard);
    return json(await leaderboard.boards());
  } catch (err) {
    console.error('leaderboard', err);
    return json({ error: 'leaderboard unavailable' }, 503);
  }
}
