#!/usr/bin/env node
// Bouwt de statische data van Woordweb uit de wiktextract-exports van Kaikki.org: herkomst uit de Engelstalige
// Wiktionary, betekenissen waar mogelijk uit de Nederlandstalige.
//
//   node scripts/build-data.mjs                 zoekt en downloadt de actuele ruwe export (naar raw/, staat in .gitignore)
//   node scripts/build-data.mjs --in pad.jsonl  gebruikt een lokaal bestand (.jsonl of .jsonl.gz)
//   node scripts/build-data.mjs --nl pad.jsonl  Nederlandstalige export bij --in (anders alleen Engelse betekenissen)
//   node scripts/build-data.mjs --out map       schrijft ergens anders heen dan docs/data
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { lees, verdeel, samen } from './definities.mjs';
import { treeTerms, parseEtymology, depthOf, fold, normKey } from './etymology.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const opt = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : dflt; };
const OUT = path.resolve(opt('out', path.join(ROOT, 'docs/data')));
const PAGE = 'https://kaikki.org/dictionary/rawdata.html';
const NLWIKT = 'https://kaikki.org/dictionary/downloads/nl/nl-extract.jsonl.gz'; // Nederlandstalige Wiktionary, ca. 135 MB
const SHARD_MAX = 180_000;  // tekens per shard met Nederlandse woorden
const BUCKETS = 256;        // shards met voorouders
const CAP = { kids: 60, all: 150, cogs: 60, down: 60, sibs: 8, text: 1400, gloss: 160, glosses: 4 };

/* ------------------------------------------------------------------ bron */

// De losse export per taal (kaikki.org-dictionary-Dutch.jsonl) is door Kaikki.org afgeschreven. We nemen daarom de
// ruwe export van de hele Engelstalige Wiktionary (gz, ca. 3 GB) en bewaren alleen de Nederlandse regels.
async function findSource() {
  const res = await fetch(PAGE);
  if (!res.ok) throw new Error(`${PAGE} gaf status ${res.status}`);
  const links = [...(await res.text()).matchAll(/href="([^"]+\.jsonl\.gz)"/g)].map((m) => new URL(m[1], PAGE).href);
  const pick = links.find((l) => /\/raw-wiktextract-data\.jsonl\.gz$/.test(l));
  if (!pick) throw new Error('Geen ruwe wiktextract-export gevonden; geef een bestand mee met --in');
  return pick;
}

async function download(url, file) {
  const res = await fetch(url, { method: 'HEAD' });
  if (!res.ok) throw new Error(`${url} gaf status ${res.status}`);
  const size = +res.headers.get('content-length'), modified = res.headers.get('last-modified');
  if (!fs.existsSync(file) || fs.statSync(file).size !== size) {
    console.log(`Downloaden: ${url} (${(size / 1e9).toFixed(1)} GB)`);
    await pipeline(Readable.fromWeb((await fetch(url)).body), fs.createWriteStream(file));
    if (fs.statSync(file).size !== size) throw new Error('Download onvolledig; start opnieuw');
  }
  return modified;
}

/** Houdt alleen Nederlandse lemma's over. Werkt op bytes: 25 GB als tekst inlezen zou veel trager zijn. */
async function filterDutch(gz, out) {
  const want = Buffer.from('"lang_code": "nl"'), tmp = out + '.tmp', w = fs.createWriteStream(tmp);
  let rest = Buffer.alloc(0), n = 0;
  const line = (b) => { if (b.includes(want) && JSON.parse(b).lang_code === 'nl') { n++; w.write(b); w.write('\n'); } };
  for await (const chunk of fs.createReadStream(gz, { highWaterMark: 1 << 20 }).pipe(zlib.createGunzip({ chunkSize: 1 << 22 }))) {
    const buf = rest.length ? Buffer.concat([rest, chunk]) : chunk;
    const end = buf.lastIndexOf(10);
    if (end >= 0) {
      // Zoek eerst de treffer en pas dan de regel eromheen.
      for (let at = buf.indexOf(want); at >= 0 && at < end;) {
        const from = buf.lastIndexOf(10, at) + 1, to = buf.indexOf(10, at);
        line(buf.subarray(from, to)); at = buf.indexOf(want, to);
      }
    }
    rest = Buffer.from(buf.subarray(end + 1));
    if (w.writableNeedDrain) await new Promise((r) => w.once('drain', r));
  }
  if (rest.length) line(rest);
  await new Promise((r) => w.end(r));
  fs.renameSync(tmp, out);
  console.log(`${n} Nederlandse regels bewaard`);
}

