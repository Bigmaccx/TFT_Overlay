// Holt Matches hochrangiger EUW-Spieler ueber die Riot-API, gruppiert Endboards nach Haupt-Traits
// und schreibt src/data/comps.json (inkl. Items, Augments, Tier S/A/B/C).
// Einheiten bekommen zusaetzlich name_en / name_de aus src/data/champions.json.
// Benoetigt die Umgebungsvariable RIOT_API_KEY (GitHub Secret).

const fs = require("fs");
const path = require("path");

const KEY = (process.env.RIOT_API_KEY || "").trim().replace(/^["']|["']$/g, "");
if (!KEY) {
  console.error("RIOT_API_KEY fehlt");
  process.exit(1);
}

const PLATFORM = "euw1";
const TFT_ROUTING = "europe";
const PLAYER_COUNT = Number(process.env.PLAYER_COUNT || 10);
const MATCHES_PER_PLAYER = Number(process.env.MATCHES_PER_PLAYER || 5);
const MAX_MATCHES = Number(process.env.MAX_MATCHES || 60);
const MIN_GAMES = Number(process.env.MIN_GAMES || 10);
const MIN_GAMES_FOR_TIER = Number(process.env.MIN_GAMES_FOR_TIER || 20);
const OUT_FILE = path.join(__dirname, "..", "src", "data", "comps.json");
const CHAMPIONS_FILE = path.join(__dirname, "..", "src", "data", "champions.json");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// champions.json laden und nach apiName indizieren (fehlt die Datei, bleibt die Map leer)
function loadChampionNames() {
  const map = new Map();
  try {
    const data = JSON.parse(fs.readFileSync(CHAMPIONS_FILE, "utf8"));
    for (const c of data.champions || []) {
      if (c.apiName) map.set(c.apiName, { en: c.en, de: c.de });
    }
    console.log(`${map.size} Einheiten-Namen aus champions.json geladen`);
  } catch (e) {
    console.warn("champions.json nicht lesbar:", e.message);
  }
  return map;
}

const CHAMPION_NAMES = loadChampionNames();

// Fallback, solange champions.json das aktuelle Set nicht kennt.
function nameFromId(id) {
  const s = String(id || "")
    .replace(/^(DA|TFT\d*)_/, "")
    .replace(/^\d+_/, "")
    .replace(/\d+(_.*)?$/, "");
  if (!s) return id;

  const specialNames = {
    KSante: "K'Sante",
    Kaisa: "Kai'Sa",
    Khazix: "Kha'Zix",
    Velkoz: "Vel'Koz",
    Chogath: "Cho'Gath",
    Reksai: "Rek'Sai",
    Belveth: "Bel'Veth",
    Kogmaw: "Kog'Maw",
    Nunu: "Nunu & Willump",
    MonkeyKing: "Wukong",
    JarvanIV: "Jarvan IV",
    RenataGlasc: "Renata Glasc",
    DrMundo: "Dr. Mundo",
  };
  return specialNames[s] || s.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

async function riot(url, attempt = 0) {
  const res = await fetch(url, { headers: { "X-Riot-Token": KEY } });
  if (res.status === 429 && attempt < 6) {
    const wait = (Number(res.headers.get("retry-after")) || 5) * 1000;
    console.log(`429 Rate Limit, warte ${wait} ms`);
    await sleep(wait + 500);
    return riot(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`Riot-API ${res.status} bei ${url}`);
  return res.json();
}

async function getTopPuuids() {
  const league = await riot(`https://${PLATFORM}.api.riotgames.com/tft/league/v1/challenger`);
  const entries = (league.entries || []).sort((a, b) => b.leaguePoints - a.leaguePoints);
  return entries.slice(0, PLAYER_COUNT).map((e) => e.puuid).filter(Boolean);
}

async function getMatchIds(puuid) {
  return riot(`https://${TFT_ROUTING}.api.riotgames.com/tft/match/v1/matches/by-puuid/${puuid}/ids?count=${MATCHES_PER_PLAYER}`);
}

async function getMatch(id) {
  return riot(`https://${TFT_ROUTING}.api.riotgames.com/tft/match/v1/matches/${id}`);
}

// Nur echte Traits mit mindestens einer Einheit (num_units > 0) und Style >= 2
function mainTraits(p) {
  return (p.traits || [])
    .filter((t) => t.tier_current > 0 && (t.num_units ?? 0) > 0 && (t.style ?? 0) >= 2)
    .sort((a, b) => b.style - a.style || b.num_units - a.num_units)
    .slice(0, 2);
}

// Item-Namen vereinheitlichen: abschliessende Unterstriche entfernen,
// Radiant-Varianten auf Basis-Item mappen, Emblems und Komponenten herausfiltern
function normalizeItem(name) {
  if (!name) return null;
  if (name.startsWith("DA_Component_")) return null;
  if (name.includes("_Emblem") || /^DA_18_Emblem/.test(name)) return null;
  return name.replace(/_+$/, "").replace(/Radiant$/, "");
}

function topN(counter, n) {
  return [...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

function extractComps(matches) {
  const map = new Map();
  let totalBoards = 0;
  let augmentCount = 0;
  for (const m of matches) {
    for (const p of m.info.participants) {
      totalBoards += 1;
      augmentCount += (p.augments || []).length;
      const traits = mainTraits(p);
      if (!traits.length) continue;
      const key = traits.map((t) => t.name).sort().join("|");
      const e = map.get(key) || {
        traits: traits.map((t) => ({ name: t.name, units: t.num_units })),
        games: 0, placementSum: 0, top4: 0, wins: 0,
        units: new Map(), augments: new Map(),
      };
      e.games += 1;
      e.placementSum += p.placement;
      if (p.placement <= 4) e.top4 += 1;
      if (p.placement === 1) e.wins += 1;
      for (const u of p.units || []) {
        const ue = e.units.get(u.character_id) || { count: 0, items: new Map() };
        ue.count += 1;
        for (const raw of u.itemNames || []) {
          const it = normalizeItem(raw);
          if (it) ue.items.set(it, (ue.items.get(it) || 0) + 1);
        }
        e.units.set(u.character_id, ue);
      }
      for (const a of p.augments || []) e.augments.set(a, (e.augments.get(a) || 0) + 1);
      map.set(key, e);
    }
  }

  console.log(`Augmente gesamt in ${totalBoards} Boards: ${augmentCount}`);
  if (augmentCount === 0) {
    console.log("Hinweis: Augmente nicht in der API-Antwort enthalten");
  }

  const comps = [...map.values()]
    .filter((e) => e.games >= MIN_GAMES)
    .map((e) => ({
      traits: e.traits,
      games: e.games,
      pickRate: Number((e.games / totalBoards).toFixed(3)),
      avgPlacement: Number((e.placementSum / e.games).toFixed(2)),
      top4Rate: Number((e.top4 / e.games).toFixed(2)),
      winRate: Number((e.wins / e.games).toFixed(2)),
      units: topN(new Map([...e.units].map(([k, v]) => [k, v.count])), 9).map(([id, count]) => {
        // Anzeigenamen nachschlagen; ohne Treffer wird ein lesbarer Name aus der ID abgeleitet
        const names = CHAMPION_NAMES.get(id);
        return {
          id,
          name_en: names?.en ?? nameFromId(id),
          name_de: names?.de ?? nameFromId(id),
          count,
          items: topN(e.units.get(id).items, 3).map(([item]) => item),
        };
      }),
      augments: e.augments.size ? topN(e.augments, 6).map(([id, count]) => ({ id, count })) : [],
    }))
    .sort((a, b) => a.avgPlacement - b.avgPlacement);

  // Tier nur bei ausreichender Stichprobe, sonst null
  const rated = comps.filter((c) => c.games >= MIN_GAMES_FOR_TIER);
  const n = rated.length;
  rated.forEach((c, i) => {
    const r = n > 1 ? i / (n - 1) : 0;
    c.tier = c.avgPlacement <= 4.0 && r <= 0.2 ? "S" : r <= 0.45 ? "A" : r <= 0.75 ? "B" : "C";
  });
  comps.forEach((c) => {
    if (c.games < MIN_GAMES_FOR_TIER) c.tier = null;
  });
  return comps;
}

// Patch aus game_version bevorzugt nach "Version" und sonst an beliebiger Stelle finden.
function parsePatch(gameVersion) {
  const version = String(gameVersion || "");
  const m = /Version\s+(\d+\.\d+)/i.exec(version) || /(\d+\.\d+)/.exec(version);
  return m ? m[1] : null;
}

// Patch über alle Matches ermitteln: häufigster numerischer Wert gewinnt.
function detectPatch(matches) {
  const counter = new Map();
  for (const m of matches) {
    const p = parsePatch(m.info.game_version);
    if (p) counter.set(p, (counter.get(p) || 0) + 1);
  }
  const top = topN(counter, 1);
  return top.length ? top[0][0] : null;
}

// Häufigste unveränderte Spielversion zur Anzeige ermitteln.
function detectRawVersion(matches) {
  const counter = new Map();
  for (const m of matches) {
    const raw = String(m.info.game_version ?? "").trim();
    if (raw) counter.set(raw, (counter.get(raw) || 0) + 1);
  }
  const top = topN(counter, 1);
  return top.length ? top[0][0] : null;
}

// Zeitraum aus numerischen Unix-Zeitstempeln in Millisekunden ermitteln.
function detectTimeRange(matches) {
  const timestamps = matches
    .map((m) => m.info.game_datetime)
    .filter((value) => typeof value === "number" && Number.isFinite(value));
  if (!timestamps.length) return { from: null, to: null };
  return {
    from: new Date(Math.min(...timestamps)).toISOString(),
    to: new Date(Math.max(...timestamps)).toISOString(),
  };
}

(async () => {
  const puuids = await getTopPuuids();
  console.log(`${puuids.length} Spieler geladen`);

  const ids = new Set();
  for (const puuid of puuids) {
    try {
      for (const id of await getMatchIds(puuid)) ids.add(id);
    } catch (e) {
      console.warn("Matchliste fehlgeschlagen:", e.message);
    }
    if (ids.size >= MAX_MATCHES) break;
  }

  const matches = [];
  for (const id of [...ids].slice(0, MAX_MATCHES)) {
    try {
      matches.push(await getMatch(id));
    } catch (e) {
      console.warn("Match fehlgeschlagen:", e.message);
    }
  }
  if (!matches.length) throw new Error("Keine Matches geladen");

  const range = detectTimeRange(matches);
  const data = {
    set: matches[0].info.tft_set_number ?? null,
    patch: detectPatch(matches),
    gameVersionRaw: detectRawVersion(matches),
    updatedAt: new Date().toISOString(),
    dataFrom: range.from,
    dataTo: range.to,
    matches: matches.length,
    comps: extractComps(matches),
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(data, null, 2) + "\n");
  console.log(`comps.json geschrieben: ${data.comps.length} Comps aus ${matches.length} Matches`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
