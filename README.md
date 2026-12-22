# Woordweb

Verken waar Nederlandse woorden vandaan komen, als een klikbaar web. Kies een woord, tik op een voorouder of een
familielid, en het web vouwt zich vanaf daar verder uit. Hoger in het web is ouder.

De kleur van een label toont de taal of periode, de steek van de draad de relatie: overgeërfd, ontleend, afgeleid,
samengesteld of verwant.

Installeren: open de site in Chrome of Edge en kies **Installeer als app** op het startscherm van de app. Op een
iPhone: **Deel**, dan **Zet op beginscherm**. Bekeken woorden werken daarna ook zonder internet.

## Data

De woordgegevens komen uit de Engelstalige Wiktionary, via de ruwe wiktextract-export
van [Kaikki.org](https://kaikki.org/dictionary/rawdata.html). Het losse bestand voor Dutch is daar afgeschreven, dus het
script haalt de Nederlandse woorden uit de complete export. De toelichting bij de herkomst is daarom Engels.

De betekenissen komen waar mogelijk uit de Nederlandstalige Wiktionary (WikiWoordenboek), ook via Kaikki.org. Heeft een
woord daar geen betekenis, dan blijft de Engelse staan, met een label. Bij gelijke spelling (`meter~1`, `meter~2`)
koppelt `scripts/definities.mjs` op woordsoort en Engelse vertaling; bij twijfel blijft het Engels.

<!-- cijfers -->
| | |
|---|---|
| Nederlandse woorden | 72.080 |
| waarvan spellingen met meer dan één herkomst | 1.510 |
| met Nederlandse betekenis (de rest Engels) | 43.886 (61%) |
| met herkomst (tekst of keten) | 59.616 (83%) |
| met klikbare herkomstketen | 50.398 (70%) |
| gemiddelde ketendiepte | 1,3 |
| waarvan woorden die op een oudere of andere taal teruggaan | 21.070, gemiddelde diepte 1,71 |
| diepste keten | 10 (check) |
| woorden uit andere talen | 41.029 |
| talen | 308 |
| omvang | 1391 bestanden, 24,5 MB, grootste 281 kB |

Bronbestanden: `https://kaikki.org/dictionary/raw-wiktextract-data.jsonl.gz`, versie van Fri, 30 Oct 2026 20:48:24 GMT, en `https://kaikki.org/dictionary/downloads/nl/nl-extract.jsonl.gz`, versie van Fri, 30 Oct 2026 20:49:09 GMT.
<!-- /cijfers -->

Opnieuw bouwen (Node 22 of hoger, geen dependencies):

```sh
npm run data                          # downloadt de actuele export (ca. 3 GB) en vult docs/data
npm run data -- --in pad/naar.jsonl   # of met een lokaal bestand (--nl voor de Nederlandstalige export)
npm run stamp                         # nieuwe versie voor de service worker
```

| Bestand | Inhoud |
|---|---|
| `docs/data/w/nl-*.json` | Nederlandse woorden per beginletters: betekenis, etymologietekst, keten, verwanten |
| `docs/data/a/*.json` | Woorden uit andere talen, met hun nakomelingen (de omgekeerde index) |
| `docs/data/s/*.json` | Zoekindex per letter |
| `docs/data/meta.json` | Versie, shardindeling, taalnamen en cijfers |

Woorden met dezelfde spelling maar een andere herkomst (`etymology_number`) zijn aparte knopen: `meter~1`, `meter~2`.

## Ontwikkelen

Gewone HTML, CSS en JavaScript in `docs/`, zonder bouwstap.

```sh
npm run serve    # http://localhost:8080/etymos/
npm test         # tests van het datascript
npm run e2e      # Playwright, mobiel met touch; schermafbeeldingen in test-output/
npm run icons    # PNG-iconen uit icon.svg
```

Een push naar `main` test en publiceert via GitHub Actions.

## Licentie

De data in `docs/data` valt onder [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.nl):
Wiktionary contributors, via Kaikki.org/wiktextract; bewerkt voor Woordweb.
Lettertypen: Bricolage Grotesque en Gentium Plus, SIL Open Font License (zie `docs/fonts`).