/** Nederlandse regels uit de Nederlandstalige Wiktionary; alleen opnieuw ophalen als er een nieuwere versie is. */
async function sourceNl() {
  if (opt('in') || opt('nl')) return { file: opt('nl', null), modified: null };
  const dir = path.join(ROOT, 'raw'), out = path.join(dir, 'nlwikt.jsonl'), info = path.join(dir, 'nlwikt.json');
  const known = fs.existsSync(out) && fs.existsSync(info) ? JSON.parse(fs.readFileSync(info, 'utf8')) : null;
  const latest = (await fetch(NLWIKT, { method: 'HEAD' })).headers.get('last-modified');
  if (known?.modified === latest) return { file: out, ...known };
  const gz = path.join(dir, path.basename(NLWIKT)), modified = await download(NLWIKT, gz);
  await filterDutch(gz, out);
  fs.writeFileSync(info, JSON.stringify({ modified }));
  return { file: out, modified };
}

async function source() {
  const given = opt('in');
  if (given) return { file: given, url: null };
  const dir = path.join(ROOT, 'raw'), out = path.join(dir, 'dutch.jsonl'), info = path.join(dir, 'dutch.json');
  fs.mkdirSync(dir, { recursive: true });
  const url = await findSource(), gz = path.join(dir, path.basename(url));
  const known = fs.existsSync(out) && fs.existsSync(info) ? JSON.parse(fs.readFileSync(info, 'utf8')) : null;
  const latest = (await fetch(url, { method: 'HEAD' })).headers.get('last-modified');
  if (known?.modified === latest) return { file: out, ...known };
  const modified = await download(url, gz);
  await filterDutch(gz, out);
  fs.writeFileSync(info, JSON.stringify({ url, modified }));
  return { file: out, url, modified };
}

function lines(file) {
  const raw = fs.createReadStream(file);
  return readline.createInterface({ input: file.endsWith('.gz') ? raw.pipe(zlib.createGunzip()) : raw, crlfDelay: Infinity });
}

/* ------------------------------------------------------------------ inlezen */

const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);
const learnNames = (terms) => { for (const x of terms || []) { if (x.lang && x.lang_name) bump(langNames.get(x.lang) || langNames.set(x.lang, new Map()).get(x.lang), x.lang_name); for (const g of x.children || []) learnNames(g.terms); } };
const bump = (map, k, v = 1) => map.set(k, (map.get(k) || 0) + v);
const top = (map) => { let best = '', n = -1; for (const [k, v] of map) if (v > n) { best = k; n = v; } return best; };

const { file, url, modified } = await source();
const groups = new Map(); // woord -> Map(etymologienummer -> groep)
const forms = new Map();  // verbogen vorm -> grondwoord
const langNames = new Map();
let entriesRead = 0;

