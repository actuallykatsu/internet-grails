/**
 * Display dates for the site. Machine-readable timestamps (datetime attributes,
 * JSON-LD, Open Graph, RSS pubDate, sitemap lastmod) stay ISO/UTC.
 *
 * Visible calendar days follow US Eastern time, including daylight saving, so a
 * post stamped 2027-01-01T02:20:00Z reads as Dec 31, 2026. Formatting always
 * names America/New_York, so the build server's timezone cannot change a page.
 */

export const SITE_TIMEZONE = 'America/New_York';

const DISPLAY_DATE: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
};

/**
 * Date-only front matter (`date: 2026-11-30`) is stored as UTC midnight. That
 * instant is the previous evening in Eastern, so those values keep the calendar
 * day they were written as.
 */
export function isDateOnly(d: Date): boolean {
  return d.toISOString().endsWith('T00:00:00.000Z');
}

/** "Dec 31, 2026" in US Eastern. Date-only values keep their written calendar day. */
export function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    ...DISPLAY_DATE,
    timeZone: isDateOnly(d) ? 'UTC' : SITE_TIMEZONE,
  });
}

/** Calendar day `YYYY-MM-DD` in US Eastern. */
export function easternDay(d: Date): string {
  return d.toLocaleDateString('en-CA', { timeZone: SITE_TIMEZONE });
}

function easternYear(d: Date): string {
  return d.toLocaleDateString('en-US', { year: 'numeric', timeZone: SITE_TIMEZONE });
}

/** "3:42 PM" today, "Nov 3, 3:42 PM" this year, "Nov 3, 2025" before, all Eastern. */
export function formatCommentStamp(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: SITE_TIMEZONE,
  });
  if (easternDay(d) === easternDay(now)) return time;
  if (easternYear(d) === easternYear(now)) {
    return `${d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: SITE_TIMEZONE,
    })}, ${time}`;
  }
  return d.toLocaleDateString('en-US', { ...DISPLAY_DATE, timeZone: SITE_TIMEZONE });
}

/** Moderation timestamps, always Eastern so the page does not follow the browser zone. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: SITE_TIMEZONE,
  });
}
