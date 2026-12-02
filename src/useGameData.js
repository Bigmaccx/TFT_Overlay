import { useMemo } from 'react';
import itemsData from './data/items.json';
import traitsData from './data/traits.json';

/*
 * Datenzugriff für Items und Traits.
 *
 * Datenquellen (vom Workflow gepflegt, hier nur gelesen):
 *   src/data/items.json  -> { set, updatedAt, items: [{ apiName, de, en, icon, isArtifact }] }
 *   src/data/traits.json -> { traits: [{ apiName, de, en, icon }] }
 *
 * Lokale, vom Workflow gepflegte JSONs sind die primäre Datenquelle.
 * CommunityDragon wird nur noch für Icons/Fallbacks genutzt (CDragon-URLs in den JSONs).
 *
 * Rückgabe von useGameData(lang):
 *   {
 *     items:      { [norm(apiName)]: { name, icon, isArtifact } }
 *     traits:     { [apiName in Kleinbuchstaben]: { name, icon } }
 *     setName:    z. B. 'Set 14' oder null
 *     updatedAt:  Datenstand aus items.json oder null
 *     normItemKey: VERALTET, Alias für norm (siehe unten); wird noch in App.jsx
 *                 genutzt (Comps -> CompCard via norm-Prop)
 *     norm:       Normalisierungsfunktion für Item-IDs
 *   }
 *
 * Schnittstelle für später: Weitere Quellen (z. B. Stats-JSONs oder ein
 * Item-Register) sollen hier angebunden werden und über denselben
 * norm()-Schlüssel auflösbar sein. Aktuell ist dafür noch kein Code vorhanden.
 */

// Gemeinsame Normalisierung: Präfixe DA_/TFT_Item_ entfernen, dann nur [a-z0-9] behalten.
// Entfernt Apostrophe, Leerzeichen und Unterstriche am Ende ("DA_AdaptiveHelm_" -> "adaptivehelm").
export function norm(id) {
  return String(id || '')
    .replace(/^DA_/i, '')
    .replace(/^TFT_Item_/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// VERALTET: Rückwärtskompatibler Name für bestehende Aufrufer. Neuer Code nutzt norm().
// Wird noch in App.jsx genutzt (Comps -> CompCard via norm-Prop, aus game.normItemKey),
// deshalb bleibt der Alias bestehen. Entfernen nur zusammen mit einer Änderung in App.jsx.
const normItemKey = norm;

export function useGameData(lang) {
  return useMemo(() => {
    const items = {};
    const list = (Array.isArray(itemsData?.items) ? itemsData.items : []).filter((it) => it && it.apiName);
    const build = (it) => ({
      name: it[lang] || it.de || it.en || it.apiName,
      icon: it.icon || null,
      isArtifact: !!it.isArtifact,
    });
    // Alle Comp-Item-IDs lassen sich über norm(apiName) auflösen (per Workflow-Diagnose geprüft),
    // ein Alias über den englischen Namen ist nicht mehr nötig.
    list.forEach((it) => {
      items[norm(it.apiName)] = build(it);
    });
    const traits = {};
    (Array.isArray(traitsData?.traits) ? traitsData.traits : []).forEach((tr) => {
      if (tr?.apiName) {
        traits[String(tr.apiName).toLowerCase()] = {
          name: tr[lang] || tr.de || tr.en || tr.apiName,
          icon: tr.icon || null,
        };
      }
    });
    const setName = itemsData?.set != null ? `Set ${itemsData.set}` : null;
    const updatedAt = itemsData?.updatedAt || null;
    return { items, traits, setName, updatedAt, normItemKey, norm };
  }, [lang]);
}
