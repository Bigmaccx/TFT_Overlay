// Aggregiert Platzierungen pro einzelnem Champion aus Matches hochrangiger EUW-Spieler.
// Eigenstaendiges Skript: liest nichts aus src/, schreibt nur nach data/champion-stats.json.
// Die App liest diese Datei nicht ein; update-comps.js bleibt unberuehrt.
//
// Aufruf (Key nur lokal in der Shell setzen, nie committen):
//   PowerShell:  $env:RIOT_API_KEY="RGAPI-..."; node scripts/aggregate-stats.mjs
//   bash:        RIOT_API_KEY=RGAPI-... node scripts/aggregate-stats.mjs
//
// Optionale Umgebungsvariablen: PLAYER_COUNT, MATCHES_PER_PLAYER, MAX_MATCHES, MIN_GAMES

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const KEY = process.env.RIOT_API_KEY;
if (!KEY) {
  console.error("RIOT_API_KEY fehlt. Bitte lokal als Umgebungsvariable setzen (nicht in eine Datei schreiben).");
  process.exit(1);
}

// Region EUW: Liga ueber Plattform-Host, Matches ueber Regional-Routing
const PLATFORM = "euw1";
const TFT_ROUTING = "europe";

// Apex-Tiers in Reihenfolge; der erste Tier mit Spielern wird genutzt
const LEAGUE_TIERS = ["challenger", "grandmaster", "master"];