for await (const line of lines(file)) {
  if (!line.trim()) continue;
  const e = JSON.parse(line);
  if (e.lang_code !== 'nl' || !e.word) continue;
  entriesRead++;
  const senses = (e.senses || []).filter((s) => s.glosses?.length || s.form_of || s.alt_of);
  const real = senses.filter((s) => !s.form_of && !(s.tags || []).includes('form-of'));
  if (!real.length) {
    const base = senses.find((s) => s.form_of)?.form_of?.[0]?.word;
    if (base && base !== e.word && !forms.has(e.word)) forms.set(e.word, base);
    continue;
  }
  const byNum = groups.get(e.word) || groups.set(e.word, new Map()).get(e.word);
  const num = e.etymology_number || 0;
  const g = byNum.get(num) || byNum.set(num, { word: e.word, num, pos: [], text: '', templates: [], derived: new Set(), alt: '' }).get(num);
  const glosses = [];
  for (const s of real) {
    const gl = (s.glosses || []).at(-1);
    if (gl && !glosses.includes(gl)) glosses.push(cut(gl, CAP.gloss));
    if (!g.alt && s.alt_of?.[0]?.word) g.alt = s.alt_of[0].word;
  }
  const same = g.pos.find((p) => p[0] === e.pos);
  if (same) same[1].push(...glosses.filter((x) => !same[1].includes(x)));
  else g.pos.push([e.pos || '', glosses]);
  const ety = /^See the etymology of the corresponding lemma/.test(e.etymology_text || '') ? '' : (e.etymology_text || '').replace(/^Etymology tree\n[\s\S]*?\nDutch [^\n]*\n?/, '').trim();
  if (!g.text && ety) { g.text = ety; g.templates = e.etymology_templates || []; }
  else if (!g.templates.length && e.etymology_templates) g.templates = e.etymology_templates;
  for (const list of [e.derived, ...(e.senses || []).map((s) => s.derived)]) for (const d of list || []) if (d.word) g.derived.add(d.word);
  for (const t of e.etymology_templates || []) if (/^ety(mon)?$/.test(t.name)) learnNames(treeTerms(t.expansion || ''));
  for (const t of e.etymology_templates || []) if (/^cog|^der$|^inh$|^bor$/.test(t.name) && t.expansion) {
    const m = /^((?:[A-Z][\p{L}-]*\s)+)/u.exec(t.expansion);
    const code = /^cog/.test(t.name) ? t.args?.['1'] : t.args?.['2'];
    if (m && code) bump(langNames.get(code) || langNames.set(code, new Map()).get(code), m[1].trim());
  }
}
console.log(`${entriesRead} Nederlandse lemma's gelezen, ${groups.size} spellingen, ${forms.size} verbogen vormen`);

/* ------------------------------------------------------------------ knopen */

/** @type {Map<string, any>} sleutel -> Nederlands woord */
const words = new Map();
const homs = new Map(); // spelling -> sleutels
for (const [word, byNum] of groups) {
  const list = [...byNum.values()].sort((a, b) => a.num - b.num);
  // Eén groep zonder nummer naast genummerde groepen hoort bij de eerste etymologie.
  if (list.length > 1 && list[0].num === 0 && !list[0].text) { list[1].pos.push(...list[0].pos); list[0].derived.forEach((d) => list[1].derived.add(d)); list.shift(); }
  homs.set(word, list.map((g, i) => {
    const key = 'nl:' + word + (list.length > 1 ? '~' + (g.num || i + 1) : '');
    words.set(key, { ...g, key });
    return key;
  }));
}

// Nederlandse betekenissen. De Engelse blijven in `pos` staan: daarmee worden homoniemen en verwijzingen gekoppeld.
const nlBron = await sourceNl();
if (nlBron.file) {
  const regels = new Map();
  for await (const line of lines(nlBron.file)) {
    if (!line.trim()) continue;
    const e = JSON.parse(line);
    if (e.lang_code !== 'nl' || !homs.has(e.word)) continue;
    const r = lees(e);
    if (r) (regels.get(e.word) || regels.set(e.word, []).get(e.word)).push(r);
  }
  for (const [word, rs] of regels) for (const [key, pos] of verdeel(homs.get(word).map((k) => words.get(k)), rs)) words.get(key).nl = pos;
}
for (const w of words.values()) w.toon = samen(w.pos, w.nl?.map(([p, g]) => [p, g.map((x) => cut(x, CAP.gloss))]), CAP.glosses);

