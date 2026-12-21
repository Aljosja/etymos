// Laadt de datashards lui en bouwt per woord de directe omgeving van het web.
import { setExtraNames } from './langs.js';

export const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ĳ/g, 'ij').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ø/g, 'o');
export const langOf = (key) => key.slice(0, key.indexOf(':'));
export const wordOf = (key) => (langOf(key) === 'nl' ? key.slice(3).replace(/~\d+$/, '') : key.slice(key.indexOf(':') + 1));
export const homOf = (key) => (langOf(key) === 'nl' ? /~(\d+)$/.exec(key)?.[1] || '' : '');

let meta, prefixes;
const cache = new Map();

export async function init() {
  const res = await fetch('data/meta.json');
  if (!res.ok) throw new Error('meta');
  meta = await res.json();
  prefixes = new Set(meta.prefixes);
  setExtraNames(meta.langs);
  return meta;
}
function load(path) {
  if (!cache.has(path)) {
    const p = fetch(`data/${path}?v=${meta.version}`).then((r) => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); });
    cache.set(path, p);
    p.catch(() => cache.delete(path)); // later opnieuw proberen
  }
  return cache.get(path);
}
const hash = (s) => { let h = 2166136261; for (const c of new TextEncoder().encode(s)) h = Math.imul(h ^ c, 16777619) >>> 0; return h; };

function shardOf(key) {
  if (langOf(key) !== 'nl') return `a/${(hash(key) % meta.buckets).toString(16).padStart(2, '0')}.json`;
  const f = fold(wordOf(key)).replace(/[^a-z]/g, '_') || '_';
  for (let n = f.length; n > 0; n--) if (prefixes.has(f.slice(0, n))) return `w/nl-${f.slice(0, n)}.json`;
  return null;
}
/** Record van een woord, of null als het woord niet in de data staat. Gooit alleen bij een netwerkfout. */
export async function record(key) {
  const s = shardOf(key);
  if (!s) return null;
  const shard = await load(s);
  const id = langOf(key) === 'nl' ? key.slice(3) : key;
  if (Object.hasOwn(shard, id)) return shard[id];
  return null;
}
/** Kale spelling uit een link ("meter") naar het eerste homoniem ("meter~1"). */
export async function resolve(key) {
  if (langOf(key) !== 'nl' || homOf(key)) return key;
  if (await record(key)) return key;
  const shard = shardOf(key) && await load(shardOf(key));
  const first = shard && Object.keys(shard).filter((k) => k.startsWith(key.slice(3) + '~')).sort()[0];
  return first ? 'nl:' + first : key;
}
export async function homonyms(key) {
  if (!homOf(key)) return [];
  const w = wordOf(key), shard = await load(shardOf(key));
  return Object.keys(shard).filter((k) => k.replace(/~\d+$/, '') === w && k !== key.slice(3)).map((k) => ({ key: 'nl:' + k, gloss: shard[k].p[0]?.[1][0] || '' }));
}

/* ---------------------------------------------------------------- zoeken */

const rowsFolded = new Map();
export async function search(q, max = 8) {
  const f = fold(q.trim());
  if (!f) return [];
  const letter = /[a-z]/.test(f[0]) ? f[0] : '_';
  if (!meta.letters.includes(letter)) return [];
  const rows = await load(`s/${letter}.json`);
  if (!rowsFolded.has(letter)) rowsFolded.set(letter, rows.map((r) => fold(r[0])));
  const folded = rowsFolded.get(letter);
  let lo = 0, hi = rows.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (folded[m] < f) lo = m + 1; else hi = m; }
  const hits = [];
  for (let i = lo; i < rows.length && folded[i].startsWith(f); i++) {
    const r = rows[i], form = typeof r[1] === 'string', exact = folded[i] === f;
    if (form && !exact) continue;
    const score = (exact ? 1000 : 0) + (r[0] === q.trim() ? 50 : 0) + (form ? -20 : r[1] * 2) - (folded[i].length - f.length) * 2.5 - (/^[A-Z]/.test(r[0]) ? 6 : 0);
    hits.push([score, r]);
  }
  hits.sort((a, b) => b[0] - a[0]);
  const out = [];
  for (const [, r] of hits) {
    if (typeof r[1] === 'string') out.push({ key: 'nl:' + r[1], word: r[0], note: `vorm van ${r[1]}`, origin: true });
    else if (r[2]) for (const [n, g] of r[2]) out.push({ key: `nl:${r[0]}~${n}`, word: r[0], hom: n, note: g, origin: !!(r[1] & 1) });
    else out.push({ key: 'nl:' + r[0], word: r[0], origin: !!(r[1] & 1) });
    if (out.length >= max) break;
  }
  return out.slice(0, max);
}
export async function randomWord() {
  const l = meta.letters.replace('_', ''), rows = await load(`s/${l[Math.floor(Math.random() * l.length)]}.json`);
  const good = rows.filter((r) => typeof r[1] === 'number' && r[1] & 1 && r[1] >= 7 && /^[a-z]{3,11}$/.test(r[0]));
  const r = good[Math.floor(Math.random() * good.length)];
  return r ? 'nl:' + r[0] + (r[2] ? '~' + r[2][0][0] : '') : 'nl:woord';
}

