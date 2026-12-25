/**
 * New Year's 2027 countdown.
 *
 * Visible from December 25, 2026 00:00 America/New_York until January 2, 2027
 * 00:00 in that zone. Counts down to January 1, 2027 00:00 Eastern, then shows
 * a Happy New Year state for the rest of January 1.
 *
 * `?now=` (ISO-8601) freezes the start instant and then ticks forward with
 * real elapsed time, so Playwright can open the widget before December 25.
 */
export const NYE = {
  timeZone: 'America/New_York',
  starts: '2026-12-25T00:00:00',
  midnight: '2027-01-01T00:00:00',
  hides: '2027-01-02T00:00:00',
} as const;

export type NyeKind = 'hidden' | 'countdown' | 'celebrate';

export interface NyeCountdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface NyeState {
  kind: NyeKind;
  remaining: NyeCountdown;
}

const START_MS = zonedWallTime(NYE.starts, NYE.timeZone);
const MIDNIGHT_MS = zonedWallTime(NYE.midnight, NYE.timeZone);
const HIDE_MS = zonedWallTime(NYE.hides, NYE.timeZone);

let overrideBase: number | null = null;
let overrideAt = 0;

/** Instant of a civil `YYYY-MM-DDTHH:mm:ss` in `timeZone`. */
export function zonedWallTime(local: string, timeZone: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(local);
  if (!match) throw new Error(`Bad local time: ${local}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const offset = zoneOffsetMs(utcGuess, timeZone);
  const instant = utcGuess - offset;
  // A second pass covers the hour around a DST jump.
  return utcGuess - zoneOffsetMs(instant, timeZone);
}

function zoneOffsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? '0');
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return asUtc - instant;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function splitRemaining(ms: number): NyeCountdown {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3_600),
    minutes: Math.floor((total % 3_600) / 60),
    seconds: total % 60,
  };
}

export function formatUnit(n: number): string {
  return pad(n);
}

/** What the widget should show at `now`. */
export function nyeState(now: Date = new Date()): NyeState {
  const t = now.getTime();
  const empty = { days: 0, hours: 0, minutes: 0, seconds: 0 };
  if (t < START_MS || t >= HIDE_MS) return { kind: 'hidden', remaining: empty };
  if (t >= MIDNIGHT_MS) return { kind: 'celebrate', remaining: empty };
  return { kind: 'countdown', remaining: splitRemaining(MIDNIGHT_MS - t) };
}

/** True while the countdown, celebration, fireworks, and balloons should show. */
export function nyeDecorActive(now: Date = new Date()): boolean {
  return nyeState(now).kind !== 'hidden';
}

/**
 * Clock used by the widget. Honors `?now=` so tests (and a preview) can open
 * the countdown before December 25 without waiting.
 */
export function nyeNow(): Date {
  if (typeof window === 'undefined') return new Date();
  const raw = new URLSearchParams(window.location.search).get('now');
  if (!raw) return new Date();
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return new Date();
  if (overrideBase !== parsed) {
    overrideBase = parsed;
    overrideAt = Date.now();
  }
  return new Date(parsed + (Date.now() - overrideAt));
}
