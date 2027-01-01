# Internet Grails

The daily hub for internet culture, dressed as a late-90s desktop. How the
site is put together is in the sections below.

## Stack

Astro 7 + TypeScript, React islands for the desktop/window manager, Markdown content collections.

## Commands

| Command              | What it does                                   |
| -------------------- | ---------------------------------------------- |
| `npm run dev`        | Dev server at http://localhost:4321            |
| `npm run build`      | Type-check, build to `dist`, then index search (Pagefind) |
| `npm run preview`    | Serve the built site (search only works here, not in dev) |
| `npm run lint`       | ESLint                                         |
| `npm run format`     | Prettier                                       |
| `npm run test:e2e`   | Playwright smoke tests (desktop + mobile): builds the site with the sample drops and serves it on port 4322, so it runs alongside `npm run dev` |
| `npm run drops:sync` | Fill in new drops from X (`-- --force` refreshes all) |

Demo tip: the boot screen plays once per tab and never with reduced motion on. Open http://localhost:4321/?boot to play it anyway.

## Where things live

- `src/lib/site.ts`: business identity (name, email, X), desktop sections, and monetization (`STRIPE_TIP_LINK`, `STRIPE_SUPPORTER_LINK`, `ADSENSE_PUBLISHER_ID`). Edit contact details and those keys here only. Leave a Stripe Payment Link empty to fall back to the support inbox. `public/ads.txt` is the AdSense authorized-sellers file and must stay in sync with the publisher ID.
- `src/content.config.ts`: the content model. Six post types: `news`, `meme-gallery`, `music-pick`, `trend-roundup`, `interview`, `daily-roundup`.
- `src/content/posts/*.md`: posts. Add `breaking: true` to a post's front matter to put it in the taskbar ticker; remove it when the story is no longer breaking. With no breaking post, the ticker shows the newest day's drops (D32), up to five headlines in all (`src/lib/ticker.ts`). Optional `updated` is the `dateModified` used in NewsArticle schema. `src/content/authors/*.json`: authors. Posts are bylined to Zachary Adams (`/authors/zachary-adams/`).
- `src/lib/dates.ts`: visible dates use US Eastern time (`America/New_York`). Machine-readable timestamps (`datetime`, JSON-LD, Open Graph, RSS `pubDate`, sitemap) stay ISO/UTC. Date-only front matter such as `date: 2026-11-30` keeps that calendar day.
- `src/components/desktop/`: window manager, desktop and taskbar. Open windows are mirrored to `?w=` so they can be linked.
- `src/components/ContactForm.tsx`: the contact form, used on `/contact` and in the desktop Contact window. It posts to the forms service in `PUBLIC_CONTACT_ENDPOINT` (see `.env.example`), or opens the email app when that is unset.
- `src/components/Search.tsx`: the Search window. Pagefind indexes article text (pages with `searchable` on `WindowPage`) after the build.
- `src/content/drops/*.json`: drops, one per X post (D25). The iPhone Shortcut adds them (setup: `docs/drops-iphone-shortcut.md`); `scripts/sync-drops.mjs` and the "Sync drops" GitHub Action copy in the post's text and media. The sync signs each request the way X's embed widget does, and falls back to FxTwitter if that CDN refuses the request. Add `"draft": true` to hide one, `"kind"` to override meme/video, `"embedOnly": true` to always use X's embed. Prettier skips this folder because the phone and the sync script write it.
- `tests/fixtures/drops/*.json`: fixed sample drops the tests use instead of the real ones (`DROPS_DIR`), so new posts never change what the tests see. CI builds the real site too, to check every real drop.
- `src/components/drops/`: the retro post card (`XPost.tsx`), X's official embed fallback (`XEmbed.tsx`), the feed and the day view. Day pages are in `src/pages/today/`.
- `src/lib/shareCards.ts` and `src/lib/shareImage.ts`: share images (D29), the picture shown when a link is shared on X, iMessage or Discord. Every page gets a 1200×630 PNG at `/og/<path>.png`, drawn at build time as a retro window with the page's title bar, title and summary. Add a page to `buildShareCards` to give it its own; pages left out use the homepage's. Each drop's card shows the drop's picture (a video's poster with a play button), downloaded from X at build time and kept in `.cache/share-pictures/` (git-ignored; CI caches it); if the download fails, the card is drawn as text only (D34).
- `src/pages/privacy.astro`, `terms.astro` and `guidelines.astro`: the policy pages (D35), linked from About, the desktop About window and the contact form. Their list and "last updated" date are `POLICIES` in `src/lib/site.ts`; update the privacy policy before any feature that stores visitors' data goes live, including ads or checkout.
- `src/pages/support.astro` and `sponsor.astro`: reader tips and labeled sponsorship inquiries. Stripe buttons use the Payment Links in `site.ts` (custom one-time tip from $1 with a $5 preset, and $5/month support), or fall back to `marketing@internetgrails.com` if a link is emptied.
- `src/pages/editorial.astro`, `press.astro`, `authors/zachary-adams.astro`, and the topic hubs `news/`, `trends/` and `memes/`: crawlable E-E-A-T and section pages, linked from About and the page footer.
- `src/pages/rss.xml.ts`: the RSS feed of articles at `/rss.xml`. `src/pages/drops.xml.ts`: the drops feed at `/drops.xml` (D32), the newest 60 drops with their pictures, each linking to the drop's own page. `src/pages/drops/[id].astro`: a page per drop at `/drops/<id>/` (D34), the link to share; every drop card has a Share button (the share sheet on phones, copy link elsewhere) and its title bar's time links there.
- `src/layouts/WindowPage.astro`: real-URL pages (articles, Contact, About) shown as a maximized window.
- `src/styles/tokens.css`: design tokens.
- `src/components/player/GrailPlayer.tsx`: the background player, kept alive across pages from `Base.astro`. Playlist in `src/lib/tracks.ts`. Shared open/minimize/mute state in `src/lib/player.ts`.

## Grail Player music

The player plays two public-domain tracks in `public/audio/` (recompressed to 96 kbps, about 3.9 MB together). The Modal Soul article is a separate post and is not what the player plays. Tapping play starts the sound; the player is not muted.

| Track | Artist | License | Source |
| --- | --- | --- | --- |
| Everything Is Okay | OE Beats | CC0 1.0 | https://archive.org/details/oe-beats-everything-is-okay |
| Cyber Haze (from Faded Memory) | Joseph Sacco | CC0 1.0 | https://archive.org/details/faded-memory-joseph-sacco |
- `src/components/icons/pixelIcons.ts`: the pixel icons, one text grid per icon (D16). The Grail TV desktop icon and the Grail TV links in the top bar, phone menu and footer open `https://grail-tv.apps.grok.bot` (`GRAIL_TV` in `src/lib/site.ts`).
- `src/components/Logo.astro`: the logo (`full` wordmark or compact `mark`). Its paths come from `nostalgia_logo_v1.png`; after changing the artwork, run `node scripts/trace-logo.mjs` (and update `SPARKLE_HINTS` / `FOREGROUND_HINTS` there if sparkles or the pieces in front of the globe move). The spinning globe lives in `src/components/logo/globe.ts`; set `LOGO_VARIANT = 'classic'` in `src/lib/site.ts` to go back to the flat logo.
- `src/lib/holiday.ts`: the seasonal snow theme (falling snow, taskbar lights, window snow caps). Set `enabled` to `false` to turn it off. The snow and Auld Lang Syne turn themselves off at 11:00 AM Eastern on January 1, 2027, including on a copy of the site that was built earlier or a page left open.
- `src/lib/nye.ts`, `src/components/desktop/NewYearCountdown.tsx`, and `src/components/desktop/NewYearDecor.tsx`: the New Year's 2027 countdown on the desktop, plus pixel fireworks and balloons. Hidden until December 25, 2026 at midnight Eastern, counts down to January 1, 2027 midnight Eastern, then a short fireworks takeover and a lasting Happy New Year 2027 state until 11:00 AM Eastern on January 1, then hides. Fireworks stay off when the visitor prefers reduced motion. Add `?now=` with an ISO timestamp to preview a moment (the clock then ticks forward from that instant). `?nye=preview` starts a 10-second countdown into the takeover; `?nye=after` shows the post-midnight state. Those preview parameters do nothing unless they are present.
- `src/lib/theme2027.ts` and `src/styles/theme-2027.css`: an optional 2027 theme. `?nye=modern` shows it immediately; `?nye=upgrade` plays a short install reveal, then applies it. The midnight flag `THEME_2027.enabledAtMidnight` stays `false` until the owner approves, so normal visits and midnight itself keep the retro desktop.

## New Year music

The tray player that used to loop Christmas Hearth now loops an original chiptune Auld Lang Syne (`public/audio/auld-lang-syne.mp3`, 64 kbps mono). Same play/pause, volume, autoplay, and mute behavior. The traditional Scottish melody is public domain; this recording was synthesized in `scripts/render-auld-lang-syne.py` and is dedicated to the public domain under CC0 1.0.

## Supabase ("Grail it" likes and comments)

The "Grail it" button on every drop (D36) and the comments under each drop's page (D37) live in a Supabase project. The site stays static: browsers talk to Supabase directly, and the database's row-level security decides what they may do.

- `supabase/migrations/`: the database setup, as SQL. To apply a new file, paste it into the Supabase dashboard's **SQL Editor** and click **Run**. Each file is safe to run twice.
- `src/lib/supabase.ts`: the one shared connection, loaded only when needed.
- `src/lib/grails.ts`: totals (one request per page, for every button on it), the visitor's own grails, and the toggle. `src/components/GrailButton.tsx`: the button.
- `src/components/Comments.tsx`: the chat-style comments window on each drop page, with email sign-in, screen names, replies, Report and Delete. `src/components/ModQueue.tsx` and `/mod/`: the moderation page (Hide, Ban). To make someone a moderator, once they've signed in and picked a screen name, run the `update public.profiles set moderator = true ...` line at the end of `supabase/migrations/20261124010000_comments.sql` with their name.
- The build needs `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_KEY` (the publishable key, `sb_publishable_...`). Both are public. Locally they go in `.env` (see `.env.example`); the deploy reads them from the repository's Actions **variables**. Without them, the buttons are hidden. Never put the secret key (`sb_secret_...` or `service_role`) in the site, `.env` or chat.
- In the dashboard, **Authentication → Sign In / Providers → Allow anonymous sign-ins** must be on: a visitor's first grail (or report) signs them in anonymously.
- Comment sign-in is an emailed link. **Authentication → URL Configuration** needs the Site URL `https://internetgrails.com` and the Redirect URLs `https://internetgrails.com/**` and `http://localhost:4321/**`, so links lead back to the drop the visitor was on. Supabase's built-in email sender allows only a few emails an hour; connect a sending service (Resend, say) under **Authentication → Emails → SMTP Settings** before launch.
- Free Supabase projects pause after a week without activity. The "Keep Supabase awake" Action (`.github/workflows/keepalive.yml`) asks the database for a grail total once a day so that never happens. If it fails, check the project in the Supabase dashboard (restore it if it's paused).
- Tests and CI use a fake project (`https://grails.example.test`) whose requests the tests answer, so they never touch the real one.

## Deploy

Every push to `main` (and every finished "Sync drops" run, so new drops show up) builds the site and publishes it to GitHub Pages at https://internetgrails.com (`.github/workflows/deploy.yml`). The build sets `SITE_URL` to that address, so canonical links and share images point at the live site. Pages are indexable. A build for any other address stays `noindex`.

Work happens on branches: `main` is what's live, so each feature gets its own branch and is merged into `main` when it's finished. CI checks every branch push; only `main` deploys. A push that only adds drops doesn't deploy by itself: the deploy runs once "Sync drops" has filled the drop in.

To build the live site locally: `SITE_URL=https://internetgrails.com npm run build`. Omitting `SITE_URL` uses the same address.

DNS at Network Solutions:

1. Apex **A** records: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
2. **CNAME** for `www` pointing at `actuallykatsu.github.io`.

`public/CNAME` is `internetgrails.com`, which is the hostname GitHub Pages serves. After the certificate is issued, enforce HTTPS on the Pages settings page. Verifying `internetgrails.com` in the GitHub account's Pages settings stops another account from claiming it. For the contact form, set `PUBLIC_CONTACT_ENDPOINT` and `PUBLIC_CONTACT_ACCESS_KEY` under Settings → Secrets and variables → Actions → **Variables**.

## Placeholders to replace

- Contact form: set `PUBLIC_CONTACT_ENDPOINT` (and `PUBLIC_CONTACT_ACCESS_KEY` for Web3Forms) once a forms-service account exists. Copy `.env.example` to `.env` locally; for the deployed site, set them as build environment variables. Until then it opens the email app.
- `public/samples/` media stays for the test fixtures in `tests/fixtures/drops`. It is not used by any published post.
