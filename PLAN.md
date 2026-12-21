# Plan: Woordweb

## Idee
*Tekst* en *textiel* komen allebei van het Latijnse *texere*, "weven". Woordweb is daarom een weefsel:
woorden zijn geweven labels, relaties zijn draden met elk een eigen steek, en de kleuren zijn oude verfstoffen
(meekrap, wede, wouw). Omhoog in het web is terug in de tijd.

## Keuzes
| Onderwerp | Keuze | Waarom |
|---|---|---|
| Techniek | Gewone HTML/CSS/ES-modules, geen bouwstap | Zelfde aanpak als Ereunate en Ithaka, blijft klein en onderhoudbaar |
| Tekenen | Canvas 2D | Eén tekenlaag voor tientallen labels en draden; geen DOM-layout per frame |
| Beweging | Eigen veerphysics met vaste tijdstap | Alles (knoop, draad, camera, paneel) is een veer en dus altijd te onderbreken |
| Data | Statische JSON in shards, met Node-script zonder dependencies | Lui laden, werkt op GitHub Pages |
| Map | `docs/` is de site | Werkt met GitHub Actions en ook met "Deploy from branch" |
| Installeren | Aanpak van Charitas | Event vroeg opvangen, melding met knop bovenaan het startscherm; plus uitleg voor iOS |

## Stappen
1. `scripts/build-data.mjs`: herkomstketens, homoniemen, omgekeerde index, shards, zoekindex, cijfers. Met unittests.
2. App: canvas-web, physics, gebaren, zoeken, detailpaneel, kruimelpad en URL-hashes.
3. Vormgeving: logo, iconen, licht/donker, legenda, lege staten.
4. PWA: manifest, service worker, installeerknop, offline.
5. Echte data bouwen uit Kaikki.org en committen.
6. Playwright-tests (mobiel, touch, offline), schermafbeeldingen beoordelen, installeerbaarheid.
7. GitHub Pages via Actions, live controleren, README afmaken.
