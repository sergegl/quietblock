// Explicit maintenance only. Download filter data outside the installed folder.
// Build in a temporary project and test before changing any installed files.
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compile } from './compiler.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const url = 'https://easylist.to/easylist/easylist.txt';
const original = readFileSync('filters/easylist.txt', 'utf8');
const version = text => Number(/^! Version: (\d{12})\s*$/m.exec(text)?.[1] ?? 0);
const response = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'error' });
if (!response.ok) throw new Error('EasyList request failed, HTTP ' + response.status);
const data = await response.text();
if (data.length > 8_000_000 || !data.startsWith('[Adblock Plus') ||
    !data.includes('! Title: EasyList\n') || !version(data) || version(data) < version(original)) {
  throw new Error('Unexpected or outdated filter data. Installed rules were left alone.');
}
const result = compile(data);
if (result.accepted < 40000) throw new Error('Incomplete filter data.');
const check = process.argv.includes('--check');
if (check) console.log('Check only. No installed files will change.');
const dir = mkdtempSync('.filter-check-');
try {
  for (const folder of ['QuietBlock','filters','tools','tests']) {
    cpSync(folder, dir + '/' + folder, { recursive: true, filter: path => !path.endsWith('/_metadata') });
  }
  writeFileSync(dir + '/filters/easylist.txt', data);
  for (const args of [['tools/build.mjs'], ['--test', 'tests/quietblock.test.mjs']]) {
    execFileSync(process.execPath, args, { cwd: dir, stdio: 'inherit' });
  }
  if (data === original) {
    console.log('EasyList is current. No changes needed.');
  } else if (check) {
    console.log('A new filter list passed the checks.');
  } else {
    const paths = ['filters/easylist.txt', ...['block.json', 'allow.json', 'exclusions.js', 'NOTICE.txt']
      .map(name => 'QuietBlock/rules/' + name)];
    const previous = paths.map(path => readFileSync(path));
    try {
      for (const path of paths) writeFileSync(path, readFileSync(dir + '/' + path));
    } catch (err) {
      paths.forEach((path, i) => writeFileSync(path, previous[i]));
      throw err;
    }
    console.log('EasyList updated. Reload QuietBlock on both browsers’ extensions pages.');
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
