import { readFileSync, writeFileSync } from 'node:fs';
import { compile } from './compiler.mjs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const easy = readFileSync('filters/easylist.txt', 'utf8');
const version = /^! Version: (\d+)$/m.exec(easy)?.[1];
const result = compile(easy + '\n' + readFileSync('filters/local.txt', 'utf8'));
const count = result.block.length + result.allow.length;
if (!version || result.accepted < 40000 || result.allow.length < 100 || count > 30000) {
  throw new Error('Unexpected filter list or rule budget. Check the input before rebuilding.');
}
const directory = 'QuietBlock/rules/';
for (const key of ['block', 'allow']) {
  writeFileSync(directory + key + '.json', '[\n' + result[key].map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
}
writeFileSync(directory + 'exclusions.js',
  '// Generated from EasyList generic hiding exceptions. See NOTICE.txt.\n' +
  'export const genericExceptions = ' + JSON.stringify(result.cosmeticExceptions, null, 2) + ';\n');
writeFileSync(directory + 'NOTICE.txt',
  'EasyList ' + version + ' by The EasyList authors (https://easylist.to/).\n' +
  'Source: https://easylist.to/easylist/easylist.txt\n' +
  'License: https://easylist.to/pages/licence.html\n' +
  'These filter data files are adapted under CC BY-SA 3.0 Unported.\n' +
  'https://creativecommons.org/licenses/by-sa/3.0/\n' +
  'Changes: selected compatible network filters and cosmetic exceptions,\n' +
  'grouped hostnames by condition, added site-specific filters, and converted\n' +
  'to Chromium rules and a CSS exclusion list. No endorsement is implied.\n');
console.log({ version, filters: result.accepted, blockRules: result.block.length,
  allowRules: result.allow.length, genericExceptions: result.cosmeticExceptions.length });
