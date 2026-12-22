import './installeren.js';
import * as inst from './installeren.js';
import * as data from './data.js';
import { langOf, wordOf, homOf } from './data.js';
import { langName, groupOf, GROUPS, REL, THREADS, POS } from './langs.js';
import { Web } from './web.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('woordweb.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('woordweb.' + k, JSON.stringify(v)); } catch { /* opslag dicht */ } } };
const wide = matchMedia('(min-width:900px)');
const HOME = 'home';
const VOORBEELDEN = ['huis', 'vrede', 'koning', 'kallen', 'bon', 'uniform', 'verdienen', 'meter', 'venster', 'aardappel', 'koffie', 'boek', 'water', 'fiets', 'gezellig', 'nacht', 'brood', 'straat', 'moeder', 'kaas', 'paard', 'tuin', 'muur', 'tafel', 'school', 'hemel', 'zee', 'brief', 'sleutel', 'vriend'];
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';

let meta = null, current = HOME, token = 0;
const caps = new Map();

/* ------------------------------------------------------------------ web */

const web = new Web($('#web'), $('#linnen'), {
  onTap: (n) => { $('#q').blur(); if (n.kind === 'more') return meerTonen(n); if (n.kind === 'home') return; n.id === current ? paneel.zet(paneel.open ? 'laag' : 'open') : ga(n.id); },
  onEmpty: () => { $('#q').blur(); legenda(false); paneel.zet('laag'); }
});

function kleuren() {
  const s = getComputedStyle(document.documentElement), v = (n) => s.getPropertyValue('--' + n).trim();
  const dyes = {};
  for (const [g] of GROUPS) dyes[g] = [v(g), v(g + '-i'), v(g + '-r')];
  const d = v('draad');
  web.setColors({ ground: v('grond'), dyes, more: [v('plus'), v('plus-i'), v('plus-r')], threads: { inh: d, bor: d, der: d, comp: d, cog: d } });
  const kleur = v('grond');
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => { m.content = kleur; });
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', kleuren);

const label = (key) => { const w = wordOf(key), h = homOf(key); return (w.length > 24 ? w.slice(0, 23) + '…' : w) + [...h].map((c) => SUP[c]).join(''); };
const item = (it) => ({ ...it, id: it.key, lang: langOf(it.key), label: label(it.key), sub: langOf(it.key) === 'nl' ? '' : langName(langOf(it.key)), kind: 'word' });
const ruimte = (key) => { if (!caps.has(key)) caps.set(key, wide.matches ? { side: 6, down: 7, sib: 5 } : { side: 4, down: 5, sib: 3 }); return caps.get(key); };

function weef(key, hood) {
  const items = hood.items.map(item);
  for (const m of hood.more) items.push({ id: `+|${m.zone}|${m.from}`, key: '', from: m.from, rel: m.zone === 'down' ? 'der' : 'cog', zone: m.zone, label: `+${m.count}`, sub: '', kind: 'more', lang: 'nl' });
  web.weave(item({ key }), items, spoor().map((e) => e.key));
}
async function meerTonen(n) {
  const zone = n.id.split('|')[1], c = ruimte(current); c[zone] += 8;
  const mine = token, hood = await data.neighbourhood(current, c);
  if (mine === token) weef(current, hood);
}
function thuisWeb() {
  const words = [...VOORBEELDEN].sort(() => Math.random() - 0.5).slice(0, 8);
  const rel = ['inh', 'bor', 'comp', 'der', 'cog'];
  const items = words.map((w, i) => ({ id: 'nl:' + w, key: 'nl:' + w, from: HOME, rel: rel[i % 5], zone: i < 4 ? 'up' : 'down', label: w, sub: '', kind: 'word', lang: 'nl' }));
  web.weave({ id: HOME, label: 'Woordweb', sub: '', kind: 'home', lang: 'nl' }, items, []);
}

/* ------------------------------------------------------------------ route en kruimelpad */

