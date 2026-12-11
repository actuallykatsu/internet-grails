/**
 * Faint holiday bed (Christmas Hearth). The audio element lives in CarolBed,
 * which persists across pages; the taskbar only talks to this store.
 * `playing` follows the element's play/pause events, so the tray never says
 * the carols are on when the browser has blocked them.
 */
export const CAROL_SRC = '/audio/christmas-hearth.mp3';
/** Percent. 18% is the faint default. */
export const CAROL_VOLUME = 18;

const PAUSED_KEY = 'ig-carol-paused';
const VOLUME_KEY = 'ig-carol-volume';

export interface CarolUi {
  /** False after the visitor pauses. A blocked autoplay leaves this true. */
  wanted: boolean;
  /** True only while the element is actually playing. */
  playing: boolean;
  /** 0–100. */
  volume: number;
  /**
   * Multiplier applied while the holiday greeting is speaking.
   * 1 leaves the hearth alone.
   */
  duck: number;
}

let state: CarolUi = { wanted: true, playing: false, volume: CAROL_VOLUME, duck: 1 };
const listeners = new Set<() => void>();

const serverState: CarolUi = { wanted: true, playing: false, volume: CAROL_VOLUME, duck: 1 };

function persist(patch: Partial<CarolUi>) {
  try {
    if (patch.wanted != null) sessionStorage.setItem(PAUSED_KEY, patch.wanted ? '0' : '1');
    if (patch.volume != null) sessionStorage.setItem(VOLUME_KEY, String(patch.volume));
  } catch {
    /* storage blocked */
  }
}

function set(patch: Partial<CarolUi>, remember = false) {
  const next = { ...state, ...patch };
  if (
    next.wanted === state.wanted &&
    next.playing === state.playing &&
    next.volume === state.volume &&
    next.duck === state.duck
  ) {
    return;
  }
  state = next;
  if (remember) persist(patch);
  listeners.forEach((listener) => listener());
}

export const carolStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => state,
  getServer: () => serverState,
};

export const setCarolVolume = (volume: number) =>
  set({ volume: Math.min(100, Math.max(0, volume)) }, true);
export const setCarolPlaying = (playing: boolean) => set({ playing });
export const setCarolWanted = (wanted: boolean) => set({ wanted }, true);

/** Briefly lower the hearth under another clip, then pass 1 to restore it. */
export const setCarolDuck = (duck: number) => set({ duck: Math.min(1, Math.max(0, duck)) });

/** Element volume: the tray level, times any greeting duck, or 0 while muted. */
export function carolLevel(muted: boolean): number {
  if (muted) return 0;
  return Math.min(1, Math.max(0, (state.volume / 100) * state.duck));
}

interface CarolApi {
  play: () => void;
  pause: () => void;
}

let carolApi: CarolApi | null = null;

export function bindCarol(api: CarolApi | null) {
  carolApi = api;
}

/** Visitor pressed play or pause. play() runs in that same turn, inside the gesture. */
export function requestCarol(want: boolean) {
  setCarolWanted(want);
  if (want) carolApi?.play();
  else carolApi?.pause();
}

export function readCarolPrefs(): { wanted: boolean; volume: number } | null {
  try {
    const volumeRaw = sessionStorage.getItem(VOLUME_KEY);
    const volume = volumeRaw == null ? CAROL_VOLUME : Number(volumeRaw);
    return {
      wanted: sessionStorage.getItem(PAUSED_KEY) !== '1',
      volume: Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) : CAROL_VOLUME,
    };
  } catch {
    return null;
  }
}