const stem = (s) => new Set(fold(s).split(/[^a-z]+/).filter((x) => x.length > 2));
/** Kiest bij een kale spelling de juiste etymologie: eerst via 'derived', dan via betekenis. */
function resolveNl(term, gloss, from) {
  let keys = homs.get(term);
  if (!keys) { const base = forms.get(term); if (base) keys = homs.get(base); }
  if (!keys) return 'nl:' + term; // bestaat niet als eigen lemma; wordt een 'losse' knoop
  if (keys.length === 1) return keys[0];
  const viaDerived = keys.filter((k) => words.get(k).derived.has(from));
  if (viaDerived.length === 1) return viaDerived[0];
  if (gloss) {
    const want = stem(gloss);
    let best = null, score = 0;
    for (const k of keys) {
      const have = stem(words.get(k).pos.map((p) => p[1].join(' ')).join(' '));
      let n = 0; for (const w of want) if (have.has(w)) n++;
      if (n > score) { score = n; best = k; }
    }
    if (best) return best;
  }
  return keys[0];
}

// Schrijfvarianten van buitenlandse woorden samennemen: de meest gebruikte spelling wint.
const spell = new Map();
for (const w of words.values()) {
  const p = parseEtymology({ word: w.word, etymology_text: w.text, etymology_templates: w.templates });
  w.steps = p.steps; w.cogs = p.cogs;
  for (const s of [...p.steps, ...p.cogs]) if (s.lang !== 'nl') bump(spell.get(s.key) || spell.set(s.key, new Map()).get(s.key), s.term);
}
for (const [k, m] of spell) spell.set(k, k.slice(0, k.indexOf(':') + 1) + top(m));

const foreign = new Map(); // sleutel -> knoop
const node = (key) => foreign.get(key) || foreign.set(key, { gloss: new Map(), tr: new Map(), up: new Map(), down: new Map(), all: new Map(), cogs: new Set() }).get(key);
const down = new Map(); // Nederlands woord -> Map(afgeleid woord -> rel)

for (const w of words.values()) {
  for (const s of [...w.steps, ...w.cogs]) s.id = s.lang === 'nl' ? resolveNl(s.term, s.gloss, w.word) : spell.get(s.key);
  w.cogs = w.cogs.filter((c) => c.id !== w.key);
}
for (const w of words.values()) {
  w.steps.forEach((s, i) => {
    const child = s.parent < 0 ? w.key : w.steps[s.parent].id;
    if (s.lang === 'nl') {
      if (s.id === w.key) return;
      if (s.parent < 0) (down.get(s.id) || down.set(s.id, new Map()).get(s.id)).set(w.key, s.rel);
    } else {
      const n = node(s.id);
      if (s.gloss) bump(n.gloss, s.gloss);
      if (s.tr) bump(n.tr, s.tr);
      if (!n.down.has(child)) n.down.set(child, s.rel);
      let j = i; while (w.steps[j].parent >= 0) j = w.steps[j].parent; // hoe kwam het in het Nederlands terecht?
      if (!n.all.has(w.key)) n.all.set(w.key, w.steps[j].rel);
    }
    if (s.parent >= 0 && w.steps[s.parent].lang !== 'nl' && child !== s.id) {
      const up = node(child).up;
      const have = up.get(s.id); if (have) have.n++; else up.set(s.id, { rel: s.rel, n: 1 });
    }
  });
  for (const c of w.cogs) {
    if (c.lang === 'nl') continue;
    const n = node(c.id);
    if (c.gloss) bump(n.gloss, c.gloss);
    if (c.tr) bump(n.tr, c.tr);
    n.cogs.add(w.key);
  }
}

// Afleidingen die alleen in de lijst 'Derived terms' staan: koppel woorden die zelf geen herkomst hebben.
let linked = 0;
for (const w of words.values()) for (const d of w.derived) {
  if (!homs.has(d)) continue;
  for (const k of homs.get(d)) {
    const t = words.get(k);
    if (k === w.key || t.steps.length || t.via || t.alt || down.get(k)?.has(w.key)) continue;
    t.via = w.key; linked++;
    const m = down.get(w.key) || down.set(w.key, new Map()).get(w.key);
    if (!m.has(k)) m.set(k, 'lst');
  }
}

