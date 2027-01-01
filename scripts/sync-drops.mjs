#!/usr/bin/env node
/**
 * Fills in drops (D25). For each src/content/drops/<id>.json that has no `post` yet,
 * fetches the post's public embed data from X's syndication CDN (the same data X's own
 * embed widget uses, no API key) and saves the text, author and media links into the
 * file, so the site can draw the post in its own style.
 *
 * Since 18–19 Dec 2026 that CDN answers HTTP 403 to unsigned requests. Each fetch now
 * sends the id-derived signature and embed Origin that X's widget uses. If syndication
 * still fails, the script falls back to FxTwitter's public API and maps the result into
 * the same drop JSON. Age-restricted, deleted and protected posts stay unfilled.
 *
 * If the fetch fails (deleted post, protected account, X changed something) the file
 * is left alone and the site shows X's official embed for it. Run it again later to
 * retry.
 *
 *   npm run drops:sync              fill in drops that have no `post`
 *   npm run drops:sync -- --force   refresh every drop (likes, avatars)
 *   npm run drops:sync -- 1234 5678 just these post ids
 *   npm run drops:sync -- --repair  only repair files and fill in addedAt, no fetching
 *                                   (CI runs this before building, D27)
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DIR = path.resolve(import.meta.dirname, '../src/content/drops');
const args = process.argv.slice(2);
const force = args.includes('--force');
const repairOnly = args.includes('--repair');
const only = new Set(args.filter((a) => /^\d+$/.test(a)));

const EMBED_ORIGIN = 'https://platform.twitter.com';
const UA = 'internet-grails-drops-sync';

/** The token X's embed widget sends with each request. */
function token(id) {
  return ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
}

/**
 * Extra query params the syndication CDN has required since Dec 2026, derived from the
 * post id the same way X's embed widget does.
 */
function signature(id) {
  let seed = 9;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 9 ** 9);
  seed ^= seed >>> 9;
  const rand = () => {
    let h = (seed += 0x6d2b79f5);
    h = Math.imul(h ^ (h >>> 15), h | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 2 ** 32;
  };
  const byte = () => Math.floor(rand() * 256);
  const range = (lo, hi) => Number(((byte() * (hi - lo)) / 255 + lo).toFixed(2));

  const params = {};
  for (let i = 0; i < range(4, 10); i++) {
    const name = rand().toString(36).slice(2, 8);
    const digits =
      String(Number(id) * byte())
        .slice(-range(7, 15))
        .split('e')[0] || '-1';
    const reversed = [...digits].reverse().join('').replace(/0/g, '');
    params[name] = (Number(reversed) * Math.PI).toString(36).replace('.', '8');
  }
  return params;
}

function unavailable(message) {
  const err = new Error(message);
  err.unavailable = true;
  return err;
}

async function fetchSyndication(id) {
  const url = new URL('https://cdn.syndication.twimg.com/tweet-result');
  url.searchParams.set('id', id);
  url.searchParams.set('lang', 'en');
  url.searchParams.set('token', token(id));
  for (const [name, value] of Object.entries(signature(id))) url.searchParams.set(name, value);

  const res = await fetch(url, { headers: { 'User-Agent': UA, Origin: EMBED_ORIGIN } });
  const text = await res.text();
  if (res.status === 404) throw unavailable('not found');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (!text) throw unavailable('empty response (deleted, protected or age-restricted post?)');
  const json = JSON.parse(text);
  if (json.__typename === 'TweetTombstone') {
    throw unavailable('TweetTombstone (deleted, protected or age-restricted post?)');
  }
  if (json.__typename && json.__typename !== 'Tweet') throw unavailable(json.__typename);
  return json;
}

/**
 * FxTwitter's display_text_range counts Unicode code points. X's syndication API
 * (and JavaScript string indices) count UTF-16 code units, so convert before cleanText.
 */
function codePointRangeToUtf16(text, range) {
  if (!Array.isArray(range) || range.length < 2) return range;
  const chars = [...text];
  return [chars.slice(0, range[0]).join('').length, chars.slice(0, range[1]).join('').length];
}

