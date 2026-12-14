import { elementRules, hostname, pausesFor, readPauses, selectorOf, FIRST_PICKER_ID } from './settings.js';
const el = id => document.getElementById(id);
const button = el('toggle');
const dnr = chrome.declarativeNetRequest;
el('check').onclick = () => chrome.runtime.openOptionsPage();

function status(text, active = false) {
  el('state').textContent = text;
  el('state').classList.toggle('active', active);
}

function showRules(site, rules) {
  const list = el('items');
  list.replaceChildren();
  el('saved').hidden = !rules.length;
  el('total').textContent = rules.length;
  for (const rule of rules.slice().reverse()) {
    const selector = selectorOf(rule);
    const entry = document.createElement('li');
    const label = document.createElement('div');
    const mode = document.createElement('small');
    mode.textContent = rule.source ? 'Block & Hide' : 'Hide only';
    const name = document.createElement('code');
    name.textContent = name.title = selector;
    label.append(mode, name);
    if (rule.source) {
      const address = document.createElement('code');
      address.textContent = rule.source.url + (rule.source.cacheKey ? '?' + rule.source.cacheKey + '=[number]' : '');
      label.append(address);
    }
    const restore = document.createElement('button');
    restore.className = 'link';
    restore.textContent = 'Restore';
    restore.setAttribute('aria-label', 'Restore ' + selector);
    restore.onclick = async () => {
      restore.disabled = true;
      try {
        const result = await chrome.runtime.sendMessage({ type: 'restore', host: site, selector });
        if (!result?.rules) throw Error();
        showRules(site, result.rules);
        el('note').textContent = 'Rule removed. Reload if the item is still hidden.';
      } catch {
        restore.disabled = false;
        el('note').textContent = 'Could not restore this element. Try again.';
      }
    };
    entry.append(label, restore);
    list.append(entry);
  }
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const site = hostname(tab?.url);
  if (!site) {
    status('Unavailable');
    el('host').textContent = 'No site controls here';
    el('note').textContent = 'Open a regular web page to change blocking for that site.';
    return;
  }
  el('host').textContent = site;
  const hosts = await readPauses(dnr);
  const paused = pausesFor(site, hosts);
  const isPaused = paused.length > 0;
  status(isPaused ? 'Paused' : 'Blocking', !isPaused);
  el('pick').hidden = isPaused;
  el('pick').onclick = async () => {
    el('pick').disabled = true;
    try {
      const result = await chrome.scripting.executeScript({
        target: { tabId: tab.id }, files: ['elements.js', 'selector.js', 'source.js', 'picker.js'],
      });
      if (!result.length || result.some(frame => frame.error || frame.result === false)) throw Error();
      window.close();
    } catch {
      el('pick').disabled = false;
      el('note').textContent = 'Cannot open the picker here. Check website access or try a regular web page.';
    }
  };
  showRules(site, await elementRules(chrome.storage, site));
  if (!isPaused && typeof dnr.getMatchedRules === 'function') {
    try {
      const { rulesMatchedInfo } = await dnr.getMatchedRules({ tabId: tab.id });
      if (!rulesMatchedInfo?.every(item => item.rule?.rulesetId)) throw Error();
      const count = rulesMatchedInfo.filter(({ rule }) => rule.rulesetId === 'ads' ||
        (rule.rulesetId === '_dynamic' && rule.ruleId >= FIRST_PICKER_ID)).length;
      el('count').textContent = count.toLocaleString();
      if (count === 1) el('caption').textContent = 'request blocked in this tab';
      el('metric').hidden = false;
    } catch { /* Counts can be unavailable on restricted tabs. */ }
  }
  el('note').textContent = isPaused ? 'Resumes blocking on ' + paused.join(', ') + ' and subdomains.' :
    'Hide items on this host. Network blocks and pauses include subdomains. Pausing reloads the page.';
  button.textContent = isPaused ? 'Resume blocking' : 'Pause on this site';
  button.hidden = false;
  button.onclick = async () => {
    button.disabled = true;
    try {
      const result = await chrome.runtime.sendMessage({ type: 'pause', host: site, pause: !isPaused });
      if (!result?.hosts) throw new Error();
    } catch {
      el('note').textContent = 'Could not change blocking. Try again or check the extension settings.';
      button.disabled = false;
      return;
    }
    status(isPaused ? 'Blocking' : 'Paused', isPaused);
    button.hidden = el('metric').hidden = el('pick').hidden = true;
    el('note').textContent = 'Saved. Reload the page to apply changes.';
    const current = await chrome.tabs.get(tab.id).catch(() => null);
    if (current?.url === tab.url && !current.pendingUrl) {
      try {
        await chrome.tabs.reload(tab.id);
        window.close();
      } catch { /* The saved state applies on the next navigation. */ }
    }
  };
}
init().catch(() => {
  status('Unavailable');
  el('note').textContent = 'Site settings could not be read. Run the rule checks for details.';
});
