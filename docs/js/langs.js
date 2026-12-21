// Talen: Nederlandse namen en indeling in zeven verfkleuren.
const N = {
  nl: 'Nederlands', dum: 'Middelnederlands', odt: 'Oudnederlands', frk: 'Frankisch', af: 'Afrikaans', li: 'Limburgs', vls: 'West-Vlaams', zea: 'Zeeuws', nds: 'Nedersaksisch', brc: 'Berbice-Nederlands', skw: 'Skepi-Nederlands', gos: 'Gronings', drt: 'Drents', twd: 'Twents', act: 'Achterhoeks', sdz: 'Sallands', vel: 'Veluws', stl: 'Stellingwerfs',
  en: 'Engels', enm: 'Middelengels', ang: 'Oudengels', sco: 'Schots', de: 'Duits', gmh: 'Middelhoogduits', goh: 'Oudhoogduits', gml: 'Middelnederduits', osx: 'Oudsaksisch', lb: 'Luxemburgs', fy: 'Fries', ofs: 'Oudfries', stq: 'Saterfries', frr: 'Noord-Fries', yi: 'Jiddisch', got: 'Gotisch', non: 'Oudnoords', is: 'IJslands', fo: 'Faeröers', da: 'Deens', sv: 'Zweeds', nb: 'Noors', nn: 'Nynorsk', gsw: 'Zwitserduits', bar: 'Beiers', pdt: 'Plautdietsch', ksh: 'Keuls', gmq: 'Noord-Germaans', gmw: 'West-Germaans', gem: 'Germaans', osv: 'Oudzweeds', 'gmq-osw': 'Oudzweeds', 'gmq-oda': 'Ouddeens', 'gmw-cfr': 'Middelfrankisch', 'gmw-rfr': 'Rijnfrankisch', pfl: 'Paltsisch', cim: 'Cimbrisch', vmf: 'Oost-Frankisch', lng: 'Langobardisch', xvn: 'Vandaals', 'gem-pro': 'Oergermaans', 'gmw-pro': 'Oer-West-Germaans', 'gmq-pro': 'Oernoords', nrn: 'Norn', scn: 'Siciliaans',
  la: 'Latijn', 'itc-ola': 'Oudlatijn', fr: 'Frans', frm: 'Middelfrans', fro: 'Oudfrans', it: 'Italiaans', es: 'Spaans', pt: 'Portugees', ca: 'Catalaans', oc: 'Occitaans', pro: 'Oudprovençaals', ro: 'Roemeens', gl: 'Galicisch', osp: 'Oudspaans', 'roa-opt': 'Oudportugees', roa: 'Romaans', wa: 'Waals', pcd: 'Picardisch', nrf: 'Normandisch', frp: 'Francoprovençaals', vec: 'Venetiaans', lmo: 'Lombardisch', pms: 'Piëmontees', lij: 'Ligurisch', nap: 'Napolitaans', sc: 'Sardijns', fur: 'Friulisch', rm: 'Reto-Romaans', rup: 'Aroemeens', ast: 'Asturisch', pap: 'Papiaments', 'itc-pro': 'Oeritalisch', mxi: 'Mozarabisch',
  grc: 'Oudgrieks', el: 'Grieks', 'gkm': 'Byzantijns Grieks', 'grk-pro': 'Oergrieks', 'grc-boi': 'Boeotisch',
  'ine-pro': 'Indo-Europees', ine: 'Indo-Europees', 'ine-bsl-pro': 'Oerbalto-Slavisch',
  'sla-pro': 'Oerslavisch', ru: 'Russisch', pl: 'Pools', cs: 'Tsjechisch', sk: 'Slowaaks', uk: 'Oekraïens', be: 'Wit-Russisch', bg: 'Bulgaars', sh: 'Servo-Kroatisch', sl: 'Sloveens', mk: 'Macedonisch', cu: 'Oudkerkslavisch', orv: 'Oudrussisch', hsb: 'Oppersorbisch', dsb: 'Nedersorbisch', lt: 'Litouws', lv: 'Lets', prg: 'Oud-Pruisisch', 'zlw-ocs': 'Oudtsjechisch', 'zlw-opl': 'Oudpools',
  'cel-pro': 'Oerkeltisch', 'cel-gau': 'Gallisch', ga: 'Iers', sga: 'Oudiers', mga: 'Middeliers', gd: 'Schots-Gaelisch', cy: 'Welsh', owl: 'Oudwelsh', wlm: 'Middelwelsh', kw: 'Cornisch', br: 'Bretons', gv: 'Manx', 'cel-bry-pro': 'Oerbrits', 'xtg': 'Gallisch',
  sa: 'Sanskriet', hi: 'Hindi', ur: 'Urdu', bn: 'Bengaals', mr: 'Marathi', pi: 'Pali', pa: 'Punjabi', gu: 'Gujarati', rom: 'Romani', si: 'Singalees', 'inc-pro': 'Oerindo-Arisch', 'iir-pro': 'Oerindo-Iraans', 'ira-pro': 'Oeriraans', fa: 'Perzisch', 'fa-cls': 'Klassiek Perzisch', pal: 'Middelperzisch', peo: 'Oudperzisch', ae: 'Avestisch', ku: 'Koerdisch', kmr: 'Koerdisch', ps: 'Pasjtoe', os: 'Ossetisch', hy: 'Armeens', xcl: 'Oudarmeens', sq: 'Albanees', hit: 'Hettitisch', xto: 'Tochaars A', txb: 'Tochaars B', ett: 'Etruskisch',
  ar: 'Arabisch', he: 'Hebreeuws', hbo: 'Bijbels Hebreeuws', arc: 'Aramees', syc: 'Syrisch', akk: 'Akkadisch', phn: 'Fenicisch', am: 'Amhaars', 'sem-pro': 'Oersemitisch', sux: 'Sumerisch', egy: 'Egyptisch', cop: 'Koptisch', arz: 'Egyptisch-Arabisch', ary: 'Marokkaans-Arabisch', ber: 'Berbers', mt: 'Maltees',
  tr: 'Turks', ota: 'Ottomaans', tt: 'Tataars', kk: 'Kazachs', mn: 'Mongools', trk: 'Turks (familie)', 'trk-pro': 'Oerturks', otk: 'Oudturks', xqa: 'Karachanidisch', az: 'Azerbeidzjaans', uz: 'Oezbeeks', hu: 'Hongaars', fi: 'Fins', et: 'Estisch', se: 'Noord-Samisch', eu: 'Baskisch', ka: 'Georgisch',
  id: 'Indonesisch', ms: 'Maleis', jv: 'Javaans', kaw: 'Oudjavaans', su: 'Soendanees', min: 'Minangkabaus', ban: 'Balinees', ace: 'Atjehs', bew: 'Betawi', tl: 'Tagalog', mi: 'Maori', haw: 'Hawaïaans', ty: 'Tahitiaans', to: 'Tongaans', sm: 'Samoaans', mg: 'Malagassisch', abs: 'Ambonees Maleis',
  srn: 'Sranantongo', gn: 'Guaraní', tpn: 'Tupinambá', tnq: 'Taíno', nah: 'Nahuatl', nci: 'Klassiek Nahuatl', qu: 'Quechua', arw: 'Arowaks', car: 'Karaïbisch', srm: 'Saramaccaans', djk: 'Aukaans', jam: 'Jamaicaans', ht: 'Haïtiaans', ik: 'Inupiak', iu: 'Inuktitut', kl: 'Groenlands', alg: 'Algonkisch',
  ja: 'Japans', zh: 'Chinees', cmn: 'Mandarijn', yue: 'Kantonees', nan: 'Min Nan', 'nan-hbl': 'Hokkien', ltc: 'Middelchinees', och: 'Oudchinees', ko: 'Koreaans', vi: 'Vietnamees', th: 'Thai', km: 'Khmer', lo: 'Laotiaans', my: 'Birmaans', bo: 'Tibetaans', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', 'dra-pro': 'Oerdravidisch',
  sw: 'Swahili', zu: 'Zoeloe', xh: 'Xhosa', st: 'Zuid-Sotho', tn: 'Tswana', kg: 'Kongo', naq: 'Khoekhoe', yo: 'Yoruba', ig: 'Igbo', tw: 'Twi', wo: 'Wolof', ln: 'Lingala',
  'roa-oit': 'Oud-Italiaans', tpw: 'Oudtupi', rif: 'Tarifit', xaa: 'Andalusisch-Arabisch', hns: 'Sarnami', 'pra-sau': 'Prakrit', 'alg-pro': 'Oeralgonkisch', 'poz-pro': 'Oermaleis-Polynesisch', 'map-pro': 'Oeraustronesisch', 'bnt-pro': 'Oerbantoe', 'poz-mly-pro': 'Oermaleis', pdc: 'Pennsylvania-Duits', hrx: 'Hunsrik', hak: 'Hakka', yol: 'Yola', ee: 'Ewe', 'gmq-gut': 'Gotlands', jvn: 'Surinaams-Javaans', mh: 'Marshallees', lad: 'Ladino', olt: 'Oudlitouws', 'gmw-jdt': 'Jersey-Nederlands', 'gme-cgo': 'Krimgotisch', 'itc-ala': 'Archaïsch Latijn', 'tup-gua-pro': 'Oertupi-Guaraní',
  mul: 'internationaal', und: 'onbekende taal', eo: 'Esperanto', vo: 'Volapük', qfa: 'substraat', 'qfa-sub': 'substraattaal', 'qsb-grc': 'Voorgrieks', 'qfa-sub-grc': 'Voorgrieks', 'art': 'kunsttaal'
};
const set = (s) => new Set(s.split(' '));
const OUDNL = set('dum odt frk');
const GEM = set('af li vls zea nds brc skw gos drt twd act sdz vel stl en enm ang sco de gmh goh gml osx lb fy ofs stq frr yi got non is fo da sv nb nn no gsw bar pdt ksh gmq gmw gem osv pdc hrx yol ovd wym mhn swg pfl cim vmf lng xvn nrn jam');
const ROM = set('la itc-ola fr frm fro it es pt ca oc pro ro gl osp roa-opt roa wa pcd nrf frp vec lmo pms lij nap sc fur rm rup ast itc-pro mxi scn');
let extra = {};
export const setExtraNames = (x) => { extra = x || {}; };
export const langName = (l) => N[l] || extra[l] || l;

