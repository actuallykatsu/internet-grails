// @ts-check
import { copyFile } from 'node:fs/promises';
import { defineConfig, envField } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { loadSitemapMeta } from './sitemap-meta.mjs';

const { lastmod, thinDrops } = loadSitemapMeta();

/** Serve /sitemap.xml as well as /sitemap-index.xml so neither URL 404s. */
function sitemapXmlAlias() {
  return {
    name: 'sitemap-xml-alias',
    hooks: {
      /** @param {{ dir: URL }} args */
      'astro:build:done': async ({ dir }) => {
        await copyFile(new URL('sitemap-index.xml', dir), new URL('sitemap.xml', dir));
      },
    },
  };
}

export default defineConfig({
  // The address the site is built for. The deploy sets SITE_URL to
  // https://internetgrails.com. Any other address marks every page noindex (see Base.astro).
  site: process.env.SITE_URL || 'https://internetgrails.com',
  // The moderation page (D37) and thin drops stay out of the sitemap.
  integrations: [
    react(),
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname;
        if (pathname.startsWith('/mod/')) return false;
        const drop = pathname.match(/^\/drops\/([^/]+)\/$/);
        if (drop && thinDrops.has(drop[1])) return false;
        return true;
      },
      serialize(item) {
        const pathname = new URL(item.url).pathname;
        const stamp = lastmod.get(pathname);
        if (stamp) item.lastmod = stamp;
        return item;
      },
    }),
    sitemapXmlAlias(),
  ],
  prefetch: true,
  // The dev toolbar floats over the bottom of the page, where the taskbar and the
  // mobile mini player live, so it's off.
  devToolbar: { enabled: false },
  // Contact form service (D21). Both are public: they end up in the page anyway.
  env: {
    schema: {
      PUBLIC_CONTACT_ENDPOINT: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
        url: true,
      }),
      PUBLIC_CONTACT_ACCESS_KEY: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
      // Supabase (D36): the project URL and its publishable key. Both are public; the
      // database's row-level security is what protects the data. Without them, the
      // "Grail it" buttons are hidden.
      PUBLIC_SUPABASE_URL: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
        url: true,
      }),
      PUBLIC_SUPABASE_KEY: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
    },
  },
});
