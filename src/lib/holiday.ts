/**
 * Seasonal snow theme.
 *
 * Turn it off: set `enabled` to false and redeploy.
 * It also ends on its own after `until` (that calendar day, America/New_York),
 * including for anyone still on a deploy built before then.
 */
export const HOLIDAY = {
  enabled: true,
  /** Last day the theme shows, inclusive, in `timeZone`. */
  until: '2027-01-06',
  timeZone: 'America/New_York',
} as const;

/** Calendar day `YYYY-MM-DD` in the holiday timezone. */
export function holidayDay(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: HOLIDAY.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** True when the page should render the theme. */
export function holidayActive(now: Date = new Date()): boolean {
  if (!HOLIDAY.enabled) return false;
  return holidayDay(now) <= HOLIDAY.until;
}

/**
 * Inline script for a page built while the theme was on. Removes it after `until`
 * without waiting for the next deploy, including after a client-side page change.
 * Kept beside `holidayDay` so the cutoff stays the same day.
 */
export function holidayCutoffScript(): string {
  return `(() => {
  const until = ${JSON.stringify(HOLIDAY.until)};
  const timeZone = ${JSON.stringify(HOLIDAY.timeZone)};
  const cutoff = () => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date());
      let year = '';
      let month = '';
      let day = '';
      for (const part of parts) {
        if (part.type === 'year') year = part.value;
        else if (part.type === 'month') month = part.value;
        else if (part.type === 'day') day = part.value;
      }
      if (year + '-' + month + '-' + day <= until) return;
    } catch {
      return;
    }
    document.documentElement.removeAttribute('data-holiday');
  };
  cutoff();
  const root = document.documentElement;
  if (root.dataset.igHolidayBound !== '1') {
    root.dataset.igHolidayBound = '1';
    document.addEventListener('astro:after-swap', cutoff);
  }
})();`;
}