/** Verfgroepen: kleur zegt taal of periode. */
export const GROUPS = [
  ['nl', 'Nederlands'], ['oud', 'Middel- en Oudnederlands'], ['gem', 'Germaanse talen'], ['rom', 'Latijn en Romaans'],
  ['grc', 'Grieks'], ['ine', 'Indo-Europees (oertaal)'], ['ov', 'Andere talen']
];
export function groupOf(l) {
  if (l === 'nl') return 'nl';
  if (OUDNL.has(l)) return 'oud';
  if (GEM.has(l) || l.startsWith('gem') || l.startsWith('gmw') || l.startsWith('gmq')) return 'gem';
  if (ROM.has(l) || l.startsWith('roa') || l.startsWith('itc')) return 'rom';
  if (l === 'grc' || l === 'el' || l === 'gkm' || l.startsWith('grk') || l.startsWith('grc')) return 'grc';
  if (l === 'ine-pro' || l === 'ine') return 'ine';
  return 'ov';
}

/** Relatietypes: [draadsoort, naam] */
export const REL = {
  inh: ['inh', 'overgeërfd'], bor: ['bor', 'ontleend'], lbor: ['bor', 'geleerde ontlening'], cal: ['bor', 'leenvertaling'], sl: ['bor', 'leenbetekenis'],
  der: ['der', 'afgeleid van'], root: ['der', 'wortel'], aff: ['der', 'afleiding met voor- of achtervoegsel'], back: ['der', 'terugvorming'], clip: ['der', 'verkorting'], lst: ['der', 'afleiding of samenstelling'], alt: ['der', 'andere spelling'],
  comp: ['comp', 'samenstelling'], blend: ['comp', 'samentrekking'], cog: ['cog', 'verwant'], dbl: ['cog', 'doublet'], inf: ['cog', 'beïnvloed door'], sib: ['cog', 'zelfde voorouder']
};
export const THREADS = [['inh', 'Overgeërfd', 'van moeder op dochter'], ['bor', 'Ontleend', 'uit een andere taal'], ['der', 'Afgeleid', 'gevormd uit of teruggaand op'], ['comp', 'Samenstelling', 'woord plus woord'], ['cog', 'Verwant', 'familie, geen voorouder']];
export const POS = { noun: 'zelfstandig naamwoord', verb: 'werkwoord', adj: 'bijvoeglijk naamwoord', adv: 'bijwoord', name: 'eigennaam', prep: 'voorzetsel', pron: 'voornaamwoord', conj: 'voegwoord', num: 'telwoord', intj: 'tussenwerpsel', det: 'bepaler', article: 'lidwoord', prefix: 'voorvoegsel', suffix: 'achtervoegsel', particle: 'partikel', phrase: 'uitdrukking', proverb: 'spreekwoord', prep_phrase: 'voorzetselgroep', contraction: 'samentrekking', interfix: 'tussenvoegsel', symbol: 'symbool', character: 'letter', abbrev: 'afkorting', postp: 'achterzetsel', circumfix: 'omvoegsel', affix: 'affix' };
