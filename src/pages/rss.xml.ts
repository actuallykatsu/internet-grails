import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPublishedPosts, POST_TYPE_LABELS } from '../lib/posts';
import { SITE } from '../lib/site';
import { postImageUrl } from '../lib/seo';
import { SHARE_IMAGE_SIZE } from '../lib/shareCards';

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** One feed of every published post, newest first (Phase 2). */
export async function GET(context: APIContext) {
  const posts = await getPublishedPosts();
  const site = context.site ?? new URL(SITE.url);
  return rss({
    title: SITE.name,
    description: SITE.tagline,
    site,
    xmlns: { media: 'http://search.yahoo.com/mrss/' },
    items: posts.map((post) => {
      const image = postImageUrl(post);
      return {
        title: post.data.title,
        description: post.data.summary,
        pubDate: post.data.date,
        link: `/posts/${post.id}/`,
        categories: [POST_TYPE_LABELS[post.data.type], ...post.data.tags],
        enclosure: { url: image, length: 0, type: 'image/png' },
        customData: `<media:content url="${escape(image)}" medium="image" type="image/png" width="${SHARE_IMAGE_SIZE.width}" height="${SHARE_IMAGE_SIZE.height}" />`,
      };
    }),
    customData: '<language>en-us</language>',
  });
}
