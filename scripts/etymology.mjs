// Zet de `etymology_templates` van wiktextract om naar een herkomstboom.
// Eén stap in de boom: { rel, lang, term, gloss, tr, parent }, waarbij parent -1 het woord zelf is.

/** Sjabloonnaam -> relatietype. Afkortingen en voluit geschreven namen komen allebei voor in Wiktionary. */
const REL = {
  inh: 'inh', inherited: 'inh', 'inh+': 'inh', 'inh-lite': 'inh',
  der: 'der', derived: 'der', 'der+': 'der', 'der-lite': 'der', uder: 'der',
  bor: 'bor', borrowed: 'bor', 'bor+': 'bor', 'bor-lite': 'bor',
  lbor: 'lbor', 'learned borrowing': 'lbor', slbor: 'lbor', 'semi-learned borrowing': 'lbor',
  obor: 'bor', 'orthographic borrowing': 'bor', ubor: 'bor', 'unadapted borrowing': 'bor', abor: 'bor', 'adapted borrowing': 'bor',
  cal: 'cal', calque: 'cal', clq: 'cal', pcal: 'cal', pclq: 'cal', 'partial calque': 'cal',
  sl: 'sl', 'semantic loan': 'sl', psm: 'bor', 'phono-semantic matching': 'bor',
  translit: 'bor', transliteration: 'bor'
};
const COG = { cog: 'cog', cognate: 'cog', 'cog-lite': 'cog', dbt: 'dbl', doublet: 'dbl', piecewise_doublet: 'dbl' };
const PARTS = {
  af: 'af', affix: 'af', surf: 'af', 'surface analysis': 'af', com: 'comp', compound: 'comp', 'com+': 'comp',
  pre: 'pre', prefix: 'pre', suf: 'suf', suffix: 'suf', con: 'con', confix: 'con', circumfix: 'con',
  univ: 'comp', univerbation: 'comp', blend: 'blend', blend_of: 'blend', 'nl-suffix': 'suf'
};
const SINGLE = {
  bf: 'back', 'back-formation': 'back', 'back-form': 'back', clipping: 'clip', clip: 'clip',
  abbrev: 'clip', abbreviation: 'clip', ellipsis: 'clip', deverbal: 'back', denominal: 'back', deadjectival: 'back'
};
const MENTION = new Set(['m', 'mention', 'l', 'link', 'm+', 'langname-mention']);

/** Varianten die alleen in etymologieën bestaan, vallen onder hun hoofdtaal (zelfde woord, zelfde knoop). */
const LANG_ALIAS = {
  'la-lat': 'la', 'la-med': 'la', 'la-new': 'la', 'la-vul': 'la', 'la-cla': 'la', 'la-ecc': 'la', 'la-ren': 'la', 'la-con': 'la', 'la-old': 'itc-ola', 'la-eme': 'la',
  'LL.': 'la', 'ML.': 'la', 'NL.': 'la', 'VL.': 'la', 'CL.': 'la', 'EL.': 'la', 'RL.': 'la',
  'grc-koi': 'grc', 'grc-att': 'grc', 'grc-ion': 'grc', 'grc-dor': 'grc', 'grc-aeo': 'grc', 'grc-epc': 'grc', gkm: 'grc',
  'fro-nor': 'fro', 'fro-pic': 'fro', 'roa-ono': 'fro', xno: 'fro', 'fra-nor': 'fr', frc: 'fr', 'fr-CA': 'fr', 'fr-BE': 'fr',
  'en-US': 'en', 'en-GB': 'en', 'en-NNN': 'en', 'nl-BE': 'nl', 'nl-NL': 'nl', 'de-AT': 'de', 'de-CH': 'de',
  'nds-nl': 'nds', 'nds-de': 'nds', 'gmw-msc': 'sco', 'odt-w': 'odt', 'ine-pro-x': 'ine-pro', no: 'nb', 'mul-tax': 'mul', 'oc-pro': 'pro', 'es-MX': 'es', 'fa-ira': 'fa', 'ms-cla': 'ms', 'frk-pro': 'frk'
};
export const canonLang = (l) => LANG_ALIAS[l] || l;

