// Laedt TFT-Daten (de_de und en_us) von CommunityDragon und schreibt
// Champion-, Item-, Trait- und Augmentdaten fuer das jeweils neueste Set.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildChampionMap } from '../src/lib/champions.mjs';
import { buildAugmentMap, buildItemMap, buildTraitMap } from '../src/lib/gamedata.mjs';

const BASE = 'https://raw.communitydragon.org/latest/cdragon/tft/';
const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const MINIMUMS = { champions: 30, traits: 15, items: 30, augments: 50 };

async function load(locale) {
  const res = await fetch(BASE + locale + '.json');
  if (!res.ok) throw new Error(`CommunityDragon ${res.status} bei ${locale}`);
  return res.json();
}

function mergeLocalized(enEntries, deEntries) {
  const enById = new Map(enEntries.map((entry) => [entry.apiName, entry]));
  const deById = new Map(deEntries.map((entry) => [entry.apiName, entry]));
  const ids = new Set([...enById.keys(), ...deById.keys()]);
  return [...ids].map((apiName) => {
    const enName = enById.get(apiName)?.name || deById.get(apiName)?.name || apiName;
    const deName = deById.get(apiName)?.name || enName;
    const icon = enById.get(apiName)?.icon ?? deById.get(apiName)?.icon ?? null;
    const merged = { apiName, en: enName, de: deName, icon };
    // Additiv: nur Artefakte tragen das Feld, alle anderen Eintraege bleiben unveraendert.
    if (enById.get(apiName)?.isArtifact || deById.get(apiName)?.isArtifact) merged.isArtifact = true;
    return merged;
  });
}

// Gleiche Normalisierung wie norm() in src/useGameData.js: Praefix DA_ bzw.
// TFT_Item_ entfernen, danach alles ausser [a-z0-9] entfernen.
function norm(value) {
  return String(value ?? '')
    .replace(/^(DA_|TFT_Item_)/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// Nur Warnungen, kein Abbruch.
function warnAboutItems(items) {
  const missingIcon = items.filter((item) => !item.icon).map((item) => item.apiName);
  if (missingIcon.length) {
    console.warn(`WARNUNG: ${missingIcon.length} Items ohne Icon: ${missingIcon.join(', ')}`);
  }

  const compsFile = path.join(OUT_DIR, 'comps.json');
  if (!existsSync(compsFile)) {
    console.warn('WARNUNG: comps.json nicht gefunden; Comp-ID-Abgleich uebersprungen.');
    return;
  }
  let comps;
  try {
    comps = JSON.parse(readFileSync(compsFile, 'utf8'));
  } catch (error) {
    console.warn(`WARNUNG: comps.json nicht lesbar (${error.message}); Comp-ID-Abgleich uebersprungen.`);
    return;
  }
  const compIds = new Set();
  for (const comp of comps?.comps || []) {
    for (const unit of comp?.units || []) {
      for (const id of unit?.items || []) compIds.add(id);
    }
  }
  const known = new Set(items.map((item) => norm(item.apiName)));
  const missing = [...compIds].filter((id) => !known.has(norm(id)));
  console.log(`Comp-Items: ${compIds.size} verschiedene IDs, ${missing.length} fehlen in items.json`);
  if (missing.length) {
    console.warn(`WARNUNG: Comp-Item-IDs ohne Eintrag in der Item-Map: ${missing.join(', ')}`);
  }
}

function validate(datasets) {
  const failures = [];
  for (const [key, minimum] of Object.entries(MINIMUMS)) {
    const count = datasets[key][key].length;
    if (count < minimum) failures.push(`${key}: ${count} (Minimum ${minimum})`);
  }
  const sets = new Set(Object.values(datasets).map((dataset) => dataset.set));
  if (sets.size !== 1 || sets.has(null)) failures.push(`inkonsistente Setnummern: ${[...sets].join(', ')}`);
  if (failures.length) {
    console.error('Validierung fehlgeschlagen; es wurden keine Dateien geschrieben:');
    for (const failure of failures) console.error(`- ${failure}`);
    process.exit(1);
  }
  warnAboutItems(datasets.items.items);
}

const [de, en] = await Promise.all([load('de_de'), load('en_us')]);
const deChamps = buildChampionMap(de);
const enChamps = buildChampionMap(en);
const enChampionsById = new Map(enChamps.champions.map((champion) => [champion.apiName, champion]));
const champions = deChamps.champions.map((champion) => ({
  apiName: champion.apiName,
  en: enChampionsById.get(champion.apiName)?.name ?? champion.name,
  de: champion.name,
  cost: champion.cost,
  icon: champion.icon,
}));

const deItems = buildItemMap(de);
const enItems = buildItemMap(en);
const deTraits = buildTraitMap(de);
const enTraits = buildTraitMap(en);
const deAugments = buildAugmentMap(de);
const enAugments = buildAugmentMap(en);

const datasets = {
  champions: { set: deChamps.setNumber, champions },
  items: { set: deItems.setNumber, items: mergeLocalized(enItems.items, deItems.items) },
  traits: { set: deTraits.setNumber, traits: mergeLocalized(enTraits.traits, deTraits.traits) },
  augments: { set: deAugments.setNumber, augments: mergeLocalized(enAugments.augments, deAugments.augments) },
};

// Alle Daten werden vollstaendig zusammengesetzt und validiert, bevor die
// erste Zieldatei angelegt oder ueberschrieben wird.
validate(datasets);
const updatedAt = new Date().toISOString();
for (const [kind, dataset] of Object.entries(datasets)) {
  const output = { set: dataset.set, updatedAt, [kind]: dataset[kind] };
  const file = path.join(OUT_DIR, `${kind}.json`);
  writeFileSync(file, JSON.stringify(output, null, 2) + '\n');
  console.log(`${kind}.json geschrieben: ${dataset[kind].length} Eintraege, Set ${dataset.set}`);
}
