import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { setCarolDuck } from '../../lib/carol';
import { playerStore } from '../../lib/player';

/**
 * Holiday greeting: an MS Paint window in the corner, once per session.
 * The clip is not preloaded. play() waits until the browser is idle so the
 * Grail Player island (client:idle) can hydrate first, and a blocked autoplay
 * is retried on the next click or key — including Skip on the boot screen.
 */

const SANTA_SRC = '/audio/santa-greeting.mp3';
const CLOSED_KEY = 'ig-santa-closed';
/** Leaves the hearth faintly audible under the voice. */
const CAROL_DUCK = 0.35;

const MENU = ['File', 'Edit', 'View', 'Image', 'Colors', 'Help'] as const;

const SWATCHES = [
  '#000000',
  '#808080',
  '#800000',
  '#808000',
  '#008000',
  '#008080',
  '#000080',
  '#800080',
  '#404040',
  '#004040',
  '#0080ff',
  '#004080',
  '#400080',
  '#804000',
  '#ffffff',
  '#c0c0c0',
  '#ff0000',
  '#ffff00',
  '#00ff00',
  '#00ffff',
  '#0000ff',
  '#ff00ff',
  '#ffff80',
  '#00ff80',
  '#80ffff',
  '#8080ff',
  '#ff0080',
  '#ff8040',
];

const PIXEL: Record<string, string> = {
  K: '#141414',
  R: '#e53935',
  W: '#ffffff',
  S: '#ffd6ba',
  C: '#ff7a93',
  Y: '#f5c518',
  B: '#141414',
};

// 36×34. Outlined so the white beard still reads on the white canvas.
const SANTA_ROWS = [
  '...............KKKK.................',
  '..............KWWWWK................',
  '.............KWWWWWWK...............',
  '............KRRRRRRRRK..............',
  '...........KRRRRRRRRRRK.............',
  '..........KRRRRRRRRRRRRK............',
  '.........KRRRRRRRRRRRRRRK...........',
  '.........KRRRRRRRRRRRRRRRK..........',
  '.........KWWWWWWWWWWWWWWWK..KKK.....',
  '..........KWWWWWWWWWWWWWWK.KWWWK....',
  '...........KSSSSSSSSSSSSKKKWWWWK....',
  '..........KSSSSSSSSSSSSSSKKWWWK.....',
  '..........KSKKSSSSKKSSSSSK.KKK......',
  '..........KSKKSSSSKKSSSSSK..KRRK....',
  '..........KSSCCSSSSSSCCSK...KRRK....',
  '...........KSSSSSSSSSSSSK...KRRK....',
  '..........KWWWWWWWWWWWWWWK..KRRK....',
  '.........KWWWWWWWWWWWWWWWWK.KRRK....',
  '........KWWWWWWWWWWWWWWWWWWKKRRK....',
  '........KWWWWKWWWWWKWWWWWWWKRRRK....',
  '.........KWWWWWWWWWWWWWWWWKKRRK.....',
  '..........KWWWWWWWWWWWWWWKKRRK......',
  '...........KKRRRRRRRRRRKKRRK........',
  '..........KRRRRRRRRRRRRRRRK.........',
  '.........KRRRRRRRRRRRRRRRRK.........',
  '.........KRRRRRRRRRRRRRRRRK.........',
  '.........KRRBBBBBBBBBBBRRRK.........',
  '.........KRRBBYYYYYYBBRRRK..........',
  '.........KRRBBBBBBBBBBBRRK..........',
  '.........KRRRRRRRRRRRRRRRK..........',
  '.........KRRRRRRKKRRRRRRK...........',
  '.........KBBBBBBKKBBBBBBK...........',
  '........KBBBBBBBKKBBBBBBBK..........',
  '........KKKKKKKK..KKKKKKKK..........',
];

function PixelSanta() {
  const width = SANTA_ROWS[0].length;
  const rects: ReactNode[] = [];
  SANTA_ROWS.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const fill = PIXEL[row[x]];
      if (!fill) continue;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />);
    }
  });
  return (
    <svg
      className="ig-paint__santa"
      viewBox={`0 0 ${width} ${SANTA_ROWS.length}`}
      width={width * 4}
      height={SANTA_ROWS.length * 4}
      shapeRendering="crispEdges"
      role="img"
      aria-label="Pixel art Santa waving"
    >
      {rects}
    </svg>
  );
}