/** Haalt wiki-opmaak en inline-toevoegingen (<t:...>, <id:...>) uit een argument. */
export function cleanTerm(raw) {
  let s = String(raw ?? '');
  const mod = {};
  s = s.replace(/<(t|tr|id|alt|lit|q|qq|g|pos|ts|sc|l|ll|a|aa|ref|cap|nocap)(?::([^<>]*))?>/g, (_, k, v) => ((mod[k] = v || ''), ''));
  s = s.replace(/<[^>]*>/g, '').replace(/[<>]/g, '');
  s = s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').replace(/&nbsp;/g, ' ');
  s = s.replace(/#.*$/, '').split('//')[0].replace(/^[:^]/, '').trim();
  return { term: s === '-' ? '' : s, mod };
}

/** Splitst "a,b" maar niet binnen <...> of bij een komma met spatie. */
export function splitTerms(raw) {
  const out = ['']; let depth = 0; const s = String(raw ?? '');
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '<') depth++; else if (s[i] === '>') depth--;
    if (s[i] === ',' && depth <= 0 && s[i + 1] !== ' ') out.push(''); else out[out.length - 1] += s[i];
  }
  return out;
}

/** De sjablonen ety/etymon geven soms een complete stamboom als JSON mee in hun expansie. */
export function treeTerms(expansion) {
  const at = expansion.indexOf('"terms" : [');
  if (at < 0) return null;
  const from = expansion.indexOf('[', at); let depth = 0, str = false;
  for (let i = from; i < expansion.length; i++) {
    const c = expansion[i];
    if (str) { if (c === '\\') i++; else if (c === '"') str = false; }
    else if (c === '"') str = true; else if (c === '[' || c === '{') depth++;
    else if ((c === ']' || c === '}') && --depth === 0) { try { return JSON.parse(expansion.slice(from, i + 1)); } catch { return null; } }
  }
  return null;
}
const TREE_REL = { inherited: 'inh', borrowed: 'bor', 'learned borrowing': 'lbor', 'learned borrowed': 'lbor', calque: 'cal', 'semantic loan': 'sl' };

const MARKS = /[\u0304\u0306]/g; // lengtetekens
const CIRC = /[\u0304\u0306\u0302\u0301]/g;
const OLD_GERMANIC = new Set(['dum', 'odt', 'gmh', 'goh', 'osx', 'gml', 'ang', 'enm', 'ofs', 'frk']);
/** Sleutel waarop schrijfvarianten (vīnum / vinum) samenvallen. */
export function normKey(lang, term) {
  let t = term.normalize('NFD');
  if (lang === 'la' || lang === 'grc' || lang === 'itc-ola') t = t.replace(MARKS, '');
  else if (OLD_GERMANIC.has(lang)) t = t.replace(CIRC, '');
  return lang + ':' + t.normalize('NFC');
}

const NON_LATIN = /[\u0370-\u03ff\u1f00-\u1fff\u0400-\u052f\u0530-\u06ff\u0900-\u0dff\u0e00-\u0fff\u10a0-\u10ff\u3040-\u9fff\uac00-\ud7af\u{10300}-\u{1ffff}]/u;
function translitOf(t, term, mod) {
  if (mod.tr && mod.tr !== '-') return mod.tr;
  if (t.args?.tr && t.args.tr !== '-') return cleanTerm(t.args.tr).term;
  if (!NON_LATIN.test(term)) return '';
  const rest = (t.expansion || '').split(term)[1] || '';
  const m = /^\s*\(([^()“”"]+?)(?:,\s*[“"]|,\s*literally|\))/.exec(rest);
  return m ? m[1].trim() : '';
}

const FROMISH = /\b(from|via|through|of|whence|based on|formed (?:from|on)|variant of|diminutive|past participle)\b|[<←]/i;
const INFLUENCE = /\b(influenc|conflat|contaminat|reinforc|merged with|blend(?:ed)? with)/i; // wel familie, geen voorouder
const SIDEWAYS = /\b(senses?\b|in the meaning|displac|replac|alternative(?:ly)?\b|doublet)/i;
const UNRELATED = /\b(unrelated|not related|not from|displac\w*|replac\w*)\b[^.]*$/i;

