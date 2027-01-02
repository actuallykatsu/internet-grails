import { test, expect, type Locator, type Page } from '@playwright/test';
import { HOLIDAY, holidayActive } from '../src/lib/holiday';
import { copyrightYear } from '../src/lib/copyright';
import { nyeState } from '../src/lib/nye';

// Islands ignore clicks until React hydrates; Astro removes the `ssr` attribute when done.
async function hydrated(page: Page) {
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

// Skip the boot screen in every test, like a returning visitor.
// Keep tests off X's servers: the official embed then stays a plain link (D25).
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('ig-booted', '1'));
  await page.route('https://platform.twitter.com/**', (route) => route.abort());
  // The fake Supabase project (D36): no grails anywhere unless a test says otherwise.
  await page.route('https://grails.example.test/**', (route) => route.fulfill({ json: [] }));
});

test('holiday theme ends at 11:00 AM Eastern on January 1, 2027', () => {
  expect(holidayActive(new Date('2026-12-25T18:00:00Z'))).toBe(HOLIDAY.enabled);
  expect(holidayActive(new Date('2027-01-01T10:59:00-05:00'))).toBe(HOLIDAY.enabled);
  expect(holidayActive(new Date('2027-01-01T10:59:59.999-05:00'))).toBe(HOLIDAY.enabled);
  // Off even if the flag is still true.
  expect(holidayActive(new Date('2027-01-01T11:00:00-05:00'))).toBe(false);
  expect(holidayActive(new Date('2027-01-02T10:00:00-05:00'))).toBe(false);
});

/** Pin the browser before the cutoff, or report that this build already omitted the extras. */
async function seasonalBuild(page: Page): Promise<boolean> {
  const html = await (await page.request.get('/')).text();
  const built = html.includes('data-holiday="on"');
  if (built) await page.clock.setFixedTime(new Date('2027-01-01T10:59:00-05:00'));
  return built;
}

test('falling snow does not block the desktop', async ({ page }) => {
  const built = await seasonalBuild(page);
  await page.goto('/');
  if (!built) {
    await expect(page.locator('html')).not.toHaveAttribute('data-holiday', 'on');
    await expect(page.locator('#ig-snow')).toHaveCount(0);
    return;
  }
  await expect(page.locator('html')).toHaveAttribute('data-holiday', 'on');
  const snow = page.locator('#ig-snow');
  await expect(snow).toBeVisible();
  await expect(snow).toHaveCSS('pointer-events', 'none');
  const icon = page.getByRole('button', { name: 'Memes' });
  const hitsIcon = await icon.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return el.contains(top);
  });
  expect(hitsIcon).toBe(true);
});

test('falling snow is off when motion is reduced', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const built = await seasonalBuild(page);
  await page.goto('/');
  if (!built) {
    await expect(page.locator('#ig-snow')).toHaveCount(0);
    return;
  }
  await expect(page.locator('html')).toHaveAttribute('data-holiday', 'on');
  await expect(page.locator('#ig-snow')).toBeHidden();
});

test('seasonal extras are on at 10:59 and off at 11:00 AM Eastern', async ({ page }) => {
  const built = await seasonalBuild(page);
  await page.goto('/');
  await hydrated(page);
  if (built) {
    await expect(page.locator('.ig-nye')).toHaveAttribute('data-kind', 'celebrate');
    await expect(page.locator('.ig-nye')).toContainText('Happy New Year 2027!');
    await expect(page.locator('.ig-nye-decor')).toBeVisible();
    await expect(page.locator('#ig-snow')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-holiday', 'on');
    const audio = page.locator('audio[data-ig-audio="carol"]');
    await expect(audio).toHaveCount(1);
    await expect(audio).toHaveAttribute('src', '/audio/auld-lang-syne.mp3');
  }

  await page.clock.setFixedTime(new Date('2027-01-01T11:00:00-05:00'));
  await page.goto('/');
  await hydrated(page);
  await expect(page.locator('.ig-nye')).toHaveCount(0);
  await expect(page.locator('.ig-nye-decor')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-nye');
  await expect(page.locator('html')).not.toHaveAttribute('data-holiday', 'on');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', '2027');
  if (built) await expect(page.locator('#ig-snow')).toBeHidden();
  else await expect(page.locator('#ig-snow')).toHaveCount(0);
  await expect(page.locator('.ig-carol')).toBeHidden();
  await page.keyboard.press('a');
  expect(
    await page
      .locator('audio[data-ig-audio="carol"]')
      .evaluateAll((els) => els.every((el) => (el as HTMLAudioElement).paused)),
  ).toBe(true);
  await expect(page.locator('audio[data-ig-audio="player"]')).toHaveCount(1);
  await expect(page.locator('.ig-legal')).toContainText('© 2027 Internet Grails LLC');

  // Explicit previews keep working after the cutoff.
  await page.goto('/?nye=after');
  await expect(page.locator('.ig-nye')).toHaveAttribute('data-kind', 'celebrate');
  await page.goto('/?nye=preview');
  await expect(page.locator('.ig-nye')).toHaveAttribute('data-kind', 'countdown');

  // Client-side navigation must not bring the seasonal extras back.
  await page.goto('/');
  await hydrated(page);
  await page.locator('.ig-legal a[href="/about/"]').click();
  await page.waitForURL('**/about/');
  await expect(page.locator('html')).not.toHaveAttribute('data-holiday', 'on');
  await expect(page.locator('.ig-carol')).toBeHidden();
});

test('an open page drops all seasonal extras when 11:00 AM Eastern arrives', async ({ page }) => {
  const html = await (await page.request.get('/')).text();
  test.skip(!html.includes('data-holiday="on"'), 'this build is from after the seasonal cutoff');
  await page.clock.install({ time: new Date('2027-01-01T10:59:00-05:00') });
  await page.goto('/');
  await hydrated(page);
  await expect(page.locator('.ig-nye')).toHaveAttribute('data-kind', 'celebrate');
  await expect(page.locator('#ig-snow')).toBeVisible();

  const audio = page.locator('audio[data-ig-audio="carol"]');
  await page.keyboard.press('a');
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);

  await page.clock.pauseAt(new Date('2027-01-01T10:59:58-05:00'));
  await expect(page.locator('html')).toHaveAttribute('data-holiday', 'on');
  await page.clock.runFor(2500);

  await expect(page.locator('.ig-nye')).toHaveCount(0);
  await expect(page.locator('.ig-nye-decor')).toHaveCount(0);
  await expect(page.locator('#ig-snow')).toBeHidden();
  await expect(page.locator('html')).not.toHaveAttribute('data-holiday', 'on');
  await expect(page.locator('.ig-carol')).toBeHidden();
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  await page.keyboard.press('a');
  await page.clock.runFor(1000);
  expect(await audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  await expect(page.locator('.ig-legal')).toContainText('© 2027 Internet Grails LLC');
});

test('desktop loads with icons and taskbar', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: 'Follow @internetgrails on X' }).first(),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Memes' })).toBeVisible();
  // Phones swap the Start button for a status bar (D20).
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible({ visible: !isMobile });
  await expect(page.locator('.ig-phone-status')).toBeVisible({ visible: isMobile });
});

const GRAIL_TV_HREF = 'https://grail-tv.apps.grok.bot';

async function expectGrailTvLink(link: Locator) {
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', GRAIL_TV_HREF);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
}

test('Grail TV desktop icon and chrome links open the TV app', async ({ page, isMobile }) => {
  await page.goto('/');
  await hydrated(page);

  const icon = page.locator('.ig-icons').getByRole('link', { name: 'Grail TV' });
  await icon.scrollIntoViewIfNeeded();
  await expectGrailTvLink(icon);
  await expect(icon.locator('svg.ig-pixel')).toBeVisible();
  await expect(icon.locator('.ig-icon__label')).toHaveText('Grail TV');

  const iconBox = await icon.boundingBox();
  const playerBox = await page.getByRole('button', { name: 'Grail Player' }).boundingBox();
  expect(iconBox).toBeTruthy();
  expect(playerBox).toBeTruthy();
  expect(iconBox!.width).toBeGreaterThan(40);
  expect(iconBox!.height).toBeGreaterThan(40);

  const icons = page.locator('.ig-icons .ig-icon');
  const count = await icons.count();
  const boxes = [];
  for (let i = 0; i < count; i++) {
    const box = await icons.nth(i).boundingBox();
    expect(box, `icon ${i}`).toBeTruthy();
    boxes.push(box!);
  }
  const viewport = page.viewportSize()!;
  for (const box of boxes) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const overlap =
        a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
      expect(overlap, `icons ${i} and ${j} overlap`).toBe(false);
    }
  }

  const overflowX = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(overflowX).toBe(false);

  if (isMobile) {
    await page.getByRole('button', { name: 'Menu' }).tap();
    const menu = page.getByRole('navigation', { name: 'Site menu' });
    await expectGrailTvLink(menu.getByRole('link', { name: 'Grail TV' }));
    await page.keyboard.press('Escape');
  } else {
    const nav = page.getByRole('navigation', { name: 'Support' });
    await expectGrailTvLink(nav.getByRole('link', { name: 'Grail TV' }));
    await expect(nav.getByRole('link', { name: 'Sponsor' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Support' })).toBeVisible();

    await page.getByRole('button', { name: 'Start' }).click();
    const start = page.getByRole('menu', { name: 'Start menu' });
    await expectGrailTvLink(start.getByRole('menuitem', { name: 'Grail TV' }));
    await page.keyboard.press('Escape');
  }

  await page.goto('/about/');
  const footer = page.getByRole('navigation', { name: 'Site' });
  await expectGrailTvLink(footer.getByRole('link', { name: 'Grail TV' }));
});

test('support button and sponsor link sit in the site chrome', async ({ page, isMobile }) => {
  await page.goto('/');
  await hydrated(page);

  if (isMobile) {
    const status = page.locator('.ig-phone-status');
    const support = status.getByRole('link', { name: 'Support' });
    await expect(support).toBeVisible();
    await expect(support).toHaveAttribute('href', '/support/');
    await expect(support.locator('svg.ig-support-icon')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Support' })).toBeHidden();

    await page.getByRole('button', { name: 'Menu' }).tap();
    const menu = page.getByRole('navigation', { name: 'Site menu' });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Support' })).toHaveAttribute('href', '/support/');
    await expect(menu.getByRole('link', { name: 'Sponsor' })).toHaveAttribute('href', '/sponsor/');
    await menu.getByRole('link', { name: 'Sponsor' }).tap();
  } else {
    const nav = page.getByRole('navigation', { name: 'Support' });
    const support = nav.getByRole('link', { name: 'Support' });
    await expect(support).toBeVisible();
    await expect(support).toHaveAttribute('href', '/support/');
    await expect(support.locator('svg.ig-support-icon')).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Sponsor' })).toHaveAttribute('href', '/sponsor/');

    await page.getByRole('button', { name: 'Start' }).click();
    const start = page.getByRole('menu', { name: 'Start menu' });
    await expect(start.getByRole('menuitem', { name: 'Support' })).toHaveAttribute(
      'href',
      '/support/',
    );
    await expect(start.getByRole('menuitem', { name: 'Sponsor' })).toHaveAttribute(
      'href',
      '/sponsor/',
    );
    await page.keyboard.press('Escape');
    await nav.getByRole('link', { name: 'Sponsor' }).click();
  }

  await expect(page).toHaveURL(/\/sponsor\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sponsor Internet Grails');

  await page.goto('/support/');
  await hydrated(page);
  if (isMobile) {
    await expect(
      page.locator('.ig-phone-status').getByRole('link', { name: 'Support' }),
    ).toHaveAttribute('aria-current', 'page');
  } else {
    await expect(
      page.getByRole('navigation', { name: 'Support' }).getByRole('link', { name: 'Support' }),
    ).toHaveAttribute('aria-current', 'page');
  }

  await page.goto('/about/');
  const footer = page.getByRole('navigation', { name: 'Site' });
  await expect(footer.getByRole('link', { name: 'Support' })).toHaveAttribute('href', '/support/');
  await expect(footer.getByRole('link', { name: 'Sponsor' })).toHaveAttribute('href', '/sponsor/');
  await expect(footer.getByRole('link', { name: 'Grail TV' })).toHaveAttribute(
    'href',
    'https://grail-tv.apps.grok.bot',
  );
});

test('?boot plays the boot screen even for a returning, reduced-motion visitor', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?boot');
  const boot = page.getByRole('dialog', { name: 'Starting Internet Grails' });
  await expect(boot).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(boot).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Memes' })).toBeVisible();
});

// X's video server refuses requests that name another site as the referrer (D28).
test('pages send no referrer to other sites, so X videos play', async ({ page }) => {
  for (const url of ['/', '/today/']) {
    await page.goto(url);
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'same-origin');
  }
});

test('YouTube embeds send a referrer and X videos do not', async ({ page }) => {
  await page.goto('/posts/trend-check-november-30/');
  const frames = page.locator('iframe[src*="youtube"]');
  await expect(frames.first()).toBeAttached();
  const count = await frames.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const frame = frames.nth(i);
    await expect(frame).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    await expect(frame).toHaveAttribute('src', /youtube-nocookie\.com\/embed\//);
  }
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'same-origin');

  await page.goto('/?w=videos');
  await hydrated(page);
  const video = page
    .getByRole('dialog', { name: /Videos/ })
    .locator('video')
    .first();
  await expect(video).toHaveAttribute('referrerpolicy', 'no-referrer');
});

