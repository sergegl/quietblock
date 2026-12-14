// A compact unique selector is more likely to survive a refresh than the
// full DOM path. Avoid opaque IDs, page text, form values, links and URLs.
(() => {
  function usable(token) {
    return /^[A-Za-z_][A-Za-z0-9_-]{0,79}$/.test(token) &&
      !/(?:[0-9]{6,}|[0-9a-f]{12,}|^_?[a-zA-Z0-9]{24,}$)/i.test(token);
  }
  function candidates(el) {
    const tag = el.localName;
    if (!/^[a-z][a-z0-9-]*$/.test(tag)) return [];
    const out = [];
    if (usable(el.id)) out.push(tag + '#' + el.id);
    const classes = [...el.classList].filter(c => usable(c) &&
      !/^(?:active|focus|hidden|open|selected|visible|hover|is-.*|js-.*)$/i.test(c)).slice(0, 6);
    for (const c of classes) out.push(tag + '.' + c);
    if (classes.length > 1) out.push(tag + '.' + classes.slice(0, 2).join('.'));
    out.push(tag);
    return out;
  }
  globalThis.__quietBlockSelector = target => {
    let suffix = '';
    for (let el = target, depth = 0; el && el !== document.body && el !== document.documentElement && depth < 12;
         el = el.parentElement, depth++) {
      const options = candidates(el);
      if (!options.length || !el.parentElement) return null;
      for (const part of options) {
        // Require a named anchor. A bare tag on a single page is too broad.
        if (part === el.localName) continue;
        const selector = part + suffix;
        if (selector.length > 512) continue;
        const hits = document.querySelectorAll(selector);
        if (hits.length === 1 && hits[0] === target) return selector;
      }
      const siblings = [...el.parentElement.children].filter(s => s.localName === el.localName);
      const unique = options.find(part => siblings.filter(s => s.matches(part)).length === 1);
      const part = unique ?? (options[0] + ':nth-of-type(' + (siblings.indexOf(el) + 1) + ')');
      suffix = ' > ' + part + suffix;
    }
    return null;
  };
})();
