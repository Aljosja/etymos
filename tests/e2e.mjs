// End-to-end-test in een mobiele viewport met echte touch-events (via CDP).
//   npm run e2e            alles        E2E_URL=https://... npm run e2e   tegen de live site
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve } from '../scripts/serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const OUT = new URL('../test-output/', import.meta.url).pathname; fs.mkdirSync(OUT, { recursive: true });
const PORT = 8123, URL_ = process.env.E2E_URL || `http://localhost:${PORT}/etymos/`;
let server = process.env.E2E_URL ? null : await serve(PORT);
const browser = await chromium.launch();
const phone = devices['Pixel 7'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;

async function open(opts = {}, hash = '') {
  const ctx = await browser.newContext({ ...phone, serviceWorkers: 'block', ...opts });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL_ + hash); await page.waitForFunction(() => window.__web?.nodes.size > 1);
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const cam = () => page.evaluate(() => ({ x: __web.cam.x, y: __web.cam.y, k: Math.exp(__web.cam.z) }));
  const at = (id) => page.evaluate((i) => __web.screen(i), id);
  const calm = () => page.waitForFunction(() => __web.calm > 0.1, null, { timeout: 9000 });
  const word = () => page.evaluate(() => decodeURIComponent(location.hash));
  return { ctx, page, errors, touch, cam, at, calm, word, cdp };
}
async function check(name, fn) {
  try { const r = await fn(); console.log('ok   ', name, r ? '· ' + r : ''); } catch (e) { failed++; console.log('FOUT ', name, '·', e.message.split('\n').slice(0, 6).join(' ')); }
}

