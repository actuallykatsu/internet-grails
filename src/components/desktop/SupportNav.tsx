import { useEffect, useId, useRef, useState } from 'react';
import PixelIcon from '../icons/PixelIcon';
import type { StartItem } from './Taskbar';

function usePathname() {
  const [path, setPath] = useState('');
  useEffect(() => {
    const update = () => setPath(window.location.pathname);
    update();
    document.addEventListener('astro:page-load', update);
    return () => document.removeEventListener('astro:page-load', update);
  }, []);
  return path;
}

function isCurrent(path: string, href: string) {
  if (!path) return false;
  return path === href || path === href.replace(/\/$/, '');
}

/** Clean heart mark for the Support button. Decorative: the label carries the meaning. */
export function SupportIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="ig-support-icon"
      viewBox="0 0 16 16"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#ff3ea5"
        stroke="#141414"
        strokeWidth="1.1"
        strokeLinejoin="round"
        d="M8 13.6 6.85 12.55C3.2 9.28 1.4 7.62 1.4 5.45 1.4 3.62 2.82 2.2 4.65 2.2c1.04 0 2.04.48 2.7 1.24A3.5 3.5 0 0 1 10.05 2.2c1.83 0 3.25 1.42 3.25 3.25 0 2.17-1.8 3.83-5.45 7.1z"
      />
    </svg>
  );
}

export function SupportButton({ compact = false }: { compact?: boolean }) {
  const path = usePathname();
  const current = isCurrent(path, '/support/');
  return (
    <a
      className={
        compact
          ? 'ig-btn ig-btn--aqua ig-support-btn ig-support-btn--compact'
          : 'ig-btn ig-btn--aqua ig-support-btn'
      }
      href="/support/"
      aria-current={current ? 'page' : undefined}
    >
      <SupportIcon size={compact ? 12 : 14} />
      Support
    </a>
  );
}

export function SponsorLink({ className = 'ig-sponsor-link' }: { className?: string }) {
  const path = usePathname();
  const current = isCurrent(path, '/sponsor/');
  return (
    <a className={className} href="/sponsor/" aria-current={current ? 'page' : undefined}>
      Sponsor
    </a>
  );
}

interface PhoneMenuProps {
  startItems: StartItem[];
  onPlayer: () => void;
}

/** Phone layout only: a Menu button in the status bar, with Support and Sponsor up top. */
export function PhoneMenu({ startItems, onPlayer }: PhoneMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const path = usePathname();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);
    wrapRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const items = startItems.some((item) => item.href === '/sponsor/')
    ? startItems
    : [...startItems, { label: 'Sponsor', icon: 'sponsor' as const, href: '/sponsor/' }];

  return (
    <div className="ig-phone-menu" ref={wrapRef}>
      <button
        type="button"
        className="ig-phone-menu__btn"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
      >
        Menu
      </button>
      {open && (
        <nav className="ig-phone-menu__panel" id={menuId} aria-label="Site menu">
          <a
            className="ig-btn ig-btn--aqua ig-support-btn"
            href="/support/"
            aria-current={isCurrent(path, '/support/') ? 'page' : undefined}
            onClick={() => setOpen(false)}
          >
            <SupportIcon />
            Support
          </a>
          <SponsorLink className="ig-phone-menu__sponsor" />
          <ul>
            {items
              .filter((item) => item.href !== '/support/' && item.href !== '/sponsor/')
              .map((item) => (
                <li key={item.label}>
                  {item.player ? (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onPlayer();
                      }}
                    >
                      <PixelIcon name={item.icon} size={16} /> {item.label}
                    </button>
                  ) : (
                    <a
                      href={item.href ?? `/?w=${item.windowId}`}
                      aria-current={item.href && isCurrent(path, item.href) ? 'page' : undefined}
                    >
                      <PixelIcon name={item.icon} size={16} /> {item.label}
                    </a>
                  )}
                </li>
              ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
