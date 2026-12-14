import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { parseHTML } from 'linkedom';
import { compile, parseFilter } from '../tools/compiler.mjs';
import { blocked } from './matcher.mjs';
import { samples } from '../QuietBlock/samples.js';
import { changePause, editElement, elementRules, elementSites, hostname, pausesFor, styles, validSelector } from '../QuietBlock/settings.js';
import { genericExceptions } from '../QuietBlock/rules/exclusions.js';
import { syncPickerRules, FIRST_PICKER_ID } from '../QuietBlock/settings.js';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('the installed rules are reproducible from the bundled sources', () => {
  const compiled = compile(read('filters/easylist.txt') + '\n' + read('filters/local.txt'));
  assert.deepEqual(compiled.cosmeticExceptions, genericExceptions);
  for (const type of ['allow','block']) {
    assert.deepEqual(compiled[type], JSON.parse(read('QuietBlock/rules/' + type + '.json')));
  }
});

test('only valid subresource block and allow actions are packaged', () => {
  const manifest = JSON.parse(read('QuietBlock/manifest.json'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions.sort(), ['activeTab', 'declarativeNetRequest', 'scripting', 'storage']);
  let count = 0;
  for (const spec of manifest.declarative_net_request.rule_resources) {
    assert.ok(spec.enabled);
    const rules = JSON.parse(read('QuietBlock/' + spec.path));
    const ids = new Set();
    for (const r of rules) {
      assert.ok(Number.isInteger(r.id) && r.id > 0 && !ids.has(r.id));
      ids.add(r.id);
      const c = r.condition;
      assert.equal(r.action.type, spec.id === 'ads' ? 'block' : 'allow');
      assert.equal(r.priority, spec.id === 'ads' ? 1 : 2);
      assert.ok(c.requestDomains?.length || c.urlFilter?.length);
      assert.ok(c.resourceTypes ? !c.resourceTypes.includes('main_frame') : c.excludedResourceTypes.includes('main_frame'));
    }
    count += rules.length;
  }
  assert.ok(count > 0 && count <= 30000);
});

test('compiler fails closed on unsupported and malformed filter options', () => {
  for (const filter of ['||place.test^$popup', '||place.test^$domain=*.x.com', '||place.test^$document',
                        '||place.test^$rewrite=foo', '||place.test^$third-party,invalid', '/foo.*/', '*']) {
    assert.equal(parseFilter(filter), null);
  }
});

test('grouping preserves types, parties, exceptions, and domain restrictions', () => {
  const out = compile(['||a.example^','||b.example^','||b.example^','@@||a.example^',
    '||c.example^$script,third-party,domain=publisher.test|~help.publisher.test'].join('\n'));
  assert.equal(out.block.length, 2);
  assert.deepEqual(out.block[0].condition.requestDomains, ['a.example', 'b.example']);
  assert.equal(out.allow.length, 1);
  assert.deepEqual(out.block[1].condition, { requestDomains: ['c.example'], resourceTypes: ['script'],
    domainType: 'thirdParty', initiatorDomains: ['publisher.test'], excludedInitiatorDomains: ['help.publisher.test'] });
});

for (const [label, url, type, expected, initiator] of samples) {
  test(label, () => assert.equal(blocked(url, type, initiator), expected));
}

test('ad hosts match true subdomains but not lookalikes, navigation, or arbitrary query strings', () => {
  assert.ok(blocked('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', 'script'));
  assert.ok(blocked('https://securepubads.g.doubleclick.net/foo', 'script'));
  for (const url of ['https://notg.doubleclick.net.example.org/foo', 'https://example.org/?q=g.doubleclick.net',
    'https://example.org/assets/header.png', 'https://www.youtube.com/embed/sample']) {
    assert.equal(blocked(url, 'script'), false, url);
  }
  assert.equal(blocked('https://securepubads.g.doubleclick.net/foo', 'main_frame'), false);
  assert.equal(blocked('https://btloader.com/tag?o=42', 'script', 'https://other.test'), false);
});

test('generic and Wccftech cleanup use CSS only and Wccftech selectors stay scoped', () => {
  const [global, local] = styles([]);
  assert.ok(!global.js && !local.js && !global.allFrames && !local.allFrames);
  assert.deepEqual(local.matches, ['*://*.wccftech.com/*']);
  const { document } = parseHTML('<html><body><div class="advert"><pgs-ad data-pg-ad-spot="one"></pgs-ad></div><article class="post"><h3>Stories about ad blocking</h3><img class="post-thumb"><a class="post-comments">Comments</a></article><div id="div-gpt-ad-test"></div></body></html>');
  const selector = sheet => read('QuietBlock/' + sheet.css[0]).replace(/\/\*[\s\S]*?\*\//g, '').split('{')[0];
  assert.ok(document.querySelector('#div-gpt-ad-test').matches(selector(global)));
  assert.ok(document.querySelector('.advert').matches(selector(local)));
  assert.ok(!document.querySelector('.advert').matches(selector(global)));
  for (const el of document.querySelectorAll('article, article *')) {
    assert.ok(!el.closest(selector(global)) && !el.closest(selector(local)));
  }
});

test('Wccftech article ad backgrounds collapse without hiding editorial embeds', () => {
  const css = read('QuietBlock/wccftech.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const selector = css.split('{')[0];
  const { document } = parseHTML(`<article>
    <p>Article text</p>
    <div class="wccf_video_tag" id="ad-video">
      <div class="d-none d-md-block"><div id="div-gpt-ad-wccftechcom37018"></div></div>
      <div class="d-block d-md-none"><div id="div-gpt-ad-wccftechcom38145"></div></div>
    </div>
    <div class="related-story"><a>Related story</a></div>
    <div class="content-ad" id="ad-banner">
      <div class="bg-square-mobile"><pgs-ad data-pg-ad-spot="mobile"></pgs-ad></div>
      <div class="bg-horizontal"><div data-pg-ad-spot="desktop"></div></div>
    </div>
    <div class="wccf_video_tag"><div><iframe title="Editorial video"></iframe></div></div>
    <div class="bg-horizontal"><img alt="Article illustration"></div>
  </article>`);
  for (const wrapper of document.querySelectorAll('#ad-video, #ad-banner')) {
    assert.ok(wrapper.matches(selector), 'Missing outer wrapper ' + wrapper.id);
  }
  for (const content of document.querySelectorAll('p, a, iframe, img')) {
    assert.equal(content.closest(selector), null);
  }
});

test('RaceFans filters are scoped to ad resources and do not block the consent manager', () => {
  const site = 'https://www.racefans.net/';
  const loader = 'https://boot.pbstck.com/v1/adm/test';
  assert.equal(blocked(loader, 'script', site), true);
  assert.equal(blocked(loader, 'script', 'https://other.test/'), false);
  assert.equal(blocked(loader, 'image', site), false);
  assert.equal(blocked('https://luckysportsgear.com/dist/n3z9za3byznz3_715z.bundle.js', 'script', site), false);
  assert.equal(blocked('https://www.racefans.net/wp-content/plugins/zeno-report-comments/js/ajax.js', 'script', site), false);
});

test('RaceFans styles collapse ad wrappers and preserve editorial and support links', () => {
  const selector = read('QuietBlock/racefans.css').replace(/\/\*[\s\S]*?\*\//g, '').split('{')[0];
  const { document } = parseHTML(`<div id="page">
    <div data-ad><div id="snack-top"></div></div><nav>Drivers</nav>
    <div class="sidebar-ad" data-ad><p class="text-above-ad">Advert</p><div id="snack-incontent-1"></div></div>
    <div class="sidebar-ad"><a>Donate</a><div id="sidebar-skyscraper" data-ad><div id="snack-gutter-right"></div></div></div>
    <div class="sticky-ad" data-ad><div id="snack-sticky-ad"></div></div>
    <article><div class="entry-content"><div class="alignright" data-ad>
      <div id="article-mpu"><div id="snack-incontent-2"></div></div></div>
      <div class="alignright"><img alt="Driver"></div><p>Article</p>
      <div id="article-leaderboard-2" data-ad><div id="snack-incontent-slim-1"></div></div></div>
      <iframe title="3rd party ad content" data-ad></iframe><iframe title="Race video"></iframe>
    </article><div id="comments">Comments</div><div id="snack-sticky-manual" data-ad></div>
  </div>`);
  for (const ad of document.querySelectorAll('[data-ad]')) assert.ok(ad.matches(selector), ad.outerHTML);
  for (const node of document.querySelectorAll('a, nav, img, article p, #comments, iframe[title="Race video"]')) {
    assert.equal(node.closest(selector), null);
  }
});

test('RaceFans skips delayed and recurring optional prompts without polling or touching other dialogs', () => {
  const { document, window } = parseHTML('<html><body></body></html>');
  document.hidden = true;
  const panel = document.createElement('div');
  panel.innerHTML = `<h3>Support RaceFans</h3><p>Disable your ad blocker to keep independent coverage thriving.</p>
    <button>CONTINUE</button><button>Skip for now</button><a href="https://g%65t%61dmir%61%6c.com/pb/">by Admiral</a>`;
  const link = panel.querySelector('a');
  const url = new URL(link.href);
  Object.assign(link, { hostname: url.hostname, pathname: url.pathname });
  const clicks = [];
  for (const button of panel.querySelectorAll('button')) {
    button.getClientRects = () => [{}];
    button.onclick = () => clicks.push(button.textContent);
  }
  let notify, active = false, watchingPanel = false, visible = false;
  const timers = new Map();
  function render() {
    const task = timers.get(80);
    assert.ok(task, 'expected a deferred check');
    timers.delete(80);
    task();
  }
  runInNewContext(read('QuietBlock/racefans.js'), {
    document, window, getComputedStyle: () => ({ position: 'fixed', visibility: visible ? 'visible' : 'hidden' }),
    MutationObserver: class {
      constructor(fn) { notify = () => { fn(); render(); }; }
      observe(node, opts) {
        if (node === document.body) {
          active = true;
          assert.ok(opts.childList && !opts.subtree);
          assert.ok(opts.attributeFilter.includes('style'));
        }
        if (node === panel && opts.attributes) watchingPanel = true;
      }
      disconnect() { active = false; }
    },
    setTimeout(fn, ms) { assert.ok(ms <= 20000); timers.set(ms, fn); return ms; },
    clearTimeout(id) { timers.delete(id); },
  });
  document.body.append(panel);
  assert.equal(timers.size, 0, 'background tabs do no work');
  panel.querySelector('h3').textContent = 'Privacy settings';
  document.hidden = false;
  document.dispatchEvent(new window.Event('visibilitychange'));
  render();
  assert.equal(watchingPanel, false);
  panel.querySelector('h3').textContent = 'Support RaceFans';
  visible = true;
  link.hostname = 'getadmiral.com.example.org';
  notify();
  link.hostname = url.hostname;
  const form = document.createElement('form');
  panel.append(form);
  notify();
  form.remove();
  const skip = panel.querySelectorAll('button')[1];
  skip.remove();
  notify();
  visible = false;
  panel.append(skip);
  notify();
  assert.deepEqual(clicks, []);
  assert.ok(active && watchingPanel && !timers.size);
  visible = true;
  notify();
  notify();
  assert.deepEqual(clicks, ['Skip for now']);
  assert.ok(active && !timers.size);
  panel.remove();
  notify();
  document.body.append(panel);
  notify();
  assert.deepEqual(clicks, ['Skip for now', 'Skip for now']);
  document.hidden = true;
  document.dispatchEvent(new window.Event('visibilitychange'));
  assert.ok(!active && !timers.size);
  document.hidden = false;
  window.dispatchEvent(new window.Event('pageshow'));
  render();
  assert.ok(active && !timers.size);
  assert.equal(clicks.length, 2, 'back navigation must not click a still-open button twice');
});

function fakeApi() {
  let dynamic = [], sheets = [];
  const data = {};
  return {
    storage: { local: {
      get: async key => key === null ? { ...data } : { [key]: data[key] },
      set: async change => Object.assign(data, change),
      remove: async key => { delete data[key]; },
    } },
    declarativeNetRequest: {
      getDynamicRules: async () => dynamic,
      updateDynamicRules: async ({ removeRuleIds, addRules }) => {
        dynamic = dynamic.filter(r => !removeRuleIds.includes(r.id)).concat(addRules);
      },
    },
    scripting: {
      getRegisteredContentScripts: async () => sheets,
      registerContentScripts: async add => { sheets.push(...add); },
      unregisterContentScripts: async ({ ids }) => { sheets = sheets.filter(s => !ids.includes(s.id)); },
      updateContentScripts: async changes => { sheets = sheets.map(s => changes.find(c => s.id === c.id) ?? s); },
    },
  };
}

test('the picker accepts one distinct resource and ignores shared, ambiguous and private sources', () => {
  const { document } = parseHTML('<html><body><aside><img src="https://cdn.test/offer.jpg?cb=123"></aside>' +
    '<iframe src="https://cdn.test/frame"></iframe><a href="https://cdn.test/link">Link</a></body></html>');
  const ctx = { document, URL };
  runInNewContext(read('QuietBlock/source.js'), ctx);
  const { find, parse } = ctx.__quietBlockSource;
  const box = document.querySelector('aside');
  assert.deepEqual({ ...find(box) }, { type: 'image', url: 'https://cdn.test/offer.jpg', cacheKey: 'cb' });
  assert.equal(find(document.querySelector('iframe')).type, 'sub_frame');
  assert.equal(find(document.querySelector('a')), null);
  assert.equal(find(document.body), null);
  document.body.append(box.firstElementChild.cloneNode());
  assert.equal(find(box), null);
  assert.equal(parse('media', 'https://cdn.test/promo.mp4').type, 'media');
  for (const raw of ['data:image/svg+xml,abc', 'blob:https://cdn.test/id', 'file:///promo.jpg',
    'https://user:pw@cdn.test/offer.jpg', 'https://cdn.test/', 'https://cdn.test/offer.jpg?token=secret',
    'https://cdn.test/offer.jpg?cb=1&private=2', 'https://cdn.test/user/123456789.png',
    'https://cdn.test/a*b', 'https://cdn.test/img#id']) assert.equal(parse('image', raw), null, raw);
});

test('manual blocks survive restart, preserve pauses and disappear with the last reference', async () => {
  const api = fakeApi();
  const host = 'www.news.test';
  const source = { type: 'sub_frame', url: 'https://cdn.test/offer', cacheKey: '' };
  const dynamic = () => api.declarativeNetRequest.getDynamicRules();
  await editElement(api, host, 'div.legacy', false);
  await editElement(api, host, 'iframe.slot', false, source);
  await editElement(api, host, 'section.ad', false, source);
  const before = await dynamic();
  assert.equal(before.length, 1);
  assert.equal(before[0].action.type, 'block');
  assert.deepEqual(before[0].condition.initiatorDomains, [host]);
  assert.deepEqual(before[0].condition.resourceTypes, ['sub_frame']);
  assert.deepEqual(before[0].condition.requestMethods, ['get']);
  assert.equal(before[0].condition.urlFilter, '|https://cdn.test/offer|');
  assert.equal(before[0].condition.isUrlFilterCaseSensitive, true);
  await api.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [FIRST_PICKER_ID], addRules: [] });
  await syncPickerRules(api);
  assert.deepEqual(await dynamic(), before);
  await changePause(api, 'news.test', true);
  await editElement(api, host, 'iframe.slot', true);
  const paused = await dynamic();
  assert.equal(paused.length, 2);
  assert.ok(paused.find(r => r.id === 1).priority > before[0].priority);
  await editElement(api, host, 'section.ad', true);
  assert.deepEqual((await dynamic()).map(r => r.id), [1]);
  await changePause(api, 'news.test', false);
  assert.deepEqual(await dynamic(), []);
  assert.deepEqual(await elementRules(api.storage, host), ['div.legacy']);
});

test('cache-busting matches stay narrow and never store the numeric value', async () => {
  const api = fakeApi();
  const source = globalThis.__quietBlockSource.parse('image', 'https://img.test/a.png?cb=123456789');
  await editElement(api, 'news.test', 'img.ad', false, source);
  const [rule] = await api.declarativeNetRequest.getDynamicRules();
  const pattern = new RegExp(rule.condition.regexFilter);
  assert.match('https://img.test/a.png?cb=54321', pattern);
  for (const url of ['https://img.test/a.png?cb=1&token=x', 'https://img.test/aXpng?cb=2',
    'https://img.test/aa.png?cb=7', 'https://img.test/a.png?user=7', 'https://img.test/a.png?cb=abc']) {
    assert.doesNotMatch(url, pattern);
  }
  assert.doesNotMatch(JSON.stringify(await api.storage.local.get(null)), /123456789/);
});

test('the worker validates network conditions and rolls back rejected saves and restores', async () => {
  const api = fakeApi();
  const host = 'news.test';
  const source = { type: 'image', url: 'https://img.test/offer.png', cacheKey: '' };
  for (const bad of [{ type: 'main_frame' }, { type: 'script' }, { url: 'https://*' },
    { url: source.url + '?tracking=123' }, { cacheKey: '.*' }]) {
    await assert.rejects(editElement(api, host, 'img.offer', false, { ...source, ...bad }), /Invalid source/);
  }
  const dnr = api.declarativeNetRequest;
  const update = dnr.updateDynamicRules;
  const fail = async () => { throw Error('Quota'); };
  dnr.updateDynamicRules = fail;
  await assert.rejects(editElement(api, host, 'img.offer', false, source), /Quota/);
  assert.deepEqual(await elementSites(api.storage), []);
  assert.deepEqual(await api.scripting.getRegisteredContentScripts(), styles([]));
  dnr.updateDynamicRules = update;
  const saved = await editElement(api, host, 'img.offer', false, source);
  dnr.updateDynamicRules = fail;
  await assert.rejects(editElement(api, host, 'img.offer', true), /Quota/);
  assert.deepEqual(await elementRules(api.storage, host), saved);
  assert.equal((await dnr.getDynamicRules()).length, 1);
});

test('element rules stay on the exact host, survive pausing and unregister after the last removal', async () => {
  const api = fakeApi();
  const host = 'news.example.test';
  const scripts = () => api.scripting.getRegisteredContentScripts();
  await editElement(api, host, 'div#sponsor', false);
  await editElement(api, host, 'div#sponsor', false);
  await editElement(api, host, 'section.promotions', false);
  assert.deepEqual(await elementRules(api.storage, host), ['div#sponsor', 'section.promotions']);
  assert.deepEqual(await elementRules(api.storage, 'other.example.test'), []);
  const local = (await scripts()).find(s => s.id === 'elements');
  assert.deepEqual(local.matches, ['*://news.example.test/*']);
  assert.equal(local.runAt, 'document_start');
  assert.equal(local.allFrames, false);
  await changePause(api, 'example.test', true);
  assert.deepEqual(await scripts(), styles(['example.test'], [host]));
  await assert.rejects(editElement(api, host, 'div.new', false), /Paused/);
  await editElement(api, host, 'div#sponsor', true);
  await changePause(api, 'example.test', false);
  assert.deepEqual(await scripts(), styles([], [host]));
  await editElement(api, host, 'section.promotions', true);
  assert.deepEqual(await scripts(), styles([]));
  assert.deepEqual(await elementSites(api.storage), []);
});

test('the worker accepts picker messages only from the matching top frame and restores from the popup', async () => {
  const chrome = fakeApi();
  let receive;
  chrome.runtime = {
    getURL: file => 'chrome-extension://test/' + file,
    onInstalled: { addListener() {} },
    onStartup: { addListener() {} },
    onMessage: { addListener(handler) { receive = handler; } },
  };
  const settings = await import('../QuietBlock/settings.js');
  runInNewContext(read('QuietBlock/worker.js').replace(/^import .*$/m, ''), { ...settings, chrome, console });
  const host = 'example.test';
  const page = { tab: { id: 1 }, frameId: 0, url: 'https://example.test/news' };
  const popup = { url: chrome.runtime.getURL('popup.html') };
  const hide = { type: 'hide', host, selector: 'aside.promo' };
  const send = (request, sender) => new Promise(resolve => {
    if (!receive(request, sender, resolve)) resolve(null);
  });
  assert.equal(await send(hide, { ...page, frameId: 1 }), null);
  assert.equal(await send({ ...hide, host: 'other.test' }, page), null);
  assert.equal(await send({ type: 'pause', host, pause: true }, page), null);
  assert.equal(await send(hide, popup), null);
  assert.deepEqual(await elementSites(chrome.storage), []);
  const saved = await send(hide, page);
  assert.deepEqual(saved.rules, [hide.selector]);
  const restored = await send({ ...hide, type: 'restore' }, popup);
  assert.deepEqual(restored.rules, []);
  assert.deepEqual(await elementSites(chrome.storage), []);
});

test('preview, live restore and a late initial read leave other page styles untouched', async () => {
  const site = 'example.test';
  const key = 'hide.' + site;
  const existing = {};
  const document = { adoptedStyleSheets: [existing] };
  let notify, finish;
  const storage = {
    onChanged: { addListener(cb) { notify = cb; } },
    local: { get: () => new Promise(resolve => { finish = resolve; }) },
  };
  class CSSStyleSheet { replaceSync(css) { this.css = css; } }
  const ctx = { document, location: { hostname: site }, browser: { storage }, CSSStyleSheet };
  runInNewContext(read('QuietBlock/elements.js'), ctx);
  ctx.__quietBlockElements.preview('div.preview');
  const sheet = document.adoptedStyleSheets[1];
  assert.match(sheet.css, /div\.preview/);
  notify({ [key]: { newValue: ['aside.promo'] } }, 'local');
  notify({ 'hide.other.test': { newValue: ['div.other'] } }, 'local');
  finish({ [key]: ['div.stale'] });
  await Promise.resolve();
  ctx.__quietBlockElements.preview();
  assert.equal(sheet.css, 'aside.promo { display: none !important; }');
  notify({ [key]: { oldValue: ['aside.promo'] } }, 'local');
  assert.equal(document.adoptedStyleSheets.length, 1);
  assert.equal(document.adoptedStyleSheets[0], existing);
});

test('failed registration rolls saved selectors back', async () => {
  const api = fakeApi();
  const register = api.scripting.registerContentScripts;
  api.scripting.registerContentScripts = async add => {
    if (add.some(s => s.id === 'elements')) throw Error('Denied');
    return register(add);
  };
  await assert.rejects(editElement(api, 'example.org', 'div.test', false), /Denied/);
  assert.deepEqual(await elementSites(api.storage), []);
});

test('picker targets the selected item without retaining page text or URLs', () => {
  const { document } = parseHTML(`<html><body><main id="content">
    <section class="sponsor"><a href="/private?q=42">Private text</a></section>
    <section class="sidebar"><div class="card">News</div><div class="card">Promo</div></section>
    <div id="ad-123456789" class="strip"></div>
    <div class="bad:name"><span>Note</span></div></main></body></html>`);
  const ctx = { document };
  runInNewContext(read('QuietBlock/selector.js'), ctx);
  const choose = ctx.__quietBlockSelector;
  for (const item of document.querySelectorAll('section, .card, a, .strip, span')) {
    const sel = choose(item);
    assert.ok(validSelector(sel), sel);
    assert.equal(document.querySelectorAll(sel).length, 1);
    assert.equal(document.querySelector(sel), item);
    assert.doesNotMatch(sel, /private|Note|Promo|123456789|bad:name/i);
  }
  assert.equal(choose(document.body), null);
  assert.equal(choose(document.documentElement), null);
  assert.equal(choose(document.querySelector('.strip')), 'div.strip');
});

test('custom rules reject arbitrary CSS, pseudo-classes and root selectors', () => {
  for (const value of ['*', 'html.foo', 'body.site', 'p', 'div.x, main', 'div.x {}', 'a[href]',
      'div.img:has(p)', 'div.x {background:url(https://example.test)}', null, 'div#x > '.repeat(13) + 'p']) {
    assert.equal(validSelector(value), false, value);
  }
});

test('RaceFans pause covers the local script, CSS and request rule together', async () => {
  const api = fakeApi();
  const site = 'www.racefans.net';
  const [local] = styles([]).filter(s => s.js);
  assert.deepEqual(local.matches, ['*://racefans.net/*', '*://www.racefans.net/*']);
  assert.deepEqual(local.js, ['racefans.js']);
  assert.deepEqual(local.css, ['racefans.css']);
  assert.equal(local.allFrames, false);
  await changePause(api, site, true);
  const sheets = await api.scripting.getRegisteredContentScripts();
  assert.ok(sheets.find(s => s.id === 'racefans').excludeMatches.includes('*://*.www.racefans.net/*'));
  const [rule] = await api.declarativeNetRequest.getDynamicRules();
  assert.deepEqual(rule.condition.requestDomains, [site]);
  await changePause(api, site, false);
  assert.deepEqual(await api.scripting.getRegisteredContentScripts(), styles([]));
});

test('pause and resume persist together for requests and CSS without affecting siblings', async () => {
  const api = fakeApi();
  await changePause(api, 'other.test', true);
  await changePause(api, 'wccftech.com', true);
  const domains = await changePause(api, 'wccftech.com', true);
  assert.deepEqual(domains, ['other.test', 'wccftech.com']);
  assert.deepEqual(pausesFor('www.wccftech.com', domains), ['wccftech.com']);
  assert.deepEqual(pausesFor('fakewccftech.com', domains), []);
  const [rule] = await api.declarativeNetRequest.getDynamicRules();
  assert.equal(rule.action.type, 'allowAllRequests');
  assert.deepEqual(rule.condition.resourceTypes, ['main_frame']);
  assert.deepEqual(rule.condition.requestDomains, domains);
  assert.deepEqual(await api.scripting.getRegisteredContentScripts(), styles(domains));
  await changePause(api, 'www.wccftech.com', false);
  assert.deepEqual(await api.scripting.getRegisteredContentScripts(), styles(['other.test']));
  await changePause(api, 'other.test', false);
  assert.deepEqual(await api.declarativeNetRequest.getDynamicRules(), []);
  assert.deepEqual(await api.scripting.getRegisteredContentScripts(), styles([]));
});

test('network change rolls back on a failed CSS update', async () => {
  const api = fakeApi();
  await changePause(api, 'publisher.test', true);
  const before = await api.declarativeNetRequest.getDynamicRules();
  const update = api.scripting.updateContentScripts;
  api.scripting.updateContentScripts = async () => {
    api.scripting.updateContentScripts = update;
    throw new Error('Registration failed');
  };
  await assert.rejects(changePause(api, 'other.test', true), /Registration failed/);
  assert.deepEqual(await api.declarativeNetRequest.getDynamicRules(), before);
  assert.deepEqual(await api.scripting.getRegisteredContentScripts(), styles(['publisher.test']));
});

test('no wildcard or non-web settings can be saved', async () => {
  assert.equal(hostname('https://Example.org:8080/a?b=c'), 'example.org');
  for (const url of ['chrome://settings', 'edge://extensions', 'file:///example', 'https://*.site.net']) {
    assert.equal(hostname(url), null);
  }
  for (const host of ['*', 'x/y', 'user@example.org', '*.other.test']) {
    await assert.rejects(changePause(fakeApi(), host, true));
  }
});
