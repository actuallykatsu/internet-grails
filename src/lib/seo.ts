import { GRAIL_TV, SITE } from './site';
import type { Post } from './posts';

/** Public author page. Bylines and NewsArticle schema both point here. */
export const AUTHOR_PATH = '/authors/zachary-adams/';

export const AUTHOR_PAGE_URL = new URL(AUTHOR_PATH, SITE.url).href;

/** Crawlable topic hubs, also linked from the footer and About. */
export const TOPIC_HUBS = [
  {
    href: '/news/',
    label: 'News',
    title: 'Internet culture news',
    description:
      'Internet culture news from Internet Grails: platform updates, streamer stories, daily roundups and interviews.',
  },
  {
    href: '/trends/',
    label: 'Trends',
    title: 'Internet trends',
    description:
      'Trend Checks and nightly recaps from Internet Grails: what is rising, peaking and dying online.',
  },
  {
    href: '/memes/',
    label: 'Memes',
    title: 'Memes',
    description:
      'Credited meme drops and galleries from Internet Grails, the daily hub for internet culture.',
  },
] as const;

export const EDITORIAL_LINKS = [
  { href: AUTHOR_PATH, label: 'Zachary Adams' },
  { href: '/editorial/', label: 'Editorial standards' },
  { href: '/press/', label: 'Press' },
] as const;

/** Support, sponsor and Grail TV, linked from the footer and About. */
export const SUPPORT_LINKS = [
  { href: '/support/', label: 'Support' },
  { href: '/sponsor/', label: 'Sponsor' },
  { href: GRAIL_TV.href, label: GRAIL_TV.label },
] as const;

/** The image Google Discover and social cards should use for a post. */
export function postImagePath(post: Pick<Post, 'id'> & { data: { heroImage?: string } }): string {
  return post.data.heroImage ?? `/og/posts/${post.id}.png`;
}

export function postImageUrl(post: Pick<Post, 'id'> & { data: { heroImage?: string } }): string {
  return new URL(postImagePath(post), SITE.url).href;
}

export function postModified(post: { data: { date: Date; updated?: Date } }): Date {
  return post.data.updated ?? post.data.date;
}

export function isShareCardImage(src: string): boolean {
  return src.startsWith('/og/') && src.endsWith('.png');
}
