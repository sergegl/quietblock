// Only translate ABP syntax with a clear native equivalent. Unknown options
// invalidate the entire filter so a scoped block can never become a global one.
const types = new Map(Object.entries({
  subdocument: 'sub_frame', image: 'image', media: 'media', script: 'script',
  xmlhttprequest: 'xmlhttprequest', stylesheet: 'stylesheet', object: 'object',
  ping: 'ping', other: 'other', websocket: 'websocket', font: 'font',
}));
const validDomain = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/;

export function parseFilter(raw) {
  const allow = raw.startsWith('@@');
  const body = allow ? raw.slice(2) : raw;
  const [pattern, flags, extra] = body.split('$');
  if (!pattern || pattern === '*' || extra !== undefined || pattern.length > 1024 ||
      !/^[!-~]+$/.test(pattern) || /^\/.*\/$/.test(pattern) || pattern.includes('\\') ||
      pattern.includes('#') || pattern.startsWith('||*') ||
      pattern.replace(/^\|\|?|\|$/g, '').includes('|')) return null;

  const condition = {};
  const include = [], exclude = [];
  for (const option of flags ? flags.split(',') : []) {
    if (option === 'third-party' || option === '~third-party') {
      if (condition.domainType) return null;
      condition.domainType = option.startsWith('~') ? 'firstParty' : 'thirdParty';
    } else if (option.startsWith('domain=')) {
      if (condition.initiatorDomains || condition.excludedInitiatorDomains) return null;
      for (const entry of option.slice(7).split('|')) {
        const domain = entry.replace(/^~/, '').toLowerCase();
        if (!validDomain.test(domain)) return null;
        const key = entry.startsWith('~') ? 'excludedInitiatorDomains' : 'initiatorDomains';
        (condition[key] ??= []).push(domain);
      }
    } else {
      const type = types.get(option.replace(/^~/, ''));
      if (!type) return null;
      (option.startsWith('~') ? exclude : include).push(type);
    }
  }
  if (include.length && exclude.length) return null;
  if (include.length) condition.resourceTypes = [...new Set(include)].sort();
  else condition.excludedResourceTypes = ['main_frame', ...new Set(exclude)].sort();

  const domain = pattern.match(/^\|\|([a-z0-9.-]+)\^$/i)?.[1].toLowerCase();
  if (domain && validDomain.test(domain)) condition.requestDomains = [domain];
  else condition.urlFilter = pattern;
  return { action: { type: allow ? 'allow' : 'block' }, priority: allow ? 2 : 1, condition };
}

export function compile(source) {
  const groups = new Map(), individual = new Map(), cosmeticExceptions = new Set();
  let accepted = 0;
  for (const line of source.split(/\r?\n/)) {
    if (!line || /^[![]/.test(line) || line.includes('#')) continue;
    const generic = line.match(/^@@\|\|([a-z0-9.-]+)\^\$generichide$/)?.[1];
    if (generic && validDomain.test(generic)) cosmeticExceptions.add(generic);
    const filter = parseFilter(line);
    if (!filter) continue;
    accepted++;
    const { requestDomains, ...rest } = filter.condition;
    if (!requestDomains) {
      individual.set(JSON.stringify(filter), filter);
      continue;
    }
    // DNR can index an entire domain set together. Never pool across different
    // actions, resource types, parties or initiator restrictions.
    const key = JSON.stringify([filter.action.type, rest]);
    if (!groups.has(key)) groups.set(key, { filter, hosts: new Set() });
    groups.get(key).hosts.add(requestDomains[0]);
  }
  const output = { block: [], allow: [] };
  function add(rule) {
    const rules = output[rule.action.type];
    rules.push({ id: rules.length + 1, ...rule });
  }
  for (const { filter, hosts } of groups.values()) {
    const sorted = [...hosts].sort();
    // Keep each JSON entry modest for extension validation and diagnostics.
    for (let i = 0; i < sorted.length; i += 8192) {
      add({ ...filter, condition: { ...filter.condition, requestDomains: sorted.slice(i, i + 8192) } });
    }
  }
  for (const rule of individual.values()) add(rule);
  return { ...output, accepted, cosmeticExceptions: [...cosmeticExceptions].sort() };
}
