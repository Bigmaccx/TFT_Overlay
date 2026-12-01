import { useMemo } from 'react';
import itemsData from './data/items.json';
import traitsData from './data/traits.json';

// Lokale, vom Workflow gepflegte JSONs sind die primäre Datenquelle.
// CommunityDragon wird nur noch für Icons/Fallbacks genutzt (CDragon-URLs in den JSONs).

// Gemeinsame Normalisierung: Präfixe DA_/TFT_Item_ entfernen, dann nur [a-z0-9] behalten.
// Entfernt Apostrophe, Leerzeichen und Unterstriche am Ende ("DA_AdaptiveHelm_" -> "adaptivehelm").
export function norm(id) {
  return String(id || '')
    .replace(/^DA_/i, '')
    .replace(/^TFT_Item_/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// Rückwärtskompatibler Name für bestehende Aufrufer.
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
