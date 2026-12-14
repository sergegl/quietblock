// Isolated top frame. Loaded on demand or at document start on saved hosts.
// One sheet also covers matching elements inserted later, without DOM scans.
(() => {
  if (globalThis.__quietBlockElements) return;
  const api = globalThis.browser ?? globalThis.chrome;
  const key = 'hide.' + location.hostname;
  const sheet = new CSSStyleSheet();
  let rules = [], preview = '', generation = 0;
  function draw() {
    const selectors = preview ? [...rules, preview] : rules;
    sheet.replaceSync(selectors.map(s => s + ' { display: none !important; }').join('\n'));
    const included = document.adoptedStyleSheets.includes(sheet);
    if (!included && selectors.length) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    if (included && !selectors.length) document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== sheet);
  }
  function setRules(value) {
    generation++;
    rules = (value || []).map(entry => typeof entry === 'string' ? entry : entry.selector);
    draw();
  }
  function refresh() {
    const initial = generation;
    return api.storage.local.get(key).then(data => {
      if (generation === initial) setRules(data[key]);
    });
  }
  api.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[key]) setRules(changes[key].newValue);
  });
  globalThis.__quietBlockElements = {
    preview(selector = '') { preview = selector; draw(); },
    setRules, refresh,
  };
  refresh().catch(() => {});
})();
