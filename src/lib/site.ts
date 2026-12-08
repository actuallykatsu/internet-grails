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

export function organizationJsonLd() {
  const sameAs = [SITE.x.url];
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE.legalName,
    legalName: SITE.legalName,
    alternateName: SITE.name,
    url: SITE.url,
    logo: `${SITE.url}/logo.png`,
    email: SITE.email,
    sameAs,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'Business & press inquiries',
        email: SITE.email,
      },
    ],
  };
}

/**
 * Which logo the site shows. 'globe' draws a real spinning globe behind the orbit
 * and letters; 'classic' is the flat trace of the artwork (the fallback).
 */
export const LOGO_VARIANT: 'globe' | 'classic' = 'globe';