/** Map FxTwitter's public JSON onto the syndication shape `normalize` already reads. */
export function tweetFromFx(tweet) {
  const raw = tweet.raw_text ?? {};
  const facets = raw.facets ?? [];
  const text = raw.text ?? tweet.text ?? '';
  const mediaDetails = [];
  for (const m of tweet.media?.all ?? []) {
    const w = m.width;
    const h = m.height;
    if (!w || !h) continue;
    if (m.type === 'photo') {
      mediaDetails.push({
        type: 'photo',
        media_url_https: String(m.url ?? '').replace(/\?.*$/, ''),
        original_info: { width: w, height: h },
        ...(m.altText || m.alt_text ? { ext_alt_text: m.altText || m.alt_text } : {}),
      });
    } else if (m.type === 'video' || m.type === 'gif') {
      const variants = (m.variants ?? m.formats ?? [])
        .filter((v) => (v.content_type ?? v.container) === 'video/mp4' || v.container === 'mp4')
        .map((v) => ({
          content_type: 'video/mp4',
          bitrate: v.bitrate ?? 0,
          url: String(v.url ?? '').replace(/\?.*$/, ''),
        }));
      if (!variants.length && m.url) {
        variants.push({
          content_type: 'video/mp4',
          bitrate: 0,
          url: String(m.url).replace(/\?.*$/, ''),
        });
      }
      mediaDetails.push({
        type: m.type === 'gif' ? 'animated_gif' : 'video',
        media_url_https: String(m.thumbnail_url ?? '').replace(/\?.*$/, ''),
        original_info: { width: w, height: h },
        video_info: { variants },
      });
    }
  }

  const createdAt = tweet.created_timestamp
    ? new Date(tweet.created_timestamp * 1000).toISOString()
    : new Date(tweet.created_at).toISOString();
  const avatar = tweet.author?.avatar_url ?? '';

  return {
    text,
    display_text_range: codePointRangeToUtf16(text, raw.display_text_range),
    entities: {
      media: facets.filter((f) => f.type === 'media').map((f) => ({ url: f.original })),
      urls: facets
        .filter((f) => f.type === 'url')
        .map((f) => ({ url: f.original, expanded_url: f.replacement ?? f.original })),
    },
    created_at: createdAt,
    user: {
      name: tweet.author?.name,
      screen_name: tweet.author?.screen_name,
      profile_image_url_https: avatar.replace(
        /_(normal|bigger|mini|200x200|400x400)\./,
        '_normal.',
      ),
    },
    favorite_count: tweet.likes ?? 0,
    mediaDetails,
  };
}

async function fetchFxTwitter(id) {
  const res = await fetch(`https://api.fxtwitter.com/status/${id}`, {
    headers: { 'User-Agent': UA },
  });
  if (res.status === 404) throw unavailable('not found');
  if (!res.ok) throw new Error(`FxTwitter HTTP ${res.status}`);
  const json = await res.json();
  if (!json.tweet) throw unavailable(json.message || 'FxTwitter returned no post');
  return tweetFromFx(json.tweet);
}

async function fetchPost(id) {
  try {
    return await fetchSyndication(id);
  } catch (err) {
    if (err.unavailable) throw err;
    try {
      return await fetchFxTwitter(id);
    } catch (fallbackErr) {
      if (fallbackErr.unavailable) throw fallbackErr;
      throw new Error(`${err.message}; fallback: ${fallbackErr.message}`, { cause: fallbackErr });
    }
  }
}

/**
 * The post's own words: media links dropped, t.co links expanded.
 * display_text_range uses UTF-16 offsets (same as JavaScript string indices). Slicing
 * by Unicode code points instead leaves a prefix of the trailing t.co media URL on
 * captions that contain emoji, because each supplementary-plane emoji is two UTF-16
 * units and one code point.
 */
export function cleanText(tweet) {
  const raw = tweet.text ?? '';
  const [start, end] = tweet.display_text_range ?? [0, raw.length];
  let text = raw.slice(start, end);
  for (const m of tweet.entities?.media ?? []) text = text.replaceAll(m.url, '');
  for (const u of tweet.entities?.urls ?? []) text = text.replaceAll(u.url, u.expanded_url);
  return text.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
}

