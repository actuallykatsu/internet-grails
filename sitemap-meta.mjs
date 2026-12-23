import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function iso(value) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? undefined : date.toISOString();
}

function frontmatterField(text, field) {
  const match = text.match(new RegExp(`^${field}:\\s*['"]?([^\\n'"]+)`, 'm'));
  return match?.[1]?.trim();
}

function isThinDropData(data) {
  const text = (data.post?.text ?? '')
    .replace(/https?:\/\/\S+/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .find(Boolean);
  const media = data.post?.media ?? [];
  return !text && media.length === 0;
}

/** lastmod ISO strings keyed by pathname, plus thin drop ids to keep out of the sitemap. */
export function loadSitemapMeta() {
  const lastmod = new Map();
  const thinDrops = new Set();
  const postsDir = path.join(ROOT, 'src/content/posts');
  for (const file of readdirSync(postsDir)) {
    if (!file.endsWith('.md')) continue;
    const text = readFileSync(path.join(postsDir, file), 'utf8');
    if (/^draft:\s*true\s*$/m.test(text)) continue;
    const stamp = iso(frontmatterField(text, 'updated') ?? frontmatterField(text, 'date') ?? '');
    if (stamp) lastmod.set(`/posts/${file.replace(/\.md$/, '')}/`, stamp);
  }

  const dropsDir = path.join(ROOT, process.env.DROPS_DIR ?? 'src/content/drops');
  let newestDrop;
  for (const file of readdirSync(dropsDir)) {
    if (!file.endsWith('.json')) continue;
    const data = JSON.parse(readFileSync(path.join(dropsDir, file), 'utf8'));
    if (data.draft) continue;
    const id = file.replace(/\.json$/, '');
    const stamp = iso(data.post?.createdAt ?? data.addedAt ?? '');
    if (stamp) {
      lastmod.set(`/drops/${id}/`, stamp);
      if (!newestDrop || stamp > newestDrop) newestDrop = stamp;
    }
    if (isThinDropData(data)) thinDrops.add(id);
    const day = stamp
      ? new Date(stamp).toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
      : undefined;
    if (day && stamp) {
      const key = `/today/${day}/`;
      if (!lastmod.get(key) || stamp > lastmod.get(key)) lastmod.set(key, stamp);
    }
  }

  const newestPost = [...lastmod.entries()]
    .filter(([key]) => key.startsWith('/posts/'))
    .map(([, stamp]) => stamp)
    .sort()
    .at(-1);
  const siteStamp = newestPost ?? newestDrop ?? new Date().toISOString();
  for (const page of [
    '/',
    '/about/',
    '/contact/',
    '/today/',
    '/news/',
    '/trends/',
    '/memes/',
    '/editorial/',
    '/press/',
    '/authors/zachary-adams/',
    '/privacy/',
    '/terms/',
    '/guidelines/',
  ]) {
    if (!lastmod.has(page)) lastmod.set(page, siteStamp);
  }
  if (newestDrop) lastmod.set('/today/', newestDrop);

  return { lastmod, thinDrops };
}
