/** Current copyright year in US Eastern time, independent of the build server's timezone. */
export function copyrightYear(now: Date = new Date()): string {
  return now.toLocaleDateString('en-US', { year: 'numeric', timeZone: 'America/New_York' });
}

/**
 * Keeps static pages current when they were built before a new year, including
 * after Astro client-side navigation and while a page stays open past midnight.
 */
export function copyrightScript(): string {
  return `(() => {
  const update = () => {
    const year = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      timeZone: 'America/New_York',
    });
    document.querySelectorAll('[data-copyright-year]').forEach((el) => {
      if (el.textContent !== year) el.textContent = year;
    });
  };
  update();
  if (window.igCopyright) return;
  window.igCopyright = true;
  document.addEventListener('astro:after-swap', update);
  document.addEventListener('astro:page-load', update);
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pageshow', update);
  window.setInterval(update, 60000);
})();`;
}
