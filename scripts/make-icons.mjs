// Rendert de PNG-iconen uit docs/icons/icon.svg met Chromium (Playwright).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = new URL('../docs/icons/', import.meta.url).pathname;
const svg = fs.readFileSync(dir + 'icon.svg', 'utf8');
const square = svg.replace(' rx="116"', ''); // iOS en maskable ronden zelf af
const safe = square.replace('<g fill', '<g transform="translate(256 256) scale(.8) translate(-256 -261)" fill');
const b = await chromium.launch(), p = await b.newPage();
for (const [name, size, src] of [['icon-192', 192, svg], ['icon-512', 512, svg], ['maskable-512', 512, safe], ['apple-touch-icon', 180, square.replace('<g fill', '<g transform="translate(256 256) scale(.92) translate(-256 -261)" fill')], ['favicon-32', 32, svg]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${src}`);
  await p.screenshot({ path: `${dir}${name}.png`, omitBackground: true });
}
await b.close();