/* ------------------------------------------------------------------ voorouders opschonen */

// Slaat een woord een tussenstap over, dan staat er ook een directe lijn naar verder terug.
// Haal zulke doorsteekjes weg als de oudere vorm al via een andere ouder bereikbaar is.
function reaches(from, goal, seen = new Set()) {
  if (seen.size > 200) return false;
  for (const p of foreign.get(from)?.up.keys() || []) {
    if (p === goal) return true;
    if (!seen.has(p)) { seen.add(p); if (reaches(p, goal, seen)) return true; }
  }
  return false;
}
const drop = [];
for (const [k, n] of foreign) if (n.up.size > 1) for (const p of n.up.keys()) for (const q of n.up.keys()) {
  if (p !== q && reaches(q, p) && !reaches(p, q)) { drop.push([k, p]); break; }
}
for (const [k, p] of drop) { foreign.get(k).up.delete(p); foreign.get(p).down.delete(k); }

const weight = (key) => (down.get(key)?.size || 0) + (words.get(key)?.pos.reduce((n, p) => n + p[1].length, 0) || 0) - (/[A-Z .]/.test(key.slice(3)) ? 3 : 0);
const byWeight = (a, b) => weight(b) - weight(a) || a.length - b.length || (a < b ? -1 : 1);

/* ------------------------------------------------------------------ schrijven */

const hash = (s) => { let h = 2166136261; for (const c of new TextEncoder().encode(s)) h = Math.imul(h ^ c, 16777619) >>> 0; return h; };
const files = new Map();
const put = (name, obj) => files.set(name, typeof obj === 'string' ? obj : JSON.stringify(obj));

const stats = { words: words.size, spellings: homs.size, homographs: [...homs.values()].filter((k) => k.length > 1).length, dutchGloss: 0, withOrigin: 0, withChain: 0, withText: 0, linkedOnly: 0, depthSum: 0, abroad: 0, abroadSum: 0, depthMax: 0, deepest: '', relations: {}, foreign: foreign.size, languages: 0 };

const dutch = new Map(); // gevouwen spelling -> {spelling-sleutel: record}
for (const w of words.values()) {
  const r = { p: w.toon };
  if (w.nl) stats.dutchGloss++;
  if (w.text) { r.e = cut(w.text, CAP.text); stats.withText++; }
  if (w.steps.length) {
    r.c = w.steps.map((s) => { const x = [s.rel, s.id, s.parent, cut(s.gloss, 80), s.tr]; while (!x.at(-1) && x.length > 3) x.pop(); return x; });
    stats.withChain++;
    const d = depthOf(w.steps); stats.depthSum += d; if (w.steps.some((s) => s.lang !== 'nl' && !s.part)) { stats.abroad++; stats.abroadSum += d; } if (d > stats.depthMax) { stats.depthMax = d; stats.deepest = w.word; }
  } else if (w.via) { r.v = w.via; stats.linkedOnly++; }
  if (w.text || w.steps.length) stats.withOrigin++;
  if (w.cogs.length) r.k = w.cogs.map((c) => { const x = [c.rel, c.id, cut(c.gloss, 80), c.tr]; while (!x.at(-1) && x.length > 2) x.pop(); return x; });
  for (const s of [...w.steps, ...w.cogs]) stats.relations[s.rel] = (stats.relations[s.rel] || 0) + 1;
  const ds = down.get(w.key);
  if (ds) { r.d = [...ds].sort((a, b) => byWeight(a[0], b[0])).slice(0, CAP.down).map(([k, rel]) => [rel, k]); if (ds.size > CAP.down) r.dn = ds.size; }
  // Verwante Nederlandse woorden via de dichtstbijzijnde gedeelde voorouder.
  const sibs = [], seen = new Set([w.key, ...w.steps.map((s) => s.id), ...(ds?.keys() || [])]);
  w.steps.forEach((s, i) => {
    if (s.lang === 'nl' || s.part || /^\*?-|-$/.test(s.term) || sibs.length >= CAP.sibs) return;
    for (const k of [...foreign.get(s.id).all.keys()].filter((k) => !seen.has(k) && !/^nl:\P{Ll}/u.test(k)).sort(byWeight).slice(0, 4)) if (sibs.length < CAP.sibs) { seen.add(k); sibs.push([i, k]); }
  });
  if (sibs.length) r.s = sibs;
  if (w.alt && w.alt !== w.word) r.a = homs.has(w.alt) ? homs.get(w.alt)[0] : 'nl:' + w.alt;
  const f = fold(w.word).replace(/[^a-z]/g, '_') || '_';
  (dutch.get(f) || dutch.set(f, {}).get(f))[w.key.slice(3)] = r;
}
stats.languages = new Set([...foreign.keys()].map((k) => k.slice(0, k.indexOf(':')))).size;
stats.avgDepth = +(stats.depthSum / Math.max(1, stats.withChain)).toFixed(2);
stats.avgDepthAbroad = +(stats.abroadSum / Math.max(1, stats.abroad)).toFixed(2);
delete stats.depthSum; delete stats.abroadSum;

