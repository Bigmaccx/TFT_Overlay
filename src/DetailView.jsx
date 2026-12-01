import React, { useEffect, useMemo, useState } from 'react';
import champions from './data/champions.json';
import { useCommunityDragon } from './useCommunityDragon.js';

const CHAMP = Object.fromEntries((Array.isArray(champions?.champions) ? champions.champions : []).filter((c) => c && typeof c === 'object').map((c) => [c.apiName, c]));
const CDRAGON = 'https://raw.communitydragon.org/latest/game/';
const ROWS = 4;
const COLS = 7;
const assetUrl = (p) => p ? (String(p).startsWith('http') ? String(p) : CDRAGON + String(p).replace(/^\/+/, '').toLowerCase().replace(/\.(tex|dds)$/, '.png')) : null;
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const itemNames = (u) => (Array.isArray(u?.items) ? u.items : []).map((it) => typeof it === 'string' ? it : it?.apiName || it?.id || it?.name).filter(Boolean);

function makeLookups(data) {
  const items = Object.create(null);
  const traits = Object.create(null);
  (Array.isArray(data?.items) ? data.items : []).forEach((it) => {
    if (!it || !(it.apiName || it.id)) return;
    const apiName = String(it.apiName || it.id);
    const entry = { apiName, name: it.name || apiName, icon: assetUrl(it.icon), tags: Array.isArray(it.tags) ? it.tags : [] };
    [apiName, it.id, ...(Array.isArray(it.tags) ? it.tags : [])].filter(Boolean).forEach((key) => { items[norm(key)] ||= entry; });
  });
  const latest = Object.values(data?.sets || {}).sort((a, b) => Number(b?.number || b?.setNumber || 0) - Number(a?.number || a?.setNumber || 0))[0];
  (Array.isArray(latest?.traits) ? latest.traits : []).forEach((trait) => {
    if (trait?.apiName) traits[norm(trait.apiName)] = trait;
  });
  return { items, traits };
}
function itemInfo(raw, items) {
  const rawName = typeof raw === 'string' ? raw : raw?.apiName || raw?.id || raw?.name || '';
  return items[norm(rawName)] || { apiName: rawName, name: typeof raw === 'object' ? raw?.name || rawName : rawName, icon: assetUrl(raw?.icon), tags: raw?.tags || [] };
}
function isEmblem(raw, info) {
  const key = `${info?.apiName || ''} ${(info?.tags || []).join(' ')} ${typeof raw === 'object' ? (raw?.apiName || '') : raw || ''}`.toLowerCase();
  return /emblem/.test(key);
}
function isThievesGloves(info) { return /thief'?s?gloves|tft[_-]?item[_-]?thief/.test(norm(info?.apiName)); }
function isSpecial(raw, info, kind) {
  const key = `${info?.apiName || ''} ${(info?.tags || []).join(' ')} ${typeof raw === 'object' ? (raw?.apiName || '') : raw || ''}`.toLowerCase();
  return kind === 'radiant' ? /radiant|lightforged|shinebright/.test(key) : /artifact|ornn/.test(key);
}
function itemBuild(unit, items) {
  const raw = itemNames(unit).map((id) => ({ raw: id, info: itemInfo(id, items) }));
  const emblems = raw.filter(({ raw: value, info }) => isEmblem(value, info));
  const normal = raw.filter(({ raw: value, info }) => !isEmblem(value, info));
  const gloves = normal.find(({ info }) => isThievesGloves(info));
  // Thief's Gloves belegt alle drei Slots und wird allein als komplette Kombi angezeigt.
  const build = gloves ? [gloves] : normal.slice(0, 3);
  return { build, emblems, all: normal.slice(0, 3) };
}
function Tier({ value }) { return value ? <span className={`detail-tier tier-${String(value).toLowerCase()}`}>{value}</span> : null; }
function SafeImage({ src, alt = '', className = '', fallback = '✦', title }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return src && !failed ? <img src={src} alt={alt} title={title} className={className} onError={() => setFailed(true)} /> : <span className={`${className} detail-icon-fallback`} aria-hidden="true">{fallback}</span>;
}
function traitDisplay(trait, traits) {
  const id = trait?.apiName || trait?.id || trait?.name || '';
  const found = traits[norm(id)];
  const label = found?.name || String(id).replace(/^DA_/, '').replace(/^\d+_/, '').replace(/\d+$/, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return { label: label || 'Merkmal', icon: assetUrl(found?.icon), count: trait?.units ?? trait?.count };
}

// Feldposition aus den Daten lesen, falls vorhanden (row/col bzw. position/hex)
function resolvePosition(unit) {
  const value = unit?.position || unit?.boardPosition || unit?.hex || unit?.coordinates;
  if (Array.isArray(value) && value.length >= 2) return { row: Number(value[1]), col: Number(value[0]) };
  if (value && typeof value === 'object') {
    const row = Number(value.row ?? value.y ?? value.r);
    const col = Number(value.col ?? value.x ?? value.c);
    if (Number.isFinite(row) && Number.isFinite(col)) return { row, col };
  }
  const row = Number(unit?.row ?? unit?.y);
  const col = Number(unit?.col ?? unit?.x);
  return Number.isFinite(row) && Number.isFinite(col) ? { row, col } : null;
}

// Tank/Damage-Score aus Items und Champion-Id, nur als Heuristik für die Platzierung
function roleScore(unit, items, compTraits) {
  const build = itemBuild(unit, items).all;
  const keys = build.map(({ info }) => `${info.apiName} ${(info.tags || []).join(' ')}`.toLowerCase()).join(' ');
  const defensive = (keys.match(/armor|warmog|bramble|gargoyle|dragon.?claw|steadfast|vow|sunfire|redemption|health|tank|titan|ionic|stoneplate|guardbreaker/g) || []).length;
  const offensive = (keys.match(/spear|archangel|rabadon|gunblade|giant.?slayer|rageblade|infinity|deathblade|last.?whisper|jeweled|voidstaff|damage|attack|crit|magic/g) || []).length;
  const id = String(unit?.id || '').toLowerCase();
  const defTraits = (compTraits || []).filter((t) => /juggernaut|warden|bruiser|bastion|guardian|defender|sentinel|vanguard/.test(String(t?.name || t?.apiName || '').toLowerCase())).length;
  const frontline = defensive * 1.4 + defTraits * 0.5 + (/yorick|amumu|maokai|rakan|vi|golem|scuttlecrab|tahm|shen|ornn|braum|leona/.test(id) ? 1.2 : 0);
  const backline = offensive * 1.3 + (/zyra|ivern|nidalee|lux|jinx|ezreal|caitlyn|ashe|ahri|syndra|karthus|missfortune|smolder/.test(id) ? 1.2 : 0);
  return { frontline, backline };
}

// Feste 4x7-Matrix. Gerade Reihen sind um eine halbe Zelle versetzt (TFT-Hex-Raster).
// Tanks landen vorne (Reihe 0 = Frontline), Damage hinten. Vorhandene Positionen werden zuerst belegt.
function buildBoard(units, items, traits) {
  const board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  const placed = new Set();
  const pending = [];
  units.forEach((unit) => {
    const pos = resolvePosition(unit);
    if (pos && pos.row >= 0 && pos.row < ROWS && pos.col >= 0 && pos.col < COLS && !board[pos.row][pos.col]) {
      board[pos.row][pos.col] = unit; placed.add(unit);
    } else pending.push(unit);
  });
  const scored = pending.map((unit) => ({ unit, ...roleScore(unit, items, traits) }));
  // Tanks zuerst, dann Damage; Tanks nach vorne (Reihe 0), Damage nach hinten (Reihe 3)
  scored.sort((a, b) => (b.frontline - b.backline) - (a.frontline - a.backline));
  const frontCols = [3, 2, 4, 1, 5, 0, 6];
  const backCols = [3, 4, 2, 5, 1, 6, 0];
  scored.forEach(({ unit, frontline, backline }) => {
    const tank = frontline >= backline;
    const rows = tank ? [0, 1, 2, 3] : [3, 2, 1, 0];
    const cols = tank ? frontCols : backCols;
    outer: for (const row of rows) for (const col of cols) if (!board[row][col]) { board[row][col] = unit; break outer; }
  });
  return board;
}

function ChampionIcon({ unit, size = 'board' }) {
  const info = CHAMP[unit?.id] || {};
  const name = info.de || info.en || unit?.name_de || unit?.name_en || unit?.id || '?';
  return <SafeImage src={info.icon} alt={name} title={name} fallback={name?.charAt(0) || '?'} className={`detail-champion-icon ${size}`} />;
}
function ItemIcons({ unit, items, className = '' }) {
  const { build } = itemBuild(unit, items);
  return <span className={`detail-item-icons ${className}`}>{build.map(({ info }, index) => {
    const special = isSpecial(info.apiName, info, 'radiant') ? 'radiant' : isSpecial(info.apiName, info, 'artifact') ? 'artifact' : '';
    const gloves = isThievesGloves(info);
    return <span className={`detail-item-icon ${special} ${gloves ? 'thieves-gloves' : ''}`} key={`${info.apiName}-${index}`} title={gloves ? `${info.name || info.apiName} · belegt alle 3 Slots` : info.name || info.apiName} aria-label={gloves ? `${info.name || info.apiName}, alle drei Slots` : info.name || info.apiName}><SafeImage src={info.icon} title={info.name || info.apiName} fallback="◇" />{gloves && <b className="detail-slot-badge">3</b>}</span>;
  })}</span>;
}

function DetailView() {
  const [comp, setComp] = useState(null);
  const [phase, setPhase] = useState('Late');
  const cdn = useCommunityDragon();
  const { items, traits } = useMemo(() => makeLookups(cdn?.data), [cdn?.data]);
  useEffect(() => {
    let active = true;
    try { Promise.resolve(window.tft?.getDetailComp?.()).then((value) => { if (active) setComp(value || null); }).catch(() => {}); } catch {}
    let off;
    try { off = window.tft?.onDetailComp?.((value) => setComp(value || null)); } catch {}
    return () => { active = false; try { off?.(); } catch {} };
  }, []);
  const units = useMemo(() => (Array.isArray(comp?.units) ? comp.units : []).filter((u) => u && typeof u === 'object'), [comp]);
  const compTraits = Array.isArray(comp?.traits) ? comp.traits : [];
  const scored = units.map((unit) => ({ unit, ...roleScore(unit, items, compTraits) }));
  const priority = (a, b) => (b.frontline + b.backline) - (a.frontline + a.backline) || itemNames(b.unit).length - itemNames(a.unit).length;
  const tanks = [...scored].filter((x) => x.frontline >= x.backline).sort(priority).slice(0, 2);
  const damage = [...scored].filter((x) => x.backline > x.frontline).sort(priority).slice(0, 2);
  if (!damage.length && units.length) damage.push(...scored.filter((x) => !tanks.some((t) => t.unit === x.unit)).sort(priority).slice(0, 1));
  const focusUnits = [...new Set([...tanks, ...damage].map((x) => x.unit))];
  const board = useMemo(() => buildBoard(units, items, compTraits), [units, items, compTraits]);
  // Spielphasen: Early = Kosten 1-2, Mid = 3-4, Late = alle Einheiten
  const phaseVisible = (u) => {
    const cost = Number(CHAMP[u.id]?.cost);
    if (phase === 'Early') return cost <= 2;
    if (phase === 'Mid') return cost >= 3 && cost <= 4;
    return true;
  };
  const emblems = units.flatMap((unit) => itemBuild(unit, items).emblems.map(({ info }) => ({ unit, info })));
  const optional = units.filter((u) => !focusUnits.includes(u));
  const compName = comp?.name || compTraits.map((trait) => traitDisplay(trait, traits).label).filter(Boolean).join(' / ') || units.slice(0, 3).map((u) => u.name_de || u.name_en || CHAMP[u.id]?.de || CHAMP[u.id]?.en || u.id).join(' / ') || 'Team-Komposition';
  const statRows = [['Ø Platz', comp?.avgPlacement, false], ['Top 4', comp?.top4Rate, true], ['Sieg', comp?.winRate, true], ['Pick', comp?.pickRate, true], ['Spiele', comp?.games, false]];
  return <main className="detail-shell">
    <header className="detail-header drag"><div><strong>Comp-Details</strong><div className="detail-subtitle">Strategie und Statistiken</div></div><button className="detail-close no-drag" onClick={() => { try { window.tft?.closeDetail?.(); } catch {} }} aria-label="Schließen">✕</button></header>
    {!comp ? <p className="detail-empty">Noch keine Comp-Daten verfügbar.</p> : <div className="detail-content no-drag">
      <section className="detail-card detail-overview"><div className="detail-title"><div><span className="detail-eyebrow">TEAM-KOMPOSITION</span><h1>{compName}</h1></div><Tier value={comp?.tier} /></div>
        {compTraits.length > 0 && <div className="detail-traits">{compTraits.map((trait, index) => { const t = traitDisplay(trait, traits); return <span className="detail-trait" key={`${trait?.name || trait?.apiName || index}-${index}`} title={t.label}><SafeImage src={t.icon} alt={t.label} fallback="◈" /><span>{t.label}</span>{t.count != null && <b>{t.count}</b>}</span>; })}</div>}
        <div className="detail-stats">{statRows.map(([label, value, percent]) => <div key={label}><span>{label}</span><b>{value == null ? '–' : label === 'Spiele' ? value : `${Number(value).toFixed(1)}${percent ? '%' : ''}`}</b></div>)}</div>
      </section>
      <section className="detail-card"><div className="detail-section-heading"><div><span className="detail-eyebrow">ITEM-PRIORITÄT</span><h2>Fokus</h2></div><span className="detail-section-note">Haupt-Tank · Haupt-Damage</span></div>
        {focusUnits.length ? <div className="detail-focus-grid">{focusUnits.map((unit, index) => { const info = CHAMP[unit.id] || {}; const isTank = tanks.some((x) => x.unit === unit); const title = info.de || info.en || unit.name_de || unit.name_en || unit.id || '?'; return <article className={`detail-focus-unit ${isTank ? 'tank' : 'damage'}`} key={`${unit.id}-${index}`}><ChampionIcon unit={unit} size="focus" /><div className="detail-focus-info"><div className="detail-focus-role">{isTank ? 'HAUPT-TANK' : 'HAUPT-DAMAGE'}</div><h3>{title}</h3><ItemIcons unit={unit} items={items} /></div></article>; })}</div> : <p className="detail-muted">Keine Einheiten in den Daten.</p>}
      </section>
      <section className="detail-card"><div className="detail-section-heading"><div><span className="detail-eyebrow">FORMATION</span><h2>Spielphasen</h2></div><div className="detail-phase-switch" role="tablist" aria-label="Spielphase">{['Early', 'Mid', 'Late'].map((name) => <button type="button" role="tab" aria-selected={phase === name} className={phase === name ? 'active' : ''} onClick={() => setPhase(name)} key={name}>{name}</button>)}</div></div>
        <div className="detail-board-frame"><div className="detail-board-labels"><span>BACKLINE</span><span>FRONTLINE</span></div><div className="detail-board" role="grid" aria-label={`${phase}-Formation, geschätzt`}>{board.map((row, r) => row.map((unit, c) => { const shown = unit && phaseVisible(unit); return <div key={`${r}-${c}`} role="gridcell" className={`detail-hex ${c % 2 === 1 ? 'offset' : ''} ${shown ? 'occupied' : ''} ${unit && !shown ? 'phase-dim' : ''}`} title={unit ? (CHAMP[unit.id]?.de || CHAMP[unit.id]?.en || unit.name_de || unit.id) : undefined}>{shown && <ChampionIcon unit={unit} />}</div>; }))}</div></div><p className="detail-board-note">Aufstellung geschätzt · Tanks vorne, Damage hinten. Vorhandene Feldpositionen werden bevorzugt.</p>
      </section>
      {emblems.length > 0 && <section className="detail-card"><div className="detail-section-heading"><div><span className="detail-eyebrow">TRAIT-OPTIONEN</span><h2>Embleme</h2></div><span className="detail-section-note">Separat vom Item-Build</span></div><div className="detail-emblem-list">{emblems.map(({ unit, info }, index) => { const traitName = info.name || info.apiName.replace(/^.*?Emblem(?:Item)?[_-]?/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ') || 'Emblem'; const name = CHAMP[unit.id]?.de || CHAMP[unit.id]?.en || unit.name_de || unit.id; return <div className="detail-emblem-row" key={`${unit.id}-${info.apiName}-${index}`}><span className="detail-emblem-icon" title={info.name || info.apiName}><SafeImage src={info.icon} alt={info.name || info.apiName} fallback="◈" /></span><span className="detail-emblem-trait"><b>{traitName}</b><small>{name}</small></span></div>; })}</div></section>}
      {optional.length > 0 && <section className="detail-card"><div className="detail-section-heading"><div><span className="detail-eyebrow">WEITERE OPTIONEN</span><h2>Optionale Items</h2></div></div><div className="detail-optional-list">{optional.map((unit, index) => { const name = CHAMP[unit.id]?.de || CHAMP[unit.id]?.en || unit.name_de || unit.name_en || unit.id; return <div className="detail-optional-unit" key={`${unit.id}-${index}`}><ChampionIcon unit={unit} size="optional" /><span>{name}</span><ItemIcons unit={unit} items={items} /></div>; })}</div></section>}
    </div>}
  </main>;
}
export default DetailView;
