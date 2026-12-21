// Maakt sample.jsonl: een handgemaakt voorbeeld in het formaat van wiktextract, alleen voor tests.
import fs from 'node:fs';
const T = (name, args, expansion = '') => ({ name, args: Object.fromEntries(Object.entries(args).map(([k, v]) => [k, String(v)])), expansion });
const anc = (n, l, w, exp, g = '') => T(n, { 1: 'nl', 2: l, 3: w, 4: '', 5: g }, exp);
const E = (word, pos, gloss, text = '', tpl = [], extra = {}) => ({ word, lang: 'Dutch', lang_code: 'nl', pos, senses: [{ glosses: [gloss] }], ...(text && { etymology_text: text }), ...(tpl.length && { etymology_templates: tpl }), ...extra });
const cog = (l, w, exp, g) => T('cog', { 1: l, 2: w, ...(g && { 4: g }) }, exp);
const rows = [
  E('huis', 'noun', 'house', 'From Middle Dutch huus, from Old Dutch hūs, from Proto-West Germanic *hūs, from Proto-Germanic *hūsą. Cognate with English house, German Haus.', [anc('inh', 'dum', 'huus', 'Middle Dutch huus'), anc('inh', 'odt', 'hūs', 'Old Dutch hūs'), anc('inh', 'gmw-pro', '*hūs', 'Proto-West Germanic *hūs'), anc('inh', 'gem-pro', '*hūsą', 'Proto-Germanic *hūsą', 'house'), cog('en', 'house', 'English house'), cog('de', 'Haus', 'German Haus')], { derived: [{ word: 'huisraad' }] }),
  E('huisraad', 'noun', 'household effects'),
  E('huizen', 'verb', 'to dwell', 'From Middle Dutch husen, from Old Dutch *hūson, from Proto-Germanic *hūsōną, from *hūsą (“house”).', [anc('inh', 'dum', 'husen', 'Middle Dutch husen'), anc('inh', 'gem-pro', '*hūsōną', 'Proto-Germanic *hūsōną'), anc('der', 'gem-pro', '*hūsą', '*hūsą')]),
  { ...E('huizen', 'noun', ''), senses: [{ glosses: ['plural of huis'], form_of: [{ word: 'huis' }], tags: ['form-of', 'plural'] }] },
  E('kallen', 'verb', 'to talk', 'From Middle Dutch callen, from Old Norse kalla, from Proto-Germanic *kalzōną, from Proto-Indo-European *golH-so-. Cognate with English call.', [anc('inh', 'dum', 'callen', 'Middle Dutch callen'), anc('der', 'non', 'kalla', 'Old Norse kalla'), anc('inh', 'gem-pro', '*kalzōną', 'Proto-Germanic *kalzōną'), anc('der', 'ine-pro', '*golH-so-', 'Proto-Indo-European *golH-so-'), cog('en', 'call', 'English call')]),
  E('meter', 'noun', 'metre (unit)', 'Borrowed from French mètre, from Latin metrum, from Ancient Greek μέτρον (métron, “measure”).', [anc('bor', 'fr', 'mètre', 'French mètre'), anc('der', 'la', 'metrum', 'Latin metrum'), anc('der', 'grc', 'μέτρον', 'Ancient Greek μέτρον (métron, “measure”)', 'measure')], { etymology_number: 1 }),
  E('meter', 'noun', 'gauge, measuring device', 'From meten + -er.', [T('af', { 1: 'nl', 2: 'meten', 3: '-er' }, 'meten + -er')], { etymology_number: 2 }),
  E('meter', 'noun', 'godmother', 'From Middle Dutch metere, from Latin mātrīna.', [anc('inh', 'dum', 'metere', 'Middle Dutch metere'), anc('der', 'la', 'mātrīna', 'Latin mātrīna')], { etymology_number: 3 }),
  E('metrum', 'noun', 'metre (poetry)', 'Borrowed from Latin metrum.', [anc('lbor', 'la', 'metrum', 'Latin metrum')]),
  E('metronoom', 'noun', 'metronome', 'From Ancient Greek μέτρον (métron) + νόμος (nómos).', [T('af', { 1: 'nl', 2: 'grc:μέτρον', 3: 'grc:νόμος' }, 'μέτρον + νόμος')]),
  E('meten', 'verb', 'to measure', 'From Middle Dutch meten.', [anc('inh', 'dum', 'meten', 'Middle Dutch meten')]),
  E('hoogmeter', 'noun', 'altimeter', 'From hoog + meter.', [T('compound', { 1: 'nl', 2: 'hoog', 3: 'meter', t2: 'gauge' }, 'hoog + meter')]),
  E('eerlijkheid', 'noun', 'honesty', 'From eerlijk + -heid.', [T('suffix', { 1: 'nl', 2: 'eerlijk', 3: 'heid' }, 'eerlijk + -heid')]),
  E('koffie', 'noun', 'coffee', 'From Turkish kahve or Arabic قَهْوَة (qahwa).', [anc('bor', 'tr', 'kahve', 'Turkish kahve'), anc('der', 'ar', 'قَهْوَة', 'Arabic قَهْوَة (qahwa)')]),
  E('één', 'num', 'one'), E('kek', 'adj', 'stylish')
];
fs.writeFileSync(new URL('./sample.jsonl', import.meta.url), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