// Shards op beginletters: een te grote shard wordt per volgende letter opgedeeld.
const prefixes = [];
(function split(keys, len) {
  const by = new Map();
  for (const k of keys) { const p = k.slice(0, len); (by.get(p) || by.set(p, []).get(p)).push(k); }
  for (const [p, ks] of by) {
    const size = ks.reduce((n, k) => n + JSON.stringify(dutch.get(k)).length, 0);
    const longer = ks.filter((k) => k.length > len);
    if (size > SHARD_MAX && longer.length > 1 && len < 9) {
      split(longer, len + 1);
      const own = ks.filter((k) => k.length <= len);
      if (own.length) emit(p, own);
    } else emit(p, ks);
  }
})([...dutch.keys()].sort(), 1);
function emit(p, ks) { prefixes.push(p); put(`w/nl-${p}.json`, Object.assign({}, ...ks.map((k) => dutch.get(k)))); }

const buckets = Array.from({ length: BUCKETS }, () => ({}));
for (const [key, n] of foreign) {
  const r = {};
  const g = top(n.gloss), tr = top(n.tr);
  if (g) r.g = cut(g, CAP.gloss);
  if (tr) r.t = tr;
  if (n.up.size) r.u = [...n.up].sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([k, v]) => [v.rel, k]);
  if (n.down.size) r.d = [...n.down].sort((a, b) => ((foreign.get(b[0])?.all.size || 0) + weight(b[0])) - ((foreign.get(a[0])?.all.size || 0) + weight(a[0]))).slice(0, CAP.kids).map(([k, rel]) => [rel, k]);
  if (n.all.size) { r.n = [...n.all].sort((a, b) => byWeight(a[0], b[0])).slice(0, CAP.all).map(([k, rel]) => [rel, k]); if (n.all.size > CAP.all) r.nn = n.all.size; }
  if (n.cogs.size) r.k = [...n.cogs].sort(byWeight).slice(0, CAP.cogs);
  buckets[hash(key) % BUCKETS][key] = r;
}
buckets.forEach((b, i) => put(`a/${i.toString(16).padStart(2, '0')}.json`, b));

