# TFT Overlay

Mobalytics-ähnliches Overlay nur für Teamfight Tactics (Windows, portable EXE).

## Features
- Transparentes, immer-oben Overlay (Ein-/Ausblenden mit **F2**)
- Empfehlungen für Augments, Items und Comps
- Live-Erkennung des Spiels über die lokale Riot Live Client Data API (`https://127.0.0.1:2999`)
- Daten von Community Dragon (immer aktuelles Set), automatisch geladen

## EXE bauen (empfohlen)
1. Reiter **Actions** öffnen -> **Build portable EXE** -> **Run workflow**
2. Nach ca. 5 Min. unten unter **Artifacts** die `TFT-Overlay-portable` herunterladen

## Lokal bauen
```bash
npm install
npm run dist
```
Die EXE liegt danach in `release/`.

## Entwicklung
```bash
npm install
npm run dev
```

## Hinweis
TFT im **Fenstermodus ohne Rand (Borderless)** starten, damit das Overlay sichtbar ist.
Die Augment-Bewertungen in `src/data/augments.json` sind Beispielwerte und können durch eine echte Datenquelle (z.B. MetaTFT/Tactics.tools) ersetzt werden.