// Elke stap krijgt een nummer in history.state; zo lopen kruimelpad en terugknop van de browser altijd gelijk.
let stappen = [], plek = 0;
try { stappen = JSON.parse(sessionStorage.getItem('woordweb.pad')) || []; } catch { /* leeg pad */ }
const adres = (key) => (key === HOME ? '#/' : `#/${langOf(key)}/${encodeURIComponent(key.slice(key.indexOf(':') + 1))}`);
function lees() {
  const m = /^#\/([\w.-]+)\/(.+)$/.exec(location.hash);
  if (!m) return HOME;
  try { return `${m[1]}:${decodeURIComponent(m[2]).normalize('NFC')}`; } catch { return HOME; }
}
/** Het pad sinds het laatste begin: [{key, i}] */
function spoor() {
  const out = [];
  for (let i = plek; i >= 0 && stappen[i] && stappen[i] !== HOME; i--) out.unshift({ key: stappen[i], i });
  return out;
}
function bewaar() { try { sessionStorage.setItem('woordweb.pad', JSON.stringify(stappen)); } catch { /* vol */ } }

function ga(key) {
  if (key === current) return web.recenter();
  const terug = spoor().find((e) => e.key === key && e.i < plek);
  if (key !== HOME) web.promote(key);
  if (terug) return history.go(terug.i - plek);
  stappen = stappen.slice(0, ++plek); stappen[plek] = key; bewaar();
  history.pushState({ i: plek }, '', adres(key));
  toon(key);
}
addEventListener('popstate', () => {
  const key = lees();
  if (history.state?.i !== undefined && stappen[history.state.i] === key) plek = history.state.i;
  else { stappen = stappen.slice(0, ++plek); stappen[plek] = key; bewaar(); history.replaceState({ i: plek }, ''); }
  toon(key);
});

function kruimels() {
  const pad = spoor();
  $('#pad').hidden = current === HOME;
  $('#kruimels').innerHTML = pad.map((e) => `<li><button type="button" data-i="${e.i}"${e.i === plek ? ' aria-current="page"' : ''}>${esc(label(e.key))}</button></li>`).join('');
  const el = $('#kruimels'); el.scrollTo({ left: el.scrollWidth, behavior: web.still ? 'auto' : 'smooth' });
}
$('#kruimels').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset.i - plek; d ? history.go(d) : web.recenter(); });
$('#terug').addEventListener('click', () => (plek > 0 ? history.back() : ga(HOME)));
$('#thuis').addEventListener('click', () => ga(HOME));

/* ------------------------------------------------------------------ een woord tonen */

async function toon(key) {
  const mine = ++token;
  current = key;
  if (key === HOME) { document.title = 'Woordweb: herkomst van Nederlandse woorden'; kruimels(); thuisWeb(); thuisPaneel(); return; }
  kruimels();
  document.title = `${wordOf(key)} · Woordweb`;
  if (!web.nodes.has(key)) web.weave(item({ key }), [], spoor().map((e) => e.key));
  else web.promote(key);
  kopVan(key, null);
  if (!paneel.open) paneel.zet('laag');
  const wacht = setTimeout(() => { if (mine === token) $('#inhoud').innerHTML = '<section><p class="soort">Draad opzoeken…</p></section>'; }, 250);
  try {
    if (!meta) await begin;
    const echt = await data.resolve(key);
    if (mine !== token) return;
    if (echt !== key) { stappen[plek] = echt; bewaar(); history.replaceState({ i: plek }, '', adres(echt)); current = key = echt; kruimels(); }
    const [hood, hom] = await Promise.all([data.neighbourhood(key, ruimte(key)), data.homonyms(key)]);
    if (mine !== token) return;
    weef(key, hood);
    woordPaneel(key, hood, hom);
    if (hood.rec && langOf(key) === 'nl') store.set('recent', [key, ...store.get('recent', []).filter((k) => k !== key)].slice(0, 12));
  } catch (err) {
    if (mine !== token) return;
    console.warn(err);
    kopVan(key, null, `<span>${navigator.onLine ? 'laden lukt nu niet' : 'offline, nog niet eerder bekeken'}</span>`);
    $('#inhoud').innerHTML = `<section class="leeg-staat nieuw"><b>${navigator.onLine ? 'Deze draad laadt nu niet' : 'Je bent offline'}</b><p>${navigator.onLine ? 'Er ging iets mis bij het ophalen van dit deel van het web.' : 'Dit deel van het web heb je nog niet eerder bekeken. Woorden die je al bezocht, werken wel.'}</p></section><section class="rij"><button type="button" class="knop" data-doe="opnieuw">Probeer opnieuw</button></section>`;
    paneel.meet();
  } finally { clearTimeout(wacht); }
}

