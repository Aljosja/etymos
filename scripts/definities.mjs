// Nederlandse betekenissen uit de Nederlandstalige Wiktionary (WikiWoordenboek): opschonen en aan het juiste woord hangen.
import { fold } from './etymology.mjs';

// Beschrijvingen van een vorm zijn geen betekenis: "meervoud van ...", "eerste persoon enkelvoud ... van ...".
const VORM = /^(het |de |een )?((onbepaald )?(meervoud(svorm)?|enkelvoud)|verkleinwoord|verkleinvorm|verkleiningsvorm|(eerste|tweede|derde|1e|2e|3e) persoon|gebiedende wijs|aanvoegende wijs|(voltooid|onvoltooid|tegenwoordig) deelwoord|(onvoltooid |voltooid )?(verleden|tegenwoordige) tijd|verbogen vorm|partitief|vergrotende trap|overtreffende trap|genitief|datief|accusatief|bijwoordelijk deel|prepositioneel deel|voorzetseldeel|scheidbaar deel)\b.*\bvan\b|^van de (eerste|tweede|derde) persoon/i;
// Na deze woorden is "[2]" een zinsdeel; zonder dat nummer loopt de zin niet meer.
const KLEIN = /(^|\s)(aan|als|bij|de|dan|deze|die|door|een|en|genoemde|het|in|met|naar|of|om|onder|op|over|per|te|tegen|ten|ter|tot|tussen|uit|van|volgens|voor|waar|waarin|waarmee|waarop|waarvan|zie|zoals|zonder|betekenis|betekenissen)\s*$/i;

