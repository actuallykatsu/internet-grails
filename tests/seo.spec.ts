import { test, expect } from '@playwright/test';

test('indexable pages allow large image previews', async ({ page }) => {
  for (const url of ['/', '/about/', '/posts/twitch-ceo-dan-clancy-steps-down/', '/news/']) {
    await page.goto(url);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'max-image-preview:large',
    );
  }
  await page.goto('/mod/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('posts use article Open Graph tags and their own share image', async ({ page, request }) => {
  await page.goto('/posts/twitch-ceo-dan-clancy-steps-down/');
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
  await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute(
    'content',
    '2026-12-02T23:59:00.000Z',
  );
  await expect(page.locator('meta[property="article:modified_time"]')).toHaveAttribute(
    'content',
    '2026-12-02T23:59:00.000Z',
  );
  const image = 'https://internetgrails.com/og/posts/twitch-ceo-dan-clancy-steps-down.png';
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', image);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image);
  const hero = page.locator('img.ig-article__hero');
  await expect(hero).toBeVisible();
  await expect(hero).toHaveAttribute('src', '/og/posts/twitch-ceo-dan-clancy-steps-down.png');
  await expect(hero).toHaveAttribute('width', '1200');
  const res = await request.get('/og/posts/twitch-ceo-dan-clancy-steps-down.png');
  expect(res.ok()).toBe(true);
  const png = await res.body();
  expect(png.readUInt32BE(16)).toBeGreaterThanOrEqual(1200);
});

test('posts publish complete NewsArticle schema and a named byline', async ({ page }) => {
  await page.goto('/posts/trend-check-december-23/');
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const article = blocks.map((text) => JSON.parse(text)).find((b) => b['@type'] === 'NewsArticle');
  expect(article).toMatchObject({
    headline: 'Trend Check: December 23',
    author: {
      '@type': 'Person',
      name: 'Zachary Adams',
      url: 'https://internetgrails.com/authors/zachary-adams/',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Internet Grails LLC',
      logo: {
        '@type': 'ImageObject',
        url: 'https://internetgrails.com/favicon-512x512.png',
        width: 512,
        height: 512,
      },
    },
  });
  expect(article.datePublished).toBeTruthy();
  expect(article.dateModified).toBeTruthy();
  expect(article.image).toContain('/og/posts/trend-check-december-23.png');
  await expect(page.getByRole('link', { name: 'Zachary Adams, Founder' })).toHaveAttribute(
    'href',
    '/authors/zachary-adams/',
  );
  await expect(page.getByRole('navigation', { name: 'Related posts' })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Related posts' }).getByRole('link').first(),
  ).toHaveAttribute('href', /\/posts\//);
});

test('author, editorial and press pages are linked and crawlable', async ({ page }) => {
  await page.goto('/about/');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Zachary Adams' }).first(),
  ).toHaveAttribute('href', '/authors/zachary-adams/');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Editorial standards' }),
  ).toHaveAttribute('href', '/editorial/');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Press & media kit' }),
  ).toHaveAttribute('href', '/press/');
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link', { name: 'Press' })).toHaveAttribute('href', '/press/');
  await expect(footer.getByRole('link', { name: 'Editorial' })).toHaveAttribute(
    'href',
    '/editorial/',
  );

  await page.goto('/authors/zachary-adams/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Zachary Adams');
  await expect(page.getByRole('main')).toContainText('Founder');
  await expect(
    page.getByRole('main').getByRole('link', { name: '@internetgrails' }),
  ).toHaveAttribute('href', 'https://x.com/internetgrails');
  const person = (await page.locator('script[type="application/ld+json"]').allTextContents())
    .map((text) => JSON.parse(text))
    .find((b) => b['@type'] === 'Person');
  expect(person).toMatchObject({
    name: 'Zachary Adams',
    url: 'https://internetgrails.com/authors/zachary-adams/',
  });

  await page.goto('/editorial/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Editorial standards');
  await expect(page.getByRole('main')).toContainText('Fact-checking');
  await expect(page.getByRole('main')).toContainText('Corrections');

  await page.goto('/press/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Press & media kit');
  await expect(page.getByRole('main')).toContainText('Internet Grails LLC');
  await expect(page.getByRole('main')).toContainText('Zachary Adams');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'marketing@internetgrails.com' }),
  ).toHaveAttribute('href', 'mailto:marketing@internetgrails.com');
  await expect(page.locator('body')).not.toContainText(/@gmail\.|@yahoo\.|actuallykatsu@/i);
});

test('support, sponsor, privacy and terms pages have titles and canonicals', async ({ page }) => {
  const pages = [
    ['/support/', 'Support Internet Grails · Internet Grails'],
    ['/sponsor/', 'Sponsor Internet Grails · Internet Grails'],
    ['/privacy/', 'Privacy policy · Internet Grails'],
    ['/terms/', 'Terms of use · Internet Grails'],
  ] as const;
  for (const [href, title] of pages) {
    await page.goto(href);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://internetgrails.com${href}`,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'max-image-preview:large',
    );
  }
  await page.goto('/about/');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Support Internet Grails' }),
  ).toHaveAttribute('href', '/support/');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Sponsor Internet Grails' }),
  ).toHaveAttribute('href', '/sponsor/');
  const siteNav = page.getByRole('navigation', { name: 'Site' });
  await expect(siteNav.getByRole('link', { name: 'Support' })).toHaveAttribute('href', '/support/');
  await expect(siteNav.getByRole('link', { name: 'Sponsor' })).toHaveAttribute('href', '/sponsor/');
  await expect(siteNav.getByRole('link', { name: 'Grail TV' })).toHaveAttribute(
    'href',
    'https://grail-tv.apps.grok.bot',
  );
  await expect(siteNav.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute(
    'href',
    '/privacy/',
  );
  await expect(siteNav.getByRole('link', { name: 'Terms of use' })).toHaveAttribute(
    'href',
    '/terms/',
  );
});

test('topic hubs are real pages with canonicals and post links', async ({ page }) => {
  const hubs = [
    ['/news/', 'News', '/posts/twitch-ceo-dan-clancy-steps-down/'],
    ['/trends/', 'Trends', '/posts/trend-check-november-30/'],
    ['/memes/', 'Memes', '/drops/sample-meme-1/'],
  ] as const;
  for (const [href, heading, item] of hubs) {
    await page.goto(href);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://internetgrails.com${href}`,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    await expect(page.getByRole('main').locator(`a[href="${item}"]`)).toBeVisible();
  }
});

test('drop titles use captions, and thin drops are noindex', async ({ page, request }) => {
  await page.goto('/drops/sample-meme-1/');
  await expect(page).toHaveTitle('Sample meme drop: one image. · Internet Grails');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'max-image-preview:large',
  );

  await page.goto('/drops/sample-meme-nocaption/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Placeholder meme with no caption',
  );
  await expect(page).not.toHaveTitle(/New meme|Meme from @internetgrails/);

  await page.goto('/drops/20/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('New meme');

  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('sitemap-0.xml');
  expect(sitemap).not.toContain('/drops/20/');
});
