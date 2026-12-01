// Mapper fuer Trait-, Item- und Augment-Daten des jeweils neuesten TFT-Sets.
import { toIconUrl, latestSetKey } from './champions.mjs';

function latestSet(data) {
  const key = latestSetKey(data?.sets);
  return key ? { key, set: data.sets[key] } : { key: null, set: null };
}

function mapNamedEntries(entries) {
  return (entries || [])
    .filter((entry) => entry?.apiName)
    .map((entry) => ({
      apiName: entry.apiName,
      name: entry.name,
      icon: toIconUrl(entry.icon),
    }));
}

// Traits sind explizit je Set im sets-Objekt gruppiert.
export function buildTraitMap(data) {
  const { key, set } = latestSet(data);
  if (!key || !set) return { setNumber: null, traits: [] };
  return { setNumber: Number(key), traits: mapNamedEntries(set.traits) };
}

// setData liefert die Mitglieder-IDs fuer ein konkretes Set. Die strikte
// TFT_Item_-Pruefung verhindert, dass Debug-, DA- und historische Items in
// der normalen Itemliste landen.
function currentSetItemIds(data, setKey) {
  const setNumber = Number(setKey);
  const records = Array.isArray(data?.setData) ? data.setData : [];
  const record = records.find((entry) => entry?.mutator === `TFTSet${setKey}`)
    || records.find((entry) => Number(entry?.number) === setNumber);
  return new Set(record?.items || []);
}

const EXCLUDED_ITEM_NAME = /(Radiant|Artifact|Emblem|Ornn|Shimmerscale|Support)/i;

export function buildItemMap(data) {
  const { key } = latestSet(data);
  if (!key) return { setNumber: null, items: [] };
  const ids = currentSetItemIds(data, key);
  const items = (data?.items || [])
    .filter((item) => {
      if (!item?.apiName || !ids.has(item.apiName)) return false;
      if (!item.apiName.startsWith('TFT_Item_')) return false;
      if (item.isAugment === true || EXCLUDED_ITEM_NAME.test(item.apiName)) return false;
      const tags = Array.isArray(item.tags) ? item.tags : [];
      const composition = Array.isArray(item.composition) ? item.composition : [];
      return tags.includes('component') || composition.length > 0;
    })
    .map((item) => ({
      apiName: item.apiName,
      name: item.name,
      icon: toIconUrl(item.icon),
    }));
  return { setNumber: Number(key), items };
}

// Augments sind ebenfalls durch setData auf die aktuelle Set-ID begrenzt;
// innerhalb dieser Menge bleibt isAugment===true die Qualifikation.
export function buildAugmentMap(data) {
  const { key } = latestSet(data);
  if (!key) return { setNumber: null, augments: [] };
  const records = Array.isArray(data?.setData) ? data.setData : [];
  const setNumber = Number(key);
  const record = records.find((entry) => entry?.mutator === `TFTSet${key}`)
    || records.find((entry) => Number(entry?.number) === setNumber);
  const ids = new Set(record?.augments || []);
  const augments = (data?.items || [])
    .filter((item) => item?.apiName && ids.has(item.apiName) && item.isAugment === true)
    .map((item) => ({
      apiName: item.apiName,
      name: item.name,
      icon: toIconUrl(item.icon),
    }));
  return { setNumber: Number(key), augments };
}