test('grail player audio file is hosted and not muted', async ({ page, request }) => {
  await page.goto('/');
  await hydrated(page);
  const audio = page.locator('audio[data-ig-audio="player"]');
  const src = await audio.getAttribute('src');
  expect(src).toMatch(/\/audio\/.+\.mp3$/);
  const res = await request.get(src!);
  expect(res.ok(), src ?? '').toBe(true);
  expect(res.headers()['content-type'] ?? '').toMatch(/audio|mpeg/);
  expect(await audio.evaluate((el: HTMLAudioElement) => el.muted)).toBe(false);
});

test('santa greeting is gone from the desktop', async ({ page, request }) => {
  const hosted = await request.get('/audio/santa-greeting.mp3');
  expect(hosted.ok()).toBe(false);
  await page.goto('/');
  await hydrated(page);
  await expect(page.getByRole('dialog', { name: 'santa.bmp - Paint' })).toHaveCount(0);
  await expect(page.locator('audio[data-ig-audio="santa"]')).toHaveCount(0);
  await expect(page.locator('.ig-paint')).toHaveCount(0);
  await expect(page.getByText('Happy holidays from Internet Grails!')).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Pixel art Santa waving' })).toHaveCount(0);
});

test('new year countdown stays hidden before December 25, 2026 Eastern', async ({ page }) => {
  expect(nyeState(new Date('2026-12-23T14:00:00Z')).kind).toBe('hidden');
  expect(nyeState(new Date('2026-12-25T04:59:59Z')).kind).toBe('hidden');
  expect(nyeState(new Date('2026-12-25T05:00:00Z')).kind).toBe('countdown');
  expect(nyeState(new Date('2027-01-01T04:59:59Z')).kind).toBe('countdown');
  expect(nyeState(new Date('2027-01-01T05:00:00Z')).kind).toBe('celebrate');
  expect(nyeState(new Date('2027-01-01T10:59:00-05:00')).kind).toBe('celebrate');
  expect(nyeState(new Date('2027-01-01T10:59:59.999-05:00')).kind).toBe('celebrate');
  expect(nyeState(new Date('2027-01-01T11:00:00-05:00')).kind).toBe('hidden');
  expect(nyeState(new Date('2027-01-02T10:00:00-05:00')).kind).toBe('hidden');

  await page.goto('/?now=2026-12-23T14:34:00.000Z');
  await hydrated(page);
  await expect(page.locator('.ig-nye')).toHaveCount(0);
  await expect(page.locator('.ig-nye-decor')).toHaveCount(0);
  await expect(page.getByText('New Year 2027')).toHaveCount(0);

  // `?now=` ticks forward with real time, so leave enough margin for hydration.
  await page.goto('/?now=2026-12-25T04:50:00.000Z');
  await hydrated(page);
  await expect(page.locator('.ig-nye')).toHaveCount(0);
  await expect(page.locator('.ig-nye-decor')).toHaveCount(0);
});

test('new year countdown renders and ticks from December 25, 2026 Eastern', async ({ page }) => {
  await page.goto('/?now=2026-12-25T05:00:00.000Z');
  await hydrated(page);
  const countdown = page.locator('.ig-nye');
  await expect(countdown).toBeVisible();
  await expect(countdown).toHaveAttribute('data-kind', 'countdown');
  await expect(countdown.locator('.ig-nye__title')).toHaveText('New Year 2027');
  await expect(countdown.locator('.ig-nye__num')).toHaveCount(4);
  const seconds = countdown.locator('.ig-nye__num').nth(3);
  await expect(seconds).toHaveText(/^\d{2}$/);
  const first = await seconds.textContent();
  await expect.poll(async () => seconds.textContent(), { timeout: 4000 }).not.toBe(first);

  const box = await countdown.boundingBox();
  const memes = await page.getByRole('button', { name: 'Memes' }).boundingBox();
  expect(box).toBeTruthy();
  expect(memes).toBeTruthy();
  const overlapsMemes =
    box!.x < memes!.x + memes!.width &&
    box!.x + box!.width > memes!.x &&
    box!.y < memes!.y + memes!.height &&
    box!.y + box!.height > memes!.y;
  expect(overlapsMemes).toBe(false);
  await expect(countdown).toHaveCSS('pointer-events', 'none');
});

test('new year countdown stays above the fold on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout only');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?now=2026-12-25T17:00:00.000Z');
  await hydrated(page);
  const countdown = page.locator('.ig-nye');
  await expect(countdown).toBeVisible();
  await expect(countdown).toHaveCSS('position', 'relative');
  await expect(countdown).toHaveCSS('z-index', '3');

  const box = await countdown.boundingBox();
  const follow = await page.locator('.ig-landing-follow .ig-follow').boundingBox();
  const memes = await page.getByRole('button', { name: 'Memes' }).boundingBox();
  const taskbar = await page.locator('.ig-taskbar').boundingBox();
  expect(box).toBeTruthy();
  expect(follow).toBeTruthy();
  expect(memes).toBeTruthy();
  expect(taskbar).toBeTruthy();
  expect(box!.y).toBeGreaterThan(follow!.y + follow!.height - 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(memes!.y + 1);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  expect(box!.y + box!.height).toBeLessThanOrEqual(taskbar!.y + 1);

  const coveredByIcon = await countdown.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + 8);
    return Boolean(top?.closest('.ig-icon, .ig-taskbar, .ig-phone-status'));
  });
  expect(coveredByIcon).toBe(false);

  const icon = page.getByRole('button', { name: 'Memes' });
  const hitsIcon = await icon.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return el.contains(top);
  });
  expect(hitsIcon).toBe(true);
});

test('new year fireworks and balloons decorate the desktop without blocking clicks', async ({
  page,
}) => {
  await page.goto('/?now=2026-12-25T17:00:00.000Z');
  await hydrated(page);
  const decor = page.locator('.ig-nye-decor');
  await expect(decor).toBeVisible();
  await expect(decor).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('.ig-nye-fireworks')).toBeVisible();
  await expect(page.locator('.ig-nye-fireworks')).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('.ig-nye-balloon')).toHaveCount(5);
  await expect(page.locator('.ig-nye-balloon').first()).toHaveCSS('pointer-events', 'none');

  const icon = page.getByRole('button', { name: 'Memes' });
  const hitsIcon = await icon.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return el.contains(top);
  });
  expect(hitsIcon).toBe(true);
});

test('new year fireworks stay off when motion is reduced', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?now=2026-12-25T17:00:00.000Z');
  await hydrated(page);
  await expect(page.locator('.ig-nye-decor')).toBeVisible();
  await expect(page.locator('.ig-nye-fireworks')).toBeHidden();
  await expect(page.locator('.ig-nye-balloon').first()).toBeVisible();
  await expect(page.locator('.ig-nye-balloon').first()).toHaveCSS('animation-name', 'none');
});

test('new year countdown shows Happy New Year 2027 at midnight Eastern', async ({ page }) => {
  await page.goto('/?now=2027-01-01T05:00:00.000Z');
  await hydrated(page);
  const countdown = page.locator('.ig-nye');
  await expect(countdown).toBeVisible();
  await expect(countdown).toHaveAttribute('data-kind', 'celebrate');
  await expect(countdown).toContainText('HAPPY NEW YEAR');
  await expect(countdown).toContainText('2027');
  await expect(countdown).toContainText('Happy New Year 2027!');
  await expect(countdown).not.toHaveAttribute('data-burst', 'on');

  await page.goto('/?now=2027-01-01T10:59:00-05:00');
  await hydrated(page);
  await expect(page.locator('.ig-nye')).toHaveAttribute('data-kind', 'celebrate');

  await page.goto('/?now=2027-01-01T11:00:00-05:00');
  await hydrated(page);
  await expect(page.locator('.ig-nye')).toHaveCount(0);
});

test('new year countdown turns into the takeover when it hits 0', async ({ page }) => {
  await page.goto('/?now=2027-01-01T04:59:40.000Z');
  await hydrated(page);
  const countdown = page.locator('.ig-nye');
  await expect(countdown).toHaveAttribute('data-kind', 'countdown');
  await expect(countdown).toHaveAttribute('data-kind', 'celebrate', { timeout: 25_000 });
  await expect(countdown).toHaveAttribute('data-burst', 'on');
  await expect(countdown.locator('.ig-nye__happy')).toHaveText('HAPPY NEW YEAR');
  await expect(countdown.locator('.ig-nye__year')).toHaveText('2027');
  await expect(page.locator('html')).toHaveAttribute('data-nye', 'burst');
  await expect(page.locator('.ig-nye-decor')).toHaveAttribute('data-phase', 'burst');
});

test('nye preview parameters do not change a normal visit', async ({ page }) => {
  await page.goto('/?now=2026-12-31T17:00:00.000Z');
  await hydrated(page);
  await expect(page.locator('.ig-nye')).toHaveAttribute('data-kind', 'countdown');
  await expect(page.locator('.ig-nye')).not.toHaveAttribute('data-preview');
});

test('nye preview counts down ten seconds into the takeover', async ({ page }) => {
  await page.goto('/?nye=preview');
  await hydrated(page);
  const countdown = page.locator('.ig-nye');
  await expect(countdown).toHaveAttribute('data-preview', 'preview');
  await expect(countdown).toHaveAttribute('data-kind', 'countdown');
  await expect(countdown).toHaveAttribute('data-kind', 'celebrate', { timeout: 20_000 });
  await expect(countdown).toHaveAttribute('data-burst', 'on');
  await expect(countdown).toContainText('HAPPY NEW YEAR');
});

