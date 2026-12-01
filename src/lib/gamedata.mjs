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

// setData liefert die Mitglieder-IDs fuer ein konkretes Set. Nur Items, die
// dort gelistet sind, kommen in die Itemliste (keine Debug- oder historischen
// Items).
function currentSetItemIds(data, setKey) {
  const setNumber = Number(setKey);
  const records = Array.isArray(data?.setData) ? data.setData : [];
  const record = records.find((entry) => entry?.mutator === `TFTSet${setKey}`)
    || records.find((entry) => Number(entry?.number) === setNumber);
  return new Set(record?.items || []);
}

// Namensfilter gilt nur fuer TFT_Item_*; DA_Artifact_* bleibt dadurch erhalten.
const EXCLUDED_ITEM_NAME = /(Radiant|Artifact|Emblem|Ornn|Shimmerscale|Support)/i;
const ARTIFACT_PREFIX = 'DA_Artifact_';

// Annahme: Echte Item-Icons liegen unter assets/maps/; Set-Mechanik-Icons
// enthalten "mechanicicon" im Pfad und werden ausgeschlossen.
function hasRealItemIcon(icon) {
  if (typeof icon !== 'string' || !icon) return false;
  const lower = icon.toLowerCase();
  return lower.includes('assets/maps/') && !lower.includes('mechanicicon');
}

function isLegacyItem(item) {
  if (!item.apiName.startsWith('TFT_Item_')) return false;
  if (item.isAugment === true || EXCLUDED_ITEM_NAME.test(item.apiName)) return false;
  const tags = Array.isArray(item.tags) ? item.tags : [];
  const composition = Array.isArray(item.composition) ? item.composition : [];
  return tags.includes('component') || composition.length > 0;
}

function isSetDaItem(item) {
  if (!item.apiName.startsWith('DA_')) return false;
  if (item.isAugment === true) return false;
  return hasRealItemIcon(item.icon);
}

export function buildItemMap(data) {
  const { key } = latestSet(data);
  if (!key) return { setNumber: null, items: [] };
  const ids = currentSetItemIds(data, key);
  const candidates = (data?.items || []).filter(
    (item) => item?.apiName && ids.has(item.apiName),
  );
  const mapItem = (item) => {
    const mapped = {
      apiName: item.apiName,
      name: item.name,
      icon: toIconUrl(item.icon),
    };
    if (item.apiName.startsWith(ARTIFACT_PREFIX)) mapped.isArtifact = true;
    return mapped;
  };
  const daItems = candidates.filter(isSetDaItem).map(mapItem);
  // Bei gleichem Namen gewinnt DA_* vor TFT_Item_*.
  const daNames = new Set(daItems.map((item) => String(item.name || '').toLowerCase()));
  const legacyItems = candidates
    .filter(isLegacyItem)
    .filter((item) => !daNames.has(String(item.name || '').toLowerCase()))
    .map(mapItem);
  return { setNumber: Number(key), items: [...daItems, ...legacyItems] };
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
