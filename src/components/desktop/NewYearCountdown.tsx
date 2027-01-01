import { useEffect, useRef, useState } from 'react';
import {
  NYE_BURST_MS,
  formatUnit,
  nyeNow,
  nyePreview,
  nyeState,
  setNyePhase,
  type NyeKind,
  type NyeState,
} from '../../lib/nye';

/**
 * Compact New Year's 2027 widget for the desktop. Hidden until December 25
 * Eastern, counts down live, then a Happy New Year takeover at midnight and a
 * lasting Happy New Year 2027 state until 11:00 AM Eastern on January 1.
 */
export default function NewYearCountdown() {
  const [state, setState] = useState<NyeState | null>(null);
  const [burst, setBurst] = useState(false);
  const prevKind = useRef<NyeKind | null>(null);
  const burstTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const startBurst = () => {
      setBurst(true);
      setNyePhase('burst');
      window.dispatchEvent(new Event('ig:nye-midnight'));
      window.clearTimeout(burstTimer.current);
      burstTimer.current = window.setTimeout(() => {
        setBurst(false);
        setNyePhase('after');
      }, NYE_BURST_MS);
    };

    const tick = () => {
      const next = nyeState(nyeNow());
      setState(next);
      const prev = prevKind.current;
      prevKind.current = next.kind;
      if (next.kind === 'hidden') {
        window.clearTimeout(burstTimer.current);
        setBurst(false);
        setNyePhase('off');
        return;
      }
      if (next.kind === 'countdown') {
        setNyePhase('countdown');
        return;
      }
      // Live midnight (or the preview clock hitting 0): play the takeover.
      // A fresh load already after midnight skips straight to the lasting state.
      if (prev === 'countdown') startBurst();
      else if (prev !== 'celebrate') setNyePhase('after');
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(burstTimer.current);
      setNyePhase('off');
    };
  }, []);

  if (!state || state.kind === 'hidden') return null;

  const celebrate = state.kind === 'celebrate';
  const { days, hours, minutes, seconds } = state.remaining;
  const preview = nyePreview();
  const label = celebrate
    ? 'Happy New Year 2027!'
    : `${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds until New Year 2027`;

  return (
    <aside
      className="ig-nye"
      data-kind={state.kind}
      data-burst={burst ? 'on' : undefined}
      data-preview={preview ?? undefined}
      aria-live={celebrate ? 'polite' : 'off'}
      aria-label={label}
    >
      <p className="ig-nye__title">{celebrate ? 'Happy New Year' : 'New Year 2027'}</p>
      {celebrate ? (
        <div className="ig-nye__party">
          <p className="ig-nye__happy">HAPPY NEW YEAR</p>
          <p className="ig-nye__year">2027</p>
          <p className="ig-nye__cheer">Happy New Year 2027!</p>
        </div>
      ) : (
        <div className="ig-nye__face" aria-hidden="true">
          <Unit value={days} label="Days" />
          <Unit value={hours} label="Hrs" />
          <Unit value={minutes} label="Min" />
          <Unit value={seconds} label="Sec" />
        </div>
      )}
    </aside>
  );
}

function Unit({ value, label }: { value: number; label: string }) {
  return (
    <span className="ig-nye__unit">
      <span className="ig-nye__num">{formatUnit(value)}</span>
      <span className="ig-nye__name">{label}</span>
    </span>
  );
}
