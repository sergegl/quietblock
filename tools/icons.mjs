import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
const source = readFileSync(new URL('./mark.svg', import.meta.url));
for (const value of [16, 32, 48, 128]) {
  const rendered = new Resvg(source, { fitTo: { mode: 'width', value } }).render();
  writeFileSync(new URL('../QuietBlock/icons/' + value + '.png', import.meta.url), rendered.asPng());
}
