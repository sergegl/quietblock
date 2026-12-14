import { applyStyles, changePause, editElement, elementSites, hostname, readPauses, syncPickerRules } from './settings.js';

// Serialize settings changes across windows. No navigation or webRequest listeners.
let queue = Promise.resolve();
function enqueue(task) {
  const pending = queue.then(task);
  queue = pending.catch(() => {});
  return pending;
}

function sync() {
  enqueue(async () => {
    await applyStyles(chrome.scripting, await readPauses(chrome.declarativeNetRequest), await elementSites(chrome.storage));
    await syncPickerRules(chrome);
  }).catch(error => console.error('Could not sync QuietBlock rules', error));
}
chrome.runtime.onInstalled.addListener(sync);
chrome.runtime.onStartup.addListener(sync);

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const popup = sender.url === chrome.runtime.getURL('popup.html');
  const page = sender.tab && (sender.frameId ?? 0) === 0 && hostname(sender.url) === message?.host;
  let task;
  if (popup && message?.type === 'pause') {
    task = async () => ({ hosts: await changePause(chrome, message.host, message.pause) });
  } else if ((page && message?.type === 'hide') || ((page || popup) && message?.type === 'restore')) {
    task = async () => ({ rules: await editElement(chrome, message.host, message.selector, message.type === 'restore', message.source) });
  } else return;
  enqueue(task).then(respond, () => respond({ error: true }));
  return true;
});
