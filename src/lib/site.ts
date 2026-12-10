/**
 * Single source of truth for the business identity.
 * Keep "Internet Grails" spelled identically everywhere (site, X, email signature).
 */
export const SITE = {
  name: 'Internet Grails',
  /** Legal entity that operates the brand. The public name stays `name`. */
  legalName: 'Internet Grails LLC',
  url: 'https://internetgrails.com',
  tagline: 'Your daily hub for internet culture: memes, music, trends and news.',
  email: 'marketing@internetgrails.com',
  x: { handle: '@internetgrails', url: 'https://x.com/internetgrails' },
  founded: '2026',
} as const;

/**
 * The policy pages (D35). Bump `updated` whenever one of them changes in substance.
 */
export const POLICIES = {
  updated: 'December 8, 2026',
  pages: [
    { href: '/privacy/', label: 'Privacy policy' },
    { href: '/terms/', label: 'Terms of use' },
    { href: '/guidelines/', label: 'Community guidelines' },
  ],
} as const;

/** Desktop sections: which post types each lists, and which kind of drop (D25) it shows. */
export const SECTIONS = [
  { id: 'memes', label: 'Memes', icon: 'memes', types: ['meme-gallery'], drops: 'meme' },
  { id: 'videos', label: 'Videos', icon: 'videos', types: [], drops: 'video' },
  { id: 'music', label: 'Music', icon: 'music', types: ['music-pick'], drops: null },
  { id: 'trends', label: 'Trends', icon: 'trends', types: ['trend-roundup'], drops: null },
  {
    id: 'news',
    label: 'News',
    icon: 'news',
    types: ['news', 'daily-roundup', 'interview'],
    drops: null,
  },
  { id: 'vault', label: 'The Vault', icon: 'vault', types: 'all', drops: null },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'];

/** Homepage document title. Kept under ~65 characters so it isn't truncated in search. */
export const HOME_TITLE = 'Internet Grails | Internet Culture News, Memes, Music & Trends';

/** Stable id so WebSite and Article can point at this Organization. */
export const ORGANIZATION_ID = `${SITE.url}/#organization`;

const ORGANIZATION_DESCRIPTION =
  'Internet culture news and media brand covering memes, music, trends and creator news.';

/** Square brand mark. Google's logo guidance wants a crawlable image, not the wide wordmark. */
const ORGANIZATION_LOGO = `${SITE.url}/favicon-512x512.png`;

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE.legalName,
    legalName: SITE.legalName,
    alternateName: SITE.name,
    url: SITE.url,
    logo: ORGANIZATION_LOGO,
    description: ORGANIZATION_DESCRIPTION,
    email: SITE.email,
    sameAs: [SITE.x.url],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'Business & press inquiries',
        email: SITE.email,
      },
    ],
  };
}

/** Homepage only: disambiguates the brand from the Grail browser and the Grails framework. */
export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    alternateName: ['InternetGrails', 'internetgrails'],
    url: `${SITE.url}/`,
    publisher: { '@id': ORGANIZATION_ID },
  };
}

const NEWS_ARTICLE_TYPES = new Set(['news', 'daily-roundup', 'interview']);

/** Article (or NewsArticle) for a post page. Image falls back to that post's share card. */
export function articleJsonLd(post: {
  id: string;
  type: string;
  title: string;
  date: Date;
  heroImage?: string;
  authorName?: string;
}) {
  const pageUrl = new URL(`/posts/${post.id}/`, SITE.url).href;
  return {
    '@context': 'https://schema.org',
    '@type': NEWS_ARTICLE_TYPES.has(post.type) ? 'NewsArticle' : 'Article',
    headline: post.title,
    datePublished: post.date.toISOString(),
    image: new URL(post.heroImage ?? `/og/posts/${post.id}.png`, SITE.url).href,
    ...(post.authorName ? { author: { '@type': 'Person', name: post.authorName } } : {}),
    publisher: { '@id': ORGANIZATION_ID },
    mainEntityOfPage: pageUrl,
  };
}

/**
 * Which logo the site shows. 'globe' draws a real spinning globe behind the orbit
 * and letters; 'classic' is the flat trace of the artwork (the fallback).
 */
export const LOGO_VARIANT: 'globe' | 'classic' = 'globe';