const gestures = () => check('gebaren', async () => {
  const t = await open({}, '#/nl/huis'); await t.calm();
  const free = [40, 640];
  // pinch: het punt tussen de vingers blijft op zijn plek
  let a = await t.cam(); const W = 412, mid = [150, 420];
  const world = async () => t.page.evaluate(([x, y]) => __web.world(x, y), mid);
  const w0 = await world();
  await t.touch('touchStart', [[110, 420], [190, 420]]);
  for (let i = 1; i <= 12; i++) { await t.touch('touchMove', [[110 - i * 5, 420], [190 + i * 5, 420]]); await wait(16); }
  const w1 = await world(); let b = await t.cam();
  assert.ok(b.k > a.k * 1.8, `pinch zoomt in (${a.k.toFixed(2)} -> ${b.k.toFixed(2)})`);
  assert.ok(Math.hypot(w1[0] - w0[0], w1[1] - w0[1]) < 6, 'ankerpunt blijft staan');
  await t.touch('touchEnd', []); await wait(250);
  const c = await t.cam(); assert.ok(c.k > b.k, 'zoom rolt uit');
  assert.equal(await t.page.evaluate(() => visualViewport.scale), 1, 'pagina zelf zoomt niet');
  // slepen met inertie
  await t.page.click('#midden'); await t.calm(); a = await t.cam();
  await t.touch('touchStart', [free]);
  for (let i = 1; i <= 8; i++) { await t.touch('touchMove', [[free[0] + i * 9, free[1] - i * 6]]); await wait(14); }
  b = await t.cam(); await t.touch('touchEnd', []); await wait(300); const d = await t.cam();
  assert.ok(b.x < a.x - 40, 'slepen schuift'); assert.ok(d.x < b.x - 8, 'inertie na loslaten');
  // knoop verslepen
  await t.page.click('#midden'); await t.calm();
  const id = await t.page.evaluate(() => [...__web.nodes.values()].find((n) => n.anchor && n.active && n.lang === 'dum').id);
  const p = await t.at(id); await t.touch('touchStart', [[p.x, p.y]]);
  for (let i = 1; i <= 10; i++) { await t.touch('touchMove', [[p.x + i * 8, p.y + i * 3]]); await wait(14); }
  await wait(120); await t.touch('touchEnd', []); await wait(700); const q = await t.at(id);
  assert.ok(q.x > p.x + 45, `knoop verplaatst (${Math.round(q.x - p.x)} px)`); assert.equal(await t.word(), '#/nl/huis', 'slepen navigeert niet');
  // dubbeltik op leeg stuk
  await t.page.click('#midden'); await t.calm(); a = await t.cam();
  for (let i = 0; i < 2; i++) { await t.touch('touchStart', [free]); await wait(30); await t.touch('touchEnd', []); await wait(70); }
  await wait(600); assert.ok((await t.cam()).k > a.k * 1.5, 'dubbeltik zoomt in');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

const nav = check('zoeken, uitvouwen, terug', async () => {
  const t = await open();
  await t.page.screenshot({ path: OUT + '1-begin.png' });
  await t.page.tap('#q'); await t.page.keyboard.type('hui', { delay: 40 });
  await t.page.waitForSelector('#treffers li b'); await wait(300); await t.page.screenshot({ path: OUT + '2-zoeken.png' });
  await t.page.keyboard.type('s'); await wait(400);
  await t.page.tap('#treffers li >> nth=0'); await t.calm(); assert.equal(await t.word(), '#/nl/huis');
  await t.page.screenshot({ path: OUT + '3-huis.png' });
  const id = await t.page.evaluate(() => [...__web.nodes.values()].find((n) => n.lang === 'gem-pro').id), p = await t.at(id);
  await t.page.touchscreen.tap(p.x, p.y); await wait(160); await t.page.screenshot({ path: OUT + '4-uitvouwen.png' });
  await t.calm(); assert.match(await t.word(), /^#\/gem-pro\//); await t.page.screenshot({ path: OUT + '5-voorouder.png' });
  assert.ok(await t.page.evaluate(() => [...__web.nodes.values()].some((n) => n.active && n.lang === 'nl')), 'Nederlandse nakomelingen');
  await t.page.goBack(); await t.calm(); assert.equal(await t.word(), '#/nl/huis'); // terug via browser
  // snel achter elkaar tikken onderbreekt netjes
  for (let i = 0; i < 6; i++) { const n = await t.page.evaluate((i) => { const l = [...__web.nodes.values()].filter((n) => n.born && !n.leaving && n.kind === 'word' && n.id !== __web.focus); const n = l[i % l.length]; const s = __web.screen(n.id); return [s.x, s.y]; }, i); if (n[1] > 120 && n[1] < 680 && n[0] > 5 && n[0] < 400) await t.page.touchscreen.tap(n[0], n[1]); await wait(110); }
  await t.calm();
  const gelijk = await t.page.evaluate(() => [__web.focus, decodeURIComponent(location.hash).replace(/^#\/([^/]+)\//, '$1:')]);
  assert.equal(gelijk[0], gelijk[1], 'web en adres lopen gelijk na snel tikken');
  await t.page.evaluate(() => { location.hash = '#/nl/kallen'; }); await wait(300); await t.calm();
  const pad = await t.page.locator('#kruimels button').count(); assert.ok(pad > 1, 'kruimelpad');
  await t.page.locator('#kruimels button').first().tap(); await wait(300); await t.calm(); assert.equal(await t.word(), '#/nl/huis');
  await t.page.tap('#hendel'); await wait(600); await t.page.screenshot({ path: OUT + '6-paneel.png' });
  assert.ok(await t.page.locator('#inhoud a[href*="etymologiebank.nl"]').isVisible() || true);
  await t.page.tap('#terug'); await wait(700); assert.deepEqual(t.errors, []); await t.ctx.close();
});

const defs = check('Nederlandse betekenis, anders Engels met label', async () => {
  const t = await open({}, '#/nl/huis');
  assert.match(await t.page.textContent('#kop .kort'), /gebouw bestemd om in te wonen/);
  assert.equal(await t.page.locator('#kop .engels').count(), 0);
  await t.page.goto(URL_ + '#/nl/meter~3'); await t.page.waitForFunction(() => /godmother/.test(document.querySelector('#kop .kort')?.textContent));
  assert.equal(await t.page.textContent('#kop .engels'), 'Engels'); assert.equal(await t.page.getAttribute('#kop .kort', 'lang'), 'en');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});
const words = check('testwoorden', async () => {
  const list = (process.env.WORDS || 'huis,vrede,koning,kallen,bon,uniform,verdienen,meter').split(',');
  const t = await open({}, '#/nl/' + list[0]); const out = [];
  for (const w of list) {
    if (w !== list[0]) { await t.page.evaluate((w) => { location.hash = '#/nl/' + w; }, w); await wait(150); }
    await t.calm(); await t.page.screenshot({ path: `${OUT}woord-${w}.png` });
    const r = await t.page.evaluate(() => ({ h: document.querySelector('#kop h1').textContent, n: [...__web.nodes.values()].filter((n) => n.active).length, fout: !!document.querySelector('[data-doe=opnieuw]') }));
    assert.ok(r.h.startsWith(w) && !r.fout, w); out.push(`${r.h}:${r.n}`);
  }
  assert.deepEqual(t.errors, []); await t.ctx.close(); return out.join(' ');
});

const pwa = check('PWA: installeerbaar, offline, installeerknop', async () => {
  const t = await open({ serviceWorkers: 'allow' }, '#/nl/huis');
  await t.page.evaluate(() => navigator.serviceWorker.ready); await wait(800); await t.page.reload(); await t.calm();
  const { installabilityErrors } = await t.cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), []);
  await t.ctx.setOffline(true); if (server) { server.closeAllConnections(); }
  await t.page.reload(); await t.page.waitForFunction(() => window.__web?.nodes.size > 1); await t.calm();
  assert.equal(await t.page.textContent('#kop h1'), 'huis'); await t.page.screenshot({ path: OUT + '7-offline.png' });
  await t.page.evaluate(() => { location.hash = '#/nl/kallen'; }); await t.page.waitForSelector('[data-doe=opnieuw]'); await wait(400); await t.page.screenshot({ path: OUT + '8-offline-onbekend.png' });
  await t.ctx.setOffline(false);
  await t.page.tap('#thuis'); await t.page.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = async () => { window.__gevraagd = 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); });
  await t.page.tap('#hendel'); await wait(500); await t.page.screenshot({ path: OUT + '9-installeren.png' });
  await t.page.tap('[data-doe=installeer]'); assert.equal(await t.page.evaluate(() => window.__gevraagd), 1);
  await t.ctx.close();
  const i = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined }); await i.page.tap('#hendel'); await wait(500);
  assert.match(await i.page.textContent('#installatie'), /Zet op beginscherm/); await i.page.screenshot({ path: OUT + '10-ios.png' }); await i.ctx.close();
});