const taalLabel = (l) => { const g = groupOf(l); return `<span class="taal" style="background:var(--${g});color:var(--${g}-i)">${esc(langName(l))}</span>`; };
const chip = (key, small = '') => { const nl = langOf(key) === 'nl'; return `<li><button type="button" class="chip${nl ? '' : ' vreemd'}" data-key="${esc(key)}"><i style="--k:var(--${groupOf(langOf(key))})"></i>${esc(label(key))}${small ? `<small>${esc(small)}</small>` : ''}</button></li>`; };
const chips = (rows, max = 24) => `<ul class="chips">${rows.slice(0, max).map(([k, s]) => chip(k, s)).join('')}</ul>${rows.length > max ? `<p style="margin-top:10px"><button type="button" class="knop licht" data-doe="alles">Toon alle ${rows.length}</button></p>` : ''}`;

const ENGELS = '<small class="engels" lang="nl">Engels</small> ';
function kopVan(key, rec, extra = '') {
  const l = langOf(key), h = homOf(key);
  const soort = l === 'nl' && rec ? [...new Set(rec.p.map(([p]) => POS[p] || p))].slice(0, 3).join(', ') : '';
  const eerste = l === 'nl' && rec?.p.find(([, g]) => g.length), engels = l !== 'nl' || eerste?.[2]; // een 1 achter de betekenissen: Engels
  let kort = !rec ? '' : l === 'nl' ? eerste?.[1][0] || '' : rec.g || '';
  if (l === 'nl' && eerste?.[1][1] && kort.length + eerste[1][1].length < 90) kort += '; ' + eerste[1][1];
  $('#kop').innerHTML = `<h1 class="${l === 'nl' ? '' : 'vreemd'}">${esc(wordOf(key))}${h ? `<sup>${h}</sup>` : ''}</h1><div class="regel">${taalLabel(l)}${rec?.t ? `<span class="vreemd">${esc(rec.t)}</span>` : ''}${soort ? `<span>${esc(soort)}</span>` : ''}${extra}</div>${kort ? `<p class="kort"${engels ? ' lang="en"' : ''}>${engels ? ENGELS : ''}${esc(kort)}</p>` : ''}`;
  $('#paneel').setAttribute('aria-label', 'Details van ' + wordOf(key));
  paneel.meet();
}
const nlPagina = (w) => `https://nl.wiktionary.org/wiki/${encodeURIComponent(w)}`;
const wikiPagina = (key) => {
  const l = langOf(key), w = wordOf(key), en = meta?.langs[l] || '';
  if (l === 'nl') return `https://en.wiktionary.org/wiki/${encodeURIComponent(w)}#Dutch`;
  if (w.startsWith('*') && en) return `https://en.wiktionary.org/wiki/Reconstruction:${encodeURIComponent(en.replace(/ /g, '_'))}/${encodeURIComponent(w.slice(1))}`;
  let p = w.replace(/^\*/, '').normalize('NFD');
  if (/^(la|grc|itc-ola|ang|enm|odt|dum|goh|gmh|gml|osx|ofs|frk)$/.test(l)) p = p.replace(/[\u0304\u0306]/g, '');
  if (/^(odt|dum|goh|gmh|gml|osx)$/.test(l)) p = p.replace(/\u0302/g, '');
  return `https://en.wiktionary.org/wiki/${encodeURIComponent(p.normalize('NFC'))}${en ? '#' + en.replace(/ /g, '_') : ''}`;
};

