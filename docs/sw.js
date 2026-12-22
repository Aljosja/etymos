/* Service worker van Woordweb.
   - App-shell: bij installatie opgeslagen onder VERSIE. scripts/stamp.mjs vult VERSIE met een hash van de bestanden,
     dus elke wijziging geeft een nieuwe cache; de app biedt dan "Vernieuwen" aan.
   - Woorddata: opgeslagen zodra je ze bekijkt. De data heeft een eigen versie (?v=...); oude versies worden opgeruimd.
   Caches zijn gedeeld met andere apps op hetzelfde adres: raak alleen namen aan die met 'woordweb-' beginnen. */
const VERSIE = '58d544f705';
const SHELL = 'woordweb-shell-' + VERSIE;
const DATA = 'woordweb-data';
const FILES = ['./', 'css/app.css', 'js/app.js', 'js/web.js', 'js/data.js', 'js/langs.js', 'js/installeren.js', 'manifest.webmanifest', 'data/meta.json',
  'fonts/bricolage-latin.woff2', 'fonts/bricolage-latin-ext.woff2', 'fonts/gentium-latin.woff2', 'fonts/gentium-latin-ext.woff2', 'fonts/gentium-latin-italic.woff2', 'fonts/gentium-latin-ext-italic.woff2', 'fonts/gentium-greek-italic.woff2', 'fonts/gentium-greek-ext-italic.woff2', 'fonts/gentium-vietnamese-italic.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const vul = () => caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))));

self.addEventListener('install', (e) => e.waitUntil(vul()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('woordweb-') && k !== SHELL && k !== DATA) await caches.delete(k);
  const meta = await (await caches.open(SHELL)).match('data/meta.json').then((r) => r?.json()).catch(() => null);
  if (meta) { const c = await caches.open(DATA); for (const r of await c.keys()) if (new URL(r.url).searchParams.get('v') !== meta.version) await c.delete(r); }
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => {
  if (e.data === 'nu') self.skipWaiting();
  // Een andere app op dit adres kan onze cache wissen; vul hem dan opnieuw.
  if (e.data === 'controleer') e.waitUntil((async () => { const c = await caches.open(SHELL); if ((await c.keys()).length < FILES.length) await vul(); })().catch(() => {}));
});
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') { e.respondWith(uit(SHELL, new Request('./'), request)); return; }
  e.respondWith(uit(url.searchParams.has('v') ? DATA : SHELL, request, request));
});
async function uit(naam, sleutel, request) {
  const c = await caches.open(naam), hit = await c.match(sleutel);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === 'basic') c.put(sleutel, res.clone()).catch(() => {}); // vol? dan zonder cache verder
  return res;
}
