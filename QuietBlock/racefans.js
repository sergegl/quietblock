// Only on RaceFans. Let the optional prompt release its own scroll lock.
// The same provider handles privacy settings, so leave its other UI intact.
(() => {
  function skipButton(panel) {
    const skip = [...panel.querySelectorAll('button')].find(button =>
      button.textContent.trim().toLowerCase() === 'skip for now');
    if (!skip || skip.form || skip.disabled || skip.closest('[hidden], [inert], [aria-hidden="true"]')) return;
    if (!/disable your ad blocker/i.test(panel.textContent) || panel.querySelector('form, input, select, textarea')) return;
    // The published link can use a percent-encoded hostname. Read the
    // browser's normalized URL instead of matching randomized CSS classes.
    const branded = [...panel.querySelectorAll('a[href]')].some(link =>
      link.hostname === 'getadmiral.com' && link.pathname === '/pb/');
    if (branded && getComputedStyle(panel).position === 'fixed' &&
        getComputedStyle(skip).visibility === 'visible' && skip.getClientRects().length) return skip;
  }

  function watch() {
    let pending, lastSkip;
    const observer = new MutationObserver(schedule);
    const lock = { attributes: true, attributeFilter: ['style', 'class'] };
    // The panel may be inserted before its styles or event handlers are ready.
    // Coalesce mutations and check once the browser has had time to render it.
    function schedule() {
      if (!document.hidden) pending ??= setTimeout(check, 80);
    }
    function check() {
      pending = undefined;
      if (document.hidden) return;
      // The prompt can appear long after navigation. Idle tabs need no timer
      // or page-wide subtree observer. Watch the two scroll locks and only
      // direct additions to the body, then follow a matching dialog itself.
      observer.disconnect();
      observer.observe(document.documentElement, lock);
      observer.observe(document.body, { ...lock, childList: true });
      for (const panel of document.body.children) {
        if (panel.tagName !== 'DIV' || panel.id === 'page' || panel.id === 'wpadminbar') continue;
        if (panel.querySelector('h3')?.textContent.trim() !== 'Support RaceFans') continue;
        observer.observe(panel, { childList: true, subtree: true, attributes: true,
          attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'disabled', 'inert'] });
        const skip = skipButton(panel);
        if (skip) {
          if (skip !== lastSkip) {
            lastSkip = skip;
            skip.click();
          }
          return;
        }
      }
      lastSkip = undefined;
    }
    function onVisibility() {
      observer.disconnect();
      clearTimeout(pending);
      pending = undefined;
      schedule();
    }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', schedule);
    schedule();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watch, { once: true });
  } else {
    watch();
  }
})();