test('nye after preview shows the post-midnight state', async ({ page }) => {
  await page.goto('/?nye=after');
  await hydrated(page);
  const countdown = page.locator('.ig-nye');
  await expect(countdown).toHaveAttribute('data-preview', 'after');
  await expect(countdown).toHaveAttribute('data-kind', 'celebrate');
  await expect(countdown).not.toHaveAttribute('data-burst', 'on');
  await expect(countdown).toContainText('HAPPY NEW YEAR');
  await expect(countdown).toContainText('2027');
});

test('new year celebration stays above the fold on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout only');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?nye=after');
  await hydrated(page);
  const countdown = page.locator('.ig-nye');
  const wordmark = page.locator('.ig-desktop__wordmark');
  await expect(countdown).toBeVisible();
  await expect(wordmark).toBeVisible();
  await expect(countdown).toHaveCSS('position', 'relative');

  const box = await countdown.boundingBox();
  const mark = await wordmark.boundingBox();
  const follow = await page.locator('.ig-landing-follow .ig-follow').boundingBox();
  const memes = await page.getByRole('button', { name: 'Memes' }).boundingBox();
  const taskbar = await page.locator('.ig-taskbar').boundingBox();
  expect(box).toBeTruthy();
  expect(mark).toBeTruthy();
  expect(follow).toBeTruthy();
  expect(memes).toBeTruthy();
  expect(taskbar).toBeTruthy();
  expect(mark!.y).toBeGreaterThanOrEqual(0);
  expect(mark!.y + mark!.height).toBeLessThanOrEqual(844);
  expect(box!.y).toBeGreaterThan(follow!.y + follow!.height - 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(memes!.y + 1);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  expect(box!.y + box!.height).toBeLessThanOrEqual(taskbar!.y + 1);

  const icon = page.getByRole('button', { name: 'Memes' });
  const hitsIcon = await icon.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return el.contains(top);
  });
  expect(hitsIcon).toBe(true);
  const followHit = await page.locator('.ig-landing-follow .ig-follow').evaluate((el) => {
    const box = el.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return el.contains(top);
  });
  expect(followHit).toBe(true);
});

test('2027 theme stays off for a normal visit and at midnight', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', '2027');
  await expect(page.locator('#ig-upgrade')).toBeHidden();

  await page.goto('/?now=2027-01-01T05:00:00.000Z');
  await hydrated(page);
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', '2027');
});

test('nye modern preview applies the 2027 theme', async ({ page }) => {
  await page.goto('/?nye=modern');
  await hydrated(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', '2027');
  await expect(page.locator('#ig-upgrade')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Memes' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Follow @internetgrails on X' }).first(),
  ).toBeVisible();
});

test('nye upgrade preview plays the reveal and then the 2027 theme', async ({ page }) => {
  await page.goto('/?nye=upgrade');
  const reveal = page.locator('#ig-upgrade');
  await expect(reveal).toBeVisible();
  await expect(reveal).toContainText('Installing Internet Grails 2027');
  await expect(page.locator('html')).toHaveAttribute('data-theme', '2027', { timeout: 8_000 });
  await expect(page.getByRole('button', { name: 'Memes' })).toBeVisible();
});

test('2027 theme stays readable on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout only');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?nye=modern');
  await hydrated(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', '2027');
  const follow = page.locator('.ig-landing-follow .ig-follow');
  const memes = page.getByRole('button', { name: 'Memes' });
  await expect(follow).toBeVisible();
  await expect(memes).toBeVisible();
  const followBox = await follow.boundingBox();
  const iconBox = await memes.boundingBox();
  expect(followBox).toBeTruthy();
  expect(iconBox).toBeTruthy();
  expect(followBox!.y).toBeGreaterThanOrEqual(0);
  expect(iconBox!.y + iconBox!.height).toBeLessThanOrEqual(844);
  const hitsIcon = await memes.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return el.contains(top);
  });
  expect(hitsIcon).toBe(true);
});

test('auld lang syne plays faintly and can be paused or turned down', async ({ page, request }) => {
  test.skip(!(await seasonalBuild(page)), 'the New Year bed plays while the holiday theme is on');
  const gone = await request.get('/audio/christmas-hearth.mp3');
  expect(gone.ok()).toBe(false);
  await page.goto('/');
  await hydrated(page);
  const audio = page.locator('audio[data-ig-audio="carol"]');
  const src = await audio.getAttribute('src');
  expect(src).toMatch(/\/audio\/auld-lang-syne\.mp3$/);
  const res = await request.get(src!);
  expect(res.ok(), src ?? '').toBe(true);
  expect(res.headers()['content-type'] ?? '').toMatch(/audio|mpeg/);
  const body = await res.body();
  expect(body.length).toBeGreaterThan(10_000);
  expect(await audio.evaluate((el: HTMLAudioElement) => el.loop)).toBe(true);
  expect(await audio.evaluate((el: HTMLAudioElement) => el.muted)).toBe(false);
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.volume)).toBeCloseTo(0.18, 2);

  const controls = page.getByRole('group', { name: 'Auld Lang Syne' });
  await expect(controls).toBeVisible();
  const toggle = controls.getByRole('button');
  const paused = await audio.evaluate((el: HTMLAudioElement) => el.paused);
  await expect(toggle).toHaveAttribute(
    'aria-label',
    paused ? 'Play Auld Lang Syne' : 'Pause Auld Lang Syne',
  );
  await expect(toggle).toHaveAttribute('aria-pressed', paused ? 'false' : 'true');

  // Autoplay is often blocked until the first key or click. A pause the visitor
  // already asked for must not be undone by that gesture.
  if (paused) {
    await page.keyboard.press('a');
    await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  }
  await expect(controls.getByRole('button', { name: 'Pause Auld Lang Syne' })).toBeVisible();

  await controls.getByRole('button', { name: 'Pause Auld Lang Syne' }).click();
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  await expect(controls.getByRole('button', { name: 'Play Auld Lang Syne' })).toBeVisible();
  await page.keyboard.press('a');
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);

  const slider = controls.getByRole('slider', { name: 'Auld Lang Syne volume' });
  await expect(slider).toHaveValue('18');
  await slider.fill('6');
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.volume)).toBeCloseTo(0.06, 2);

  await controls.getByRole('button', { name: 'Play Auld Lang Syne' }).click();
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.volume)).toBeCloseTo(0.06, 2);
  await expect(controls.getByRole('button', { name: 'Pause Auld Lang Syne' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('pages share one branded card', async ({ page, request }) => {
  const card = 'https://internetgrails.com/og.png';
  for (const url of ['/', '/about/', '/today/']) {
    await page.goto(url);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', card);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', card);
  }
  await page.goto('/posts/trend-check-november-30/');
  const postCard = 'https://internetgrails.com/og/posts/trend-check-november-30.png';
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', postCard);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', postCard);
  const res = await request.get('/og.png');
  expect(res.ok()).toBe(true);
  expect(res.headers()['content-type']).toContain('image/png');
  const png = await res.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test('phone layout: apps fill the screen and back goes home', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout only');
  await page.goto('/?w=news');
  await hydrated(page);
  const news = page.getByRole('dialog', { name: /News/ });
  // Poll: the window scales in with an open animation.
  await expect
    .poll(async () => Math.round((await news.boundingBox())?.width ?? 0))
    .toBe(page.viewportSize()?.width);
  // Not a music-tagged story: those return to the Music window.
  await news.getByRole('link', { name: /Twitch CEO Dan Clancy is stepping down/ }).tap();
  await expect(page).toHaveURL(/\/posts\//);
  await page.getByRole('link', { name: 'Back', exact: true }).tap();
  await expect(page).toHaveURL(/\?w=news/);
  await hydrated(page);
  await page.getByRole('button', { name: 'Back to home' }).tap();
  await expect(news).toBeHidden();
  await expect(page).not.toHaveURL(/\?w=/);
});

test('phones open on the desktop, and back from a drop returns there', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'phone layout only');
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Memes' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Follow @internetgrails on X' }).first(),
  ).toBeVisible();
  await page.goto('/drops/sample-meme-1/');
  await expect(page.getByRole('link', { name: 'Back', exact: true })).toHaveAttribute('href', '/');
  await page.getByRole('link', { name: 'Back', exact: true }).tap();
  await expect(page).toHaveURL(/\/$/);
  await hydrated(page);
  await expect(page.getByRole('button', { name: 'Memes' })).toBeVisible();
});

test('opening a section window updates the URL', async ({ page, isMobile }) => {
  await page.goto('/');
  await hydrated(page);
  const icon = page.getByRole('button', { name: 'News' });
  if (isMobile) await icon.tap();
  else await icon.dblclick();
  await expect(page.getByRole('dialog', { name: /News/ })).toBeVisible();
  await expect(page).toHaveURL(/[?&]w=news/);
});

test('logo globe spins, slowly for reduced motion', async ({ browser }) => {
  const land = '.ig-desktop__wordmark .ig-globe__land';
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const context = await browser.newContext({
      reducedMotion,
      viewport: { width: 1280, height: 720 },
    });
    await context.addInitScript(() => sessionStorage.setItem('ig-booted', '1'));
    const page = await context.newPage();
    await page.goto('/');
    const first = await page.locator(land).getAttribute('d');
    expect(first?.length).toBeGreaterThan(100);
    await page.waitForTimeout(1200);
    const later = await page.locator(land).getAttribute('d');
    // Reduced motion still turns (D15), just at a quarter of the speed.
    expect(later).not.toBe(first);
    await context.close();
  }
});