const PLAYER_COUNT = Number(process.env.PLAYER_COUNT || 15);
const MATCHES_PER_PLAYER = Number(process.env.MATCHES_PER_PLAYER || 8);
const MAX_MATCHES = Number(process.env.MAX_MATCHES || 80); // Sample-Groesse, Default 80
const MIN_GAMES = Number(process.env.MIN_GAMES || 5); // Champions mit weniger Einsaetzen werden weggelassen
const MAX_RETRIES = 6;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, "..", "data");
const OUT_FILE = path.join(OUT_DIR, "champion-stats.json");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Riot-Aufruf mit Behandlung von 401/403 (Abbruch) und 429 (retry-after abwarten)
async function riot(url, attempt = 0) {
  const res = await fetch(url, { headers: { "X-Riot-Token": KEY } });
  if (res.status === 401 || res.status === 403) {
    console.error(`Riot-API ${res.status}: Key ungueltig, abgelaufen oder ohne Berechtigung. Abbruch.`);
    process.exit(1);
  }
  if (res.status === 429) {
    if (attempt >= MAX_RETRIES) throw new Error(`Rate-Limit: ${MAX_RETRIES} Versuche erschoepft bei ${url}`);
    const wait = (Number(res.headers.get("retry-after")) || 5) * 1000;
    console.log(`429 Rate Limit, warte ${wait} ms (Versuch ${attempt + 1}/${MAX_RETRIES})`);
    await sleep(wait + 500);
    return riot(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`Riot-API ${res.status} bei ${url}`);
  return res.json();
}

// Debug: Rohantwort der Liga ausgeben (Status, entries-Anzahl, Body, entries ohne puuid).
// Der Key steht nur im Request-Header und wird nie ausgegeben.
async function debugLeagueResponse(url) {
  try {
    const res = await fetch(url, { headers: { "X-Riot-Token": KEY } });
    const text = await res.text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    const entries = Array.isArray(body?.entries) ? body.entries : [];
    const withoutPuuid = entries.filter((e) => !e || !e.puuid).length;
    console.error("--- DEBUG: leere Challenger-Liste ---");
    console.error(`URL: ${url}`);
    console.error(`HTTP-Status: ${res.status}`);
    console.error(`Anzahl entries: ${entries.length}`);
    console.error(`entries ohne puuid: ${withoutPuuid}`);
    console.error("Kompletter Body:");
    console.error(body !== null ? JSON.stringify(body, null, 2) : text);
    console.error("--- ENDE DEBUG ---");
  } catch (e) {
    console.error("Debug-Abfrage fehlgeschlagen:", e.message);
  }
}

// Liefert { tier, puuids } vom ersten Apex-Tier mit Spielern; tier = null, wenn alle leer sind.
async function getTopPuuids() {
  for (const tier of LEAGUE_TIERS) {
    const url = `https://${PLATFORM}.api.riotgames.com/tft/league/v1/${tier}`;
    const league = await riot(url);
    const entries = (league.entries || []).sort((a, b) => b.leaguePoints - a.leaguePoints);
    const puuids = entries.slice(0, PLAYER_COUNT).map((e) => e.puuid).filter(Boolean);
    if (puuids.length) return { tier, puuids };
    console.warn(`${tier}: 0 Spieler${tier !== LEAGUE_TIERS[LEAGUE_TIERS.length - 1] ? ", weiter mit naechstem Tier" : ""}`);
    if (tier === LEAGUE_TIERS[0]) await debugLeagueResponse(url);
  }
  return { tier: null, puuids: [] };
}

const getMatchIds = (puuid) =>
  riot(`https://${TFT_ROUTING}.api.riotgames.com/tft/match/v1/matches/by-puuid/${puuid}/ids?count=${MATCHES_PER_PLAYER}`);

const getMatch = (id) => riot(`https://${TFT_ROUTING}.api.riotgames.com/tft/match/v1/matches/${id}`);

// Patch aus game_version ("Version 18.7.123 ...") auf "18.7" kuerzen
function parsePatch(gameVersion) {
  const m = /(\d+\.\d+)/.exec(gameVersion || "");
  return m ? m[1] : null;
}

// Haeufigster Patch ueber alle Matches
function detectPatch(matches) {
  const counter = new Map();
  for (const m of matches) {
    const p = parsePatch(m.info.game_version);
    if (p) counter.set(p, (counter.get(p) || 0) + 1);
  }
  let best = null;
  for (const [p, n] of counter) if (!best || n > best[1]) best = [p, n];
  return best ? best[0] : null;
}

// Pro Champion: Einsaetze, Durchschnittsplatzierung, Top-4-Rate (je Board zaehlt ein Champion einmal)
function aggregate(matches) {
  const map = new Map();
  let totalBoards = 0;
  for (const m of matches) {
    for (const p of m.info.participants) {
      totalBoards += 1;
      const seen = new Set();
      for (const u of p.units || []) {
        if (!u.character_id || seen.has(u.character_id)) continue;
        seen.add(u.character_id);
        const e = map.get(u.character_id) || { games: 0, placementSum: 0, top4: 0 };
        e.games += 1;
        e.placementSum += p.placement;
        if (p.placement <= 4) e.top4 += 1;
        map.set(u.character_id, e);
      }
    }
  }
  const champions = [...map.entries()]
    .filter(([, e]) => e.games >= MIN_GAMES)
    .map(([id, e]) => ({
      id,
      games: e.games,
      pickRate: Number((e.games / totalBoards).toFixed(3)),
      avgPlacement: Number((e.placementSum / e.games).toFixed(2)),
      top4Rate: Number((e.top4 / e.games).toFixed(2)),
    }))
    .sort((a, b) => a.avgPlacement - b.avgPlacement);
  return { champions, totalBoards };
}

async function main() {
  const { tier, puuids } = await getTopPuuids();
  if (!puuids.length) {
    console.warn("Challenger-, Grandmaster- und Master-Liste leer (evtl. nach Set-Wechsel/Rank-Reset) – Abbruch.");
    process.exit(0);
  }
  if (tier !== LEAGUE_TIERS[0]) console.warn(`Fallback aktiv: Spieler stammen aus ${tier}.`);
  console.log(`${puuids.length} Spieler geladen (${tier})`);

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

  const { champions, totalBoards } = aggregate(matches);
  const data = {
    set: matches[0].info.tft_set_number ?? null,
    patch: detectPatch(matches),
    updatedAt: new Date().toISOString(),
    region: PLATFORM,
    matches: matches.length,
    boards: totalBoards,
    champions,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(data, null, 2) + "\n");
  console.log(`champion-stats.json geschrieben: ${champions.length} Champions aus ${matches.length} Matches (Patch ${data.patch})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
