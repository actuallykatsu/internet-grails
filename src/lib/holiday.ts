/**
 * Seasonal snow theme and New Year background music.
 *
 * Turn it off: set `enabled` to false and redeploy.
 * It also ends on its own at `ends` (America/New_York),
 * including for anyone still on a deploy built before then.
 */
export const HOLIDAY = {
  enabled: true,
  /** First instant the theme is off: January 1, 2027, 11:00 AM Eastern. */
  ends: '2027-01-01T11:00:00-05:00',
  timeZone: 'America/New_York',
} as const;

/** True when the page should render the theme. */
export function holidayActive(now: Date = new Date()): boolean {
  if (!HOLIDAY.enabled) return false;
  return now.getTime() < Date.parse(HOLIDAY.ends);
}

/**
 * Inline script for a page built while the theme was on. Removes it at `ends`
 * without waiting for the next deploy, even if the page stays open, and after a
 * client-side page change.
 */
export function holidayCutoffScript(): string {
  return `(() => {
  if (window.igHolidayCutoff) {
    window.igHolidayCutoff();
    return;
  }
  const ends = Date.parse(${JSON.stringify(HOLIDAY.ends)});
  let timer;
  let interval;
  const cutoff = () => {
    window.clearTimeout(timer);
    const remaining = ends - Date.now();
    if (remaining > 0) {
      timer = window.setTimeout(cutoff, Math.min(remaining, 60000));
      return;
    }
    document.documentElement.removeAttribute('data-holiday');
    document.querySelectorAll('audio[data-ig-audio="carol"]').forEach((el) => el.pause());
    window.clearInterval(interval);
  };
  window.igHolidayCutoff = cutoff;
  document.documentElement.dataset.igHolidayBound = '1';
  document.addEventListener('astro:after-swap', cutoff);
  document.addEventListener('astro:page-load', cutoff);
  document.addEventListener('visibilitychange', cutoff);
  window.addEventListener('pageshow', cutoff);
  window.addEventListener('focus', cutoff);
  if (Date.now() < ends) interval = window.setInterval(cutoff, 1000);
  cutoff();
})();`;
}
