import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { schoon, lees, verdeel, samen } from '../scripts/definities.mjs';
import { parseEtymology, cleanTerm, normKey, fold } from '../scripts/etymology.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const rows = fs.readFileSync(here + '/fixtures/sample.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const get = (w, n) => parseEtymology(rows.find((r) => r.word === w && (!n || r.etymology_number === n)));
const flat = (p) => p.steps.map((s) => `${s.rel} ${s.lang}:${s.term} ${s.parent}`);

test('keten loopt stap voor stap terug', () => {
  assert.deepEqual(flat(get('huis')), ['inh dum:huus -1', 'inh odt:hūs 0', 'inh gmw-pro:*hūs 1', 'inh gem-pro:*hūsą 2']);
  assert.deepEqual(get('huis').cogs.map((c) => c.lang), ['en', 'de']);
});
test('transliteratie en betekenis', () => {
  const s = get('meter', 1).steps.at(-1);
  assert.equal(s.tr, 'métron'); assert.equal(s.gloss, 'measure');
});
test('samenstelling, achtervoegsel en taalprefix', () => {
  assert.deepEqual(flat(get('hoogmeter')), ['comp nl:hoog -1', 'comp nl:meter -1']);
  assert.deepEqual(flat(get('eerlijkheid')), ['aff nl:eerlijk -1', 'aff nl:-heid -1']);
  assert.deepEqual(get('metronoom').steps.map((s) => s.lang), ['grc', 'grc']);
});
test('"of" maakt broers, geen ouder en kind', () => assert.deepEqual(get('koffie').steps.map((s) => s.parent), [-1, -1]));
test('opschonen', () => {
  assert.deepEqual(cleanTerm("[[huis|'''huus''']]<t:house>").term, 'huus');
  assert.equal(normKey('la', 'vīnum'), normKey('la', 'vinum'));
  assert.equal(fold('Één'), 'een');
});
test('stamboom in ety, invloed en losse betekenis', () => {
  const tree = '[x]] from", "terms" : [ { "term" : "dialecte", "lang" : "frm", "children" : [ { "keyword" : "borrowed", "terms" : [ { "term" : "dialectus", "lang" : "la", "children" : [ ] } ] } ] } ] , "a" : 1';
  const p = parseEtymology({ word: 'dialect', etymology_templates: [{ name: 'ety', args: { 1: 'nl', 2: ':bor', 3: 'frm:dialecte' }, expansion: tree }] });
  assert.deepEqual(flat(p), ['bor frm:dialecte -1', 'bor la:dialectus 0']);
  const q = parseEtymology({ word: 'x', etymology_text: 'From Middle Dutch a. Conflated with French b.', etymology_templates: [{ name: 'inh', args: { 1: 'nl', 2: 'dum', 3: 'a<t:p,q>' }, expansion: 'Middle Dutch a' }, { name: 'der', args: { 1: 'nl', 2: 'fr', 3: 'b' }, expansion: 'French b' }] });
  assert.deepEqual(flat(q), ['inh dum:a -1']); assert.equal(q.cogs[0].rel, 'inf');
});
test('volledige build', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ww-'));
  execFileSync('node', [here + '/../scripts/build-data.mjs', '--in', here + '/fixtures/sample.jsonl', '--out', out]);
  const meta = JSON.parse(fs.readFileSync(out + '/meta.json'));
  const all = (d) => Object.assign({}, ...fs.readdirSync(`${out}/${d}`).map((f) => JSON.parse(fs.readFileSync(`${out}/${d}/${f}`))));
  const w = all('w'), a = all('a');
  assert.ok(w['meter~1'] && w['meter~2'] && w['meter~3'], 'homoniemen blijven gescheiden');
  assert.equal(w.hoogmeter.c[1][1], 'nl:meter~2', 'betekenis kiest het juiste homoniem');
  assert.deepEqual(a['la:metrum'].n.map((x) => x[1]).sort(), ['nl:meter~1', 'nl:metrum']);
  assert.deepEqual(a['gem-pro:*hūsą'].u, undefined);
  assert.equal(w.huisraad.v, 'nl:huis');
  assert.ok(w.kek && !w.kek.c, 'woord zonder herkomst blijft bestaan');
  assert.equal(meta.stats.homographs, 1);
  fs.rmSync(out, { recursive: true });
});

test('Nederlandse betekenis opschonen', () => {
  assert.equal(schoon('toilet [1,2], wc', 'plee'), 'toilet, wc');
  assert.equal(schoon('beroep [1]', 'vak'), 'beroep');
  assert.equal(schoon('spuitstuk met kraan, als onderdeel van [1]', 'douche'), '', 'zin loopt niet zonder het nummer');
  assert.equal(schoon(': verkruimelen', 'kruimen'), 'verkruimelen');
  assert.equal(schoon('~ met: iets dragend rondlopen', 'zeulen'), 'zeulen met: iets dragend rondlopen');
  assert.equal(schoon('meervoud van het zelfstandig naamwoord kus', 'kussen'), '');
  assert.equal(schoon('#:▸ citaat', 'x'), '');
});
test('Nederlandse betekenis bij het juiste homoniem', () => {
  const meter = lees({ word: 'meter', pos: 'noun', senses: [{ glosses: ['de SI-basiseenheid van lengte'] }, { glosses: ['iemand die metingen verricht'] }, { glosses: ['een doopmoeder'] }],
    translations: [{ lang_code: 'en', word: 'metre', sense_index: 1 }, { lang_code: 'en', word: 'measurer', sense_index: 2 }] });
  const k = [{ key: 'a', pos: [['noun', ['measurer (person who measures something)']]] }, { key: 'b', pos: [['noun', ['meter, metre (unit of distance)']]] }, { key: 'c', pos: [['noun', ['godmother']]] }];
  assert.deepEqual([...verdeel(k, [meter])], [['b', [['noun', ['de SI-basiseenheid van lengte']]]], ['a', [['noun', ['iemand die metingen verricht']]]]]);
  assert.equal(lees({ word: 'huis', pos: 'verb', senses: [{ glosses: ['gebiedende wijs van huizen'], tags: ['form-of'] }] }), null);
});
test('Engels blijft alleen waar Nederlands ontbreekt', () => {
  assert.deepEqual(samen([['adj', ['awake']], ['adv', ['awakely']]], [['adj', ['niet in slaap']]], 4), [['adj', ['niet in slaap']], ['adv', ['awakely'], 1]]);
  assert.deepEqual(samen([['noun', ['window']]], undefined, 4), [['noun', ['window'], 1]]);
});
test('omschrijving bij een vertaling gaat voor het nummer', () => {
  const pier = lees({ word: 'pier', pos: 'noun', senses: [{ glosses: ['een in zee uitstekende brug'] }, { glosses: ['overdekte loopbrug op een luchthaven'] }],
    translations: [{ lang_code: 'en', word: 'earthworm', sense: 'een regenworm', sense_index: 1 }, { lang_code: 'en', word: 'pier', sense: 'een in zee uitstekende brug', sense_index: 2 }, { lang_code: 'en', word: 'pier', sense: 'overdekte loopbrug op luchthaven', sense_index: 3 }] });
  assert.ok(pier.items[0].en.includes('pier')); assert.deepEqual(pier.items[1].en, []);
});
