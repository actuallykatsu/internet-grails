import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;
export type PostType = Post['data']['type'];

export const POST_TYPE_LABELS: Record<PostType, string> = {
  news: 'News',
  'meme-gallery': 'Meme Gallery',
  'music-pick': 'Music Pick',
  'trend-roundup': 'Trend Roundup',
  interview: 'Interview Spotlight',
  'daily-roundup': "Today's Grails",
};

/** The title bar text of a post's window, also drawn on its share image. */
export function postWindowTitle({ type, title }: Post['data']): string {
  return type === 'interview' ? `Now Showing: ${title}` : `${POST_TYPE_LABELS[type]} - ${title}`;
}

/** Published posts, newest first. Drafts show only in dev. */
export async function getPublishedPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** Small serializable summary for the desktop island. */
export interface PostSummary {
  slug: string;
  title: string;
  summary: string;
  type: PostType;
  typeLabel: string;
  date: string;
  breaking: boolean;
  tags: string[];
}

export function toSummary(post: Post): PostSummary {
  return {
    slug: post.id,
    title: post.data.title,
    summary: post.data.summary,
    type: post.data.type,
    typeLabel: POST_TYPE_LABELS[post.data.type],
    date: post.data.date.toISOString().slice(0, 10),
    breaking: post.data.breaking,
    tags: post.data.tags,
  };
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** Nearby posts for the internal-linking block: same type and shared tags first. */
export function relatedPosts(post: Post, posts: Post[], limit = 4): Post[] {
  return posts
    .filter((other) => other.id !== post.id)
    .map((other) => {
      const shared = other.data.tags.filter((tag) => post.data.tags.includes(tag)).length;
      const score = (other.data.type === post.data.type ? 3 : 0) + shared;
      return { other, score };
    })
    .sort((a, b) => b.score - a.score || b.other.data.date.valueOf() - a.other.data.date.valueOf())
    .slice(0, limit)
    .map(({ other }) => other);
}