test('background player plays, minimizes and survives navigation', async ({ page, isMobile }) => {
  await page.goto('/?w=contact');
  await hydrated(page);
  if (isMobile) {
    // Phones have no Start menu (D20): close the app, then tap the home-screen icon.
    await page.getByRole('button', { name: 'Back to home' }).tap();
    await page.getByRole('button', { name: 'Grail Player' }).tap();
  } else {
    await page.getByRole('button', { name: 'Start' }).click();
    await page.getByRole('menuitem', { name: 'Grail Player' }).click();
  }
  const player = page.getByRole('region', { name: 'Grail Player' });
  await player.getByRole('button', { name: 'Play', exact: true }).click();
  // Headless browsers often leave currentTime at 0, so the clock may stay 0:00.
  // Pause showing means the tap started playback; the file itself is checked separately.
  await expect(player.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await player.getByRole('button', { name: 'Next track' }).click();
  await expect(player.getByRole('button', { name: /Cyber Haze/ })).toHaveAttribute(
    'aria-current',
    'true',
  );

  // Minimize, restore, and change page client-side: the same player keeps playing.
  await player.getByRole('button', { name: 'Minimize player' }).click();
  await expect(player).toBeHidden();
  const miniBar = page.getByRole('region', { name: 'Now playing' });
  if (isMobile) {
    // Phones get a mini player bar instead of a taskbar button; reopen Contact behind it.
    await page.getByRole('button', { name: 'Contact' }).tap();
  } else {
    await page
      .getByRole('navigation', { name: 'Open windows' })
      .getByRole('button', { name: 'Grail Player' })
      .click();
    await expect(player).toBeVisible();
  }

  await page.evaluate(() => ((window as unknown as { igMarker: boolean }).igMarker = true));
  await page.getByRole('link', { name: /full Contact page/ }).click();
  await expect(page).toHaveURL(/\/contact\/$/);
  const marker = await page.evaluate(() => (window as unknown as { igMarker?: boolean }).igMarker);
  expect(marker, 'navigation should not reload the page').toBe(true);
  if (isMobile) await miniBar.getByRole('button', { name: /Cyber Haze/ }).tap();
  await expect(player).toBeVisible();
  await expect(player).toContainText('Cyber Haze');
  await expect(player.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
});

// D18: one font per region. Inside window content panes everything reads in the body
// font; only chrome (title bars, buttons) uses the pixel font.
test('window contents use a single font', async ({ page }) => {
  for (const url of [
    '/?w=news,contact,about,memes,search',
    '/?w=videos',
    '/posts/trend-check-november-30/',
    '/today/',
  ]) {
    await page.goto(url);
    const offenders = await page.evaluate(() => {
      const bad: string[] = [];
      for (const body of document.querySelectorAll('.ig-window__body')) {
        for (const el of body.querySelectorAll<HTMLElement>('*')) {
          if (el.closest('.ig-titlebar, .ig-btn, svg')) continue;
          const hasText = [...el.childNodes].some(
            (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
          );
          if (hasText && !getComputedStyle(el).fontFamily.includes('Inter')) {
            bad.push(el.tagName + '.' + el.className + ': ' + el.textContent?.trim().slice(0, 30));
          }
        }
      }
      return bad;
    });
    expect(offenders, url).toEqual([]);
  }
});

test('window is restorable from a link', async ({ page }) => {
  await page.goto('/?w=contact');
  await expect(page.getByRole('dialog', { name: 'Contact' })).toBeVisible();
});

test('boot screen can be skipped', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.goto('/');
  const boot = page.getByRole('dialog', { name: 'Starting Internet Grails' });
  await expect(boot).toBeVisible();
  await page.keyboard.press('Space');
  await expect(boot).toBeHidden();
  await context.close();
});

test('support, sponsor, privacy and terms pages render', async ({ page, request }) => {
  const pages = [
    ['/support/', 'Support Internet Grails'],
    ['/sponsor/', 'Sponsor Internet Grails'],
    ['/privacy/', 'Privacy policy'],
    ['/terms/', 'Terms of use'],
  ] as const;
  for (const [href, heading] of pages) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
    await page.goto(href);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://internetgrails.com${href}`,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
  }

  await page.goto('/support/');
  await expect(page.getByRole('heading', { name: 'Drop a One-Time Tip' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Become a Monthly Supporter' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Zachary Adams');
  await expect(page.getByRole('main')).toContainText('$5');
  await expect(page.getByRole('main')).toContainText('$1');
  const tip = page.getByRole('link', { name: 'Drop a One-Time Tip' });
  await expect(tip).toHaveAttribute('href', 'https://donate.stripe.com/14A4gzbT86uLa7H3HY4ZG00');
  await expect(tip).toHaveAttribute('target', '_blank');
  await expect(tip).toHaveAttribute('rel', 'noopener noreferrer');
  const supporter = page.getByRole('link', { name: 'Become a Monthly Supporter' });
  await expect(supporter).toHaveAttribute('href', 'https://buy.stripe.com/28EeVdg9o1ar1Bb7Ye4ZG01');
  await expect(supporter).toHaveAttribute('target', '_blank');
  await expect(supporter).toHaveAttribute('rel', 'noopener noreferrer');

  await page.goto('/sponsor/');
  await expect(page.getByRole('heading', { name: 'Site Banner / Featured Slot' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sponsored Drop / Music Feature' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Custom Campaign' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Sponsored placements are always labeled');
  await expect(page.getByRole('link', { name: 'Inquire about a site banner' })).toHaveAttribute(
    'href',
    'mailto:marketing@internetgrails.com?subject=Sponsor%20Internet%20Grails%20-%20Site%20Banner',
  );

  await page.goto('/privacy/');
  await expect(page.getByRole('main')).toContainText('Server logs');
  await expect(page.getByRole('main')).toContainText('Google AdSense');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'https://adssettings.google.com/' }),
  ).toHaveAttribute('href', 'https://adssettings.google.com/');
  await expect(page.getByRole('main')).toContainText('Stripe');

  await page.goto('/terms/');
  await expect(page.getByRole('main')).toContainText('DMCA');
  await expect(page.getByRole('main')).toContainText('informational and editorial');
});

test('contact page shows official details without the desktop', async ({ page }) => {
  await page.goto('/contact/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contact Internet Grails');
  await expect(page.getByRole('main')).toContainText('Internet Grails LLC');
  await expect(page.getByRole('main')).toContainText('marketing@internetgrails.com');
  await expect(page.getByRole('main')).toContainText('@internetgrails');
  await expect(page.getByRole('contentinfo')).toContainText(
    `© ${copyrightYear()} Internet Grails LLC`,
  );
});

test('policy pages are linked from About and link to each other', async ({ page }) => {
  await page.goto('/about/');
  const policies = [
    ['Privacy policy', '/privacy/'],
    ['Terms of use', '/terms/'],
    ['Community guidelines', '/guidelines/'],
  ] as const;
  for (const [label, href] of policies) {
    await expect(page.getByRole('main').getByRole('link', { name: label })).toHaveAttribute(
      'href',
      href,
    );
  }
  for (const [label, href] of policies) {
    await page.goto(href);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(label);
    const nav = page.getByRole('navigation', { name: 'Policies' });
    await expect(nav).toContainText('Last updated');
    await expect(nav.locator('[aria-current="page"]')).toHaveText(label);
    await expect(nav.getByRole('link')).toHaveCount(policies.length - 1);
  }
  await page.goto('/contact/');
  await expect(page.getByRole('link', { name: 'privacy policy', exact: true })).toHaveAttribute(
    'href',
    '/privacy/',
  );
});

test('the live site is indexable at internetgrails.com', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Internet Grails | Internet Culture News, Memes, Music & Trends');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'max-image-preview:large',
  );
  await expect(page.locator('meta[name="google-site-verification"]')).toHaveAttribute(
    'content',
    'H34kNyLt7HNUwqfoQy127rWcBVLDzlxCeEO6A3UUO1Q',
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://internetgrails.com/',
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    'content',
    'https://internetgrails.com/',
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://internetgrails.com/og.png',
  );
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
    'content',
    'Internet Grails',
  );
  await expect(page.locator('meta[name="twitter:site"]')).toHaveAttribute(
    'content',
    '@internetgrails',
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    'content',
    'summary_large_image',
  );
  const icons = await page
    .locator(
      'head link[rel="icon"], head link[rel="shortcut icon"], head link[rel="apple-touch-icon"]',
    )
    .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
  expect(icons).toEqual([
    '/favicon-48x48.png',
    '/favicon-96x96.png',
    '/favicon-192x192.png',
    '/favicon.svg',
    '/favicon.ico',
    '/apple-touch-icon.png',
  ]);
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const website = blocks.map((text) => JSON.parse(text)).find((b) => b['@type'] === 'WebSite');
  expect(website).toMatchObject({
    name: 'Internet Grails',
    alternateName: ['InternetGrails', 'internetgrails'],
    url: 'https://internetgrails.com/',
    publisher: { '@id': 'https://internetgrails.com/#organization' },
  });
  await expect(page.locator('body')).not.toContainText(
    /we use cookies|accept all cookies|cookie banner/i,
  );
  await expect(page.locator('meta[name="google-adsense-account"]')).toHaveAttribute(
    'content',
    'ca-pub-5064968409067936',
  );
  await expect(page.locator('script[src*="adsbygoogle.js"]')).toHaveAttribute(
    'src',
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5064968409067936',
  );
  await expect(page.locator('script[src*="adsbygoogle.js"]')).toHaveAttribute(
    'crossorigin',
    'anonymous',
  );
});

test('icons, robots and the sitemap are crawlable', async ({ request }) => {
  const files: [string, RegExp, number?][] = [
    ['/favicon.ico', /icon|ico/],
    ['/favicon-48x48.png', /image\/png/, 48],
    ['/favicon-96x96.png', /image\/png/, 96],
    ['/favicon-192x192.png', /image\/png/, 192],
    ['/favicon-512x512.png', /image\/png/, 512],
    ['/apple-touch-icon.png', /image\/png/, 180],
    ['/favicon.svg', /image\/svg\+xml/],
    ['/site.webmanifest', /manifest\+json|application\/json/],
  ];
  for (const [path, type, size] of files) {
    const res = await request.get(path);
    expect(res.ok(), path).toBe(true);
    expect(res.headers()['content-type'] ?? '', path).toMatch(type);
    if (size) {
      const png = await res.body();
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], path).toEqual([size, size]);
    }
  }
  const ico = await (await request.get('/favicon.ico')).body();
  expect(ico.readUInt16LE(2)).toBe(1);
  expect(ico.readUInt16LE(4)).toBe(3);
  expect([ico.readUInt8(6), ico.readUInt8(22), ico.readUInt8(38)]).toEqual([16, 32, 48]);

  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Allow: /');
  expect(robots).toContain('Sitemap: https://internetgrails.com/sitemap-index.xml');
  expect(robots).not.toMatch(/Disallow:/);

  const ads = await request.get('/ads.txt');
  expect(ads.ok()).toBe(true);
  expect((await ads.text()).trim()).toBe(
    'google.com, pub-5064968409067936, DIRECT, f08c47fec0942fa0',
  );

  const index = await (await request.get('/sitemap-index.xml')).text();
  const locs = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(locs.length).toBeGreaterThan(0);
  let xml = '';
  for (const loc of locs) xml += await (await request.get(loc)).text();
  expect(xml).toContain('/posts/trend-check-november-30/');
  expect(xml).toContain('/drops/sample-meme-1/');
  expect(xml).toContain('/about/');
  expect(xml).toContain('/today/');
  expect(xml).toContain('/news/');
  expect(xml).toContain('/press/');
  expect(xml).toContain('/support/');
  expect(xml).toContain('/sponsor/');
  expect(xml).toContain('/privacy/');
  expect(xml).toContain('/terms/');
  expect(xml).toContain('<lastmod>');
  expect(xml).not.toContain('/mod/');
  expect(xml).not.toContain('/drops/20/');
  const sitemapXml = await request.get('/sitemap.xml');
  expect(sitemapXml.ok()).toBe(true);

  const news = await (await request.get('/posts/twitch-ceo-dan-clancy-steps-down/')).text();
  expect(news).toContain('content="H34kNyLt7HNUwqfoQy127rWcBVLDzlxCeEO6A3UUO1Q"');
  expect(news).toContain(
    'rel="canonical" href="https://internetgrails.com/posts/twitch-ceo-dan-clancy-steps-down/"',
  );
  expect(news).toContain('"@type":"NewsArticle"');
  expect(news).toContain('"headline":"Twitch CEO Dan Clancy is stepping down"');
  expect(news).toContain('"datePublished":"2026-12-02T23:59:00.000Z"');
  expect(news).not.toMatch(/cookie banner|we use cookies|accept all cookies/i);
});

test('every page carries Organization structured data', async ({ page }) => {
  await page.goto('/about/');
  const json = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(json ?? '{}')).toMatchObject({
    '@type': 'Organization',
    '@id': 'https://internetgrails.com/#organization',
    name: 'Internet Grails LLC',
    url: 'https://internetgrails.com',
    logo: 'https://internetgrails.com/favicon-512x512.png',
    description:
      'Internet culture news and media brand covering memes, music, trends and creator news.',
    email: 'marketing@internetgrails.com',
    sameAs: ['https://x.com/internetgrails'],
  });
  await expect(page.getByRole('main')).toContainText('Internet Grails LLC');
  await expect(page.getByRole('main')).toContainText('Kentucky limited liability company');
  await expect(
    page.getByRole('main').getByRole('link', { name: '@internetgrails' }).first(),
  ).toHaveAttribute('href', 'https://x.com/internetgrails');
  const footer = page.getByRole('contentinfo');
  await expect(footer).toContainText(`© ${copyrightYear()} Internet Grails LLC`);
  await expect(footer.getByRole('link', { name: 'Follow @internetgrails on X' })).toHaveAttribute(
    'href',
    'https://x.com/internetgrails',
  );
});