/** Eén schone regel, of '' als er geen bruikbare betekenis overblijft. */
export function schoon(gloss, word) {
  let s = (gloss || '').split('\n')[0].trim();
  if (/^#/.test(s)) return '';
  s = s.replace(/\s*\((zie|vgl\.?|vergelijk)\b[^)]*\)/gi, '');
  for (let m; (m = /\s*\(?\[\s*[\dA-Z][\d\s,.;&A-Za-z-]{0,8}\]\)?/.exec(s));) {
    if (KLEIN.test(s.slice(0, m.index)) || !m.index) return '';
    s = s.slice(0, m.index) + s.slice(m.index + m[0].length);
  }
  s = s.replace(/\s*\(\s*(ook|soms|ook soms)?\s*\)/g, '').replace(/~/g, word).replace(/\s(zn|ww|bn|bw)(?=[,;.]|$)/g, "").replace(/^[\s:;,.)\/*#–-]+/, '').replace(/[\s:;,]+$/, '').replace(/([^.])\.$/, '$1').replace(/\s+/g, ' ').trim();
  if (s.length < 2 || !/\p{L}/u.test(s) || /[{}|<>]|\[\[|https?:/.test(s) || VORM.test(s) || s.toLowerCase() === word.toLowerCase()) return '';
  return s;
}

/** Een regel uit de export -> { pos, items: [{ tekst, en }] }; `en` zijn de Engelse vertalingen van die betekenis. */
export function lees(e) {
  const items = [];
  (e.senses || []).forEach((s, i) => {
    if (s.form_of || (s.tags || []).includes('form-of')) return;
    const tekst = schoon(s.glosses?.at(-1), e.word);
    if (!tekst || items.some((x) => x.tekst === tekst)) return;
    items.push({ tekst, en: [], nr: i + 1 });
  });
  // De omschrijving bij een vertaling gaat voor; het nummer telt soms over meerdere lemma's of onderverdelingen heen.
  const genest = (e.senses || []).some((s) => s.glosses?.length > 1);
  for (const t of e.translations || []) {
    if (t.lang_code !== 'en' || !t.word) continue;
    const w = kern(t.sense || ''), punten = items.map((x) => [...kern(x.tekst)].filter((y) => w.has(y)).length), top = Math.max(0, ...punten);
    const nr = genest ? -1 : items.findIndex((x) => String(x.nr) === String(t.sense_index));
    const i = !top || punten[nr] === top ? nr : punten.filter((x) => x === top).length === 1 ? punten.indexOf(top) : -1;
    items[i]?.en.push(t.word);
  }
  // Staat dezelfde vertaling bij meer betekenissen (bank, march), dan zegt ze alleen iets over de eerste.
  const gehad = new Set();
  for (const it of items) { it.en = it.en.filter((w) => !gehad.has(fold(w))); it.en.forEach((w) => gehad.add(fold(w))); }
  return items.length ? { pos: e.pos || '', items } : null;
}

const NAAM = { name: 'noun', abbrev: 'noun', prep_phrase: 'phrase', proverb: 'phrase', det: 'pron', article: 'pron' };
const soort = (p) => NAAM[p] || p;
const ZWAK = new Set('the and for one who with that this from into out off over something someone make made become get take give have used use person thing een het van die dat met voor uit door iets iemand waar wordt worden meer dan'.split(' '));
const kern = (s) => new Set(fold(s).split(/[^a-z]+/).filter((x) => x.length > 2 && !ZWAK.has(x)));

/**
 * Verdeelt de betekenissen van één spelling over de woorden met die spelling.
 * `kandidaten`: [{ key, pos: [[woordsoort, Engelse betekenissen]] }], `regels`: uitkomsten van lees().
 * Bij twijfel geen koppeling: dan houdt het woord zijn Engelse betekenis. Geeft Map(key -> [[woordsoort, betekenissen]]).
 */
export function verdeel(kandidaten, regels) {
  const uit = new Map();
  const zet = (key, pos, tekst) => {
    const l = uit.get(key) || uit.set(key, []).get(key), g = l.find((x) => x[0] === pos) || l[l.push([pos, []]) - 1];
    if (!g[1].includes(tekst)) g[1].push(tekst);
  };
  for (const r of regels) for (const it of r.items) {
    if (kandidaten.length === 1) { zet(kandidaten[0].key, r.pos, it.tekst); continue; }
    const mogelijk = kandidaten.filter((k) => k.pos.some(([p]) => soort(p) === soort(r.pos)));
    if (mogelijk.length === 1) { zet(mogelijk[0].key, r.pos, it.tekst); continue; }
    const score = mogelijk.map((k) => {
      const g = k.pos.filter(([p]) => soort(p) === soort(r.pos)).map(([, x]) => x), en = new Set(it.en.flatMap((x) => [...kern(x)]));
      const kop = new Set(g.flatMap((x) => [...kern(x[0] || '')])), rest = new Set(g.flatMap((x) => x.flatMap((y) => [...kern(y)])));
      return [[...en].reduce((n, x) => n + (kop.has(x) ? 2 : rest.has(x) ? 1 : 0), 0), k]; // de hoofdbetekenis weegt zwaarder
    }).sort((a, b) => b[0] - a[0]);
    if (score.length && score[0][0] > 0 && score[0][0] > score[1][0]) zet(score[0][1].key, r.pos, it.tekst);
  }
  return uit;
}

/** Nederlandse betekenissen vóór; Engelse blijven staan voor woordsoorten die het Nederlands niet heeft (vlag 1). */
export function samen(engels, nederlands, max) {
  const nl = [...(nederlands || [])], uit = [];
  for (const [p, g] of engels) {
    const i = nl.findIndex((x) => x[0] === p), j = i >= 0 ? i : nl.findIndex((x) => soort(x[0]) === soort(p));
    if (j >= 0) uit.push([p, nl.splice(j, 1)[0][1].slice(0, max)]);
    else if (!uit.some((x) => !x[2] && soort(x[0]) === soort(p))) uit.push([p, g.slice(0, max), 1]);
  }
  for (const [p, g] of nl) uit.push([p, g.slice(0, max)]);
  return uit.sort((a, b) => (a[2] || 0) - (b[2] || 0));
}
