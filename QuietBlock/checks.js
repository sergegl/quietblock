import { samples } from './samples.js';
import { readPauses, pausesFor, styles } from './settings.js';
const dnr = chrome.declarativeNetRequest;
const list = document.querySelector('ul');
const heading = document.querySelector('h1');
const button = document.querySelector('button');

async function run() {
  button.disabled = true;
  list.replaceChildren();
  let failures = 0;
  function show(name, ok, status) {
    const row = document.createElement('li');
    const result = document.createElement('b');
    if (!ok) {
      result.className = 'error';
      failures++;
    }
    result.textContent = status;
    row.append(name, result);
    list.append(row);
  }
  try {
    const enabled = await dnr.getEnabledRulesets();
    const ready = ['ads', 'exceptions'].every(id => enabled.includes(id));
    show('Network rules', ready, ready ? 'Enabled' : 'Missing');
    const hosts = await readPauses(dnr);
    const sheets = await chrome.scripting.getRegisteredContentScripts();
    const registered = s => sheets.some(current => current.id === s.id &&
      s.css.every(file => current.css?.includes(file)) &&
      (!s.js || s.js.every(file => current.js?.includes(file))) &&
      s.excludeMatches.every(p => current.excludeMatches?.includes(p)));
    const desired = styles(hosts);
    const ok = desired.every(registered);
    show('Ad space cleanup', ok, ok ? 'Registered' : 'Check settings');
    const racefans = desired.find(s => s.id === 'racefans');
    const readyToSkip = racefans && registered(racefans);
    show('RaceFans · optional prompt', readyToSkip, readyToSkip ? 'Registered' : 'Check settings');
    if (typeof dnr.testMatchOutcome === 'function') for (const [name, url, type, expected, initiator = 'https://wccftech.com'] of samples) {
      const { matchedRules } = await dnr.testMatchOutcome({ initiator, url, type });
      const blocked = matchedRules.some(r => r.rulesetId === 'ads');
      show(name, expected === blocked, blocked ? 'Blocked' : 'Allowed');
    }
    if (pausesFor('wccftech.com', hosts).length) show('Wccftech site override', true, 'Paused');
    if (pausesFor('www.racefans.net', hosts).length) show('RaceFans site override', true, 'Paused');
    heading.textContent = failures ? failures + ' checks need attention' : 'All ' + list.children.length + ' checks passed';
  } catch (e) {
    heading.textContent = 'Checks could not finish';
    show('Browser response', false, e.message);
  }
  button.disabled = false;
}
button.onclick = run;
run();