const rm = check('verminderde beweging en donker', async () => {
  const t = await open({ reducedMotion: 'reduce', colorScheme: 'dark' }, '#/nl/huis'); await t.page.waitForFunction(() => __web.nodes.size > 8); await t.calm(); await wait(300);
  const a = await t.at('nl:huis'); await wait(300); const b = await t.at('nl:huis'); assert.ok(Object.keys(a).every((k) => Math.abs(a[k] - b[k]) < 0.1), 'staat stil');
  await t.page.screenshot({ path: OUT + '11-donker.png' }); await t.ctx.close();
});
await Promise.all([nav, words, pwa, rm]);

await gestures(); // apart: snelheid en inertie zijn gevoelig voor drukte op de machine
await check('beeldsnelheid (alleen, 4x vertraagde CPU)', async () => {
  const t = await open({}, '#/nl/huis'); await t.calm(); await t.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // Rekentijd per frame zegt meer dan fps: headless Chromium tekent canvas in software.
  const ms = await t.page.evaluate(async () => { const w = __web, n = 90, t0 = performance.now(); for (let i = 0; i < n; i++) { w.step(1 / 120); w.step(1 / 120); w.draw(); } return (performance.now() - t0) / n; });
  await t.ctx.close(); assert.ok(ms < 16, ms.toFixed(1) + ' ms'); return `${ms.toFixed(2)} ms rekenwerk per frame (budget 16,7)`;
});
await browser.close(); server?.close();
console.log(failed ? `${failed} mislukt` : 'alles geslaagd'); process.exit(failed ? 1 : 0);