// Zoekindex per eerste letter. Regel: woord | gewicht 0-9 (hoofdletter X = zonder herkomst) | homoniemen
const search = new Map();
const addSearch = (word, row) => { const c = /[a-z]/.exec(fold(word)[0] || '')?.[0] || '_'; (search.get(c) || search.set(c, []).get(c)).push(row); };
for (const [word, keys] of homs) {
  const w = Math.min(9, Math.max(0, Math.round(Math.log2(1 + Math.max(...keys.map(weight), 0)) * 1.4)));
  const has = keys.some((k) => words.get(k).steps.length || words.get(k).text) ? 1 : 0;
  const row = [word, w * 2 + has];
  if (keys.length > 1) row.push(keys.map((k) => [k.slice(k.indexOf('~') + 1), cut(words.get(k).toon[0]?.[1][0] || '', 48)]));
  addSearch(word, row);
}
let formRows = 0;
for (const [f, base] of forms) if (!homs.has(f) && homs.has(base)) { addSearch(f, [f, base]); formRows++; }
stats.forms = formRows;
for (const [c, rows] of search) put(`s/${c}.json`, '[' + rows.sort((a, b) => (fold(a[0]) < fold(b[0]) ? -1 : 1)).map((r) => JSON.stringify(r)).join(',') + ']');

const names = {};
for (const [code, m] of langNames) names[code] = top(m);
const digest = crypto.createHash('sha256');
for (const k of [...files.keys()].sort()) digest.update(k).update(files.get(k));
const version = digest.digest('hex').slice(0, 10);
put('meta.json', { version, source: url || 'lokaal bestand', modified: modified || null, modifiedNl: nlBron.modified || null, buckets: BUCKETS, prefixes: prefixes.sort(), letters: [...search.keys()].sort().join(''), langs: names, stats });

fs.rmSync(OUT, { recursive: true, force: true });
let total = 0, biggest = ['', 0];
for (const [name, body] of files) {
  const p = path.join(OUT, name);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, body);
  const n = Buffer.byteLength(body); total += n; if (n > biggest[1]) biggest = [name, n];
}
if (biggest[1] > 5e6) throw new Error(`${biggest[0]} is groter dan 5 MB`);
console.log(JSON.stringify(stats, null, 1));
console.log(`${files.size} bestanden, ${(total / 1e6).toFixed(1)} MB, grootste ${biggest[0]} (${(biggest[1] / 1e3).toFixed(0)} kB), afgeleid via lijst: ${linked}, versie ${version}`);

// Werk de cijfers in de README bij (alleen bij een echte build naar docs/data).
if (OUT === path.join(ROOT, 'docs/data') && url) {
  const f = (n) => Number(n).toLocaleString('nl-NL'), readme = path.join(ROOT, 'README.md');
  const pct = (n) => `${f(n)} (${((n / stats.words) * 100).toFixed(0)}%)`;
  const table = [['Nederlandse woorden', f(stats.words)], ['waarvan spellingen met meer dan één herkomst', f(stats.homographs)], ['met Nederlandse betekenis (de rest Engels)', pct(stats.dutchGloss)], ['met herkomst (tekst of keten)', pct(stats.withOrigin)], ['met klikbare herkomstketen', pct(stats.withChain)], ['gemiddelde ketendiepte', f(stats.avgDepth)], ['waarvan woorden die op een oudere of andere taal teruggaan', `${f(stats.abroad)}, gemiddelde diepte ${f(stats.avgDepthAbroad)}`], ['diepste keten', `${stats.depthMax} (${stats.deepest})`], ['woorden uit andere talen', f(stats.foreign)], ['talen', f(stats.languages)], ['omvang', `${files.size} bestanden, ${f((total / 1e6).toFixed(1))} MB, grootste ${f(Math.round(biggest[1] / 1e3))} kB`]];
  const block = `<!-- cijfers -->\n| | |\n|---|---|\n${table.map((r) => `| ${r[0]} | ${r[1]} |`).join('\n')}\n\nBronbestanden: \`${url}\`${modified ? `, versie van ${modified}` : ''}, en \`${NLWIKT}\`${nlBron.modified ? `, versie van ${nlBron.modified}` : ''}.\n<!-- /cijfers -->`;
  fs.writeFileSync(readme, fs.readFileSync(readme, 'utf8').replace(/<!-- cijfers -->[\s\S]*<!-- \/cijfers -->/, () => block));
}