function woordPaneel(key, hood, hom) {
  const { rec } = hood, l = langOf(key), nl = l === 'nl';
  kopVan(key, rec, nl && !rec?.e && !rec?.c && !rec?.v && !rec?.a ? '<span>herkomst onbekend</span>' : '');
  let h = '';
  const trede = (rel, k, gloss, tr) => { const v = langOf(k) !== 'nl'; return `<li class="${REL[rel]?.[0]}" style="--k:var(--${groupOf(langOf(k))})"><button type="button" data-key="${esc(k)}">${v ? `<em>${esc(wordOf(k))}</em>` : `<strong>${esc(label(k))}</strong>`}${tr ? ` <small class="vreemd">${esc(tr)}</small>` : ''}<span>${esc(langName(langOf(k)))}, ${REL[rel]?.[1] || ''}${gloss ? ` · <i lang="en">${esc(gloss)}</i>` : ''}</span></button></li>`; };
  const ups = hood.items.filter((i) => i.zone === 'up');
  if (rec && nl && rec.p.some(([, g]) => g.length) && (rec.p.length > 1 || rec.p[0][1].length > 1 || rec.p[0][1][0].length > 70)) h += `<section><h2>Betekenis</h2>${rec.p.map(([p, g, en]) => `<p class="soort">${esc(POS[p] || p)}${en ? ' ' + ENGELS : ''}</p><ol class="bet"${en ? ' lang="en"' : ''}>${g.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`).join('')}</section>`;
  if (ups.length) h += `<section><h2>${nl ? 'Herkomst' : 'Gaat terug op'}</h2><ol class="ladder">${ups.map((i) => trede(i.rel, i.key, i.gloss, i.tr)).join('')}</ol></section>`;
  else if (nl && !rec?.e) h += `<section class="leeg-staat"><b>Hier houdt de draad op</b><p>${rec ? 'Wiktionary beschrijft de herkomst van dit woord nog niet.' : 'Dit woord heeft geen eigen pagina in de Nederlandse woordenlijst van Wiktionary.'} Bij de Etymologiebank vind je misschien meer.</p></section>`;
  else if (!nl) h += `<section class="leeg-staat"><b>Verder terug gaat deze draad niet</b><p>In de herkomst van Nederlandse woorden staat geen oudere vorm van dit woord genoemd.</p></section>`;
  if (rec?.e) h += `<section><h2>Etymologie <small>(Engels)</small></h2><p class="ety" lang="en">${esc(rec.e)}</p></section>`;
  if (hom.length) h += `<section><h2>Zelfde spelling, ander woord</h2>${chips(hom.map((x) => [x.key, x.gloss]))}</section>`;
  if (nl && rec) {
    const cog = (rec.k || []).map(([r, k]) => [k, langName(langOf(k)) + (r === 'cog' ? '' : ', ' + REL[r][1])]);
    if (cog.length) h += `<section><h2>Verwant</h2>${chips(cog)}</section>`;
    if (rec.s) h += `<section><h2>Delen een voorouder</h2>${chips(rec.s.map(([i, k]) => [k, 'via ' + wordOf(rec.c[i][1])]))}</section>`;
    if (rec.d) h += `<section><h2>Hiervan gemaakt${rec.dn ? ` <small>(${rec.d.length} van ${rec.dn})</small>` : ''}</h2>${chips(rec.d.map(([, k]) => [k]))}</section>`;
  } else if (rec) {
    if (rec.n) h += `<section><h2>Nederlandse nakomelingen${rec.nn ? ` <small>(${rec.n.length} van ${rec.nn})</small>` : ''}</h2>${chips(rec.n.map(([rel, k]) => [k, REL[rel]?.[1]]))}</section>`;
    const via = (rec.d || []).filter(([, k]) => langOf(k) !== 'nl');
    if (via.length) h += `<section><h2>Tussenstappen</h2>${chips(via.map(([, k]) => [k, langName(langOf(k))]))}</section>`;
    if (rec.k) h += `<section><h2>Verwante Nederlandse woorden</h2>${chips(rec.k.map((k) => [k]))}</section>`;
  }
  const w = wordOf(key), nlDef = nl && rec?.p.some((x) => !x[2]); // betekenis uit de Nederlandstalige Wiktionary
  h += `<section><h2>Meer lezen</h2><div class="rij"><a class="knop licht" target="_blank" rel="noopener" href="${esc(wikiPagina(key))}">Wiktionary</a>${nlDef ? `<a class="knop licht" target="_blank" rel="noopener" href="${esc(nlPagina(w))}">WikiWoordenboek</a>` : ''}${nl ? `<a class="knop licht" target="_blank" rel="noopener" href="https://etymologiebank.nl/trefwoord/${encodeURIComponent(w.toLowerCase())}">Etymologiebank</a>` : ''}<button type="button" class="knop licht" data-doe="deel">Deel dit woord</button></div></section>`;
  h += `<p class="bron">Bron: <a target="_blank" rel="noopener" href="${esc(wikiPagina(key))}">Wiktionary contributors</a>${nlDef ? ` (herkomst) en <a target="_blank" rel="noopener" href="${esc(nlPagina(w))}">WikiWoordenboek</a> (betekenis)` : ''}, via <a target="_blank" rel="noopener" href="https://kaikki.org/dictionary/rawdata.html">Kaikki.org/wiktextract</a>. Licentie: <a target="_blank" rel="noopener license" href="https://creativecommons.org/licenses/by-sa/4.0/deed.nl">CC BY-SA 4.0</a>. Bewerkt voor Woordweb.</p>`;
  const el = $('#inhoud'); el.innerHTML = h; el.scrollTop = 0;
  el.classList.remove('nieuw'); void el.offsetWidth; el.classList.add('nieuw');
}

function thuisPaneel() {
  const recent = store.get('recent', []);
  $('#kop').innerHTML = '<h1>Waar komt jouw woord vandaan?</h1><p class="kort">Zoek een woord of tik er een aan. Elk woord in het web leidt verder.</p>';
  $('#paneel').setAttribute('aria-label', 'Begin');
  $('#inhoud').innerHTML = inst.melding() + `<section class="rij"><button type="button" class="knop" data-doe="verras">Verras me</button></section>`
    + (recent.length ? `<section><h2>Laatst bekeken</h2>${chips(recent.map((k) => [k]))}</section>` : '')
    + `<section><h2>Begin bijvoorbeeld hier</h2>${chips(VOORBEELDEN.slice(0, 12).map((w) => ['nl:' + w]))}</section>`
    + `<p class="bron">Woordgegevens: Wiktionary contributors, via <a target="_blank" rel="noopener" href="https://kaikki.org/dictionary/Dutch/">Kaikki.org/wiktextract</a>, <a target="_blank" rel="noopener license" href="https://creativecommons.org/licenses/by-sa/4.0/deed.nl">CC BY-SA 4.0</a>.</p>`;
  $('#inhoud').scrollTop = 0; paneel.zet('laag'); paneel.meet();
}
inst.bijVerandering(() => { if (current === HOME) thuisPaneel(); if ($('#over').open) over(); });

$('#inhoud').addEventListener('click', (e) => {
  const b = e.target.closest('[data-key],[data-doe]'); if (!b) return;
  if (b.dataset.key) { paneel.zet('laag'); return ga(b.dataset.key); }
  doe(b.dataset.doe, b);
});
async function doe(wat, knop) {
  if (wat === 'installeer') return inst.installeer();
  if (wat === 'opnieuw') return toon(current);
  if (wat === 'verras') { try { await begin; ga(await data.resolve(await data.randomWord())); } catch { toast('Dat lukt nu niet. Ben je offline?'); } return; }
  if (wat === 'alles') { const { rec } = await data.neighbourhood(current, ruimte(current)); const b = knop.closest('section'); const rows = b.querySelector('h2').textContent.startsWith('Hiervan') ? rec.d : b.querySelector('h2').textContent.startsWith('Tussen') ? rec.d.filter(([, k]) => langOf(k) !== 'nl') : b.querySelector('h2').textContent.startsWith('Verwante') ? rec.k.map((k) => ['', k]) : rec.n || (rec.k || []); const h2 = b.querySelector('h2').outerHTML; b.innerHTML = h2 + chips(rows.map((r) => [r[1]]), 999); return; }
  if (wat === 'deel') {
    const url = location.href, title = `${wordOf(current)} in Woordweb`;
    try { if (navigator.share) await navigator.share({ title, url }); else { await navigator.clipboard.writeText(url); toast('Link gekopieerd.'); } } catch (e) { if (e.name !== 'AbortError') toast('Delen lukte niet. Kopieer het adres uit de adresbalk.'); }
  }
}

/* ------------------------------------------------------------------ paneel */

const paneel = {
  el: $('#paneel'), open: false, y: 0, v: 0, doel: 0, raf: 0, hoog: 150,
  meet() {
    if (wide.matches) { document.documentElement.style.setProperty('--peek', '0px'); web.setInset({ top: 66 + ($('#pad').hidden ? 0 : 44), bottom: 10, right: 418, left: 0 }); return; }
    const veilig = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--onder')) || 0;
    this.hoog = Math.min($('#greep').offsetHeight + 14 + veilig, innerHeight * 0.42);
    document.documentElement.style.setProperty('--peek', this.hoog + 'px');
    web.setInset({ top: 110 + ($('#balk').offsetTop - 10), bottom: this.hoog, right: 0, left: 0 });
    this.zet(this.open ? 'open' : 'laag');
  },
  zet(stand) {
    this.open = stand === 'open' || wide.matches && this.open;
    $('#hendel').setAttribute('aria-expanded', this.open); $('#hendel').setAttribute('aria-label', this.open ? 'Paneel inklappen' : 'Paneel uitvouwen');
    if (wide.matches) return;
    $('#inhoud').inert = !this.open;
    this.doel = this.open ? 0 : this.el.offsetHeight - this.hoog;
    if (web.still) { this.y = this.doel; this.v = 0; this.teken(); } else this.start();
  },
  teken() { this.el.style.transform = `translate3d(0,${this.y.toFixed(1)}px,0)`; },
  start() {
    if (this.raf) return;
    let last = performance.now();
    const tik = (t) => {
      const dt = Math.min(0.034, Math.max(0.001, (t - last) / 1000)); last = t;
      if (!this.vast) for (let i = 0; i < 4; i++) { this.v += ((this.doel - this.y) * 260 - this.v * 25) * (dt / 4); this.y += this.v * (dt / 4); }
      this.teken();
      if (!this.vast && Math.abs(this.v) < 4 && Math.abs(this.doel - this.y) < 0.4) { this.y = this.doel; this.v = 0; this.teken(); this.raf = 0; return; }
      this.raf = requestAnimationFrame(tik);
    };
    this.raf = requestAnimationFrame(tik);
  }
};
{
  const g = $('#greep'); let s = null;
  g.addEventListener('pointerdown', (e) => { if (wide.matches || e.button) return; s = { y: e.clientY, van: paneel.y, t: performance.now(), ly: e.clientY, moved: false }; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', (e) => {
    if (!s) return;
    if (!s.moved && Math.abs(e.clientY - s.y) < 6) return;
    s.moved = true; paneel.vast = true; $('#inhoud').inert = false;
    const now = performance.now(), dt = Math.max(1, now - s.t) / 1000;
    s.snel = 0.6 * ((e.clientY - s.ly) / dt) + 0.4 * (s.snel || 0); s.ly = e.clientY; s.t = now;
    const y = s.van + e.clientY - s.y; paneel.y = y < 0 ? y * 0.25 : y; paneel.start();
  });
  const los = () => {
    if (!s) return;
    const m = s; s = null; paneel.vast = false;
    if (!m.moved) return paneel.zet(paneel.open ? 'laag' : 'open');
    paneel.v = m.snel || 0;
    paneel.zet(paneel.y + paneel.v * 0.18 < (paneel.el.offsetHeight - paneel.hoog) / 2 ? 'open' : 'laag');
  };
  g.addEventListener('pointerup', los); g.addEventListener('pointercancel', los);
  $('#hendel').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); paneel.zet(paneel.open ? 'laag' : 'open'); } });
  const schik = () => { $('#inhoud').inert = !wide.matches && !paneel.open; paneel.y = paneel.doel; paneel.meet(); };
  wide.addEventListener('change', schik); addEventListener('resize', schik);
}

