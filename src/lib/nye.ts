/**
 * New Year's 2027 countdown.
 *
 * Visible from December 25, 2026 00:00 America/New_York until January 1, 2027
 * 11:00 in that zone. Counts down to January 1, 2027 00:00 Eastern, then shows
 * a Happy New Year state until 11:00 AM Eastern.
 *
 * `?now=` (ISO-8601) freezes the start instant and then ticks forward with
 * real elapsed time, so Playwright can open the widget before December 25.
 *
 * `?nye=preview` starts a 10-second countdown into the midnight takeover.
 * `?nye=after` shows the post-midnight state. Both ignore the real calendar
 * and do nothing unless the parameter is present.
 * `?nye=upgrade` and `?nye=modern` are theme previews in `theme2027.ts`.
 */
export const NYE = {
  timeZone: 'America/New_York',
  starts: '2026-12-25T00:00:00',
  midnight: '2027-01-01T00:00:00',
  hides: '2027-01-01T11:00:00',
} as const;

/** How long the midnight fireworks burst lasts after the countdown hits 0. */
export const NYE_BURST_MS = 15_000;
/** Preview countdown length for `?nye=preview`. */
export const NYE_PREVIEW_MS = 10_000;

export type NyeKind = 'hidden' | 'countdown' | 'celebrate';
export type NyePhase = 'off' | 'countdown' | 'burst' | 'after';
export type NyePreview = 'preview' | 'after';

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
let previewKind: NyePreview | null = null;
let previewAt = 0;

let phase: NyePhase = 'off';
const phaseListeners = new Set<() => void>();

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

/** `?nye=preview` or `?nye=after`, otherwise null. Safe during SSR. */
export function nyePreview(): NyePreview | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('nye');
  return raw === 'preview' || raw === 'after' ? raw : null;
}

/** What the widget should show at `now`. */
export function nyeState(now: Date = new Date()): NyeState {
  const t = now.getTime();
  const empty = { days: 0, hours: 0, minutes: 0, seconds: 0 };
  if (nyePreview()) {
    if (t >= MIDNIGHT_MS) return { kind: 'celebrate', remaining: empty };
    return { kind: 'countdown', remaining: splitRemaining(MIDNIGHT_MS - t) };
  }
  if (t < START_MS || t >= HIDE_MS) return { kind: 'hidden', remaining: empty };
  if (t >= MIDNIGHT_MS) return { kind: 'celebrate', remaining: empty };
  return { kind: 'countdown', remaining: splitRemaining(MIDNIGHT_MS - t) };
}

/** True while the countdown, celebration, fireworks, and balloons should show. */
export function nyeDecorActive(now: Date = new Date()): boolean {
  return nyeState(now).kind !== 'hidden';
}

/**
 * Clock used by the widget. Honors `?nye=` first, then `?now=`, so tests and
 * a preview can open the countdown without waiting for midnight.
 */
export function nyeNow(): Date {
  if (typeof window === 'undefined') return new Date();
  const preview = nyePreview();
  if (preview) {
    if (previewKind !== preview) {
      previewKind = preview;
      previewAt = Date.now();
    }
    const start = preview === 'after' ? MIDNIGHT_MS + 1500 : MIDNIGHT_MS - NYE_PREVIEW_MS;
    return new Date(start + (Date.now() - previewAt));
  }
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

export const nyePhaseStore = {
  subscribe(listener: () => void) {
    phaseListeners.add(listener);
    return () => phaseListeners.delete(listener);
  },
  get: () => phase,
  getServer: (): NyePhase => 'off',
};

/** Publish the live countdown phase so decorations and music can follow it. */
export function setNyePhase(next: NyePhase) {
  if (phase === next) return;
  phase = next;
  if (typeof document !== 'undefined') {
    if (next === 'off') delete document.documentElement.dataset.nye;
    else document.documentElement.dataset.nye = next;
  }
  phaseListeners.forEach((listener) => listener());
}
