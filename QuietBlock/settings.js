import { genericExceptions } from './rules/exclusions.js';

export const PAUSE_ID = 1;

export function hostname(url) {
  try {
    const u = new URL(url);
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    // Only accept unambiguous DNS names and IPv4 for wildcard match patterns.
    return /^[a-z0-9_-]+(\.[a-z0-9_-]+)*$/.test(u.hostname) ? u.hostname : null;
  } catch {
    return null;
  }
}

export function pausesFor(host, list) {
  return list.filter(d => host === d || host.endsWith('.' + d));
}

export function pauseRule(hosts) {
  return hosts.length ? [{
    id: PAUSE_ID,
    priority: 100,
    action: { type: 'allowAllRequests' },
    condition: { requestDomains: hosts, resourceTypes: ['main_frame'] },
  }] : [];
}

const exclude = domain => '*://*.' + domain + '/*';

export function styles(hosts, sites = []) {
  const paused = hosts.map(exclude);
  const common = { runAt: 'document_start', allFrames: false, persistAcrossSessions: true };
  const scripts = [
    {
      ...common, id: 'slots', matches: ['http://*/*', 'https://*/*'], css: ['slots.css'],
      excludeMatches: [...new Set(['*://localhost/*', '*://127.0.0.1/*',
        ...genericExceptions.map(exclude), ...paused])],
    },
    {
      ...common, id: 'wccftech', matches: ['*://*.wccftech.com/*'],
      css: ['wccftech.css'], excludeMatches: paused,
    },
    {
      ...common, id: 'racefans', matches: ['*://racefans.net/*', '*://www.racefans.net/*'],
      css: ['racefans.css'], js: ['racefans.js'], excludeMatches: paused,
    },
  ];
  if (sites.length) {
    scripts.push({
      ...common, id: 'elements', js: ['elements.js'],
      matches: sites.map(site => '*://' + site + '/*'), excludeMatches: paused,
    });
  }
  return scripts;
}

export async function readPauses(dnr) {
  const rules = await dnr.getDynamicRules();
  return rules.find(rule => rule.id === PAUSE_ID)?.condition.requestDomains ?? [];
}

export async function applyStyles(scripting, hosts, sites = []) {
  const registered = await scripting.getRegisteredContentScripts();
  const known = new Set(registered.map(s => s.id));
  const desired = styles(hosts, sites);
  const add = desired.filter(s => !known.has(s.id));
  const update = desired.filter(s => known.has(s.id));
  if (add.length) await scripting.registerContentScripts(add);
  if (update.length) await scripting.updateContentScripts(update);
  if (!sites.length && known.has('elements')) await scripting.unregisterContentScripts({ ids: ['elements'] });
}

export const ruleKey = site => 'hide.' + site;

export async function elementSites(storage) {
  const data = await storage.local.get(null);
  return Object.keys(data).filter(key => key.startsWith('hide.') && data[key]?.length)
    .map(key => key.slice(5)).filter(site => site && hostname('https://' + site) === site).sort();
}

export async function elementRules(storage, site) {
  const key = ruleKey(site);
  return (await storage.local.get(key))[key] ?? [];
}

// Only permit selectors produced by the picker. Never accept a CSS declaration,
// a list, a URL, or an arbitrary pseudo-class from a tab.
export function validSelector(selector) {
  if (typeof selector !== 'string' || selector.length > 512) return false;
  const parts = selector.split(' > ');
  return parts.length <= 12 && parts.every(part =>
    /^[a-z][a-z0-9-]*(?:[.#][A-Za-z_][A-Za-z0-9_-]{0,79}){0,2}(?::nth-of-type\([1-9][0-9]{0,4}\))?$/.test(part) &&
    !/^(?:html|body|head)(?:[.#:]|$)/.test(part)) && /[.#]/.test(selector);
}

export async function editElement(api, host, selector, remove) {
  if (!host || hostname('https://' + host) !== host || !validSelector(selector)) throw Error('Invalid rule');
  const pauses = await readPauses(api.declarativeNetRequest);
  if (!remove && pausesFor(host, pauses).length) throw Error('Paused');
  const old = await elementRules(api.storage, host);
  const rules = remove ? old.filter(s => s !== selector) : [...new Set([...old, selector])];
  if (rules.length === old.length) return old;
  const key = ruleKey(host);
  const write = list => list.length ? api.storage.local.set({ [key]: list }) : api.storage.local.remove(key);
  await write(rules);
  // Re-register only when a hostname enters or leaves the set.
  if (!old.length || !rules.length) {
    try {
      await applyStyles(api.scripting, pauses, await elementSites(api.storage));
    } catch (error) {
      await write(old);
      await applyStyles(api.scripting, pauses, await elementSites(api.storage));
      throw error;
    }
  }
  return rules;
}

export async function changePause(api, host, pause) {
  if (!host || hostname('https://' + host) !== host || typeof pause !== 'boolean') {
    throw new Error('Invalid site setting.');
  }
  const dnr = api.declarativeNetRequest;
  const old = await readPauses(dnr);
  const sites = await elementSites(api.storage);
  const matched = pausesFor(host, old);
  const next = pause ? (matched.length ? old : [...old, host].sort())
                     : old.filter(d => !matched.includes(d));
  const write = hosts => dnr.updateDynamicRules({ removeRuleIds: [PAUSE_ID], addRules: pauseRule(hosts) });
  await write(next);
  try {
    await applyStyles(api.scripting, next, sites);
  } catch (error) {
    await write(old);
    await applyStyles(api.scripting, old, sites);
    throw error;
  }
  return next;
}