function bestMp4(variants = []) {
  return variants
    .filter((v) => v.content_type === 'video/mp4')
    .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))[0]?.url;
}

function normalize(tweet) {
  const media = [];
  for (const m of tweet.mediaDetails ?? []) {
    const w = m.original_info?.width;
    const h = m.original_info?.height;
    if (!w || !h) continue;
    if (m.type === 'photo') {
      media.push({
        type: 'photo',
        url: m.media_url_https,
        w,
        h,
        ...(m.ext_alt_text ? { alt: m.ext_alt_text } : {}),
      });
    } else if (m.type === 'video' || m.type === 'animated_gif') {
      const src = bestMp4(m.video_info?.variants);
      if (!src) continue;
      media.push({
        type: m.type === 'video' ? 'video' : 'gif',
        src,
        poster: m.media_url_https,
        w,
        h,
      });
    }
  }
  return {
    text: cleanText(tweet),
    createdAt: tweet.created_at,
    author: {
      name: tweet.user.name,
      handle: `@${tweet.user.screen_name}`,
      // _normal is 48px; _bigger is 73px and still tiny.
      avatar: tweet.user.profile_image_url_https.replace('_normal.', '_bigger.'),
    },
    likes: tweet.favorite_count ?? 0,
    media,
  };
}

/**
 * Reads a drop the way the iPhone Shortcut might have written it. Phones turn straight
 * quotes curly (Smart Punctuation), and a misconfigured date step can put line breaks
 * inside a value; both make the file invalid JSON, so undo them before parsing.
 */
function readDrop(raw) {
  try {
    return { drop: JSON.parse(raw), repaired: false };
  } catch {
    const fixed = raw.replace(/[“”„‟″]/g, '"').replace(/[\r\n\t]+/g, ' ');
    return { drop: JSON.parse(fixed), repaired: true };
  }
}

/**
 * addedAt must be one date. If it's missing (the Shortcut no longer sends one, D27) or
 * isn't a single date, use now: the sync runs right after a drop lands.
 */
function fixAddedAt(drop) {
  const value = drop.addedAt;
  if (typeof value === 'string' && /^\S+$/.test(value) && !isNaN(Date.parse(value))) return false;
  drop.addedAt = new Date().toISOString();
  return true;
}

const save = (full, drop) => writeFile(full, JSON.stringify(drop, null, 2) + '\n');

async function main() {
  const files = (await readdir(DIR)).filter((f) => f.endsWith('.json')).sort();
  let filled = 0;
  let failed = 0;
  let broken = 0;
  for (const file of files) {
    const id = path.basename(file, '.json');
    if (only.size && !only.has(id)) continue;
    const full = path.join(DIR, file);
    let drop;
    try {
      const read = readDrop(await readFile(full, 'utf8'));
      drop = read.drop;
      const dated = fixAddedAt(drop);
      if (dated || read.repaired) {
        await save(full, drop);
        const what = read.repaired ? 'repaired the file the Shortcut wrote' : 'set addedAt';
        console.log(`fix  ${id}  ${what}`);
      }
    } catch (err) {
      broken++;
      console.warn(`fail ${file}  not valid JSON, fix it by hand: ${err.message}`);
      continue;
    }
    if (repairOnly) continue;
    if (drop.embedOnly || (drop.post && !force)) continue;
    if (!/^\d+$/.test(id)) {
      console.warn(`skip ${file}: name it after the post id`);
      continue;
    }
    try {
      drop.post = normalize(await fetchPost(id));
      await save(full, drop);
      filled++;
      console.log(`ok   ${id}  ${drop.post.media.map((m) => m.type).join(',') || 'text'}`);
    } catch (err) {
      failed++;
      console.warn(`fail ${id}  ${err.message}  (will show X's embed)`);
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  console.log(`${filled} filled, ${failed} failed, ${broken} unreadable, ${files.length} drops`);
  // A post X won't share still works (it shows X's embed); only an unreadable file fails the run.
  if (broken) process.exitCode = 1;
}

const invokedDirectly =
  Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) await main();