function ToolIcon({ index }: { index: number }) {
  const box = {
    width: 16,
    height: 16,
    viewBox: '0 0 16 16',
    shapeRendering: 'crispEdges' as const,
    'aria-hidden': true as const,
  };
  switch (index) {
    case 0:
      return (
        <svg {...box}>
          <rect x="2" y="2" width="5" height="1" fill="#141414" />
          <rect x="2" y="2" width="1" height="5" fill="#141414" />
          <rect x="9" y="2" width="5" height="1" fill="#141414" />
          <rect x="13" y="2" width="1" height="5" fill="#141414" />
          <rect x="2" y="13" width="5" height="1" fill="#141414" />
          <rect x="2" y="9" width="1" height="5" fill="#141414" />
          <rect x="9" y="13" width="5" height="1" fill="#141414" />
          <rect x="13" y="9" width="1" height="5" fill="#141414" />
        </svg>
      );
    case 1:
      return (
        <svg {...box}>
          <rect x="3" y="3" width="10" height="1" fill="#141414" />
          <rect x="3" y="12" width="10" height="1" fill="#141414" />
          <rect x="3" y="3" width="1" height="10" fill="#141414" />
          <rect x="12" y="3" width="1" height="10" fill="#141414" />
        </svg>
      );
    case 2:
      return (
        <svg {...box}>
          <rect x="4" y="3" width="8" height="9" fill="#f4b4c8" />
          <rect x="4" y="3" width="8" height="1" fill="#141414" />
          <rect x="4" y="11" width="8" height="1" fill="#141414" />
          <rect x="4" y="3" width="1" height="9" fill="#141414" />
          <rect x="11" y="3" width="1" height="9" fill="#141414" />
        </svg>
      );
    case 3:
      return (
        <svg {...box}>
          <rect x="3" y="3" width="8" height="6" fill="#3a76d8" />
          <rect x="6" y="9" width="2" height="2" fill="#3a76d8" />
          <rect x="5" y="11" width="2" height="2" fill="#3a76d8" />
        </svg>
      );
    case 4:
      return (
        <svg {...box}>
          <rect x="8" y="2" width="2" height="2" fill="#141414" />
          <rect x="7" y="4" width="2" height="6" fill="#141414" />
          <rect x="4" y="10" width="6" height="3" fill="#e53935" />
        </svg>
      );
    case 5:
      return (
        <svg {...box}>
          <rect x="3" y="3" width="7" height="1" fill="#141414" />
          <rect x="3" y="9" width="7" height="1" fill="#141414" />
          <rect x="3" y="3" width="1" height="7" fill="#141414" />
          <rect x="9" y="3" width="1" height="7" fill="#141414" />
          <rect x="8" y="8" width="2" height="2" fill="#141414" />
          <rect x="10" y="10" width="2" height="2" fill="#141414" />
          <rect x="12" y="12" width="2" height="2" fill="#141414" />
        </svg>
      );
    case 6:
      return (
        <svg {...box}>
          <rect x="11" y="2" width="2" height="2" fill="#e6b325" />
          <rect x="9" y="4" width="2" height="2" fill="#141414" />
          <rect x="7" y="6" width="2" height="2" fill="#141414" />
          <rect x="5" y="8" width="2" height="2" fill="#141414" />
          <rect x="3" y="10" width="2" height="2" fill="#141414" />
          <rect x="2" y="12" width="3" height="2" fill="#f4b4c8" />
        </svg>
      );
    case 7:
      return (
        <svg {...box}>
          <rect x="8" y="2" width="3" height="3" fill="#141414" />
          <rect x="6" y="5" width="3" height="3" fill="#141414" />
          <rect x="4" y="8" width="3" height="3" fill="#141414" />
          <rect x="3" y="11" width="2" height="3" fill="#c45c26" />
        </svg>
      );
    case 8:
      return (
        <svg {...box}>
          <rect x="2" y="12" width="2" height="2" fill="#141414" />
          <rect x="4" y="10" width="2" height="2" fill="#141414" />
          <rect x="6" y="8" width="2" height="2" fill="#141414" />
          <rect x="8" y="6" width="2" height="2" fill="#141414" />
          <rect x="10" y="4" width="2" height="2" fill="#141414" />
          <rect x="12" y="2" width="2" height="2" fill="#141414" />
        </svg>
      );
    case 9:
      return (
        <svg {...box}>
          <rect x="3" y="4" width="10" height="1" fill="#141414" />
          <rect x="5" y="4" width="1" height="8" fill="#141414" />
          <rect x="10" y="4" width="1" height="8" fill="#141414" />
          <rect x="5" y="8" width="6" height="1" fill="#141414" />
        </svg>
      );
    case 10:
      return (
        <svg {...box}>
          <rect x="2" y="3" width="12" height="1" fill="#141414" />
          <rect x="2" y="12" width="12" height="1" fill="#141414" />
          <rect x="2" y="3" width="1" height="10" fill="#141414" />
          <rect x="13" y="3" width="1" height="10" fill="#141414" />
        </svg>
      );
    default:
      return (
        <svg {...box}>
          <rect x="4" y="3" width="2" height="2" fill="#141414" />
          <rect x="10" y="3" width="2" height="2" fill="#141414" />
          <rect x="3" y="5" width="2" height="2" fill="#141414" />
          <rect x="11" y="5" width="2" height="2" fill="#141414" />
          <rect x="3" y="7" width="2" height="2" fill="#141414" />
          <rect x="11" y="7" width="2" height="2" fill="#141414" />
          <rect x="4" y="9" width="2" height="2" fill="#141414" />
          <rect x="10" y="9" width="2" height="2" fill="#141414" />
          <rect x="6" y="11" width="4" height="2" fill="#141414" />
        </svg>
      );
  }
}

