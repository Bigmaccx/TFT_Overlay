// Laedt TFT-Daten (de_de und en_us) von CommunityDragon und schreibt src/data/champions.json.
// Champion-Namen und Icons bleiben so bei Set-Wechseln automatisch aktuell.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildChampionMap } from '../src/lib/champions.mjs';

const BASE = 'https://raw.communitydragon.org/latest/cdragon/tft/';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'champions.json');

async function load(locale) {
  const res = await fetch(BASE + locale + '.json');
  if (!res.ok) throw new Error(`CommunityDragon ${res.status} bei ${locale}`);
  return res.json();
}

const [de, en] = await Promise.all([load('de_de'), load('en_us')]);
const deMap = buildChampionMap(de);
const enMap = buildChampionMap(en);

// Zuordnung ueber apiName, damit EN und DE zusammenpassen
const enById = new Map(enMap.champions.map((c) => [c.apiName, c]));
const champions = deMap.champions.map((c) => ({
  apiName: c.apiName,
  en: enById.get(c.apiName)?.name ?? c.name,
  de: c.name,
  cost: c.cost,
  icon: c.icon,
}));

const missingIcon = champions.filter((c) => !c.icon).map((c) => c.apiName);
if (missingIcon.length) console.warn('Ohne Icon-Pfad (Platzhalter im Frontend):', missingIcon.join(', '));

writeFileSync(OUT, JSON.stringify({
  set: deMap.setNumber,
  updatedAt: new Date().toISOString(),
  champions,
}, null, 2) + '\n');
console.log(`champions.json geschrieben: ${champions.length} Champions, Set ${deMap.setNumber}`);
