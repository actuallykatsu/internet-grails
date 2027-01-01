import { useEffect, useRef, useSyncExternalStore } from 'react';
import {
  CAROL_SRC,
  bindCarol,
  carolLevel,
  carolStore,
  readCarolPrefs,
  requestCarol,
  setCarolPlaying,
  setCarolVolume,
  setCarolWanted,
} from '../../lib/carol';
import { playerStore } from '../../lib/player';
import { holidayActive } from '../../lib/holiday';

/**
 * New Year background bed. Plays on load once the desktop is up, or on the first
 * click/key if the browser blocked that. The tray mirrors the element, so a
 * rejected play() stays on the Play button.
 */

function otherAudible(self: HTMLAudioElement) {
  for (const node of document.querySelectorAll('audio, video')) {
    if (node === self || !(node instanceof HTMLMediaElement)) continue;
    if (!node.paused && !node.muted && node.volume > 0) return true;
  }
  return false;
}

function holidayOn() {
  return document.documentElement.dataset.holiday === 'on' && holidayActive();
}

export function CarolControls() {
  const ui = useSyncExternalStore(carolStore.subscribe, carolStore.get, carolStore.getServer);
  return (
    <div className="ig-carol" role="group" aria-label="Auld Lang Syne">
      <button
        type="button"
        className="ig-carol__btn"
        aria-pressed={ui.playing}
        aria-label={ui.playing ? 'Pause Auld Lang Syne' : 'Play Auld Lang Syne'}
        onClick={() => requestCarol(!carolStore.get().playing)}
      >
        <span className="ig-carol__led" data-on={ui.playing} aria-hidden="true" />
        <span aria-hidden="true">{ui.playing ? '⏸' : '▶'}</span>
      </button>
      <span className="ig-carol__name" aria-hidden="true">
        Auld Lang
      </span>
      <label className="ig-carol__vol">
        <span className="sr-only">Auld Lang Syne volume</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={ui.volume}
          onChange={(e) => setCarolVolume(Number(e.target.value))}
        />
      </label>
    </div>
  );
}

export default function CarolBed() {
  const audio = useRef<HTMLAudioElement>(null);
  const swellTimer = useRef<number | undefined>(undefined);
  const player = useSyncExternalStore(
    playerStore.subscribe,
    playerStore.get,
    playerStore.getServer,
  );
  const ui = useSyncExternalStore(carolStore.subscribe, carolStore.get, carolStore.getServer);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    el.loop = true;
    el.muted = false;
    el.volume = carolLevel(player.muted);
  }, [player.muted, ui.volume]);

  useEffect(() => {
    const node = audio.current;
    if (!node) return;

    const prefs = readCarolPrefs();
    if (prefs) {
      setCarolVolume(prefs.volume);
      if (!prefs.wanted) setCarolWanted(false);
    }

    const play = (force = false) => {
      const el = audio.current;
      if (!el || !holidayOn() || !carolStore.get().wanted) return;
      if (!force && otherAudible(el)) return;
      el.loop = true;
      el.muted = false;
      el.volume = carolLevel(playerStore.get().muted);
      void el.play().catch((err: unknown) => {
        if (!el.isConnected) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (el.paused) setCarolPlaying(false);
      });
    };
    const pause = () => audio.current?.pause();
    const swell = () => {
      const el = audio.current;
      if (!el || el.paused || !carolStore.get().wanted || !holidayOn()) return;
      el.currentTime = 0;
      const base = carolLevel(playerStore.get().muted);
      el.volume = Math.min(1, Math.max(base, base * 2.2 + 0.08));
      window.clearTimeout(swellTimer.current);
      swellTimer.current = window.setTimeout(() => {
        const node = audio.current;
        if (!node) return;
        node.volume = carolLevel(playerStore.get().muted);
      }, 4000);
    };
    // The tray button calls play() inside the click, so it still counts as a gesture.
    bindCarol({ play: () => play(true), pause, swell });

    // The Grail Player hydrates on idle. Starting this file immediately keeps the
    // browser busy long enough that the idle island never finishes in CI.
    const boot = document.getElementById('ig-boot');
    const kick = () => {
      if (boot && !boot.hidden) return;
      if (carolStore.get().wanted && holidayOn()) play();
    };
    const idleId = window.requestIdleCallback?.(kick, { timeout: 1500 });
    const kickTimer = idleId == null ? window.setTimeout(kick, 50) : undefined;

    const nudge = (e: Event) => {
      const target = e.target;
      // The play/pause button calls play() itself, inside the same click.
      if (target instanceof Element && target.closest('.ig-carol__btn')) return;
      const el = audio.current;
      if (!el || !el.paused || !carolStore.get().wanted || !holidayOn()) return;
      play();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      nudge(e);
    };
    const onOther = (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLMediaElement) || target === audio.current) return;
      if (e.type === 'play') {
        if (!target.paused && !target.muted && target.volume > 0) pause();
        return;
      }
      const el = audio.current;
      if (!el || otherAudible(el) || !carolStore.get().wanted || !holidayOn()) return;
      play();
    };
    const onMidnight = () => swell();

    document.addEventListener('click', nudge, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('play', onOther, true);
    document.addEventListener('pause', onOther, true);
    document.addEventListener('ended', onOther, true);
    document.addEventListener('ig:booted', nudge);
    window.addEventListener('ig:nye-midnight', onMidnight);
    const obs = new MutationObserver(() => {
      if (!holidayOn()) pause();
    });
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-holiday'],
    });

    return () => {
      if (idleId != null) window.cancelIdleCallback(idleId);
      if (kickTimer != null) window.clearTimeout(kickTimer);
      window.clearTimeout(swellTimer.current);
      bindCarol(null);
      document.removeEventListener('click', nudge, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('play', onOther, true);
      document.removeEventListener('pause', onOther, true);
      document.removeEventListener('ended', onOther, true);
      document.removeEventListener('ig:booted', nudge);
      window.removeEventListener('ig:nye-midnight', onMidnight);
      obs.disconnect();
    };
  }, []);

  return (
    <audio
      ref={audio}
      data-ig-audio="carol"
      src={CAROL_SRC}
      loop
      preload="none"
      onPlay={(e) => {
        if (!holidayOn()) {
          e.currentTarget.pause();
          setCarolPlaying(false);
          return;
        }
        setCarolPlaying(!e.currentTarget.paused);
      }}
      onPause={(e) => setCarolPlaying(!e.currentTarget.paused)}
    />
  );
}
