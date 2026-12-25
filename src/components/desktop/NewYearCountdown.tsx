import { useEffect, useState } from 'react';
import { formatUnit, nyeNow, nyeState, type NyeState } from '../../lib/nye';

/**
 * Compact New Year's 2027 widget for the desktop. Hidden until December 25
 * Eastern, counts down live, then a one-day Happy New Year state.
 */
export default function NewYearCountdown() {
  const [state, setState] = useState<NyeState | null>(null);

  useEffect(() => {
    const tick = () => setState(nyeState(nyeNow()));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, []);

  if (!state || state.kind === 'hidden') return null;

  const celebrate = state.kind === 'celebrate';
  const { days, hours, minutes, seconds } = state.remaining;
  const label = celebrate
    ? 'Happy New Year 2027!'
    : `${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds until New Year 2027`;

  return (
    <aside
      className="ig-nye"
      data-kind={state.kind}
      aria-live={celebrate ? 'polite' : 'off'}
      aria-label={label}
    >
      <p className="ig-nye__title">{celebrate ? 'Happy New Year' : 'New Year 2027'}</p>
      {celebrate ? (
        <p className="ig-nye__cheer">Happy New Year 2027!</p>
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