/* ------------------------------------------------------------------ zoeken */

{
  const q = $('#q'), ul = $('#treffers'); let rows = [], sel = -1, n = 0;
  const sluit = () => { ul.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); sel = -1; };
  const kies = (r) => { if (!r) return; q.value = ''; $('#wis').hidden = true; sluit(); q.blur(); paneel.zet('laag'); ga(r.key); };
  const mark = (i) => { sel = i; [...ul.children].forEach((li, j) => li.setAttribute('aria-selected', j === i)); const li = ul.children[i]; if (li) { q.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } };
  const teken = (leeg) => {
    const nieuw = ul.hidden;
    ul.innerHTML = rows.length ? rows.map((r, i) => `<li id="t${i}" role="option" aria-selected="false" data-n="${i}"><i class="${r.origin ? '' : 'kaal'}"></i><b>${esc(r.word)}${r.hom ? [...r.hom].map((c) => SUP[c]).join('') : ''}</b><span>${esc(r.note || (r.origin ? '' : 'zonder herkomst'))}</span></li>`).join('') : `<li class="leeg">${leeg}</li>`;
    ul.hidden = false; if (!nieuw) ul.style.animation = 'none'; else ul.style.animation = '';
    q.setAttribute('aria-expanded', 'true'); if (rows.length) mark(0);
  };
  const zoek = async () => {
    const mine = ++n, v = q.value;
    $('#wis').hidden = !v;
    if (!v.trim()) { rows = store.get('recent', []).slice(0, 5).map((k) => ({ key: k, word: wordOf(k), hom: homOf(k), origin: true, note: 'laatst bekeken' })); return rows.length ? teken() : sluit(); }
    try { await begin; const r = await data.search(v, 9); if (mine !== n) return; rows = r; teken('Geen woord gevonden dat zo begint.'); } catch { if (mine === n) { rows = []; teken('De woordenlijst voor deze letter laadt nu niet. Ben je offline?'); } }
  };
  q.addEventListener('input', zoek); q.addEventListener('focus', zoek);
  q.addEventListener('blur', () => setTimeout(sluit, 160));
  q.addEventListener('keydown', async (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (rows.length) mark((sel + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length); }
    else if (e.key === 'Enter') { e.preventDefault(); if (q.value.trim()) await zoek(); kies(rows[Math.max(0, sel)]); }
    else if (e.key === 'Escape') { sluit(); q.blur(); }
  });
  ul.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') e.preventDefault(); });
  ul.addEventListener('click', (e) => { const li = e.target.closest('[data-n]'); if (li) kies(rows[li.dataset.n]); });
  $('#wis').addEventListener('click', () => { q.value = ''; q.focus(); zoek(); });
  addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });
}

