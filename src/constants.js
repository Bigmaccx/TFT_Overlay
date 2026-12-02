// Zentrale Konstanten des Overlays.
// Werte sind 1:1 aus src/App.jsx übernommen (reines Auslagern, keine Verhaltensänderung).

// ---------------------------------------------------------------------------
// Aufbau von src/data/comps.json (dokumentiert, nicht verändert)
// ---------------------------------------------------------------------------
// {
//   set:       number        // Set-Nummer, z. B. 18
//   patch:     string | null // Patch-Version; kann null sein (dann zeigt die App nichts an)
//   updatedAt: string        // ISO-Zeitstempel des letzten Datenlaufs
//   matches:   number        // Anzahl ausgewerteter Matches
//   comps: [
//     {
//       name?:         string   // optional; sonst wird der Name aus den Traits gebildet
//       tier:          'S' | 'A' | 'B' | 'C' | andere (-> Gruppe "Sonstige")
//       games:         number
//       pickRate:      number
//       avgPlacement:  number
//       top4Rate:      number
//       winRate:       number
//       traits:        [{ name | apiName | id, units | count }]
//       augments:      [...]
//       units: [
//         { id, name_en, name_de, count, items: [apiName, ...] }
//       ]
//     }
//   ]
// }
// App.jsx akzeptiert auch ein reines Array von Comps (Legacy-Form).

// Reihenfolge der Tier-Gruppen in der Übersicht
export const TIER_ORDER = ['S', 'A', 'B', 'C'];

// Farben der Tier-Badges
export const TIER_COLOR = { S: '#f5c542', A: '#7c5cff', B: '#3fa7ff', C: '#8a8fb0' };

// Rahmenfarben der Champions nach Gold-Kosten
export const COST_COLOR = { 1: '#8a8fb0', 2: '#3ddc84', 3: '#3fa7ff', 4: '#b16cff', 5: '#f5c542' };

// Fallback-Farbe, wenn Tier bzw. Kosten unbekannt sind
export const FALLBACK_TIER_COLOR = '#888';
export const FALLBACK_COST_COLOR = '#888';

// Intervall (ms), in dem der Statuspunkt die lokale Riot-API (127.0.0.1:2999) abfragt
export const LIVE_POLL_INTERVAL_MS = 3000;

// Trait-Farben nach Stufe (Anteil der Trait-Einheiten am höchsten Trait der Comp).
// Reihenfolge: absteigend nach minRatio; der letzte Eintrag ist der Fallback.
export const TRAIT_STYLE_STEPS = [
  { minRatio: 1, bg: '#b8a3ff', fg: '#10101a' },
  { minRatio: 0.67, bg: '#f5c542', fg: '#10101a' },
  { minRatio: 0.34, bg: '#c0c6d6', fg: '#10101a' },
];
export const TRAIT_STYLE_FALLBACK = { bg: '#a0643a', fg: '#fff' };

// ---------------------------------------------------------------------------
// Schnittstellen für spätere Erweiterungen (noch nicht befüllt)
// ---------------------------------------------------------------------------
// TODO(stats-json): Hier später die Pfade/Schlüssel der Stats-JSONs definieren
//   (z. B. Champion-/Item-Statistiken), die in App.jsx und DetailView.jsx
//   statt der Heuristik (starEstimate, roleScore) genutzt werden sollen.
// TODO(item-register): Hier später das zentrale Item-Register einhängen
//   (apiName -> { name, icon, isArtifact, composition }), damit App.jsx und
//   DetailView.jsx dieselbe Quelle für Namen, Icons und Rezepte verwenden.
