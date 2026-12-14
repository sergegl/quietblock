// Offline test double for the subset emitted by the compiler. The extension's
// own Check rules page additionally calls the browser's native DNR matcher.
import { readFileSync } from 'node:fs';
import { getDomain } from 'tldts';

function asPattern(input) {
  const start = input.startsWith('||') ? '^[a-z][a-z0-9+.-]*://(?:[^/?#]*\\.)?'
    : input.startsWith('|') ? '^' : '';
  const end = input.endsWith('|') ? '$' : '';
  const body = input.replace(/^\|\|?|\|$/g, '').replace(/[.+?(){}[\]$\\|]/g, '\\$&')
    .replaceAll('*', '.*').replaceAll('^', '(?:[^a-zA-Z0-9_.%-]|$)');
  return new RegExp(start + body + end, 'i');
}

const rules = ['allow', 'block'].flatMap(type => {
  const path = new URL('../QuietBlock/rules/' + type + '.json', import.meta.url);
  return JSON.parse(readFileSync(path)).map(({ condition: c }) => ({
    ...c, action: type,
    pattern: c.urlFilter && asPattern(c.urlFilter),
    domains: c.requestDomains && new Set(c.requestDomains),
  }));
});
const includesHost = (domains, host) => domains?.some(d => host === d || host.endsWith('.' + d));
const site = host => getDomain(host, { allowPrivateDomains: true }) ?? host;
export function blocked(url, type, source = 'https://wccftech.com/') {
  const target = new URL(url, source);
  const from = new URL(source).hostname;
  const party = site(target.hostname) === site(from) ? 'firstParty' : 'thirdParty';
  const parts = target.hostname.split('.');
  const suffixes = parts.map((_, i) => parts.slice(i).join('.'));
  return rules.find(r => {
    if (r.resourceTypes && !r.resourceTypes.includes(type)) return false;
    if (r.excludedResourceTypes?.includes(type) || (r.domainType && r.domainType !== party)) return false;
    if (r.initiatorDomains && !includesHost(r.initiatorDomains, from)) return false;
    if (includesHost(r.excludedInitiatorDomains, from)) return false;
    return r.domains ? suffixes.some(domain => r.domains.has(domain)) : r.pattern.test(target.href);
  })?.action === 'block';
}