/* ------------------------------------------------------------------ legenda, over, toast */

function legenda(aan) { $('#legenda').hidden = !aan; $('#leg-knop').setAttribute('aria-expanded', aan); }
const STEEK = { inh: '<path stroke-width="4" d="M3 7h36"/>', bor: '<path stroke-width="3.4" stroke-dasharray="8 7" d="M3 7h36"/>', der: '<path stroke-width="3.8" stroke-dasharray=".1 7" d="M4 7h36"/>', comp: '<path stroke-width="2.200" d="M3 4.500h36M3 9.500h36"/>'.replace('2.200', '2.2').replaceAll('.500', '.5'), cog: '<path d="M3 7q4.500-7 9 0t9 0 9 0 9 0"/>'.replace('.500', '.5') };
$('#leg-draden').innerHTML = THREADS.map(([k, n, u]) => `<li><svg viewBox="0 0 42 14" aria-hidden="true">${STEEK[k]}</svg><span>${n}<br><small>${u}</small></span></li>`).join('');
$('#leg-kleuren').innerHTML = GROUPS.map(([k, n]) => `<li><i style="background:var(--${k})"></i>${n}</li>`).join('');
$('#leg-knop').addEventListener('click', () => legenda($('#legenda').hidden));
$('#midden').addEventListener('click', () => web.recenter());

