import { zonedWallTime } from './nye';

/**
 * Optional 2027 theme. Preview-only until the owner turns the midnight flag on.
 *
 * `?nye=modern` shows the theme immediately.
 * `?nye=upgrade` plays the reveal, then applies the theme.
 * Neither parameter changes a visit that does not include it, and midnight
 * does not apply the theme while `enabledAtMidnight` is false.
 */
export const THEME_2027 = {
  /** Single switch for a later midnight rollout. Leave off until approved. */
  enabledAtMidnight: false,
  timeZone: 'America/New_York',
  midnight: '2027-01-01T00:00:00',
} as const;

export type Theme2027Preview = 'upgrade' | 'modern';

const SESSION_KEY = 'ig-theme-2027';
const MIDNIGHT_MS = zonedWallTime(THEME_2027.midnight, THEME_2027.timeZone);

export function theme2027Preview(search = ''): Theme2027Preview | null {
  const raw = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('nye');
  return raw === 'upgrade' || raw === 'modern' ? raw : null;
}

/** Inline boot: apply the modern theme before paint when the preview asks for it. */
export function theme2027BootScript(): string {
  return `(() => {
  const KEY = ${JSON.stringify(SESSION_KEY)};
  const enabled = ${THEME_2027.enabledAtMidnight ? 'true' : 'false'};
  const midnight = ${MIDNIGHT_MS};
  const apply = (on) => {
    if (on) document.documentElement.dataset.theme = '2027';
    else delete document.documentElement.dataset.theme;
  };
  const sync = () => {
    const preview = new URLSearchParams(location.search).get('nye');
    if (preview === 'modern') {
      try { sessionStorage.setItem(KEY, 'modern'); } catch {}
      apply(true);
      return;
    }
    if (preview === 'upgrade') {
      let done = false;
      try { done = sessionStorage.getItem(KEY) === 'upgrade'; } catch {}
      apply(done);
      return;
    }
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved === 'modern' || saved === 'upgrade') {
        apply(true);
        return;
      }
    } catch {}
    apply(Boolean(enabled && Date.now() >= midnight));
  };
  sync();
  if (document.documentElement.dataset.igThemeBound !== '1') {
    document.documentElement.dataset.igThemeBound = '1';
    document.addEventListener('astro:after-swap', sync);
  }
})();`;
}

export function rememberTheme2027(mode: Theme2027Preview) {
  try {
    sessionStorage.setItem(SESSION_KEY, mode);
  } catch {
    /* storage blocked */
  }
}

export function applyTheme2027(on: boolean) {
  if (typeof document === 'undefined') return;
  if (on) document.documentElement.dataset.theme = '2027';
  else delete document.documentElement.dataset.theme;
}
