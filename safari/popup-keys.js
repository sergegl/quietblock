// Safari may skip buttons when tabbing. These shortcuts only run in the popup.
el('pick').setAttribute('aria-keyshortcuts', 'B');
const summary = el('saved').querySelector('summary');
summary.title = 'Use the arrow keys to move between rules.';
window.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  if (event.key.toLowerCase() === 'b' && !event.repeat && !el('pick').hidden) {
    event.preventDefault();
    el('pick').click();
    return;
  }
  if (!el('saved').open || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
  const controls = [summary, ...el('items').querySelectorAll('button')];
  const index = controls.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  const next = index + (event.key === 'ArrowDown' ? 1 : -1);
  controls[next]?.focus();
});
