import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CarolControls } from '../player/CarolBed';
import { openPlayer, playerStore, togglePlayerMinimized, toggleMuted } from '../../lib/player';
import { SITE } from '../../lib/site';
import { copyrightYear } from '../../lib/copyright';
import PixelIcon from '../icons/PixelIcon';
import { GrailTvLink, PhoneMenu, SupportButton, SponsorLink } from './SupportNav';
import Ticker from './Ticker';
import type { TickerItem } from '../../lib/ticker';
import type { IconName } from '../icons/pixelIcons';

export interface StartItem {
  label: string;
  icon: IconName;
  /** Opens a desktop window when on the desktop... */
  windowId?: string;
  /** ...or navigates to a real URL... */
  href?: string;
  /** Open `href` in a new tab (Grail TV). */
  external?: true;
  /** ...or opens the background player (D19). */
  player?: true;
}

/** Start menu entry for the background player, shared by every page. */
export const PLAYER_START_ITEM: StartItem = { label: 'Grail Player', icon: 'player', player: true };

interface Props {
  startItems: StartItem[];
  windows?: { id: string; title: string; active: boolean }[];
  onStartItem?: (item: StartItem) => void;
  onWindowButton?: (id: string) => void;
  /** Breaking headlines for the tray ticker (D23). */
  ticker?: TickerItem[];
}

function Clock({ className = 'ig-tray__clock' }: { className?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0); // after hydration, avoids a server/client mismatch
    const t = setInterval(tick, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  return (
    <time className={className} dateTime={now?.toISOString()}>
      {now ? now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '--:--'}
    </time>
  );
}

function CopyrightYear() {
  // Static HTML carries the build-time year; the inline script in Base.astro
  // corrects it for visitors, and this effect keeps it current after hydration.
  const ref = useRef<HTMLSpanElement>(null);
  const [initial] = useState(() => copyrightYear());

  useEffect(() => {
    const update = () => {
      const year = copyrightYear();
      if (ref.current && ref.current.textContent !== year) ref.current.textContent = year;
    };
    update();
    const id = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pageshow', update);
    };
  }, []);

  return (
    <span ref={ref} data-copyright-year suppressHydrationWarning>
      {initial}
    </span>
  );
}

export default function Taskbar({
  startItems,
  windows = [],
  onStartItem,
  onWindowButton,
  ticker = [],
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const player = useSyncExternalStore(
    playerStore.subscribe,
    playerStore.get,
    playerStore.getServer,
  );
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <>
      {/* Desktop top bar: Grail TV, Sponsor and Support stay visible without crowding the taskbar. */}
      <header className="ig-topnav">
        <a className="ig-topnav__brand" href="/">
          {SITE.name}
        </a>
        <nav className="ig-topnav__links" aria-label="Support">
          <GrailTvLink />
          <SponsorLink />
          <SupportButton />
        </nav>
      </header>
      {/* Phone layout only (D20): the handset's status bar, now the top nav. */}
      <div className="ig-phone-status">
        <PhoneMenu startItems={startItems} onPlayer={openPlayer} />
        <SupportButton compact />
        <Clock className="ig-phone-status__clock" />
      </div>
      <footer className="ig-taskbar">
        <p className="ig-legal">
          © <CopyrightYear /> {SITE.legalName}
          {' · '}
          <a href="/about/">About</a>
          {' · '}
          <a href="/editorial/">Editorial</a>
          {' · '}
          <a href="/press/">Press</a>
        </p>
        <div className="ig-taskbar__main">
          <div className="ig-start" ref={menuRef}>
            <button
              type="button"
              className="ig-btn ig-start__btn"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-pressed={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <img className="ig-start__orb" src="/favicon.svg" alt="" width="22" height="22" />
              Start
            </button>
            {menuOpen && (
              <div className="ig-start__menu" role="menu" aria-label="Start menu">
                <div className="ig-start__rail" aria-hidden="true">
                  Internet Grails
                </div>
                <ul>
                  {startItems.map((item) => (
                    <li key={item.label}>
                      {item.player ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            openPlayer();
                          }}
                        >
                          <PixelIcon name={item.icon} size={16} /> {item.label}
                        </button>
                      ) : item.windowId && onStartItem ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            onStartItem(item);
                          }}
                        >
                          <PixelIcon name={item.icon} size={16} /> {item.label}
                        </button>
                      ) : (
                        <a
                          role="menuitem"
                          href={item.href ?? `/?w=${item.windowId}`}
                          target={item.external ? '_blank' : undefined}
                          rel={item.external ? 'noopener noreferrer' : undefined}
                          onClick={() => setMenuOpen(false)}
                          aria-current={
                            item.href &&
                            !item.external &&
                            typeof window !== 'undefined' &&
                            (window.location.pathname === item.href ||
                              window.location.pathname === item.href.replace(/\/$/, ''))
                              ? 'page'
                              : undefined
                          }
                        >
                          <PixelIcon name={item.icon} size={16} /> {item.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <nav className="ig-taskbar__windows" aria-label="Open windows">
            {windows.map((w) => (
              <button
                key={w.id}
                type="button"
                className="ig-btn ig-taskbar__win"
                aria-pressed={w.active}
                onClick={() => onWindowButton?.(w.id)}
              >
                {w.title}
              </button>
            ))}
            {player.open && (
              <button
                type="button"
                className="ig-btn ig-taskbar__win"
                aria-pressed={!player.minimized}
                onClick={togglePlayerMinimized}
              >
                Grail Player
              </button>
            )}
          </nav>

          <Ticker items={ticker} />

          <div className="ig-tray">
            <a className="ig-btn ig-btn--aqua ig-tray__follow" href={SITE.x.url}>
              Follow {SITE.x.handle} on X
            </a>
            <p className="ig-contact-strip ig-tray__contact">
              <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            </p>
            <CarolControls />
            <button
              type="button"
              className="ig-tray__sound"
              aria-label={player.muted ? 'Sound off. Turn sound on' : 'Sound on. Turn sound off'}
              aria-pressed={!player.muted}
              onClick={toggleMuted}
            >
              {player.muted ? '🔇' : '🔊'}
            </button>
            <Clock />
          </div>
        </div>
      </footer>
    </>
  );
}
