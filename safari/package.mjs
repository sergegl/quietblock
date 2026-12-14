// Build an independent Safari test package from the installed Chromium source.
// Run from any working directory with "node safari/package.mjs".
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const here = fileURLToPath(new URL('.', import.meta.url));
const from = join(here, '..', 'QuietBlock');
const out = join(here, 'WebExtension');
const get = name => readFileSync(join(from, name), 'utf8');
const save = (name, data) => writeFileSync(join(out, name), data);
mkdirSync(out, { recursive: true });
for (const name of ['icons', 'rules', 'slots.css', 'wccftech.css', 'racefans.css', 'racefans.js',
    'elements.js', 'selector.js', 'source.js', 'picker.js', 'popup.html', 'ui.css', 'samples.js', 'settings.js']) {
  cpSync(join(from, name), join(out, name), { recursive: true });
}
const manifest = JSON.parse(get('manifest.json'));
delete manifest.minimum_chrome_version;
manifest.background = { service_worker: 'worker.js' };
save('manifest.json', JSON.stringify(manifest, null, 2) + '\n');

// Safari's packager warns about "background.type". A classic worker with no
// imports avoids this manifest key and still shares code with QuietBlock.
const classic = ['rules/exclusions.js', 'source.js', 'settings.js', 'worker.js'].map(get).join('\n')
  .replace(/^import '\.\/source\.js';$/gm, '')
  .replace(/^import .* from ['"].*['"];\s*$/gm, '')
  .replace(/^export /gm, '')
  .replace(/\bchrome\b/g, 'browser');
if (/^(import|export)\b/m.test(classic)) throw Error('Review new worker dependencies');
save('worker.js', "'use strict';\n" + classic);
// Pass one self-contained function to Safari and check the top frame's result.
const files = "files: ['elements.js', 'selector.js', 'source.js', 'picker.js']";
const popup = get('popup.js').replaceAll('chrome.', 'browser.')
  .replace('Hide items on this host.', 'Press B here to pick an item.');
if (!popup.includes(files)) throw Error('Review the Safari picker bundle');
const picker = get('picker.js').replace('(() => {', 'return (() => {');
save('picker.js', [
  'export function launchPicker() { try {',
  get('elements.js'), get('selector.js'), get('source.js'), picker,
  '} catch (error) { return { failure: error.name, line: error.line || 0 }; } }',
].join('\n'));
save('popup.js', "import { launchPicker } from './picker.js';\n" + popup.replace(files, 'func: launchPicker')
  .replace('if (!result.length', `const failure = result[0]?.result;
      if (failure !== true) {
        el('pick').disabled = false;
        el('note').textContent = failure?.failure ?
          'Picker failed (' + failure.failure + ', line ' + failure.line + '). Try reloading.' :
          'Safari could not start the picker. Check website access and reload.';
        return;
      }
      if (!result.length`) + '\n' + readFileSync(join(here, 'popup-keys.js'), 'utf8'));
save('checks.js', get('checks.js').replaceAll('chrome.', 'browser.'));
save('checks.html', get('checks.html').replace('These checks ask the browser how it would handle sample requests.',
  'Checks cover rule activation and CSS registration. Sample requests are checked only if Safari supports request simulation.'));
for (const file of ['worker.js', 'popup.js', 'checks.js', 'racefans.js', 'elements.js', 'selector.js', 'picker.js']) {
  execFileSync(process.execPath, ['--check', join(out, file)]);
}
execFileSync('/usr/bin/zip', ['-q', '-r', '-FS', join(here, 'QuietBlock-Safari.zip'), '.', '-x', '*.DS_Store', '_metadata/*'], { cwd: out });
console.log('Prepared safari/QuietBlock-Safari.zip');
