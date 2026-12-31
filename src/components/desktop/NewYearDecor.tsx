import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { nyeDecorActive, nyeNow, nyePhaseStore } from '../../lib/nye';

const PIXEL = 4;
const COLORS = ['#f2d56b', '#e8eef6', '#f3e0b5', '#33e1ff', '#ff3ea5', '#e6b325'];

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  w: number;
  h: number;
  confetti: boolean;
};

const BALLOONS = [
  { tone: 'gold', x: '84%', y: '20%', delay: '0s', dur: '7.2s', size: 42 },
  { tone: 'silver', x: '93%', y: '36%', delay: '0.8s', dur: '8.1s', size: 36 },
  { tone: 'champagne', x: '74%', y: '38%', delay: '1.4s', dur: '7.6s', size: 34 },
  { tone: 'pink', x: '90%', y: '52%', delay: '0.3s', dur: '8.8s', size: 30 },
  { tone: 'cyan', x: '66%', y: '24%', delay: '1.1s', dur: '6.9s', size: 28 },
] as const;

/**
 * Pixel fireworks and balloons for the New Year's 2027 window. Hidden with the
 * countdown, ignored by the pointer, and still when motion is reduced.
 */
export default function NewYearDecor() {
  const [on, setOn] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phase = useSyncExternalStore(
    nyePhaseStore.subscribe,
    nyePhaseStore.get,
    nyePhaseStore.getServer,
  );
  const phaseRef = useRef(phase);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    const tick = () => setOn(nyeDecorActive(nyeNow()));
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!on) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let cols = 0;
    let rows = 0;
    let particles: Particle[] = [];
    let raf = 0;
    let spawnTimer = 0;
    let running = true;

    const phone = () => window.matchMedia('(max-width: 700px)').matches;
    const cap = () => {
      const burst = phaseRef.current === 'burst';
      if (burst) return phone() ? 220 : 320;
      return 160;
    };

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      cols = Math.ceil(Math.max(1, Math.floor(box.width)) / PIXEL);
      rows = Math.ceil(Math.max(1, Math.floor(box.height)) / PIXEL);
      canvas.width = cols;
      canvas.height = rows;
      ctx.imageSmoothingEnabled = false;
    };

    const burstAt = (intense: boolean) => {
      const cx = 6 + Math.random() * Math.max(1, cols - 12);
      const cy = 4 + Math.random() * Math.max(1, rows * (intense ? 0.62 : 0.5));
      const rays = intense ? 12 : 8;
      const reach = intense ? 8 : 5;
      const color = COLORS[Math.floor(Math.random() * COLORS.length)]!;
      for (let r = 0; r < rays; r++) {
        const angle = (Math.PI * 2 * r) / rays + Math.random() * 0.12;
        for (let d = 1; d <= reach; d++) {
          const speed = (intense ? 0.28 : 0.22) * d + Math.random() * 0.08;
          particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            color:
              Math.random() < 0.28 ? COLORS[Math.floor(Math.random() * COLORS.length)]! : color,
            w: 2,
            h: 2,
            confetti: false,
          });
        }
      }
    };

    const confettiDrop = (count: number) => {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * Math.max(1, cols),
          y: -2 - Math.random() * 8,
          vx: (Math.random() - 0.5) * 0.35,
          vy: 0.18 + Math.random() * 0.28,
          life: 1,
          color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
          w: Math.random() < 0.5 ? 2 : 3,
          h: Math.random() < 0.5 ? 2 : 1,
          confetti: true,
        });
      }
    };

    const trim = () => {
      const limit = cap();
      if (particles.length > limit) particles = particles.slice(-limit);
    };

    const schedule = () => {
      window.clearTimeout(spawnTimer);
      const burst = phaseRef.current === 'burst';
      const wait = burst ? 160 + Math.random() * 180 : 1800 + Math.random() * 2200;
      spawnTimer = window.setTimeout(() => {
        if (!running || document.hidden) {
          schedule();
          return;
        }
        const intense = phaseRef.current === 'burst';
        burstAt(intense);
        if (intense || Math.random() < 0.35) burstAt(intense);
        if (intense) {
          burstAt(true);
          confettiDrop(phone() ? 10 : 16);
        }
        trim();
        schedule();
      }, wait);
    };

    const draw = () => {
      if (!running) return;
      ctx.clearRect(0, 0, cols, rows);
      const next: Particle[] = [];
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.confetti ? 0.006 : 0.01;
        if (p.confetti) p.vx += (Math.random() - 0.5) * 0.02;
        p.life -= p.confetti ? 0.008 : 0.012;
        if (p.life <= 0 || p.y > rows + 2) continue;
        ctx.globalAlpha = Math.max(0, p.life) * 0.9;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w, p.h);
        next.push(p);
      }
      particles = next;
      ctx.globalAlpha = 1;
      raf = window.requestAnimationFrame(draw);
    };

    const onVis = () => {
      if (document.hidden) window.cancelAnimationFrame(raf);
      else if (running) raf = window.requestAnimationFrame(draw);
    };

    const onPhase = () => {
      if (phaseRef.current !== 'burst') return;
      const waves = phone() ? 4 : 6;
      for (let i = 0; i < waves; i++) burstAt(true);
      confettiDrop(phone() ? 24 : 40);
      trim();
    };

    resize();
    burstAt(false);
    schedule();
    raf = window.requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('ig:nye-midnight', onPhase);

    return () => {
      running = false;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(spawnTimer);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('ig:nye-midnight', onPhase);
    };
  }, [on]);

  if (!on) return null;

  return (
    <div className="ig-nye-decor" aria-hidden="true" data-phase={phase}>
      <canvas ref={canvasRef} className="ig-nye-fireworks" />
      <div className="ig-nye-flash" />
      <div className="ig-nye-balloons">
        {BALLOONS.map((balloon) => (
          <span
            key={balloon.tone}
            className={`ig-nye-balloon ig-nye-balloon--${balloon.tone}`}
            style={{
              left: balloon.x,
              top: balloon.y,
              width: balloon.size,
              height: balloon.size * 1.7,
              animationDelay: balloon.delay,
              animationDuration: balloon.dur,
            }}
          >
            <PixelBalloon />
          </span>
        ))}
      </div>
      <span className="ig-nye-spark ig-nye-spark--a" />
      <span className="ig-nye-spark ig-nye-spark--b" />
      <span className="ig-nye-spark ig-nye-spark--c" />
    </div>
  );
}

function PixelBalloon() {
  return (
    <svg
      viewBox="0 0 12 22"
      width="100%"
      height="100%"
      shapeRendering="crispEdges"
      focusable="false"
    >
      <rect x="4" y="0" width="4" height="1" fill="currentColor" />
      <rect x="2" y="1" width="8" height="1" fill="currentColor" />
      <rect x="1" y="2" width="10" height="2" fill="currentColor" />
      <rect x="0" y="4" width="12" height="5" fill="currentColor" />
      <rect x="1" y="9" width="10" height="2" fill="currentColor" />
      <rect x="2" y="11" width="8" height="1" fill="currentColor" />
      <rect x="4" y="12" width="4" height="1" fill="currentColor" />
      <rect x="5" y="13" width="2" height="1" fill="#141414" />
      <rect x="5" y="14" width="1" height="2" fill="#d4d0c8" />
      <rect x="6" y="16" width="1" height="2" fill="#d4d0c8" />
      <rect x="5" y="18" width="1" height="2" fill="#d4d0c8" />
      <rect x="6" y="20" width="1" height="2" fill="#d4d0c8" />
      <rect x="3" y="3" width="2" height="3" fill="#fff" opacity="0.55" />
    </svg>
  );
}
