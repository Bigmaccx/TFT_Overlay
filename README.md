# TFT Overlay

Schlankes Overlay nur für Teamfight Tactics (Windows, portable EXE).

## Features
- Transparentes, immer-oben Overlay (Ein-/Ausblenden mit **F2**)
- Anzeige von Comps, Champions, Items und Traits
- Live-Erkennung des Spiels über die lokale Riot Live Client Data API (`https://127.0.0.1:2999`)
- Daten von Community Dragon (immer aktuelles Set), automatisch per Workflow aktualisiert

## Download (empfohlen)
1. Das neueste Release unter [Releases](https://github.com/Bigmaccx/TFT_Overlay/releases) öffnen.
2. Die portable EXE herunterladen und starten. Es ist keine Installation nötig.

Für Entwickler gibt es als Fallback unter **Actions** -> **Build portable EXE** -> **Run workflow** ein Build-Artifact (`TFT-Overlay-portable`).

## Version
Die aktuelle Version steht im Release-Tag (z. B. `v0.1.0`). Sie wird aus der `package.json` übernommen.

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

## Datenschutz
- Es werden nur öffentliche Spieldaten und die lokale Riot Live Client Data API verwendet.
- Es werden keine Gegnerdaten erhoben.
- Es werden keine Spielaktionen automatisiert.

## Lizenz
MIT, siehe [LICENSE](LICENSE).