function PaintIcon() {
  return (
    <svg
      className="ig-paint__mark"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect width="16" height="16" fill="#1084d0" />
      <rect y="9" width="16" height="7" fill="#2e9e44" />
      <rect x="10" y="2" width="3" height="3" fill="#ffe14a" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg width="16" height="12" viewBox="0 0 16 12" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="4" width="3" height="4" fill="currentColor" />
      <rect x="3" y="2" width="2" height="8" fill="currentColor" />
      <rect x="5" y="1" width="2" height="10" fill="currentColor" />
      <rect x="9" y="1" width="2" height="2" fill="currentColor" />
      <rect x="9" y="9" width="2" height="2" fill="currentColor" />
      <rect x="12" y="0" width="2" height="2" fill="currentColor" />
      <rect x="12" y="5" width="2" height="2" fill="currentColor" />
      <rect x="12" y="10" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export default function SantaPaint() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const closedRef = useRef(false);
  const unlockedRef = useRef(false);
  const pendingRef = useRef(false);
  const openRef = useRef(false);
  const life = useRef(0);

  const close = useCallback(() => {
    closedRef.current = true;
    const el = audioRef.current;
    if (el) {
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        /* not loaded yet */
      }
    }
    setCarolDuck(1);
    try {
      sessionStorage.setItem(CLOSED_KEY, '1');
    } catch {
      /* storage blocked */
    }
    setOpen(false);
    setMounted(false);
  }, []);

  useEffect(() => {
    let obs: MutationObserver | undefined;
    const timer = window.setTimeout(() => {
      if (closedRef.current) return;
      if (document.documentElement.dataset.holiday !== 'on') return;
      try {
        if (sessionStorage.getItem(CLOSED_KEY) === '1') return;
      } catch {
        /* storage blocked: still show it */
      }
      setMounted(true);
      const boot = document.getElementById('ig-boot');
      if (!boot || boot.hidden) setOpen(true);
      obs = new MutationObserver(() => {
        if (document.documentElement.dataset.holiday !== 'on') close();
      });
      obs.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-holiday'],
      });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      obs?.disconnect();
    };
  }, [close]);

  useEffect(() => {
    openRef.current = open;
    const token = ++life.current;
    const stillHere = () => life.current === token;
    if (!mounted) return;
    const el = audioRef.current;
    if (!el) return;

    const syncVolume = () => {
      const node = audioRef.current;
      if (!node || closedRef.current) {
        setCarolDuck(1);
        return;
      }
      const muted = playerStore.get().muted;
      node.volume = muted ? 0 : 1;
      const speaking = !node.paused && !node.ended && node.volume > 0;
      setCarolDuck(speaking ? CAROL_DUCK : 1);
    };

    const tryPlay = () => {
      if (closedRef.current || pendingRef.current) return;
      const node = audioRef.current;
      if (!node) return;
      if (!node.paused && !node.ended) return;
      pendingRef.current = true;
      const muted = playerStore.get().muted;
      node.muted = false;
      node.volume = muted ? 0 : 1;
      if (!muted) setCarolDuck(CAROL_DUCK);
      const started = node.play();
      if (started === undefined) {
        pendingRef.current = false;
        unlockedRef.current = true;
        return;
      }
      void started.then(
        () => {
          pendingRef.current = false;
          if (closedRef.current || !node.isConnected) {
            node.pause();
            setCarolDuck(1);
            return;
          }
          unlockedRef.current = true;
          syncVolume();
        },
        (err: unknown) => {
          pendingRef.current = false;
          setCarolDuck(1);
          if (closedRef.current || !node.isConnected) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;
          unlockedRef.current = false;
        },
      );
    };

    const onBooted = () => {
      setOpen(true);
      tryPlay();
    };

    const onClick = (e: Event) => {
      if (closedRef.current || unlockedRef.current || !openRef.current) return;
      const target = e.target;
      if (target instanceof Element && target.closest('[data-ig-santa-dismiss]')) return;
      tryPlay();
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openRef.current && !closedRef.current) close();
        return;
      }
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      onClick(e);
    };

    document.addEventListener('ig:booted', onBooted);

    let idleId: number | undefined;
    const unsub = playerStore.subscribe(syncVolume);
    el.addEventListener('play', syncVolume);
    el.addEventListener('pause', syncVolume);
    el.addEventListener('ended', syncVolume);

    // Desktop hydrates before the idle player island is even scheduled.
    // Registering play() on a later turn lets that island hydrate first.
    const armTimer = open
      ? window.setTimeout(() => {
          if (closedRef.current) return;
          const kick = () => {
            if (!closedRef.current) tryPlay();
          };
          if (typeof window.requestIdleCallback === 'function') {
            idleId = window.requestIdleCallback(kick, { timeout: 1500 });
          } else {
            kick();
          }
        }, 50)
      : undefined;

    if (open) {
      document.addEventListener('click', onClick);
      document.addEventListener('keydown', onKey);
    }

    return () => {
      if (armTimer != null) window.clearTimeout(armTimer);
      if (idleId != null) window.cancelIdleCallback(idleId);
      document.removeEventListener('ig:booted', onBooted);
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      el.removeEventListener('play', syncVolume);
      el.removeEventListener('pause', syncVolume);
      el.removeEventListener('ended', syncVolume);
      unsub();
      // A re-run (the popup opening after boot) bumps `life` before this
      // microtask, so the clip that just started keeps playing. Leaving the
      // page does not, and the greeting stops.
      queueMicrotask(() => {
        if (!stillHere()) return;
        el.pause();
        try {
          el.currentTime = 0;
        } catch {
          /* not loaded yet */
        }
        setCarolDuck(1);
      });
    };
  }, [mounted, open, close]);

  const replay = () => {
    const el = audioRef.current;
    if (!el || closedRef.current) return;
    el.pause();
    try {
      el.currentTime = 0;
    } catch {
      /* not loaded yet */
    }
    pendingRef.current = false;
    unlockedRef.current = false;
    const muted = playerStore.get().muted;
    el.muted = false;
    el.volume = muted ? 0 : 1;
    if (!muted) setCarolDuck(CAROL_DUCK);
    pendingRef.current = true;
    const started = el.play();
    if (started === undefined) {
      pendingRef.current = false;
      unlockedRef.current = true;
      return;
    }
    void started.then(
      () => {
        pendingRef.current = false;
        if (closedRef.current || !el.isConnected) {
          el.pause();
          setCarolDuck(1);
          return;
        }
        unlockedRef.current = true;
      },
      () => {
        pendingRef.current = false;
        setCarolDuck(1);
      },
    );
  };

  if (!mounted) return null;

  return createPortal(
    <>
      <audio ref={audioRef} data-ig-audio="santa" src={SANTA_SRC} preload="none" />
      {open && (
        <section className="ig-paint" role="dialog" aria-labelledby="ig-santa-title">
          <header className="ig-paint__title">
            <PaintIcon />
            <span className="ig-paint__name" id="ig-santa-title">
              santa.bmp - Paint
            </span>
            <button
              type="button"
              className="ig-paint__x"
              aria-label="Close window"
              data-ig-santa-dismiss=""
              onClick={close}
            >
              ×
            </button>
          </header>
          <div className="ig-paint__menu" aria-hidden="true">
            {MENU.map((item) => (
              <span key={item}>
                <span className="ig-paint__key">{item.slice(0, 1)}</span>
                {item.slice(1)}
              </span>
            ))}
          </div>
          <div className="ig-paint__body">
            <div className="ig-paint__tools" aria-hidden="true">
              {Array.from({ length: 12 }, (_, index) => (
                <span key={index} className="ig-paint__tool" data-on={index === 6 ? '' : undefined}>
                  <ToolIcon index={index} />
                </span>
              ))}
            </div>
            <div className="ig-paint__canvas">
              <PixelSanta />
              <p className="ig-paint__bubble">Happy holidays from Internet Grails!</p>
            </div>
          </div>
          <div className="ig-paint__colors" aria-hidden="true">
            <span className="ig-paint__current">
              <i />
              <i />
            </span>
            <span className="ig-paint__swatches">
              {SWATCHES.map((color, index) => (
                <i key={`${color}-${index}`} style={{ background: color } as CSSProperties} />
              ))}
            </span>
          </div>
          <div className="ig-paint__status">
            <span className="ig-paint__zoom" aria-hidden="true">
              100%
            </span>
            <button
              type="button"
              className="ig-paint__replay"
              aria-label="Replay holiday greeting"
              onClick={replay}
            >
              <SpeakerIcon />
              Replay
            </button>
            <button
              type="button"
              className="ig-paint__close"
              data-ig-santa-dismiss=""
              onClick={close}
            >
              Close
            </button>
          </div>
        </section>
      )}
    </>,
    document.body,
  );
}
