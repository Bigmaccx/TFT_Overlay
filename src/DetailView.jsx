import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import champions from './data/champions.json';
import { useGameData, norm } from './useGameData.js';
import { useLanguage } from './i18n.js';

const CHAMP = Object.fromEntries((Array.isArray(champions?.champions) ? champions.champions : []).filter((c) => c && typeof c === 'object').map((c) => [c.apiName, c]));
const ROWS = 4;
const COLS = 7;
const COST_COLOR = { 1: '#8a8fb0', 2: '#3ddc84', 3: '#3fa7ff', 4: '#b16cff', 5: '#f5c542' };
const assetUrl = (p) => (p && String(p).startsWith('http') ? String(p) : null);
const itemNames = (u) => (Array.isArray(u?.items) ? u.items : []).map((it) => typeof it === 'string' ? it : it?.apiName || it?.id || it?.name).filter(Boolean);

// Lookups aus den lokalen JSONs bauen; Schlüssel normalisiert für robustes Matching.
// game.items enthält die per norm(apiName) normalisierten Schlüssel (siehe useGameData.js).
function makeLookups(game, lang) {
  const items = Object.create(null);
  Object.entries(game.items || {}).forEach(([key, entry]) => {
    items[key] = { apiName: key, name: entry.name, icon: entry.icon || null, isArtifact: !!entry.isArtifact, tags: [] };
  });
  const traits = game.traits || {};
  return { items, traits };
}
function itemInfo(raw, items) {
  const rawName = typeof raw === 'string' ? raw : raw?.apiName || raw?.id || raw?.name || '';
  const found = items[norm(rawName)];
  if (found) return found;
  // Kein Treffer: Rohname behalten, Artefakt-Erkennung läuft dann über die Regex in isSpecial.
  return { apiName: rawName, name: typeof raw === 'object' ? raw?.name || rawName : rawName, icon: null, tags: [], unresolved: true };
}
function isEmblem(raw, info) {
  const key = `${info?.apiName || ''} ${typeof raw === 'object' ? (raw?.apiName || '') : raw || ''}`.toLowerCase();
  return /emblem/.test(key);
}
function isThievesGloves(info) { return /thief'?s?gloves|tft[_-]?item[_-]?thief/.test(norm(info?.apiName)); }
function isSpecial(raw, info, kind) {
  // Artefakte: primär über das isArtifact-Flag aus items.json, Regex nur als Fallback.
  if (kind !== 'radiant' && info?.isArtifact) return true;
  const key = `${info?.apiName || ''} ${typeof raw === 'object' ? (raw?.apiName || '') : raw || ''}`.toLowerCase();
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
function FixedTooltip({ value }) {
  if (!value) return null;
  const { x, y, title, cost, items: itemNames = [] } = value;
  return typeof document === 'undefined' ? null : createPortal(<div className="hover-tooltip" style={{ left: `${Math.max(8, Math.min(x + 14, window.innerWidth - 288))}px`, top: `${Math.max(8, Math.min(y + 14, window.innerHeight - 190))}px` }}>
    <strong>{title}</strong>
    {cost != null && <span className="hover-tooltip-cost">{cost} Gold</span>}
    {itemNames.length > 0 && <span className="hover-tooltip-items">{itemNames.join(' · ')}</span>}
  </div>, document.body);
}
function Tier({ value }) { return value ? <span className={`detail-tier tier-${String(value).toLowerCase()}`}>{value}</span> : null; }
function SafeImage({ src, alt = '', className = '', fallback = '✦', title }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return src && !failed ? <img src={src} alt={alt} title={title} className={className} onError={() => setFailed(true)} /> : <span className={`${className} detail-icon-fallback`} aria-hidden="true">{fallback}</span>;
}
function traitDisplay(trait, traits, lang) {
  const id = trait?.apiName || trait?.id || trait?.name || '';
  const found = traits[norm(id)] || traits[String(id).toLowerCase()];
  const label = found?.name || String(id).replace(/^DA_/, '').replace(/^\d+_/, '').replace(/\d+$/, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return { label: label || (lang === 'de' ? 'Merkmal' : 'Trait'), icon: found?.icon || null, count: trait?.units ?? trait?.count };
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
  const keys = build.map(({ info }) => `${info.apiName}`.toLowerCase()).join(' ');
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

function champName(unit, lang) {
  const info = CHAMP[unit?.id] || {};
  return info[lang] || info.de || info.en || unit?.[`name_${lang}`] || unit?.name_de || unit?.name_en || unit?.id || '?';
}

function ChampionIcon({ unit, size = 'board', lang, onChampionHover }) {
  const info = CHAMP[unit?.id] || {};
  const name = champName(unit, lang);
  return <span className="detail-champion-hover" {...onChampionHover?.(unit)}><SafeImage src={info.icon} alt={name} fallback={name?.charAt(0) || '?'} className={`detail-champion-icon ${size}`} /></span>;
}
function ItemIcons({ unit, items, className = '', onItemHover }) {
  const { build } = itemBuild(unit, items);
  return <span className={`detail-item-icons ${className}`}>{build.map(({ info }, index) => {
    const special = isSpecial(info.apiName, info, 'radiant') ? 'radiant' : isSpecial(info.apiName, info, 'artifact') ? 'artifact' : '';
    const gloves = isThievesGloves(info);
    // Artefakte ohne Icon: sichtbarer ⚡-Fallback statt ◇
    const fallback = special === 'artifact' ? '⚡' : '◇';
    const label = special === 'artifact' && info.unresolved ? `${info.name || info.apiName} (Artefakt)` : info.name || info.apiName;
    return <span className={`detail-item-icon ${special} ${gloves ? 'thieves-gloves' : ''}`} key={`${info.apiName}-${index}`} aria-label={label} {...onItemHover?.(label)}><SafeImage src={info.icon} fallback={fallback} />{gloves && <b className="detail-slot-badge">3</b>}</span>;
  })}</span>;
}

const DETAIL_STRINGS = {
  de: { title: 'Comp-Details', subtitle: 'Strategie und Statistiken', empty: 'Noch keine Comp-Daten verfügbar.', overview: 'TEAM-KOMPOSITION', items: 'ITEM-PRIORITÄT', focus: 'Fokus', focusNote: 'Haupt-Tank · Haupt-Damage', tank: 'HAUPT-TANK', damage: 'HAUPT-DAMAGE', noUnits: 'Keine Einheiten in den Daten.', formation: 'FORMATION', phases: 'Spielphasen', backline: 'BACKLINE', frontline: 'FRONTLINE', boardNote: 'Aufstellung geschätzt · Tanks vorne, Damage hinten. Vorhandene Feldpositionen werden bevorzugt.', boardLabel: (p) => `${p}-Formation, geschätzt`, emblems: 'TRAIT-OPTIONEN', emblemsTitle: 'Embleme', emblemsNote: 'Separat vom Item-Build', optional: 'WEITERE OPTIONEN', optionalTitle: 'Optionale Items', close: 'Schließen', fallbackComp: 'Team-Komposition', stats: { avg: 'Ø Platz', top4: 'Top 4', win: 'Sieg', pick: 'Pick', games: 'Spiele' } },
  en: { title: 'Comp details', subtitle: 'Strategy and stats', empty: 'No comp data available yet.', overview: 'TEAM COMPOSITION', items: 'ITEM PRIORITY', focus: 'Focus', focusNote: 'Main tank · Main damage', tank: 'MAIN TANK', damage: 'MAIN DAMAGE', noUnits: 'No units in data.', formation: 'FORMATION', phases: 'Game phases', backline: 'BACKLINE', frontline: 'FRONTLINE', boardNote: 'Placement estimated · tanks front, damage back. Existing positions preferred.', boardLabel: (p) => `${p} formation, estimated`, emblems: 'TRAIT OPTIONS', emblemsTitle: 'Emblems', emblemsNote: 'Separate from item build', optional: 'FURTHER OPTIONS', optionalTitle: 'Optional items', close: 'Close', fallbackComp: 'Team composition', stats: { avg: 'Avg place', top4: 'Top 4', win: 'Win', pick: 'Pick', games: 'Games' } },
};

function DetailView() {
  const [comp, setComp] = useState(null);
  const [phase, setPhase] = useState('Late');
  const [tooltip, setTooltip] = useState(null);
  const { lang, t: _t } = useLanguage();
  const game = useGameData(lang);
  const d = DETAIL_STRINGS[lang] || DETAIL_STRINGS.de;
  const { items, traits } = useMemo(() => makeLookups(game, lang), [game, lang]);
  const championHover = (unit) => ({
    onMouseEnter: (e) => { e.stopPropagation(); const name = champName(unit, lang); setTooltip({ title: name, cost: CHAMP[unit?.id]?.cost, items: itemNames(unit).map((id) => itemInfo(id, items).name), x: e.clientX, y: e.clientY }); },
    onMouseMove: (e) => { e.stopPropagation(); setTooltip((v) => v ? { ...v, x: e.clientX, y: e.clientY } : v); },
    onMouseLeave: () => setTooltip(null),
  });
  const itemHover = (label) => ({
    onMouseEnter: (e) => { e.stopPropagation(); setTooltip({ title: label, x: e.clientX, y: e.clientY }); },
    onMouseMove: (e) => { e.stopPropagation(); setTooltip((v) => v ? { ...v, x: e.clientX, y: e.clientY } : v); },
    onMouseLeave: () => setTooltip(null),
  });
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
  const compName = comp?.name || compTraits.map((trait) => traitDisplay(trait, traits, lang).label).filter(Boolean).join(' / ') || units.slice(0, 3).map((u) => champName(u, lang)).join(' / ') || d.fallbackComp;
  const statRows = [[d.stats.avg, comp?.avgPlacement, false], [d.stats.top4, comp?.top4Rate, true], [d.stats.win, comp?.winRate, true], [d.stats.pick, comp?.pickRate, true], [d.stats.games, comp?.games, false]];
  return <main className="detail-shell">
    <header className="detail-header drag"><div><strong>{d.title}</strong><div className="detail-subtitle">{d.subtitle}</div></div><button className="detail-close no-drag" onClick={() => { try { window.tft?.closeDetail?.(); } catch {} }} aria-label={d.close}>✕</button></header>
    {!comp ? <p className="detail-empty">{d.empty}</p> : <div className="detail-content no-drag">
      <section className="detail-card detail-overview"><div className="detail-title"><div><span className="detail-eyebrow">{d.overview}</span><h1>{compName}</h1></div><Tier value={comp?.tier} /></div>
        {compTraits.length > 0 && <div className="detail-traits">{compTraits.map((trait, index) => { const td = traitDisplay(trait, traits, lang); return <span className="detail-trait" key={`${trait?.name || trait?.apiName || index}-${index}`} title={td.label}><SafeImage src={td.icon} alt={td.label} fallback="◈" /><span>{td.label}</span>{td.count != null && <b>{td.count}</b>}</span>; })}</div>}
        <div className="detail-stats">{statRows.map(([label, value, percent]) => <div key={label}><span>{label}</span><b>{value == null ? '–' : label === d.stats.games ? value : `${Number(value).toFixed(1)}${percent ? '%' : ''}`}</b></div>)}</div>
      </section>
      <section className="detail-card"><div className="detail-section-heading"><div><span className="detail-eyebrow">{d.items}</span><h2>{d.focus}</h2></div><span className="detail-section-note">{d.focusNote}</span></div>
        {focusUnits.length ? <div className="detail-focus-grid">{focusUnits.map((unit, index) => { const isTank = tanks.some((x) => x.unit === unit); const title = champName(unit, lang); return <article className={`detail-focus-unit ${isTank ? 'tank' : 'damage'}`} key={`${unit.id}-${index}`}><ChampionIcon unit={unit} size="focus" lang={lang} onChampionHover={championHover} /><div className="detail-focus-info"><div className="detail-focus-role">{isTank ? d.tank : d.damage}</div><h3>{title}</h3><ItemIcons unit={unit} items={items} onItemHover={itemHover} /></div></article>; })}</div> : <p className="detail-muted">{d.noUnits}</p>}
      </section>
      <section className="detail-card"><div className="detail-section-heading"><div><span className="detail-eyebrow">{d.formation}</span><h2>{d.phases}</h2></div><div className="detail-phase-switch" role="tablist" aria-label={d.phases}>{['Early', 'Mid', 'Late'].map((name) => <button type="button" role="tab" aria-selected={phase === name} className={phase === name ? 'active' : ''} onClick={() => setPhase(name)} key={name}>{name}</button>)}</div></div>
        <div className="detail-board-frame"><div className="detail-board-labels"><span>{d.backline}</span><span>{d.frontline}</span></div><div className="detail-board" role="grid" aria-label={d.boardLabel(phase)}>{board.map((row, r) => <div className={`detail-board-row ${r % 2 === 1 ? 'row-offset' : ''}`} role="row" key={r}>{row.map((unit, c) => { const shown = unit && phaseVisible(unit); return <div key={`${r}-${c}`} role="gridcell" className={`detail-hex-cell ${unit && !shown ? 'phase-dim' : ''}`} {...(shown ? championHover(unit) : {})}><div className={`detail-hex ${shown ? 'occupied' : 'empty-hex'}`} style={shown ? { '--hex-color': COST_COLOR[Number(CHAMP[unit.id]?.cost)] || '#5f8fd8' } : undefined}>{shown ? <div className="detail-hex-inner"><ChampionIcon unit={unit} size="hex" lang={lang} onChampionHover={championHover} /></div> : <div className="detail-hex-empty-inner" />}</div>{shown && itemNames(unit).length > 0 && <ItemIcons unit={unit} items={items} className="hex-items" onItemHover={itemHover} />}</div>; })}</div>)}</div></div><p className="detail-board-note">{d.boardNote}</p>
      </section>
      {emblems.length > 0 && <section className="detail-card"><div className="detail-section-heading"><div><span className="detail-eyebrow">{d.emblems}</span><h2>{d.emblemsTitle}</h2></div><span className="detail-section-note">{d.emblemsNote}</span></div><div className="detail-emblem-list">{emblems.map(({ unit, info }, index) => { const traitName = info.name || info.apiName.replace(/^.*?Emblem(?:Item)?[_-]?/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ') || (lang === 'de' ? 'Emblem' : 'Emblem'); const name = champName(unit, lang); return <div className="detail-emblem-row" key={`${unit.id}-${info.apiName}-${index}`}><span className="detail-emblem-icon" title={info.name || info.apiName}><SafeImage src={info.icon} alt={info.name || info.apiName} fallback="◈" /></span><span className="detail-emblem-trait"><b>{traitName}</b><small>{name}</small></span></div>; })}</div></section>}
      {optional.length > 0 && <section className="detail-card"><div className="detail-section-heading"><div><span className="detail-eyebrow">{d.optional}</span><h2>{d.optionalTitle}</h2></div></div><div className="detail-optional-list">{optional.map((unit, index) => { const name = champName(unit, lang); return <div className="detail-optional-unit" key={`${unit.id}-${index}`}><ChampionIcon unit={unit} size="optional" lang={lang} onChampionHover={championHover} /><span>{name}</span><ItemIcons unit={unit} items={items} onItemHover={itemHover} /></div>; })}</div></section>}
    </div>}
    <FixedTooltip value={tooltip} />
  </main>;
}
export default DetailView;
