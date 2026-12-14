import { parseHTML } from 'linkedom';
import { readFileSync } from 'node:fs';
import { blocked } from '../tests/matcher.mjs';
import assert from 'node:assert/strict';

const html = process.argv[2] ? readFileSync(process.argv[2], 'utf8') :
  await fetch('https://wccftech.com/', { signal: AbortSignal.timeout(20000) }).then(r => {
    if (!r.ok) throw new Error('Wccftech homepage HTTP ' + r.status);
    return r.text();
  });
// Parse as inert markup. Never execute inline or remote scripts from the site.
const { document } = parseHTML(html);
const nodes = selector => [...document.querySelectorAll(selector)];
const selectors = ['slots.css', 'wccftech.css'].map(file =>
  readFileSync(new URL('../QuietBlock/' + file, import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').split('{')[0].trim()).join(', ');
const slots = nodes('[id^="div-gpt-ad"], [data-pg-ad-spot]');
const wrappers = nodes('.advert');
assert.ok(slots.length > 0 && wrappers.length > 0, 'No ad slots found. Inspect updated page structure.');
for (const slot of [...slots, ...wrappers]) assert.ok(slot.closest(selectors), 'Missed ' + slot.outerHTML.slice(0, 80));
const editorial = nodes('.post-content, .post-thumb, .post-comments, .post h3 a, nav');
assert.ok(editorial.length > 10, 'Missing editorial content');
for (const item of editorial) assert.ok(!item.closest(selectors), 'Hidden content ' + item.tagName);
const loaders = [...html.matchAll(/injectPgScript\(["'](https:[^"']+)/g)].map(m => m[1]);
assert.ok(loaders.length > 0);
for (const loader of loaders) assert.ok(blocked(loader, 'script'), 'Missed ' + loader);
const assets = nodes('.post-thumb img[src], link[rel=stylesheet][href], script[src*="cdn.wccftech.com"], script[src*="disqus.com/count"]');
for (const asset of assets) {
  const type = { IMG: 'image', LINK: 'stylesheet', SCRIPT: 'script' }[asset.tagName];
  const url = asset.getAttribute('src') || asset.getAttribute('href');
  assert.ok(!blocked(url, type), 'False positive for ' + url);
}
console.log({ adLoadersBlocked: loaders.length, slotsCovered: slots.length, wrappersCollapsed: wrappers.length,
  storiesPreserved: nodes('.post-content').length, contentResourcesAllowed: assets.length });