test('a trend roundup renders its buddy list', async ({ page }) => {
  await page.goto('/posts/trend-check-november-30/');
  await hydrated(page);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://internetgrails.com/posts/trend-check-november-30/',
  );
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const article = blocks.map((text) => JSON.parse(text)).find((b) => b['@type'] === 'NewsArticle');
  expect(article).toMatchObject({
    headline: 'Trend Check: November 30',
    datePublished: '2026-11-30T00:00:00.000Z',
    dateModified: '2026-11-30T00:00:00.000Z',
    image: 'https://internetgrails.com/og/posts/trend-check-november-30.png',
    author: {
      '@type': 'Person',
      name: 'Zachary Adams',
      url: 'https://internetgrails.com/authors/zachary-adams/',
    },
    publisher: {
      '@type': 'Organization',
      '@id': 'https://internetgrails.com/#organization',
      name: 'Internet Grails LLC',
    },
  });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trend Check: November 30');
  await expect(page.getByText('Flower in a Hurricane')).toBeVisible();
  await expect(page.getByText('Online (rising)')).toBeVisible();
});

// D21: the contact form posts to a forms service when one is configured at build time
// (CI sets a fake one and intercepts it); otherwise it falls back to the email app.
test('contact form sends a message', async ({ page }) => {
  await page.goto('/contact/');
  await hydrated(page);
  const form = page.locator('form.ig-form');
  const mode = await form.getAttribute('data-mode');
  if (mode === 'email') {
    await expect(form).toHaveAttribute('action', 'mailto:marketing@internetgrails.com');
    await expect(form).toContainText('Opens your email app');
    return;
  }

  let sent: Record<string, string> = {};
  let fail = true;
  await page.route(String(await form.getAttribute('action')), async (route) => {
    sent = route.request().postDataJSON();
    if (fail) await route.fulfill({ status: 500, json: { success: false } });
    else await route.fulfill({ json: { success: true } });
  });
  await form.getByLabel('Name').fill('Test Person');
  await form.getByLabel('Email').fill('test@example.com');
  await form.getByLabel('Message').fill('Hello from the smoke test.');

  // A failed send keeps the message and offers the email address.
  await form.getByRole('button', { name: 'Send' }).click();
  await expect(form).toContainText('didn’t go through');
  await expect(form.getByLabel('Message')).toHaveValue('Hello from the smoke test.');

  fail = false;
  await form.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('status')).toContainText('Message sent');
  await expect(page.getByRole('status')).toContainText('test@example.com');
  expect(sent).toMatchObject({ name: 'Test Person', message: 'Hello from the smoke test.' });
  expect(sent.website).toBeUndefined();
});

// D23: breaking posts scroll in the tray ticker, which can be paused, and stay still
// (one headline at a time) for reduced motion.
test('ticker scrolls, pauses and links to a headline', async ({ page, browser }) => {
  await page.goto('/');
  await hydrated(page);
  const ticker = page.getByRole('region', { name: 'Breaking news' });
  const track = ticker.locator('.ig-ticker__track');
  await expect(track).toHaveCSS('animation-name', 'ig-ticker');
  await ticker.getByRole('button', { name: 'Pause ticker' }).click();
  await expect(track).toHaveCSS('animation-play-state', 'paused');
  await ticker.getByRole('button', { name: 'Resume ticker' }).click();
  await expect(
    ticker.getByRole('link', { name: /New drop: Sample video drop/ }).first(),
  ).toBeVisible();
  // The first headline sits under the Breaking label, so follow the next one.
  await ticker
    .getByRole('link', { name: 'Kai Cenat is streaming 15 Marvel movies before Doomsday' })
    .first()
    .click();
  await expect(page).toHaveURL(/\/posts\/kai-cenat-marvel-movie-marathon\/$/);

  const context = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 720 },
  });
  await context.addInitScript(() => sessionStorage.setItem('ig-booted', '1'));
  const still = await context.newPage();
  await still.goto('/');
  await hydrated(still);
  const stillTicker = still.getByRole('region', { name: 'Breaking news' });
  await expect(stillTicker.locator('.ig-ticker__still')).toHaveText(
    'xQc 700K Grok 5 Stream, Jynxzi TikTok Hacked & Dex the Monkey (Jan 1)',
  );
  await expect(stillTicker.locator('.ig-ticker__track')).toHaveCount(0);
  await context.close();
});

test('RSS feed lists published posts', async ({ request }) => {
  const res = await request.get('/rss.xml');
  expect(res.ok()).toBe(true);
  const xml = await res.text();
  expect(xml).toContain('<title>Internet Grails</title>');
  expect(xml).toContain('/posts/christmas-music-is-allowed/');
  expect(xml).toContain('<enclosure ');
  expect(xml).toContain('<media:content ');
  expect(xml).toContain('/og/posts/christmas-music-is-allowed.png');
  expect(xml).toContain(
    '/posts/ishowspeed-dubai-burj-khalifa-pokimane-twitch-ceo-nye-december-31/',
  );
  expect(xml).toMatch(/Fri, 01 Jan 2027 02:20:00 GMT/);
});

test('visible post dates use Eastern time and machine timestamps stay UTC', async ({ page }) => {
  await page.goto('/posts/ishowspeed-dubai-burj-khalifa-pokimane-twitch-ceo-nye-december-31/');
  const stamp = page.locator('.ig-article__meta time');
  await expect(stamp).toHaveText('Dec 31, 2026');
  await expect(stamp).toHaveAttribute('datetime', '2027-01-01T02:20:00.000Z');
  await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute(
    'content',
    '2027-01-01T02:20:00.000Z',
  );
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const article = blocks.map((text) => JSON.parse(text)).find((b) => b['@type'] === 'NewsArticle');
  expect(article.datePublished).toBe('2027-01-01T02:20:00.000Z');

  await page.goto('/news/');
  await expect(
    page.locator(
      '.ig-filelist a[href="/posts/ishowspeed-dubai-burj-khalifa-pokimane-twitch-ceo-nye-december-31/"]',
    ),
  ).toContainText('News · Dec 31, 2026');

  await page.goto('/posts/pokimane-returns-kittens-ps5-box-jynxzi-december-26/');
  await expect(page.locator('.ig-article__meta time')).toHaveText('Dec 26, 2026');
  await expect(page.locator('.ig-article__meta time')).toHaveAttribute(
    'datetime',
    '2026-12-27T02:20:00.000Z',
  );

  await page.goto('/posts/trend-check-november-30/');
  await expect(page.locator('.ig-article__meta time')).toHaveText('Nov 30, 2026');
  await expect(page.locator('.ig-article__meta time')).toHaveAttribute(
    'datetime',
    '2026-11-30T00:00:00.000Z',
  );
});

// D34: every drop has its own page to share; its card links there and copies the link.
test('each drop has its own page with a share button', async ({ page, context, isMobile }) => {
  await page.goto('/today/2026-11-24/');
  await hydrated(page);
  await page
    .locator('#drop-sample-meme-1')
    .getByRole('link', { name: /^Meme ·/ })
    .click();
  await expect(page).toHaveURL(/\/drops\/sample-meme-1\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sample meme drop: one image.');
  await expect(page).toHaveTitle('Sample meme drop: one image. · Internet Grails');
  await expect(
    page.getByRole('link', { name: /More from Tuesday, November 24, 2026/ }),
  ).toHaveAttribute('href', '/today/2026-11-24/#drop-sample-meme-1');
  // Phones open the share sheet instead of copying.
  test.skip(isMobile, 'copying the link is the desktop behavior');
  await hydrated(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /\/drops\/sample-meme-1\/$/,
  );
});

// D32: drops get their own feed, apart from the articles.
// D36: "Grail it" against a fake Supabase project (see playwright.config.ts). The first
// grail signs the visitor in anonymously; a reload remembers it; pressing again takes it back.
test('Grail it likes a drop, remembers it and takes it back', async ({ page }) => {
  const target = 'drop:sample-meme-1';
  let total = 4;
  const userId = '00000000-0000-4000-8000-000000000001';
  const inserted: unknown[] = [];
  const deleted: string[] = [];
  let signups = 0;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: userId, role: 'authenticated', exp: now + 3600, is_anonymous: true })}.sig`;

  await page.route('https://grails.example.test/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/rest/v1/rpc/grail_counts') {
      return route.fulfill({ json: [{ target, count: total }] });
    }
    if (url.pathname === '/auth/v1/signup') {
      signups++;
      return route.fulfill({
        json: {
          access_token: jwt,
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: now + 3600,
          refresh_token: 'refresh-test',
          user: { id: userId, aud: 'authenticated', role: 'authenticated', is_anonymous: true },
        },
      });
    }
    if (url.pathname === '/rest/v1/grails') {
      if (req.method() === 'POST') {
        inserted.push(req.postDataJSON());
        total++;
        return route.fulfill({ status: 201, body: '' });
      }
      if (req.method() === 'DELETE') {
        deleted.push(url.search);
        total--;
        return route.fulfill({ status: 204, body: '' });
      }
      // The visitor's own grails.
      return route.fulfill({ json: inserted.length > deleted.length ? [{ target }] : [] });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto('/drops/sample-meme-1/');
  await hydrated(page);
  const button = page.getByRole('button', { name: /Grail/ });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(button).toContainText('Grail it');
  await expect(button).toContainText('4');

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(button).toContainText('Grailed');
  await expect(button).toContainText('5');
  await expect.poll(() => inserted).toEqual([{ target }]);
  expect(signups).toBe(1);

  // Next visit: the sign-in is remembered, and so is the grail.
  await page.reload();
  await hydrated(page);
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(button).toContainText('5');

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(button).toContainText('4');
  await expect.poll(() => deleted.length).toBe(1);
  expect(deleted[0]).toContain(`target=eq.${encodeURIComponent(target)}`);
  expect(signups).toBe(1);
});

test('Grail it undoes itself when saving fails', async ({ page }) => {
  await page.route('https://grails.example.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/rest/v1/rpc/grail_counts') return route.fulfill({ json: [] });
    return route.fulfill({ status: 500, json: { message: 'down' } });
  });
  await page.goto('/drops/sample-meme-1/');
  await hydrated(page);
  const button = page.getByRole('button', { name: /Grail/ });
  await button.click();
  await expect(page.getByRole('status').filter({ hasText: "Couldn't save" })).toBeVisible();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
});

// D37: comments, against the same fake Supabase project.
function fakeSignIn(userId: string, email?: string) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const user = {
    id: userId,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    is_anonymous: !email,
  };
  const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: userId, role: 'authenticated', exp: now + 3600, is_anonymous: !email })}.sig`;
  const session = {
    access_token,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: 'refresh-test',
    user,
  };
  return { user, session };
}

const COMMENT_ANN = {
  id: '10000000-0000-4000-8000-000000000001',
  parent_id: null,
  body: 'This one lives rent free.',
  created_at: '2026-11-24T15:42:00Z',
  user_id: '20000000-0000-4000-8000-00000000000a',
  author: { display_name: 'Ann' },
};
const COMMENT_BOB = {
  id: '10000000-0000-4000-8000-000000000002',
  parent_id: COMMENT_ANN.id,
  body: 'Same',
  created_at: '2026-11-24T15:43:00Z',
  user_id: '20000000-0000-4000-8000-00000000000b',
  author: { display_name: 'bob 99' },
};

