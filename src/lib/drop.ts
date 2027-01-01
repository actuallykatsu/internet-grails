/**
 * Drops (D25) as the browser sees them: plain, serializable data with no astro:content
 * import, so React islands can use it. Loading lives in drops.ts (server only).
 */
import { SITE_TIMEZONE } from './dates';

export type DropKind = 'meme' | 'video';

export type DropMedia =
  | { type: 'photo'; url: string; w: number; h: number; alt?: string }
  | { type: 'video' | 'gif'; src: string; poster: string; w: number; h: number };

export interface DropPost {
  text: string;
  createdAt: string;
  author: { name: string; handle: string; avatar: string };
  likes?: number;
  media: DropMedia[];
}

export interface Drop {
  id: string;
  url: string;
  kind: DropKind;
  /** When it was posted (or added, if we have no copy of the post), ISO string. */
  date: string;
  /** The site's calendar day for it, YYYY-MM-DD (see DROPS_TIMEZONE). */
  day: string;
  /** Draw X's official embed instead of our own card. */
  embed: boolean;
  post?: DropPost;
}

/** Days roll over at midnight here. */
export const DROPS_TIMEZONE = SITE_TIMEZONE;

export function dayOf(date: Date): string {
  // en-CA formats as YYYY-MM-DD.
  return date.toLocaleDateString('en-CA', { timeZone: DROPS_TIMEZONE });
}

export function formatDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDropTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    day: 'numeric',
    timeZone: DROPS_TIMEZONE,
  });
}

export function dayHref(day: string): string {
  return `/today/${day}/`;
}

/** The id of a drop's card on its day page. */
export function dropAnchor(id: string): string {
  return `drop-${id}`;
}

/** A drop's own page (D34), the link to share. */
export function dropHref(drop: Pick<Drop, 'id'>): string {
  return `/drops/${drop.id}/`;
}

/** A drop on its day page, scrolled to its card. */
export function dropDayHref(drop: Pick<Drop, 'id' | 'day'>): string {
  return `${dayHref(drop.day)}#${dropAnchor(drop.id)}`;
}

/** "Meme" or "Video". */
export function dropKindLabel(drop: Pick<Drop, 'kind'>): string {
  return drop.kind === 'video' ? 'Video' : 'Meme';
}

/** The first picture to show for a drop: its first photo, or a video's poster. */
export function dropPicture(drop: Drop): { src: string; alt: string } | undefined {
  const m = drop.post?.media[0];
  if (!m) return undefined;
  return m.type === 'photo' ? { src: m.url, alt: m.alt ?? '' } : { src: m.poster, alt: '' };
}

/** Caption text with links stripped, first non-empty line. */
export function dropCaption(drop: Drop): string | undefined {
  return (drop.post?.text ?? '')
    .replace(/https?:\/\/\S+/g, '')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .find(Boolean);
}

/** True when a drop has no caption and no local media, so the page is too thin to index. */
export function isThinDrop(drop: Drop): boolean {
  return !dropCaption(drop) && !drop.post?.media.length;
}

/**
 * A one-line title for a drop, for the ticker, drop pages and the drops feed: the
 * caption's first line, then a photo's alt text, then a dated kind label.
 */
export function dropHeadline(drop: Drop, max = 80): string {
  const line = dropCaption(drop);
  const kind = dropKindLabel(drop);
  const photoAlt = drop.post?.media.find(
    (m): m is Extract<DropMedia, { type: 'photo' }> => m.type === 'photo' && Boolean(m.alt),
  )?.alt;
  const fallback =
    photoAlt ??
    (drop.post?.media.length
      ? `${kind} dropped ${formatDay(drop.day)}`
      : drop.post
        ? `${kind} from ${drop.post.author.handle}`
        : `New ${kind.toLowerCase()}`);
  const title = line ?? fallback;
  return title.length > max ? `${title.slice(0, max - 1).trimEnd()}…` : title;
}
