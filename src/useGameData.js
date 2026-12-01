import { useMemo } from 'react';
import itemsData from './data/items.json';
import traitsData from './data/traits.json';

// Lokale, vom Workflow gepflegte JSONs sind die primäre Datenquelle.
// CommunityDragon wird nur noch für Icons/Fallbacks genutzt (CDragon-URLs in den JSONs).

// Normalisiert Item-Schlüssel, damit "DA_WarmogsArmor" (comps.json) und
// "TFT_Item_WarmogsArmor" (items.json) zusammenfinden.
function normItemKey(id) {
  return String(id || '')
    .replace(/^DA_/i, '')
    .replace(/^TFT_Item_/i, '')
    .toLowerCase();
}

export function useGameData(lang) {
  return useMemo(() => {
    const items = {};
    (Array.isArray(itemsData?.items) ? itemsData.items : []).forEach((it) => {
      if (it?.apiName) {
        items[normItemKey(it.apiName)] = {
          name: it[lang] || it.de || it.en || it.apiName,
          icon: it.icon || null,
        };
      }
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
    return { items, traits, setName, updatedAt, normItemKey };
  }, [lang]);
}