test('comments: guests read them and get a sign-in link by email', async ({ page }) => {
  let otp: { body: unknown; url: string } | undefined;
  await page.route('https://grails.example.test/**', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/rest/v1/comments') {
      expect(url.searchParams.get('target')).toBe('eq.drop:sample-meme-1');
      return route.fulfill({ json: [COMMENT_ANN, COMMENT_BOB] });
    }
    if (url.pathname === '/auth/v1/otp') {
      otp = { body: req.postDataJSON(), url: req.url() };
      return route.fulfill({ json: {} });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto('/drops/sample-meme-1/');
  await hydrated(page);
  const chat = page.getByRole('region', { name: /^Comments/ });
  await expect(chat.getByRole('heading')).toHaveText('Comments (2)');
  await expect(chat.getByRole('log')).toContainText('Ann');
  await expect(chat.getByRole('log')).toContainText('This one lives rent free.');
  await expect(chat.locator('[data-reply]')).toContainText('Same');
  // Guests can report but not reply.
  await expect(chat.getByRole('button', { name: 'Reply' })).toHaveCount(0);
  await expect(chat.getByRole('button', { name: 'Report' })).toHaveCount(2);

  await chat.getByRole('button', { name: 'Sign in' }).click();
  await chat.getByLabel('Email').fill('ann@example.com');
  await chat.getByRole('button', { name: 'Send sign-in link' }).click();
  await expect(chat.getByRole('status')).toContainText('Check your email');
  expect(otp?.body).toMatchObject({ email: 'ann@example.com', create_user: true });
  expect(decodeURIComponent(otp!.url)).toContain(
    'redirect_to=http://localhost:4322/drops/sample-meme-1/',
  );
});

test('comments: a member arriving from the email link picks a name, posts, replies and reports', async ({
  page,
}) => {
  const me = fakeSignIn('30000000-0000-4000-8000-000000000001', 'me@example.com');
  let profile: unknown[] = [];
  const posted: Record<string, unknown>[] = [];
  const reports: unknown[] = [];
  page.on('dialog', (d) => d.accept());
  await page.route('https://grails.example.test/**', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/auth/v1/user') return route.fulfill({ json: me.user });
    if (url.pathname === '/rest/v1/rpc/is_moderator') return route.fulfill({ json: false });
    if (url.pathname === '/rest/v1/profiles') {
      if (req.method() === 'POST') {
        expect(req.postDataJSON()).toEqual({ display_name: 'Grail Hunter' });
        profile = [{ display_name: 'Grail Hunter' }];
        return route.fulfill({ status: 201, body: '' });
      }
      return route.fulfill({ json: profile });
    }
    if (url.pathname === '/rest/v1/comments') {
      if (req.method() === 'POST') {
        const body = req.postDataJSON();
        posted.push(body);
        return route.fulfill({
          status: 201,
          json: [
            {
              id: `40000000-0000-4000-8000-00000000000${posted.length}`,
              parent_id: body.parent_id,
              body: body.body,
              created_at: new Date().toISOString(),
              user_id: me.user.id,
            },
          ],
        });
      }
      return route.fulfill({ json: [COMMENT_ANN, COMMENT_BOB] });
    }
    if (url.pathname === '/rest/v1/comment_reports') {
      reports.push(req.postDataJSON());
      return route.fulfill({ status: 201, body: '' });
    }
    return route.fulfill({ json: [] });
  });

  const s = me.session;
  await page.goto(
    `/drops/sample-meme-1/#access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=3600&refresh_token=${s.refresh_token}&token_type=bearer&type=magiclink`,
  );
  await hydrated(page);
  const chat = page.getByRole('region', { name: /^Comments/ });
  // The sign-in is picked up and the address tidied.
  await expect(chat.getByLabel('Pick a screen name')).toBeVisible();
  await expect(page).toHaveURL(/\/drops\/sample-meme-1\/$/);

  await chat.getByLabel('Pick a screen name').fill('Grail  Hunter ');
  await chat.getByRole('button', { name: 'Save' }).click();
  await expect(chat).toContainText('Signed in as Grail Hunter');

  const box = chat.getByRole('textbox', { name: 'Your comment' });
  await box.fill('Peak internet.');
  await box.press('Enter');
  await expect(chat.getByRole('log')).toContainText('Peak internet.');
  await expect(chat.getByRole('heading')).toHaveText('Comments (3)');
  expect(posted[0]).toEqual({
    target: 'drop:sample-meme-1',
    body: 'Peak internet.',
    parent_id: null,
  });
  await expect(chat.locator('.ig-chat__name[data-own]')).toHaveText('Grail Hunter');

  // Reply to Bob's reply: it's filed under Ann's comment by the database.
  await chat.locator('[data-reply]').getByRole('button', { name: 'Reply' }).click();
  await expect(chat).toContainText('Replying to bob 99');
  await chat.getByRole('textbox', { name: 'Your reply' }).fill('Same here');
  await chat.getByRole('button', { name: 'Send' }).click();
  await expect.poll(() => posted.length).toBe(2);
  expect(posted[1]).toMatchObject({ parent_id: COMMENT_BOB.id, body: 'Same here' });
  await expect(chat).not.toContainText('Replying to');
  await expect(chat.locator('[data-reply]').filter({ hasText: 'Same here' })).toBeVisible();
  await expect(chat.getByRole('heading')).toHaveText('Comments (4)');

  await chat
    .getByRole('listitem')
    .filter({ hasText: 'This one lives rent free.' })
    .getByRole('button', { name: 'Report' })
    .first()
    .click();
  await expect.poll(() => reports).toEqual([{ comment_id: COMMENT_ANN.id }]);
  await expect(chat.getByText('Reported')).toBeVisible();

  // Next visit: still signed in.
  await page.reload();
  await hydrated(page);
  await expect(chat).toContainText('Signed in as Grail Hunter');
});

