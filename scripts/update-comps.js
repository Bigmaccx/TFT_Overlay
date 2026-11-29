// Holt Ranked-Matches (EUW) über die Riot-API, wertet Endboards aus und schreibt data/comps.json.
// Benötigt die Umgebungsvariable RIOT_API_KEY (GitHub Secret).

const fs = require("fs");
const path = require("path");

const KEY = process.env.RIOT_API_KEY;
if (!KEY) {
  console.error("RIOT_API_KEY fehlt");
  process.exit(1);
}

const GAME_NAME = "TonaldXDrump";
const TAG_LINE = "EUW";
const ACCOUNT_ROUTING = "europe";   // Account-API
const TFT_ROUTING = "europe";       // TFT-Match-API (Regionen-Routing)
const MATCH_COUNT = 5;              // wenige Matches wegen Personal-Key-Limits
const OUT_FILE = path.join(__dirname, "..", "data", "comps.json");

async function riot(url) {
  const res = await fetch(url, { headers: { "X-Riot-Token": KEY } });
  if (!res.ok) throw new Error(`Riot-API ${res.status} bei ${url}`);
  return res.json();
}

async function getPuuid() {
  const url = `https://${ACCOUNT_ROUTING}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(GAME_NAME)}/${encodeURIComponent(TAG_LINE)}`;
  const acc = await riot(url);
  return acc.puuid;
}

async function getMatchIds(puuid) {
  const url = `https://${TFT_ROUTING}.api.riotgames.com/tft/match/v1/matches/by-puuid/${puuid}/ids?count=${MATCH_COUNT}`;
  return riot(url);
}

async function getMatch(id) {
  return riot(`https://${TFT_ROUTING}.api.riotgames.com/tft/match/v1/matches/${id}`);
}

// Gruppiert Endboards (Platz 1-4) nach Champion-Set und Items
function extractComps(matches) {
  const map = new Map();
  for (const m of matches) {
    for (const p of m.info.participants) {
      if (p.placement > 4) continue;
      const units = p.units.map((u) => u.character_id).sort();
      const key = units.join("|");
      const entry = map.get(key) || { units, count: 0, placementSum: 0 };
      entry.count += 1;
      entry.placementSum += p.placement;
      map.set(key, entry);
    }
  }
  return [...map.values()]
    .map((e) => ({
      units: e.units,
      games: e.count,
      avgPlacement: Number((e.placementSum / e.count).toFixed(2)),
    }))
    .sort((a, b) => a.avgPlacement - b.avgPlacement);
}

(async () => {
  const puuid = await getPuuid();
  const ids = await getMatchIds(puuid);
  const matches = [];
  for (const id of ids) matches.push(await getMatch(id));

  const set = matches[0]?.info?.tft_set_number ?? 18;
  const data = {
    set,
    patch: matches[0]?.info?.game_version ?? null,
    updatedAt: new Date().toISOString(),
    comps: extractComps(matches),
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(data, null, 2) + "\n");
  console.log(`comps.json geschrieben: ${data.comps.length} Comps aus ${matches.length} Matches`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
