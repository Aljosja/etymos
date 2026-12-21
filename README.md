# Woordweb

Verken waar Nederlandse woorden vandaan komen, als een klikbaar web. Kies een woord, tik op een voorouder of een
familielid, en het web vouwt zich vanaf daar verder uit. Hoger in het web is ouder.

De kleur van een label toont de taal of periode, de steek van de draad de relatie: overgeërfd, ontleend, afgeleid,
samengesteld of verwant.

Installeren: open de site in Chrome of Edge en kies **Installeer als app** op het startscherm van de app. Op een
iPhone: **Deel**, dan **Zet op beginscherm**. Bekeken woorden werken daarna ook zonder internet.

## Data

De woordgegevens komen uit de Engelstalige Wiktionary, via de Dutch-export van
[Kaikki.org](https://kaikki.org/dictionary/Dutch/) (wiktextract). Betekenissen en toelichtingen zijn daarom Engels.

<!-- cijfers -->
_Cijfers volgen zodra de data gebouwd is met `npm run data`._
<!-- /cijfers -->

Opnieuw bouwen (Node 22 of hoger, geen dependencies):

```sh
npm run data                          # zoekt en downloadt de actuele JSONL naar raw/ en vult docs/data
npm run data -- --in pad/naar.jsonl   # of met een lokaal bestand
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