/* ---------------------------------------------------------------- omgeving */

/**
 * Het web rond een woord. Elk item: { key, rel, zone, from, gloss, tr }.
 * zone: up = ouder (hoger), side = verwant, sib = verwant via voorouder, down = jonger.
 */
export async function neighbourhood(key, caps) {
  const rec = await record(key);
  const items = [], seen = new Set([key]), more = [];
  const add = (it) => { if (seen.has(it.key)) return false; seen.add(it.key); items.push(it); return true; };
  const list = (rows, zone, cap, map) => {
    const fresh = rows.map(map).filter((x) => !seen.has(x.key));
    const n = fresh.length === cap + 1 ? cap + 1 : cap; // geen "+1"-knoop
    fresh.slice(0, n).forEach((x) => add({ zone, ...x }));
    if (fresh.length > n) more.push({ zone, from: fresh[0].from, count: fresh.length - n });
  };
  if (!rec) return { rec: null, items, more };

  if (langOf(key) === 'nl') {
    const steps = rec.c || [];
    steps.forEach(([rel, k, parent, gloss, tr]) => add({ key: k, rel, zone: 'up', from: parent < 0 ? key : steps[parent][1], gloss, tr }));
    if (rec.v) add({ key: rec.v, rel: 'lst', zone: 'up', from: key });
    if (rec.a) add({ key: rec.a, rel: 'alt', zone: 'up', from: key });
    list(rec.s || [], 'sib', caps.sib, ([i, k]) => ({ key: k, rel: 'sib', from: steps[i][1] }));
    list(rec.k || [], 'side', caps.side, ([rel, k, gloss, tr]) => ({ key: k, rel, from: key, gloss, tr }));
    list(rec.d || [], 'down', caps.down, ([rel, k]) => ({ key: k, rel, from: key }));
  } else {
    let level = [[key, rec]];
    for (let depth = 0; depth < 6 && level.length; depth++) { // volg de lijn verder terug
      const next = [];
      for (const [k, r] of level) for (const [rel, up] of (r?.u || []).slice(0, depth ? 2 : 4)) if (add({ key: up, rel, zone: 'up', from: k })) next.push(up);
      level = await Promise.all(next.map(async (k) => [k, await record(k).catch(() => null)]));
      for (const [k, r] of level) { const it = items.find((x) => x.key === k); it.gloss = r?.g; it.tr = r?.t; }
    }
    // Eerst directe kinderen, daarna Nederlandse woorden die er via een tussenstap van afstammen.
    const direct = rec.d || [], isNl = ([, k]) => langOf(k) === 'nl';
    const kids = [...direct.filter(isNl).slice(0, 5), ...direct.filter((r) => !isNl(r)).slice(0, 4), ...(rec.n || []), ...direct];
    list([...new Map(kids.map((r) => [r[1], r])).values()], 'down', caps.down + 3, ([rel, k]) => ({ key: k, rel, from: key }));
    list(rec.k || [], 'side', caps.side, (k) => ({ key: k, rel: 'cog', from: key }));
  }
  return { rec, items, more };
}