test('moderation page hides a comment and bans its writer', async ({ page }) => {
  const mod = fakeSignIn('30000000-0000-4000-8000-00000000000f', 'mod@example.com');
  await page.addInitScript(
    (session) => localStorage.setItem('ig-grails-auth', JSON.stringify(session)),
    mod.session,
  );
  let hidden = false;
  let banned = false;
  const calls: { fn: string; args: unknown }[] = [];
  page.on('dialog', (d) => d.accept());
  await page.route('https://grails.example.test/**', (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === '/rest/v1/rpc/is_moderator') return route.fulfill({ json: true });
    if (path === '/rest/v1/rpc/moderation_comments')
      return route.fulfill({
        json: [
          {
            ...COMMENT_ANN,
            target: 'drop:sample-meme-1',
            display_name: 'Ann',
            hidden,
            banned,
            reports: 2,
          },
        ],
      });
    if (path === '/rest/v1/rpc/moderate_comment' || path === '/rest/v1/rpc/set_banned') {
      const args = req.postDataJSON();
      calls.push({ fn: path.split('/').pop()!, args });
      if ('p_hide' in args) hidden = args.p_hide;
      if ('p_banned' in args) banned = args.p_banned;
      return route.fulfill({ status: 204, body: '' });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto('/mod/');
  await hydrated(page);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  const item = page.locator('.ig-mod__item');
  await expect(item).toContainText('This one lives rent free.');
  await expect(item).toContainText('2 reports');
  await expect(item.getByRole('link', { name: /drop:sample-meme-1/ })).toHaveAttribute(
    'href',
    '/drops/sample-meme-1/#comments',
  );

  await item.getByRole('button', { name: 'Hide' }).click();
  await expect(item.getByRole('button', { name: 'Unhide' })).toBeVisible();
  await item.getByRole('button', { name: 'Ban' }).click();
  await expect(item.getByRole('button', { name: 'Unban' })).toBeVisible();
  expect(calls).toEqual([
    { fn: 'moderate_comment', args: { p_comment: COMMENT_ANN.id, p_hide: true } },
    { fn: 'set_banned', args: { p_user: COMMENT_ANN.user_id, p_banned: true } },
  ]);
});

test('moderation page turns away visitors who are not moderators', async ({ page }) => {
  await page.goto('/mod/');
  await hydrated(page);
  await expect(page.getByText('Sign in first')).toBeVisible();
});

test('drops feed lists drops, newest first, linking to their day', async ({ request }) => {
  const res = await request.get('/drops.xml');
  expect(res.ok()).toBe(true);
  const xml = await res.text();
  expect(xml).toContain('<title>Internet Grails: drops</title>');
  const titles = [...xml.matchAll(/<item><title>([^<]*)<\/title>/g)].map((m) => m[1]);
  expect(titles[0]).toMatch(/^Sample video drop/);
  expect(titles[1]).toBe('Sample meme drop: one image.');
  expect(xml).toContain('/drops/sample-meme-1/</link>');
  expect(xml).not.toContain('/posts/christmas-music-is-allowed/');
  expect(xml).toContain('<enclosure ');
  expect(xml).toContain('<media:content ');
  const rssXml = await (await request.get('/rss.xml')).text();
  expect(rssXml).not.toContain('#drop-');
});

// D32: after breaking posts, the ticker shows the newest day's drops, each linking to its page.
test('ticker keeps the latest drops and adds headlines', async ({ page }) => {
  await page.goto('/about/');
  await hydrated(page);
  const ticker = page.getByRole('region', { name: 'Breaking news' });
  const links = ticker.locator('.ig-ticker__run:not([aria-hidden]) a');
  await expect(links).toHaveCount(72);
  await expect(links.nth(0)).toHaveText(
    'xQc 700K Grok 5 Stream, Jynxzi TikTok Hacked & Dex the Monkey (Jan 1)',
  );
  await expect(links.nth(0)).toHaveAttribute(
    'href',
    '/posts/xqc-700k-grok-5-jynxzi-tiktok-hacked-dex-monkey-kai-cenat-january-1/',
  );
  await expect(links.nth(1)).toHaveText(
    "Ryan Trahan's Final YouTube Year & Valkyrae's Charity Stream (Jan 1)",
  );
  await expect(links.nth(1)).toHaveAttribute(
    'href',
    '/posts/ryan-trahan-final-youtube-year-valkyrae-charity-marathon-vrchat-january-1/',
  );
  await expect(links.nth(2)).toHaveText(
    "IShowSpeed's 100M Subs Goal, YouTube Cuts Times Square Stream (Jan 1)",
  );
  await expect(links.nth(2)).toHaveAttribute(
    'href',
    '/posts/ishowspeed-100-million-subs-indonesia-times-square-stream-nerd-of-the-rings-january-1/',
  );
  await expect(links.nth(3)).toHaveText(
    "Kai Cenat's AMP New Year, Korekore Kick Party & TikTok 2027 (Jan 1)",
  );
  await expect(links.nth(3)).toHaveAttribute(
    'href',
    '/posts/kai-cenat-amp-new-year-korekore-kick-tiktok-2027-january-1/',
  );
  await expect(links.nth(4)).toHaveText(
    "IShowSpeed's Burj Khalifa Backflip & Pokimane's NYE Stream (Dec 31)",
  );
  await expect(links.nth(4)).toHaveAttribute(
    'href',
    '/posts/ishowspeed-dubai-burj-khalifa-pokimane-twitch-ceo-nye-december-31/',
  );
  await expect(links.nth(5)).toHaveText(
    "California's Teen Feed Law, xQc's Playtest & MrBeast Gaming's $60,000 Heist (Dec 31)",
  );
  await expect(links.nth(5)).toHaveAttribute(
    'href',
    '/posts/california-social-media-law-xqc-playtest-mrbeast-gaming-nye-december-31/',
  );
  await expect(links.nth(6)).toHaveText(
    "Lana Del Rey's Two Albums, Lainey Wilson's Golden West & SZA's NYE Video (Dec 31)",
  );
  await expect(links.nth(6)).toHaveAttribute(
    'href',
    '/posts/lana-del-rey-stove-lainey-wilson-golden-west-sza-nye-music-december-31/',
  );
  await expect(links.nth(7)).toHaveText(
    'Jynxzi Hits 730 Straight Days of Streaming, Celebrates vs Hikaru',
  );
  await expect(links.nth(7)).toHaveAttribute(
    'href',
    '/posts/jynxzi-730-days-two-years-daily-streams-hikaru/',
  );
  await expect(links.nth(8)).toHaveText(
    'IShowSpeed Backflips Into 2027 Under the Burj Khalifa in Dubai',
  );
  await expect(links.nth(8)).toHaveAttribute(
    'href',
    '/posts/ishowspeed-dubai-new-year-2027-burj-khalifa-backflip/',
  );
  await expect(links.nth(9)).toHaveText(
    'IShowSpeed Joins LNGSHOT on MBC Gayo Daejejeon + Brawl Stars (Dec 31)',
  );
  await expect(links.nth(9)).toHaveAttribute(
    'href',
    '/posts/ishowspeed-lngshot-mbc-gayo-daejejeon-brawl-stars-december-31/',
  );
  await expect(links.nth(10)).toHaveText(
    "Lacy's TikTok Record Push, Twitch Rerun Ban Call (Dec 31)",
  );
  await expect(links.nth(10)).toHaveAttribute(
    'href',
    '/posts/lacy-tiktok-record-asmongold-rerun-ban-december-31/',
  );
  await expect(links.nth(11)).toHaveText(
    "Twitch's TotalBiscuit Emote Apology, Kai Cenat's Elden Ring Jail (Dec 30)",
  );
  await expect(links.nth(11)).toHaveAttribute(
    'href',
    '/posts/twitch-totalbiscuit-lul-emotes-kai-cenat-elden-ring-ishowspeed-dubai-december-30/',
  );
  await expect(links.nth(12)).toHaveText(
    "IShowSpeed's Batu Caves Stream, GTA 6 Boobie Ike Lawsuit (Dec 29)",
  );
  await expect(links.nth(12)).toHaveAttribute(
    'href',
    '/posts/ishowspeed-batu-caves-gta-6-boobie-ike-lawsuit-playstation-ai-december-29/',
  );
  await expect(links.nth(13)).toHaveText(
    "StableRonaldo's White Room, YouTube's Creator Deals & Twin Nem (Dec 29)",
  );
  await expect(links.nth(13)).toHaveAttribute(
    'href',
    '/posts/stableronaldo-white-room-youtube-exclusive-deals-twin-nem-december-29/',
  );
  await expect(links.nth(14)).toHaveText(
    'IShowSpeed to Malaysia, Lohanthony Returns & Me No Fat Me Fluffy (Dec 28)',
  );
  await expect(links.nth(14)).toHaveAttribute(
    'href',
    '/posts/ishowspeed-malaysia-lohanthony-me-no-fat-me-fluffy-december-28/',
  );
  await expect(links.nth(15)).toHaveText(
    'Gladd and AdmiralBahroo Say 24/7 Twitch Rerun Channels Pay Off',
  );
  await expect(links.nth(15)).toHaveAttribute(
    'href',
    '/posts/gladd-admiralbahroo-twitch-24-7-rerun-channels/',
  );
  await expect(links.nth(16)).toHaveText(
    'YouTube Share Links Can Show Your Channel Name: How to Turn It Off',
  );
  await expect(links.nth(16)).toHaveAttribute(
    'href',
    '/posts/youtube-shared-links-channel-name-turn-off/',
  );
  await expect(links.nth(17)).toHaveText(
    "xQc Says He's Streaming Less Because He's 'Addicted' to Vibe Coding",
  );
  await expect(links.nth(17)).toHaveAttribute(
    'href',
    '/posts/xqc-streaming-less-vibe-coding-addicted/',
  );
  await expect(links.nth(18)).toHaveText(
    'Asmongold Says He Wants AI to Replace Some Game Developers',
  );
  await expect(links.nth(18)).toHaveAttribute(
    'href',
    '/posts/asmongold-ai-game-developers-suffer/',
  );
  await expect(links.nth(19)).toHaveText(
    "Frank Ocean's New Song, IShowSpeed's Full Name & K-On Edits (Dec 28)",
  );
  await expect(links.nth(19)).toHaveAttribute(
    'href',
    '/posts/frank-ocean-new-song-ishowspeed-full-name-k-on-edits-december-28/',
  );
  await expect(links.nth(20)).toHaveText(
    "Mizkif vs Twitch, xQc's AI Office & the Orochimaru Laugh (Dec 27)",
  );
  await expect(links.nth(20)).toHaveAttribute(
    'href',
    '/posts/mizkif-twitch-xqc-ai-office-orochimaru-laugh-december-27/',
  );
  await expect(links.nth(21)).toHaveText(
    'Marbles on Stream Review-Bombed as Twitch Streamers Quit Over AI',
  );
  await expect(links.nth(21)).toHaveAttribute(
    'href',
    '/posts/marbles-on-stream-ai-disclosure-streamers-boycott/',
  );
  await expect(links.nth(22)).toHaveText(
    "YouTube Collabs Will Auto-Show on Creators' Channel Tabs in January",
  );
  await expect(links.nth(22)).toHaveAttribute(
    'href',
    '/posts/youtube-collaborations-channel-tabs-january-2027/',
  );
  await expect(links.nth(23)).toHaveText(
    'Kai Cenat Streamer University 2027: Live Application Reviews & Early List',
  );
  await expect(links.nth(23)).toHaveAttribute(
    'href',
    '/posts/kai-cenat-streamer-university-2027-live-applications/',
  );
  await expect(links.nth(24)).toHaveText(
    "Kick's Most-Watched Streamers of 2026: Maherco, Korekore & WestCol",
  );
  await expect(links.nth(24)).toHaveAttribute(
    'href',
    '/posts/kick-most-watched-streamers-2026-maherco-westcol/',
  );
  await expect(links.nth(25)).toHaveText(
    'IShowSpeed Wants a Wife, Twitch CEO on Ads & NickEh30 vs Fortnite (Dec 27)',
  );
  await expect(links.nth(25)).toHaveAttribute(
    'href',
    '/posts/ishowspeed-wife-twitch-ceo-ads-nickeh30-fortnite-december-27/',
  );
  await expect(links.nth(26)).toHaveText(
    'Pokimane Returns With 2 Kittens, PS5 Box Drama & Jynxzi (Dec 26)',
  );
  await expect(links.nth(26)).toHaveAttribute(
    'href',
    '/posts/pokimane-returns-kittens-ps5-box-jynxzi-december-26/',
  );
  await expect(links.nth(27)).toHaveText(
    'Kick Adds Crypto Payments for Gifted Subs, Eddie Craven Says',
  );
  await expect(links.nth(27)).toHaveAttribute('href', '/posts/kick-crypto-payments-gifted-subs/');
  await expect(links.nth(28)).toHaveText(
    'MrBeast Responds to Bald Eagle Nest Backlash Over Yacht Video',
  );
  await expect(links.nth(28)).toHaveAttribute(
    'href',
    '/posts/mrbeast-bald-eagle-nest-yacht-backlash/',
  );
  await expect(links.nth(29)).toHaveText('Doja Cat Drops GIRLJUNK Mixtape: 20 Songs, One Feature');
  await expect(links.nth(29)).toHaveAttribute(
    'href',
    '/posts/doja-cat-girljunk-mixtape-surprise-release/',
  );
  await expect(links.nth(30)).toHaveText(
    'xQc Codex Easter Eggs: Type Megacook, Swarm It or Zerg It',
  );
  await expect(links.nth(30)).toHaveAttribute(
    'href',
    '/posts/xqc-codex-easter-eggs-megacook-swarm-zerg/',
  );
  await expect(links.nth(31)).toHaveText(
    "IShowSpeed's K-Pop Day, MrBeast Hits 1B & the Gojo Filter (Dec 26)",
  );
  await expect(links.nth(31)).toHaveAttribute(
    'href',
    '/posts/ishowspeed-kpop-seoul-mrbeast-1-billion-gojo-filter-december-26/',
  );
  await expect(links.nth(32)).toHaveText(
    'KSI vs Jake Paul Signed, SypherPK on AI & Wham! Beats Mariah (Dec 25)',
  );
  await expect(links.nth(32)).toHaveAttribute(
    'href',
    '/posts/ksi-jake-paul-signed-sypherpk-ai-wham-december-25/',
  );
  await expect(links.nth(33)).toHaveText(
    'The Rock Joins Druski for Coulda Been Records Hollywood Auditions',
  );
  await expect(links.nth(33)).toHaveAttribute(
    'href',
    '/posts/druski-the-rock-coulda-been-records-hollywood/',
  );
  await expect(links.nth(34)).toHaveText(
    "What Is SixM? Take-Two's Trademark Filing and GTA 6 RP, Explained",
  );
  await expect(links.nth(34)).toHaveAttribute('href', '/posts/take-two-sixm-trademark-gta-6-rp/');
  await expect(links.nth(35)).toHaveText(
    "xQc Responds to Kai Cenat on AI: 'AI and Humans Can Coexist'",
  );
  await expect(links.nth(35)).toHaveAttribute('href', '/posts/xqc-kai-cenat-ai-humans-coexist/');
  await expect(links.nth(36)).toHaveText(
    "TheBurntPeanut ICE Edit, Togi's GoPro Bid & Fortnite LOTR (Dec 25)",
  );
  await expect(links.nth(36)).toHaveAttribute(
    'href',
    '/posts/theburntpeanut-ice-edit-togi-gopro-fortnite-lotr-december-25/',
  );
  await expect(links.nth(37)).toHaveText(
    "Jake Paul KO'd, KSI Face-Off & Hasan Piker Stream Hacked (Dec 24)",
  );
  await expect(links.nth(37)).toHaveAttribute(
    'href',
    '/posts/jake-paul-ksi-hasan-piker-hacked-december-24/',
  );
  await expect(links.nth(38)).toHaveText(
    "BenDaDonnn Retires His Mom, and Drake's Gift Wasn't a House",
  );
  await expect(links.nth(38)).toHaveAttribute(
    'href',
    '/posts/bendadonnn-retires-mom-drake-range-rover/',
  );
  await expect(links.nth(39)).toHaveText(
    'Angry Ginge Gives Away PS5s and iPhones on His Childhood Estate',
  );
  await expect(links.nth(39)).toHaveAttribute(
    'href',
    '/posts/angry-ginge-christmas-giveaway-salford/',
  );
  await expect(links.nth(40)).toHaveText(
    "PewDiePie's Odysseus AI Could Be Hijacked by One News Headline",
  );
  await expect(links.nth(40)).toHaveAttribute(
    'href',
    '/posts/pewdiepie-odysseus-ai-security-flaw/',
  );
  await expect(links.nth(41)).toHaveText(
    "YouTube Collabs Will Show on Every Collaborator's Channel in 2027",
  );
  await expect(links.nth(41)).toHaveAttribute('href', '/posts/youtube-collabs-channel-tabs-2027/');
  await expect(links.nth(42)).toHaveText(
    "Pekora's Coca-Cola Gift, Typical Gamer Baby & AMP's Party (Dec 24)",
  );
  await expect(links.nth(42)).toHaveAttribute(
    'href',
    '/posts/pekora-coca-cola-typical-gamer-amp-christmas-december-24/',
  );
  await expect(links.nth(43)).toHaveText(
    "Kai Cenat Silly String Prank, xQc's AI Game & Viral Memes (Dec 23)",
  );
  await expect(links.nth(43)).toHaveAttribute(
    'href',
    '/posts/kai-cenat-silly-string-xqc-ai-game-december-23/',
  );
  await expect(links.nth(44)).toHaveText(
    "Why Turabi Quit MrBeast's Beast Games Over a 'Turkey' Shirt",
  );
  await expect(links.nth(44)).toHaveAttribute(
    'href',
    '/posts/turabi-quits-beast-games-turkey-shirt/',
  );
  await expect(links.nth(45)).toHaveText(
    'Zoella Returns to YouTube: Zoe Sugg Explains Her Year-Long Hiatus',
  );
  await expect(links.nth(45)).toHaveAttribute('href', '/posts/zoella-zoe-sugg-youtube-return/');
  await expect(links.nth(46)).toHaveText(
    "IShowSpeed and BTS Dance to 'Hooligan' Backstage in Singapore",
  );
  await expect(links.nth(46)).toHaveAttribute('href', '/posts/ishowspeed-bts-hooligan-singapore/');
  await expect(links.nth(47)).toHaveText("Vimm's Lair Hacked: ROM Downloads Swapped for Malware");
  await expect(links.nth(47)).toHaveAttribute('href', '/posts/vimms-lair-hacked-rom-malware/');
  await expect(links.nth(48)).toHaveText('Trend Check: December 23');
  await expect(links.nth(48)).toHaveAttribute('href', '/posts/trend-check-december-23/');
  await expect(links.nth(49)).toHaveText('Trend Check: December 17');
  await expect(links.nth(49)).toHaveAttribute('href', '/posts/trend-check-december-17/');
  await expect(links.nth(50)).toHaveText('Tonight on the Internet: December 16');
  await expect(links.nth(50)).toHaveAttribute(
    'href',
    '/posts/tonight-on-the-internet-december-16/',
  );
  await expect(links.nth(51)).toHaveText('Tonight on the Internet: December 15');
  await expect(links.nth(51)).toHaveAttribute(
    'href',
    '/posts/tonight-on-the-internet-december-15/',
  );
  await expect(links.nth(52)).toHaveText(
    'Twitch Bonus Round makes every community Gift Sub 35% off',
  );
  await expect(links.nth(52)).toHaveAttribute('href', '/posts/twitch-bonus-round-2026/');
  await expect(links.nth(53)).toHaveText(
    'YouTube has to refund Premium subscribers in Poland for a 2023 price hike',
  );
  await expect(links.nth(53)).toHaveAttribute('href', '/posts/youtube-premium-refunds-poland/');
  await expect(links.nth(54)).toHaveText(
    'TikToks are moving into Disney+, starting with Avengers edits',
  );
  await expect(links.nth(54)).toHaveAttribute('href', '/posts/tiktok-on-disney-plus/');
  await expect(links.nth(55)).toHaveText(
    'Twitch will now pay some streamers to curate their Stream Recaps',
  );
  await expect(links.nth(55)).toHaveAttribute('href', '/posts/twitch-paid-stream-recaps/');
  await expect(links.nth(56)).toHaveText('Trend Check: December 15');
  await expect(links.nth(56)).toHaveAttribute('href', '/posts/trend-check-december-15/');
  await expect(links.nth(57)).toHaveText('Tonight on the Internet: December 14');
  await expect(links.nth(57)).toHaveAttribute(
    'href',
    '/posts/tonight-on-the-internet-december-14/',
  );
  await expect(links.nth(58)).toHaveText('xQc fired his AI agents and deleted the game');
  await expect(links.nth(58)).toHaveAttribute('href', '/posts/xqc-deletes-ai-snowboarding-game/');
  await expect(links.nth(59)).toHaveText('MrBeast is building a whole channel universe now');
  await expect(links.nth(59)).toHaveAttribute(
    'href',
    '/posts/mrbeast-watchtime-studios-tastebuds/',
  );
  await expect(links.nth(60)).toHaveText(
    'Kai Cenat told the Avengers to be quiet. The internet did not',
  );
  await expect(links.nth(60)).toHaveAttribute('href', '/posts/kai-cenat-avengers-backlash/');
  await expect(links.nth(61)).toHaveText("Meta's apps went dark on a Sunday night");
  await expect(links.nth(61)).toHaveAttribute('href', '/posts/meta-instagram-whatsapp-outage/');
  await expect(links.nth(62)).toHaveText('Trend Check: December 14');
  await expect(links.nth(62)).toHaveAttribute('href', '/posts/trend-check-december-14/');
  await expect(links.nth(63)).toHaveText('Tonight on the Internet: December 13');
  await expect(links.nth(63)).toHaveAttribute(
    'href',
    '/posts/tonight-on-the-internet-december-13/',
  );
  await expect(links.nth(64)).toHaveText('Tonight on the Internet: December 12');
  await expect(links.nth(64)).toHaveAttribute(
    'href',
    '/posts/tonight-on-the-internet-december-12/',
  );
  await expect(links.nth(65)).toHaveText('Tonight on the Internet: December 11');
  await expect(links.nth(65)).toHaveAttribute(
    'href',
    '/posts/tonight-on-the-internet-december-11/',
  );
  await expect(links.nth(66)).toHaveText('Tonight on the Internet: December 10');
  await expect(links.nth(66)).toHaveAttribute(
    'href',
    '/posts/tonight-on-the-internet-december-10/',
  );
  await expect(links.nth(67)).toHaveText('Tonight on the Internet: December 9');
  await expect(links.nth(67)).toHaveAttribute('href', '/posts/tonight-on-the-internet-december-9/');
  await expect(links.nth(68)).toHaveText('Kai Cenat is streaming 15 Marvel movies before Doomsday');
  await expect(links.nth(68)).toHaveAttribute('href', '/posts/kai-cenat-marvel-movie-marathon/');
  await expect(links.nth(69)).toHaveText('Twitch launched collectible Legendary Emotes');
  await expect(links.nth(69)).toHaveAttribute('href', '/posts/twitch-legendary-emotes/');
  await expect(links.nth(70)).toHaveText(/New drop: Sample video drop/);
  const meme = ticker.getByRole('link', { name: 'New drop: Sample meme drop: one image.' }).first();
  await expect(meme).toHaveAttribute('href', '/drops/sample-meme-1/');
});

// D24: Pagefind builds the index after `astro build`, so this needs the built site
// (CI runs tests against `astro preview`). Under `astro dev` the window says so instead.
test('search finds posts by their text', async ({ page }) => {
  await page.goto('/?w=search');
  await hydrated(page);
  const win = page.getByRole('dialog', { name: 'Find: All Posts' });
  await win.getByRole('searchbox').fill('thumbnail');
  await expect(win.locator('.ig-search__results')).not.toBeEmpty();
  if (await win.getByText('Search runs on the built site').isVisible()) {
    test.skip(true, 'no search index under astro dev');
  }
  const hit = win.getByRole('link', { name: /thumbnail/i }).first();
  await expect(hit).toBeVisible();
  await expect(hit.locator('mark').first()).toHaveText(/thumbnail/i);
  await win.getByRole('searchbox').fill('qqqqqqqqqqqqqqq');
  await expect(win).toContainText('No posts match');
});

// D25: X posts are drawn in the site's own style, photos open in the image viewer, and a
// drop we have no copy of shows X's official embed.
test('memes window draws drops and falls back to the X embed', async ({ page }) => {
  await page.goto('/?w=memes');
  await hydrated(page);
  const win = page.getByRole('dialog', { name: /Memes/ });
  const card = win.getByRole('article', { name: /Post by Internet Grails/ }).first();
  await expect(card).toContainText('Sample meme drop: one image.');
  await expect(card.getByRole('link', { name: /View on X/ })).toHaveAttribute('href', /x.com/);
  await card.getByRole('button', { name: /Open image 1/ }).click();
  const viewer = page.getByRole('dialog', { name: 'Image viewer' });
  await expect(viewer).toContainText('Credit: @internetgrails');
  // Esc closes the viewer but not the window it opened from.
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(win).toBeVisible();

  const embed = win.getByRole('article', { name: 'Post on X' });
  await expect(embed.locator('blockquote.twitter-tweet a')).toHaveAttribute(
    'href',
    'https://x.com/jack/status/20',
  );
  // Videos stay out of Memes.
  await expect(win.locator('video')).toHaveCount(0);
});

test('a drop whose media fails shows the X embed instead', async ({ page }) => {
  await page.route('**/samples/meme-1.svg', (route) => route.fulfill({ status: 404 }));
  await page.goto('/?w=memes');
  await hydrated(page);
  const win = page.getByRole('dialog', { name: /Memes/ });
  await expect(win.getByText('Sample meme drop: one image.')).toHaveCount(0);
  await expect(win.getByRole('article', { name: 'Post on X' })).toHaveCount(2);
});

test('music window lists music picks and posts tagged music', async ({ page }) => {
  await page.goto('/?w=music');
  await hydrated(page);
  const music = page.getByRole('dialog', { name: /Music/ });
  await expect(music).toContainText('Late night, Modal Soul');
  await expect(music).toContainText('Spotify Wrapped 2026 is out');
  await expect(music).toContainText('Christmas music is allowed now');
  await expect(music).toContainText(
    'Alicia Keys and Swizz Beatz announce a joint album, Lovers Rose',
  );
  await expect(music).toContainText("Choosin' Texas is still No. 1, now for 30 weeks");
  await expect(music).toContainText("Nino Paid's new single Musty is out");

  await page.goto('/posts/nino-paid-musty/');
  await expect(page.locator('a.ig-titlebar__back')).toHaveAttribute('href', '/?w=music');

  await page.goto('/posts/twitch-ceo-dan-clancy-steps-down/');
  await expect(page.locator('a.ig-titlebar__back')).toHaveAttribute('href', '/?w=news');

  await page.goto('/?w=news');
  await hydrated(page);
  const news = page.getByRole('dialog', { name: /News/ });
  await expect(news).toContainText(
    'Alicia Keys and Swizz Beatz announce a joint album, Lovers Rose',
  );
  await expect(news).toContainText("Choosin' Texas is still No. 1, now for 30 weeks");
  await expect(news).toContainText("Nino Paid's new single Musty is out");
  await expect(news).toContainText('Spotify Wrapped 2026 is out');
  await expect(news).not.toContainText('Late night, Modal Soul');
});

test('videos window plays video drops on the site', async ({ page }) => {
  await page.goto('/?w=videos');
  await hydrated(page);
  const win = page.getByRole('dialog', { name: /Videos/ });
  const video = win.getByLabel(/Video from Internet Grails/);
  await expect(video).toHaveAttribute('poster', /drop-video-poster/);
  await video.evaluate((v: HTMLVideoElement) => {
    v.muted = true;
    return v.play();
  });
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0);
});

test("Today's Grails shows the latest day and links to earlier ones", async ({ page }) => {
  await page.goto('/today/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tuesday, November 24, 2026');
  await expect(page.getByRole('main')).toContainText('1 video · 1 meme');
  await page.getByRole('link', { name: /Older: Monday, November 23/ }).click();
  await expect(page).toHaveURL(/\/today\/2026-11-23\/$/);
  await expect(page.getByRole('main')).toContainText('Sample meme drop with two images');
  await expect(page.getByRole('link', { name: /Newer: Tuesday/ })).toHaveAttribute(
    'href',
    '/today/2026-11-24/',
  );
});
