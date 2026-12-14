// This file runs only when the user presses the extension's picker button.
(() => {
  const engine = globalThis.__quietBlockElements;
  const selectorFor = globalThis.__quietBlockSelector;
  const api = globalThis.browser ?? globalThis.chrome;
  if (!engine || !selectorFor || !document.body) return false;
  globalThis.__quietBlockClose?.();
  const host = location.hostname;
  const shell = document.createElement('div');
  const root = shell.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :host { all: initial !important; position: fixed !important; inset: 0 !important; display: block !important;
      width: 100% !important; height: 100% !important; margin: 0 !important; padding: 0 !important;
      background: transparent !important; border: 0 !important; z-index: 2147483647 !important;
      pointer-events: none !important; color-scheme: light !important; }
    :host::backdrop { background: transparent; pointer-events: none; }
    * { box-sizing: border-box; }
    .shield { position: fixed; inset: 0; cursor: crosshair; pointer-events: auto; touch-action: pan-y; }
    .outline { position: fixed; pointer-events: none; border: 2px solid #00c4a6;
      border-radius: 5px; background: #00b69722; box-shadow: 0 0 0 1px #06383299, 0 0 0 100vmax #06252336; }
    .bar { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); pointer-events: auto;
      width: max-content; max-width: calc(100vw - 24px); max-height: calc(100vh - 36px); overflow: auto;
      color: #f8fffd; background: #112e2c; border: 1px solid #416460; border-radius: 16px;
      box-shadow: 0 12px 38px #091f2259; padding: 14px 16px; font: 14px/1.4 system-ui, sans-serif; }
    .line, .actions { display: flex; gap: 8px; align-items: center; }
    .line { gap: 12px; }
    .actions { flex-wrap: wrap; margin-top: 14px; }
    .mark { color: #75edd0; height: 22px; width: 22px; flex: none; border: 2px solid; border-radius: 50%;
      position: relative; display: grid; place-items: center; }
    .mark::before { content: ''; border: 2px solid; width: 4px; height: 4px; border-radius: 50%; }
    .mark::after { content: ''; background: currentColor; position: absolute; right: -3px; bottom: 0; width: 9px; height: 2px; transform: rotate(45deg); }
    .copy { min-width: 0; flex: 1; }
    strong { font: 670 14px/1.45 system-ui, sans-serif; }
    .detail { margin-top: 2px; color: #bcd8d4; font-size: 12px; overflow: hidden;
      white-space: nowrap; text-overflow: ellipsis; max-width: min(420px, 58vw); }
    .source { font-size: 12px; margin-top: 10px; color: #bcf5e7; overflow-wrap: anywhere;
      max-width: min(490px, 82vw); }
    .source code { display: block; margin-top: 3px; color: #f8fffd; }
    button { font: 600 13px/1.3 system-ui, sans-serif; color: #effbf9; background: #254744;
      border-radius: 9px; border: 0; padding: 9px 12px; white-space: nowrap; cursor: pointer; }
    button.primary { background: #81ebd2; color: #073e35; }
    button:hover { filter: brightness(1.18); }
    button:disabled { cursor: default; opacity: .5; }
    button:focus-visible { outline: 2px solid #91f8dc; outline-offset: 2px; }
    [hidden] { display: none !important; }
  `);
  root.adoptedStyleSheets = [sheet];
  function make(tag, cls, parent) {
    const elem = document.createElement(tag);
    elem.className = cls;
    parent.append(elem);
    return elem;
  }
  const shield = make('div', 'shield', root);
  const outline = make('div', 'outline', root);
  const bar = make('div', 'bar', root);
  bar.setAttribute('role', 'dialog');
  bar.setAttribute('aria-label', 'QuietBlock element picker');
  const line = make('div', 'line', bar);
  make('span', 'mark', line);
  const copy = make('div', 'copy', line);
  copy.setAttribute('aria-live', 'polite');
  const title = make('strong', '', copy);
  const detail = make('div', 'detail', copy);
  const sourceInfo = make('div', 'source', bar);
  sourceInfo.setAttribute('aria-live', 'polite');
  const actions = make('div', 'actions', bar);
  const abort = new AbortController();
  const signal = abort.signal;
  let selection = [], index = 0, selector, hover, preview, busy = false, timer, frame, closed = false;
  let cursor = null, source = null;
  const originalFocus = document.activeElement;

  function message(head, info) {
    title.textContent = head;
    detail.textContent = detail.title = info;
  }
  function button(parent, text, handler, primary = false) {
    const b = make('button', primary ? 'primary' : '', parent);
    b.type = 'button';
    b.textContent = text;
    b.onclick = e => {
      e.stopPropagation();
      if (e.isTrusted && !busy) handler();
    };
    return b;
  }
  const move = button(line, 'Move', () => {
    const top = !bar.style.top || bar.style.top === 'auto';
    bar.style.top = top ? '22px' : 'auto';
    bar.style.bottom = top ? 'auto' : '22px';
  });
  move.title = 'Move the toolbar to the other edge';
  const cancel = button(line, 'Cancel', close);
  const smaller = button(actions, 'Smaller', () => select(index - 1));
  const larger = button(actions, 'Larger', () => select(index + 1));
  const compare = button(actions, 'Show', () => render(!preview));
  button(actions, 'Pick again', reset);
  const save = button(actions, 'Hide only', () => commit(false), true);
  const block = button(actions, 'Block & Hide', () => commit(false, source), true);
  const undo = button(line, 'Undo', () => commit(true), true);

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    abort.abort();
    engine.preview();
    const focused = document.activeElement === shell;
    shell.remove();
    if (focused && originalFocus?.isConnected) originalFocus.focus?.({ preventScroll: true });
    delete globalThis.__quietBlockClose;
  }
  function reset() {
    engine.preview();
    selection = [];
    selector = hover = cursor = null;
    source = null;
    sourceInfo.hidden = true;
    actions.hidden = outline.hidden = undo.hidden = true;
    cancel.hidden = shield.hidden = false;
    shield.style.cursor = 'crosshair';
    message('Block an element', 'Click an item to preview it hidden. Esc cancels.');
  }
  function draw(el) {
    outline.hidden = !el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    Object.assign(outline.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  }
  function under(x, y) {
    return document.elementsFromPoint(x, y).find(el => el !== shell && el !== document.body && el !== document.documentElement);
  }
  function update() {
    frame = null;
    if (shield.hidden) return;
    if (selection.length) draw(preview ? null : selection[index]);
    else if (cursor) {
      hover = under(...cursor);
      draw(hover);
    }
  }
  function paint() { if (!frame) frame = requestAnimationFrame(update); }
  function render(hide) {
    preview = !!(selector && hide);
    engine.preview(preview ? selector : '');
    compare.textContent = preview ? 'Show' : 'Preview';
    draw(preview ? null : selection[index]);
    if (selector) message(preview ? 'Hidden in preview' : 'Selected element', host + '  ·  ' + selector);
    else message('Choose a larger element', 'This item has no unique selector. Try a surrounding box.');
  }
  function select(next) {
    if (next < 0 || next >= selection.length) return;
    index = next;
    selector = selectorFor(selection[index]);
    source = selector && globalThis.__quietBlockSource?.find(selection[index]);
    block.hidden = !source;
    save.classList.toggle('primary', !source);
    sourceInfo.hidden = !selector;
    if (source) {
      sourceInfo.textContent = 'Block future loads on ' + host + ' and its subdomains';
      make('code', '', sourceInfo).textContent = source.url + (source.cacheKey ? '?' + source.cacheKey + '=[number]' : '');
    } else {
      sourceInfo.textContent = 'No single reliable source found. This item may still download.';
    }
    smaller.disabled = index === 0;
    larger.disabled = index === selection.length - 1;
    compare.disabled = save.disabled = !selector;
    shield.style.cursor = 'default';
    actions.hidden = false;
    render(true);
  }
  async function commit(remove, request) {
    if (!selector || busy) return;
    if (!remove) {
      const matches = document.querySelectorAll(selector);
      if (matches.length !== 1 || matches[0] !== selection[index] ||
          (request && JSON.stringify(globalThis.__quietBlockSource.find(matches[0])) !== JSON.stringify(request))) {
        reset();
        message('The page changed', 'Pick the item again to avoid hiding something else.');
        return;
      }
    }
    busy = true;
    clearTimeout(timer);
    message(remove ? 'Restoring…' : 'Saving…', host);
    try {
      const reply = await api.runtime.sendMessage({ type: remove ? 'restore' : 'hide', host, selector, source: request });
      if (!reply?.rules) throw Error();
      engine.setRules(reply.rules);
      if (closed || remove) return close();
      engine.preview();
      selection = [];
      actions.hidden = outline.hidden = shield.hidden = move.hidden = cancel.hidden = sourceInfo.hidden = true;
      undo.hidden = false;
      message(request ? 'Element hidden and future requests blocked' : 'Element hidden',
        request ? request.url : host + '  ·  Saved in this browser');
      timer = setTimeout(close, 6500);
    } catch {
      message(remove ? 'Could not restore' : 'Could not save', request ? 'Try Hide only or reload the page.' : 'Try again or reload the page.');
      cancel.hidden = false;
    } finally {
      busy = false;
    }
  }

  shield.onpointermove = event => {
    if (!selection.length) { cursor = [event.clientX, event.clientY]; paint(); }
  };
  shield.onclick = event => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted || selection.length || busy) return;
    let node = under(event.clientX, event.clientY);
    while (node && node !== document.body && node !== document.documentElement) {
      if (node.contains(shell) || node.matches('main, [role="main"], #app, #page, #root, #__next')) break;
      if (node.getClientRects().length) selection.push(node);
      node = node.parentElement;
    }
    if (selection.length) select(0);
    else message('Pick a smaller item', 'The main page cannot be hidden. Esc cancels.');
  };
  root.addEventListener('click', e => e.stopPropagation());
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!busy) close();
    }
  }, { capture: true, signal });
  window.addEventListener('pagehide', close, { once: true, signal });
  window.addEventListener('resize', paint, { signal });
  window.addEventListener('scroll', paint, { capture: true, passive: true, signal });
  reset();
  if ('showPopover' in shell) shell.setAttribute('popover', 'manual');
  document.documentElement.append(shell);
  if (shell.showPopover) {
    try { shell.showPopover(); } catch { shell.removeAttribute('popover'); }
  }
  globalThis.__quietBlockClose = close;
  cancel.focus({ preventScroll: true });
  return true;
})();
