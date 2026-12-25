import { useEffect, useRef, useState } from 'react';
import { nyeDecorActive, nyeNow } from '../../lib/nye';

const PIXEL = 4;
const COLORS = ['#f2d56b', '#e8eef6', '#f3e0b5', '#33e1ff', '#ff3ea5', '#e6b325'];

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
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

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      cols = Math.ceil(Math.max(1, Math.floor(box.width)) / PIXEL);
      rows = Math.ceil(Math.max(1, Math.floor(box.height)) / PIXEL);
      canvas.width = cols;
      canvas.height = rows;
      ctx.imageSmoothingEnabled = false;
    };

    const burst = () => {
      const cx = 6 + Math.random() * Math.max(1, cols - 12);
      const cy = 4 + Math.random() * Math.max(1, rows * 0.5);
      const rays = 8;
      const color = COLORS[Math.floor(Math.random() * COLORS.length)]!;
      for (let r = 0; r < rays; r++) {
        const angle = (Math.PI * 2 * r) / rays + Math.random() * 0.12;
        for (let d = 1; d <= 5; d++) {
          const speed = 0.22 * d + Math.random() * 0.08;
          particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            color:
              Math.random() < 0.28 ? COLORS[Math.floor(Math.random() * COLORS.length)]! : color,
          });
        }
      }
      if (particles.length > 160) particles = particles.slice(-160);
    };

    const schedule = () => {
      window.clearTimeout(spawnTimer);
      spawnTimer = window.setTimeout(
        () => {
          if (!running || document.hidden) {
            schedule();
            return;
          }
          burst();
          if (Math.random() < 0.35) burst();
          schedule();
        },
        1800 + Math.random() * 2200,
      );
    };

    const draw = () => {
      if (!running) return;
      ctx.clearRect(0, 0, cols, rows);
      const next: Particle[] = [];
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.01;
        p.life -= 0.012;
        if (p.life <= 0) continue;
        ctx.globalAlpha = Math.max(0, p.life) * 0.9;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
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

    resize();
    burst();
    schedule();
    raf = window.requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      running = false;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(spawnTimer);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [on]);

  if (!on) return null;

  return (
    <div className="ig-nye-decor" aria-hidden="true">
      <canvas ref={canvasRef} className="ig-nye-fireworks" />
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