/** @returns {{steps: object[], cogs: object[]}} */
export function parseEtymology(entry) {
  const text = entry.etymology_text || '';
  const steps = [], cogs = [];
  const selfKey = normKey('nl', entry.word);
  let cursor = 0, tip = -1;

  const add = (rel, lang, raw, gloss, parent, t) => {
    const { term, mod } = cleanTerm(raw);
    lang = canonLang(lang);
    if (!term || !lang || term.length > 60) return -1;
    const word = lang.endsWith('-pro') && !term.startsWith('*') ? '*' + term : term;
    const key = normKey(lang, word);
    if (key === selfKey) return -1;
    const have = steps.findIndex((s) => s.key === key);
    if (have >= 0) return have;
    steps.push({ rel, lang, term: word, key, gloss: cleanTerm(mod.t || gloss).term, tr: translitOf(t, word, mod), parent });
    return steps.length - 1;
  };

  const cogAdd = (rel, code, raw, gloss, t) => {
    const l = canonLang(code);
    for (const one of splitTerms(raw || '')) {
      const { term, mod } = cleanTerm(one);
      if (!term || !l || term.length > 60) continue;
      const word = l.endsWith('-pro') && !term.startsWith('*') ? '*' + term : term, key = normKey(l, word);
      if (key === selfKey || cogs.some((c) => c.key === key)) continue;
      cogs.push({ rel, lang: l, term: word, key, gloss: cleanTerm(mod.t || gloss || '').term, tr: translitOf(t, word, mod), parent: -1 });
    }
  };
  const fromTree = (terms, rel, parent, level) => {
    for (const x of terms.slice(0, 3)) {
      if (!x.term || !x.lang) continue;
      const n = steps.length, i = add(rel, x.lang, x.term, x.gloss || '', parent, { args: {}, expansion: '' });
      if (i < 0) continue;
      if (parent === -1 && tip < 0) tip = i;
      if ((i !== n && steps[i].part) || level > 8 || /-$|^\*?-/.test(x.term)) continue;
      for (const g of (x.children || []).slice(0, 1)) {
        if (!g.terms || /influence/.test(g.keyword || '')) continue;
        if (g.is_group || g.keyword === 'affix') { for (const p of g.terms) if (p.term) { const m = steps.length, k = add(g.terms.some((q) => /-$|^\*?-/.test(q.term || '')) ? 'aff' : 'comp', p.lang, p.term, p.gloss || '', i, { args: {}, expansion: '' }); if (k === m) steps[k].part = true; } }
        else fromTree(g.terms, TREE_REL[g.keyword] || 'der', i, level + 1);
      }
    }
  };

  // De stambomen van ety/etymon komen als laatste: ze vullen de keten uit de gewone sjablonen aan.
  const isTree = (t) => t.name === 'ety' || t.name === 'etymon', all = entry.etymology_templates || [];
  for (const t of [...all.filter((t) => !isTree(t)), ...all.filter(isTree)]) {
    let a = t.args || {};
    if (String(a['1']).startsWith('+')) a = Object.fromEntries(Object.entries(a).filter(([k]) => k !== '1').map(([k, v]) => [/^\d+$/.test(k) ? String(k - 1) : k, v])); // {{surf|+af|nl|...}}
    const exp = t.expansion || '';
    let conn = '';
    const at = exp ? text.indexOf(exp, cursor) : -1;
    if (at >= 0) { conn = text.slice(cursor, at); cursor = at + exp.length; }

    if (REL[t.name]) {
      const rel = REL[t.name];
      const raw = a['3'] && a['3'] !== '-' ? a['3'] : a['4'];
      if (!raw) continue;
      const gloss = a['5'] || a.t || a.gloss || '';
      const lang = canonLang(String(a['2'] || '').split(',')[0]);
      if (UNRELATED.test(conn)) continue;
      if (INFLUENCE.test(conn)) { cogAdd('inf', lang, raw, gloss, t); continue; }
      const prev = steps[tip];
      let parent = tip;
      if (prev) {
        const listed = !FROMISH.test(conn) && (prev.lang === lang || /^\s*(or|and|\/|~)\b/i.test(conn.replace(/^[\s,;(]+/, '')));
        if (listed) parent = prev.parent;
        else if (SIDEWAYS.test(conn)) parent = -1;
      }
      let first = -1;
      for (const one of splitTerms(raw)) {
        const i = add(rel, lang, one, gloss, parent, t);
        if (first < 0) first = i;
      }
      if (first >= 0 && first !== parent) tip = first;
    } else if (COG[t.name]) {
      const rel = COG[t.name];
      for (const lang of String(a['1'] || '').split(',')) {
        const terms = rel === 'dbl' ? Object.keys(a).filter((k) => /^\d+$/.test(k) && +k > 1).map((k) => a[k]) : [a['2'] || a['3']];
        for (const raw of terms) cogAdd(rel, lang, raw, a['4'] || a.t, t);
      }
    } else if (PARTS[t.name]) {
      const kind = PARTS[t.name];
      const lang = canonLang(a['1'] || 'nl');
      let host = -1;
      if (lang !== 'nl') {
        for (let i = steps.length - 1; i >= 0; i--) if (steps[i].lang === lang && !steps[i].part) { host = i; break; }
        if (host < 0 && steps.length) continue;
      }
      const nums = Object.keys(a).filter((k) => /^\d+$/.test(k) && +k > 1).sort((x, y) => x - y);
      const parts = nums.map((k) => ({ raw: a[k], gloss: a['t' + (k - 1)] || a['gloss' + (k - 1)] || '', lang: a['lang' + (k - 1)] || lang, alt: a['alt' + (k - 1)] }))
        .map((p) => {
          const m = /^([a-z]{2,3}(?:-[a-z]{3})?):(?=\S)/.exec(String(p.raw || '')); // "la:terminus"
          return m ? { ...p, lang: m[1], raw: p.raw.slice(m[0].length) } : p;
        }).filter((p) => cleanTerm(p.raw).term);
      if (!parts.length) continue;
      const last = parts.length - 1;
      parts.forEach((p, i) => { // bij prefix/suffix/confix hoort het streepje, ook als de bron het weglaat
        const s = String(p.raw);
        if (kind === 'pre' && i < last && !/-(<|$)/.test(s)) p.raw = s.replace(/(<|$)/, '-$1');
        if (kind === 'suf' && i > 0 && !s.startsWith('-')) p.raw = '-' + s;
        if (kind === 'con' && i === 0 && !/-(<|$)/.test(s)) p.raw = s.replace(/(<|$)/, '-$1');
        if (kind === 'con' && i === last && i > 0 && !s.startsWith('-')) p.raw = '-' + s;
      });
      const isAffix = (p) => { const x = cleanTerm(p.raw).term.replace(/^\*/, ''); return x.startsWith('-') || x.endsWith('-'); };
      const rel = kind === 'blend' ? 'blend' : parts.some(isAffix) ? 'aff' : 'comp';
      for (const p of parts) { const n = steps.length; const i = add(rel, p.lang, p.raw, p.gloss, host, t); if (i === n) steps[i].part = true; }
    } else if (SINGLE[t.name]) {
      add(SINGLE[t.name], a['1'] || 'nl', a['2'], a['4'] || a.t, -1, t);
    } else if (t.name === 'root' || t.name === 'PIE root') {
      const lang = t.name === 'root' ? a['2'] : 'ine-pro';
      const raw = t.name === 'root' ? a['3'] : a['2'];
      if (raw && steps.length) { // de wortel zelf wordt vaak niet in de tekst genoemd
        let end = -1; // hang de wortel aan het oudste punt van de hoofdketen
        steps.forEach((s, i) => { if (!s.part) end = i; });
        if (end >= 0) add('root', lang, raw, '', end, t);
      }
    } else if (t.name === 'etymon' || t.name === 'ety') {
      const head = String(a['2'] || '').slice(1).replace(/<.*$/, ''), tree = REL[head] && treeTerms(exp);
      if (tree?.[0]?.term) {
        // De expansie is soms vooraan afgekapt. Begint de boom dieper, gebruik hem dan alleen als de tekst dat woord noemt.
        const { lang: tl, term: tt } = tree[0], arg = String(a['3'] || ''), cut = arg.indexOf(':');
        const top = normKey(canonLang(arg.slice(0, cut)), cleanTerm(arg.slice(cut + 1)).term) === normKey(canonLang(tl), tt);
        if (top) { fromTree(tree, REL[head], -1, 0); continue; }
        if (text.includes(tt)) { const i = add(REL[head], arg.slice(0, cut), arg.slice(cut + 1), '', -1, { args: {}, expansion: '' }); fromTree(tree, 'der', i, 0); continue; }
      }
      let rel = 'der', group = [];
      const flush = () => {
        if (!group.length) return;
        if (rel === 'inf') { for (const g of group) cogAdd('inf', g.lang, g.raw, '', t); group = []; return; }
        const isParts = group.length > 1 || rel === 'af';
        group.forEach((g) => { const n = steps.length; const i = add(isParts ? (group.some((x) => /^\*?-|-$/.test(cleanTerm(x.raw).term)) ? 'aff' : 'comp') : rel, g.lang, g.raw, '', -1, t); if (!isParts && i >= 0) {
          tip = i; // <ety:inh<odt:x<ety:...>>> zet de volgende stappen genest in hetzelfde argument
          for (const m of String(g.raw).matchAll(/<ety:([a-z]+)<([a-z-]+):([^<>]+)/g)) { const j = add(REL[m[1]] || 'der', m[2], m[3], '', tip, t); if (j >= 0) tip = j; }
        } else if (i === n) steps[i].part = true; });
        group = [];
      };
      for (const k of Object.keys(a).filter((x) => /^\d+$/.test(x) && +x > 1).sort((x, y) => x - y)) {
        const v = String(a[k]);
        if (v.startsWith(':')) { flush(); const c = v.slice(1).replace(/<.*$/, ''); rel = REL[c] || (PARTS[c] || c === 'afeq' ? 'af' : c === 'influence' ? 'inf' : SINGLE[c] || 'der'); continue; }
        const m = /^([a-z]{2,3}(?:-[a-z]{3})*):(.+)$/.exec(v);
        if (/^[a-z-]+>/.test(v)) continue;
        group.push(m ? { lang: m[1], raw: m[2] } : { lang: 'nl', raw: v });
      }
      flush();
    } else if (MENTION.has(t.name)) {
      const lang = canonLang(a['1']);
      const gloss = a['4'] || a.t || '';
      if (lang === 'nl') {
        if (!steps.length && /\b(from|of)\s+(?:the\s+)?(?:\w+\s+){0,2}$/i.test(conn) && !/\b(instead|because|sense|meaning|spelling|influence) of\s/i.test(conn)) add('der', lang, a['2'] || a['3'], gloss, -1, t);
      } else if (/\bfrom\s+(?:[A-Z][\w-]*\s+){0,3}$/.test(conn)) {
        const i = add('der', lang, a['2'] || a['3'], gloss, tip, t);
        if (i >= 0) tip = i;
      }
    }
  }
  const inTree = new Set(steps.map((s) => s.key));
  return { steps, cogs: cogs.filter((c) => !inTree.has(c.key)) };
}

export function depthOf(steps) {
  let max = 0;
  steps.forEach((s) => { let d = 1, p = s.parent; while (p >= 0 && d < 50) { d++; p = steps[p].parent; } if (d > max) max = d; });
  return max;
}

/** Kleine letters, zonder accenten: basis voor zoeken en voor de shardnamen. Ook gebruikt door de app. */
export const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ĳ/g, 'ij').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ø/g, 'o');