function over() {
  const d = $('#over'), t = document.documentElement.dataset.thema || 'systeem', s = meta?.stats, f = (n) => Number(n).toLocaleString('nl-NL');
  d.innerHTML = `<button type="button" class="sluit" aria-label="Sluiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
<h1 id="over-titel">Over Woordweb</h1><p><i>Tekst</i> en <i>textiel</i> komen allebei van het Latijnse <i>texere</i>, weven. Daarom is dit web een weefsel: de steek van de draad toont de relatie, de kleur van het label de taal.</p>
${inst.melding()}
<h2>Weergave</h2><div class="keuze" role="group" aria-label="Weergave">${[['systeem', 'Systeem'], ['licht', 'Licht'], ['donker', 'Donker']].map(([k, n]) => `<button type="button" data-thema="${k}" aria-pressed="${k === t}">${n}</button>`).join('')}</div>
<h2>Bron en licentie</h2><p>Alle woordgegevens zijn van <a target="_blank" rel="noopener" href="https://en.wiktionary.org/wiki/Category:Dutch_lemmas">Wiktionary contributors</a>, via <a target="_blank" rel="noopener" href="https://kaikki.org/dictionary/Dutch/">Kaikki.org/wiktextract</a>, en vallen onder <a target="_blank" rel="noopener license" href="https://creativecommons.org/licenses/by-sa/4.0/deed.nl">CC BY-SA 4.0</a>. Ze zijn hier omgezet naar een web; die bewerking valt onder dezelfde licentie. De herkomst en de toelichting daarbij komen uit de Engelstalige Wiktionary. De betekenissen komen uit de Nederlandstalige, <a target="_blank" rel="noopener" href="https://nl.wiktionary.org/">WikiWoordenboek</a>. Staat een woord daar niet in, dan zie je de Engelse betekenis met het label Engels.</p>
${s ? `<h2>In cijfers</h2><dl class="cijfers"><dt>Nederlandse woorden</dt><dd>${f(s.words)}</dd>${s.dutchGloss ? `<dt>Met Nederlandse betekenis</dt><dd>${f(s.dutchGloss)}</dd>` : ''}<dt>Met herkomst</dt><dd>${f(s.withOrigin)}</dd><dt>Woorden uit andere talen</dt><dd>${f(s.foreign)}</dd><dt>Talen</dt><dd>${f(s.languages)}</dd><dt>Gemiddelde ketendiepte</dt><dd>${f(s.avgDepth)}</dd></dl>` : ''}`;
  if (!d.open) d.showModal();
}
$('#meer').addEventListener('click', over);
$('#over').addEventListener('click', (e) => {
  if (e.target === e.currentTarget || e.target.closest('.sluit')) return e.currentTarget.close();
  const t = e.target.closest('[data-thema]')?.dataset.thema;
  if (t) { try { if (t === 'systeem') { delete document.documentElement.dataset.thema; localStorage.removeItem('woordweb.thema'); } else { document.documentElement.dataset.thema = t; localStorage.setItem('woordweb.thema', t); } } catch { /* opslag dicht */ } kleuren(); e.currentTarget.querySelectorAll('[data-thema]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.thema === t)); }
  if (e.target.closest('[data-doe=installeer]')) inst.installeer();
});
let toastKlok;
function toast(tekst, knop, actie) {
  const t = $('#toast'); clearTimeout(toastKlok);
  t.innerHTML = `<span>${esc(tekst)}</span>` + (knop ? `<button type="button">${esc(knop)}</button>` : ''); t.hidden = false;
  if (knop) t.querySelector('button').onclick = () => { t.hidden = true; actie(); }; else toastKlok = setTimeout(() => { t.hidden = true; }, 3500);
}

/* ------------------------------------------------------------------ service worker */

function serviceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const bied = (w) => toast('Er is een nieuwe versie.', 'Vernieuwen', () => w.postMessage('nu'));
    if (reg.waiting && had) bied(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) bied(w); }); });
    setInterval(() => reg.update().catch(() => {}), 3600e3);
    navigator.serviceWorker.ready.then((r) => r.active?.postMessage('controleer'));
  }).catch(() => {});
  let bezig = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !bezig) { bezig = true; location.reload(); } });
}

/* ------------------------------------------------------------------ start */

let begin = laadMeta();
async function laadMeta() { try { meta = await data.init(); } catch (e) { begin = null; throw e; } }
begin.catch(() => {});
addEventListener('online', () => { if (!meta) { begin = laadMeta(); begin.then(() => toon(current), () => {}); } });

kleuren();
{
  const i = history.state?.i, key = lees();
  if (i !== undefined && stappen[i] === key) plek = i;
  else { plek = 0; stappen = key === HOME ? [HOME] : [HOME, key]; if (key !== HOME) { history.replaceState({ i: 0 }, '', '#/'); history.pushState({ i: 1 }, '', adres(key)); plek = 1; } else history.replaceState({ i: 0 }, ''); bewaar(); }
  paneel.y = paneel.el.offsetHeight - 150; paneel.meet();
  for (const f of ['600 17px Bricolage', '500 11px Bricolage']) document.fonts?.load(f, 'Woordweb').catch(() => {});
  toon(key);
}
if (location.protocol === 'https:' || location.hostname === 'localhost') serviceWorker();
window.__web = web; // handig bij testen
