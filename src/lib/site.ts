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

/** Companion 24-hour cable guide, hosted separately from this site. */
export const GRAIL_TV = {
  label: 'Grail TV',
  href: 'https://grail-tv.apps.grok.bot',
} as const;

/**
 * Monetization, filled in one place.
 * Leave a Stripe Payment Link empty to fall back to the support inbox.
 */
/** One-time tip Payment Link. Custom amount from $1, with a $5 preset. */
export const STRIPE_TIP_LINK = 'https://donate.stripe.com/14A4gzbT86uLa7H3HY4ZG00';
/** Monthly supporter Payment Link. $5/month. */
export const STRIPE_SUPPORTER_LINK = 'https://buy.stripe.com/28EeVdg9o1ar1Bb7Ye4ZG01';
/** Google AdSense publisher ID. */
export const ADSENSE_PUBLISHER_ID = 'ca-pub-5064968409067936';

/** Inbox fallback when a Stripe Payment Link is not set yet. */
export const SUPPORT_MAILTO = `mailto:${SITE.email}?subject=${encodeURIComponent('Support Internet Grails')}`;

/** Stripe checkout when the Payment Link is set; otherwise the support inbox. */
export function checkoutLink(stripeUrl: string): { href: string; stripe: boolean } {
  const href = stripeUrl.trim();
  return href ? { href, stripe: true } : { href: SUPPORT_MAILTO, stripe: false };
}

export function sponsorMailto(subject: string): string {
  return `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}`;
}

/**
 * The policy pages (D35). Bump `updated` whenever one of them changes in substance.
 */
export const POLICIES = {
  updated: 'December 23, 2026',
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

export const ORGANIZATION_LOGO_SIZE = 512;

/** NewsArticle for every post, including Trend Checks, music picks and galleries. */
export function articleJsonLd(post: {
  id: string;
  title: string;
  date: Date;
  updated?: Date;
  heroImage?: string;
  authorName: string;
  authorUrl: string;
}) {
  const pageUrl = new URL(`/posts/${post.id}/`, SITE.url).href;
  const image = new URL(post.heroImage ?? `/og/posts/${post.id}.png`, SITE.url).href;
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: post.title,
    datePublished: post.date.toISOString(),
    dateModified: (post.updated ?? post.date).toISOString(),
    image,
    author: {
      '@type': 'Person',
      name: post.authorName,
      url: post.authorUrl,
    },
    publisher: {
      '@type': 'Organization',
      '@id': ORGANIZATION_ID,
      name: SITE.legalName,
      logo: {
        '@type': 'ImageObject',
        url: ORGANIZATION_LOGO,
        width: ORGANIZATION_LOGO_SIZE,
        height: ORGANIZATION_LOGO_SIZE,
      },
    },
    mainEntityOfPage: pageUrl,
  };
}

export function personJsonLd(author: { name: string; role?: string; bio?: string; x?: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${SITE.url}/authors/zachary-adams/#person`,
    name: author.name,
    jobTitle: author.role,
    description: author.bio,
    url: `${SITE.url}/authors/zachary-adams/`,
    worksFor: { '@id': ORGANIZATION_ID },
    ...(author.x ? { sameAs: [author.x] } : {}),
  };
}

/**
 * Which logo the site shows. 'globe' draws a real spinning globe behind the orbit
 * and letters; 'classic' is the flat trace of the artwork (the fallback).
 */
export const LOGO_VARIANT: 'globe' | 'classic' = 'globe';
