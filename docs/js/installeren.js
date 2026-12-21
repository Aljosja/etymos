// Eigen knop "Installeer als app", zelfde aanpak als in Charitas: het bericht van Chrome vroeg opvangen en
// de knop op het startscherm tonen. Chrome stuurt het alleen als de app installeerbaar is en nog niet geïnstalleerd.
// iOS kent dat bericht niet; daar tonen we de stappen voor "Zet op beginscherm".
let bericht = null;
const luisteraars = new Set();
const meld = () => luisteraars.forEach((l) => l());

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); bericht = e; meld(); });
addEventListener('appinstalled', () => { bericht = null; meld(); });

export const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 'knop' (Chrome, Edge, Android), 'ios' (uitleg) of null. */
export const manier = () => (isApp() ? null : bericht ? 'knop' : isIOS() ? 'ios' : null);
export const bijVerandering = (l) => luisteraars.add(l);
export async function installeer() {
  const b = bericht;
  if (!b) return;
  bericht = null; meld(); // een bericht werkt maar één keer; na een nee stuurt Chrome later vanzelf een nieuw
  await b.prompt();
  await b.userChoice;
}
const DEEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.500M8 7l4-3.500L16 7M7 11H5.500v9h13v-9H17"/></svg>'.replaceAll('.500', '.5');
export function melding() {
  const m = manier();
  if (!m) return '';
  return `<div class="melding" id="installatie"><b>Zet Woordweb op je beginscherm</b>` + (m === 'knop'
    ? `<p>Dan open je het als app, ook zonder internet.</p><button type="button" class="knop" data-doe="installeer">Installeer als app</button>`
    : `<p>Dan open je het als app, ook zonder internet.</p><ol><li>Tik op Deel ${DEEL} in de balk van je browser.</li><li>Kies <strong>Zet op beginscherm</strong>.</li><li>Tik op <strong>Voeg toe</strong>.</li></ol>`) + '</div>';
}
