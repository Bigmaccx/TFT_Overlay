import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import compData from './data/comps.json';
import champions from './data/champions.json';
import Splash from './Splash.jsx';
import DetailView from './DetailView.jsx';
import { useGameData } from './useGameData.js';
import { useLanguage } from './i18n.js';
import {
  TIER_ORDER,
  TIER_COLOR,
  COST_COLOR,
  FALLBACK_TIER_COLOR,
  FALLBACK_COST_COLOR,
  LIVE_POLL_INTERVAL_MS,
  TRAIT_STYLE_STEPS,
  TRAIT_STYLE_FALLBACK,
} from './constants.js';

const CHAMP = Object.fromEntries((Array.isArray(champions?.champions) ? champions.champions : []).filter((c) => c && typeof c === 'object').map((c) => [c.apiName, c]));
// Nur gültige Comps übernehmen (Objekte mit units-Array)
const rawComps = Array.isArray(compData) ? compData : (Array.isArray(compData?.comps) ? compData.comps : []);
const comps = rawComps.filter((c) => c && typeof c === 'object' && Array.isArray(c.units));

// Rohen Trait-Schlüssel lesbar machen, falls die lokalen Daten nichts liefern:
// "DA_18_Greenfather" -> "Greenfather", "DA_Juggernaut18" -> "Juggernaut"
function prettyTrait(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/^DA_/, '')
    .replace(/^\d+_/, '')
    .replace(/_?UniqueTrait$/i, '')
    .replace(/\d+$/, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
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

function Tier({ t }) {
  if (!t) return null;
  return (
    <span className="inline-flex items-center justify-center w-6 h-6 rounded font-bold text-xs text-black"
      style={{ background: TIER_COLOR[t] || FALLBACK_TIER_COLOR }}>{t}</span>
  );
}

// Artefakte werden primär über das isArtifact-Flag aus items.json erkannt.
// Die Regex bleibt nur als Fallback für unaufgelöste IDs.
// Schnittstelle: Ein späteres zentrales Item-Register (siehe TODO(item-register)
// in constants.js) soll hier die einzige Quelle für Namen, Icons und isArtifact werden.
const isArtifactId = (id) => /artifact/i.test(String(id || ''));

function ItemDot({ id, lookup, norm, showTooltip, moveTooltip, hideTooltip }) {
  const it = lookup[norm(id)];
  const label = it?.name || id;
  const events = { onMouseEnter: (e) => { e.stopPropagation(); showTooltip(e, { title: label }); }, onMouseMove: (e) => { e.stopPropagation(); moveTooltip(e); }, onMouseLeave: hideTooltip };
  if (it?.icon) return <img src={it.icon} alt={label} className="w-[18px] h-[18px] rounded-sm" {...events} />;
  if (it?.isArtifact || (!it && isArtifactId(id))) {
    return <span className="w-[18px] h-[18px] rounded-sm bg-white/20 text-[11px] leading-[18px] text-center text-gold" {...events}>⚡</span>;
  }
  return <span className="w-3 h-3 rounded-sm bg-white/20" {...events} />;
}

// Kern-Champion = Unit mit der maximalen Itemanzahl in der Comp (mindestens 2 Items).
// Bei mehreren Units mit dem Maximum gelten alle als Kern.
function isCore(u, comp) {
  const max = Math.max(0, ...comp.units.filter(Boolean).map((x) => (x.items || []).length));
  if (max < 2) return false;
  return (u.items || []).length === max;
}

// Stern-Badges sind nur eine Heuristik: Die Quelldaten enthalten Häufigkeiten, keine Sterne-Level.
// Schnittstelle: Sobald Stats-JSONs vorliegen (siehe TODO(stats-json) in constants.js),
// soll diese Heuristik durch echte Werte ersetzt werden.
function starEstimate(u, cost, core, comp) {
  const total = Math.max(1, (comp?.units || []).reduce((n, unit) => n + (Number(unit?.count) || 0), 0) || 1);
  const share = (Number(u.count) || 0) / total;
  if (cost <= 2) return share >= 0.35 ? 3 : 0;
  if (cost === 3) return share >= 0.4 ? 3 : share >= 0.18 ? 2 : 0;
  return cost >= 4 && core ? 2 : 0;
}

function ChampTile({ u, items, norm, core, comp, lang, t, showTooltip, moveTooltip, hideTooltip }) {
  const info = CHAMP[u.id] || {};
  const name = info[lang] || info.de || info.en || u[`name_${lang}`] || u.name_de || u.name_en || u.id || '?';
  const cost = info.cost;
  const color = COST_COLOR[cost] || FALLBACK_COST_COLOR;
  const itemList = u.items || [];
  const stars = starEstimate(u, cost, core, comp);
  const itemNames = itemList.map((it) => items[norm(it)]?.name || it);
  return (
    <div className="relative flex flex-col items-center shrink-0"
      onMouseEnter={(e) => showTooltip(e, { title: name, cost, items: itemNames })} onMouseMove={moveTooltip} onMouseLeave={hideTooltip}>
      {/* Kern-Champions: dickerer Rahmen + Leuchtrand in der Kostenfarbe */}
      <div className="relative w-10 h-10 rounded-md flex items-center justify-center text-sm font-bold bg-black/40"
        style={{ border: `${core ? 3 : 2}px solid ${color}`, boxShadow: core ? `0 0 10px ${color}` : undefined }}>
        {info.icon ? <img src={info.icon} alt={name} className="w-full h-full object-cover rounded-[4px]" /> : name.charAt(0)}
        {stars > 0 && <span className="star-badge" aria-label={`${stars} ★`}>{'★'.repeat(stars)}</span>}
      </div>
      <div className="flex gap-0.5 mt-0.5 min-h-[18px]">
        {/* Kern-Champions: volle Itemliste; übrige: keine Items in der Übersicht */}
        {core ? itemList.map((it) => <ItemDot key={it} id={it} lookup={items} norm={norm} showTooltip={showTooltip} moveTooltip={moveTooltip} hideTooltip={hideTooltip} />) : null}
      </div>
      <div className="champ-label">{name}</div>
    </div>
  );
}

function sortUnits(units) {
  return [...units.filter(Boolean)].sort((a, b) => {
    const ca = CHAMP[a.id]?.cost; const cb = CHAMP[b.id]?.cost;
    if (ca == null && cb == null) return (Number(b.count) || 0) - (Number(a.count) || 0);
    if (ca == null) return 1; if (cb == null) return -1;
    return ca - cb || (Number(b.count) || 0) - (Number(a.count) || 0);
  });
}

const TRAIT_STYLE = (n, max) => {
  // Farbe nach Stufe: Anteil an der höchsten Anzahl in der Comp
  const r = max ? n / max : 0;
  const step = TRAIT_STYLE_STEPS.find((s) => r >= s.minRatio);
  return step ? { bg: step.bg, fg: step.fg } : TRAIT_STYLE_FALLBACK;
};

function TraitBar({ comp, traitName, traits }) {
  const list = (Array.isArray(comp.traits) ? comp.traits : [])
    .filter((t) => t && Number(t.units ?? t.count) > 0)
    .map((t) => ({
      key: t.apiName || t.id || t.name,
      n: Number(t.units ?? t.count),
      label: traitName(t),
      icon: traits[String(t.apiName || t.id || t.name || '').toLowerCase()]?.icon,
    }))
    .sort((a, b) => b.n - a.n);
  if (!list.length) return null;
  const max = list[0].n;
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {list.map((t, i) => {
        const s = TRAIT_STYLE(t.n, max);
        return (
          <span key={`${t.key}-${i}`} title={t.label}
            className="inline-flex items-center gap-1 rounded-full pl-1 pr-2 py-0.5 text-[10px]"
            style={{ background: 'rgba(0,0,0,.28)', border: '1px solid rgba(255,255,255,.1)' }}>
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-sm font-bold"
              style={{ background: s.bg, color: s.fg, clipPath: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)' }}>{t.n}</span>
            <span className="text-white/80">{t.label}</span>
          </span>
        );
      })}
    </div>
  );
}

function CompCard({ c, i, items, norm, traits, traitName, lang, t, showTooltip, moveTooltip, hideTooltip }) {
  return (
    <div onClick={() => window.tft?.openDetail?.(c)} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') window.tft?.openDetail?.(c); }}
      className="p-3 mb-2 rounded-lg bg-white/5 cursor-pointer hover:bg-white/10 transition-colors">
      <div className="flex items-center justify-between mb-2">
        <div className="font-semibold text-sm">{c.name || (c.traits || []).map(traitName).filter(Boolean).join(' / ') || `Comp ${i + 1}`}</div>
        <Tier t={c.tier} />
      </div>
      {/* Alle Champions in einer Reihe, nach Kosten sortiert */}
      <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 px-1 pt-1">
        {sortUnits(c.units).map((u, j) => (
          <ChampTile key={`${u.id}-${j}`} u={u} items={items} norm={norm} core={isCore(u, c)} comp={c} lang={lang} t={t} showTooltip={showTooltip} moveTooltip={moveTooltip} hideTooltip={hideTooltip} />
        ))}
      </div>
      <TraitBar comp={c} traitName={traitName} traits={traits} />
    </div>
  );
}

function Comps({ game, lang, t }) {
  const { items, traits, normItemKey } = game;
  const [tooltip, setTooltip] = useState(null);
  const showTooltip = (e, content) => setTooltip({ ...content, x: e.clientX, y: e.clientY });
  const moveTooltip = (e) => setTooltip((v) => v ? { ...v, x: e.clientX, y: e.clientY } : v);
  const hideTooltip = () => setTooltip(null);
  // comps.json liefert den Trait-Schlüssel im Feld "name" (z. B. DA_Juggernaut18)
  const traitName = (tr) => {
    const key = String(tr?.apiName || tr?.id || tr?.name || '').toLowerCase();
    return traits[key]?.name || prettyTrait(tr?.apiName || tr?.id || tr?.name);
  };
  const groups = TIER_ORDER
    .map((tier) => ({ tier, list: comps.filter((c) => c.tier === tier) }))
    .filter((g) => g.list.length);
  const untiered = comps.filter((c) => !TIER_ORDER.includes(c.tier));
  if (untiered.length) groups.push({ tier: null, list: untiered });

  if (!comps.length) {
    return <div className="text-sm text-white/50 p-4 text-center">{t.noComps}</div>;
  }
  return (
    <div>
      {groups.map((g) => (
        <section key={g.tier || 'none'} className="mb-3">
          <div className="flex items-center gap-2 mb-1.5">
            {g.tier ? <Tier t={g.tier} /> : null}
            <span className="text-[11px] font-bold tracking-widest text-white/60">
              {g.tier ? t.tier(g.tier) : t.other}
            </span>
            <span className="text-[10px] text-white/30">{g.list.length}</span>
            <span className="flex-1 h-px bg-white/10" />
          </div>
          {g.list.map((c, i) => (
            <CompCard key={`${g.tier}-${i}`} c={c} i={i} items={items} norm={normItemKey} traits={traits} traitName={traitName} lang={lang} t={t} showTooltip={showTooltip} moveTooltip={moveTooltip} hideTooltip={hideTooltip} />
          ))}
        </section>
      ))}
      <div className="text-[10px] text-white/40 mt-2">
        Set: {game.setName || t.setLoading}{game.updatedAt ? ` · ${t.updated}: ${new Date(game.updatedAt).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US')}` : ''}
      </div>
      <FixedTooltip value={tooltip} />
    </div>
  );
}

function SettingsMenu({ lang, setLang, t }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} title={t.settings} aria-label={t.settings}
        className="text-white/50 hover:text-white">⚙️</button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-20 w-36 rounded-lg bg-black/90 border border-white/20 p-2 text-xs">
          <div className="text-white/50 mb-1 px-1">{t.language}</div>
          {[['de', 'Deutsch'], ['en', 'English']].map(([code, label]) => (
            <button key={code} onClick={() => { setLang(code); setOpen(false); }}
              className={`block w-full text-left px-2 py-1 rounded hover:bg-white/10 ${lang === code ? 'text-accent font-semibold' : 'text-white/80'}`}>
              {label}{lang === code ? ' ✓' : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MainOverlay() {
  const [live, setLive] = useState(null);
  const [showSplash, setShowSplash] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [version, setVersion] = useState('');
  const { lang, setLang, t } = useLanguage();
  const game = useGameData(lang);

  useEffect(() => {
    let on = true;
    const poll = async () => {
      if (!window.tft) return;
      try {
        const g = await window.tft.liveGame();
        if (on) setLive(g);
      } catch (err) {
        // Riot-Live-API nicht erreichbar (kein Spiel aktiv) -> Statuspunkt rot
        console.debug('[TFT Overlay] liveGame-Abfrage fehlgeschlagen:', err);
        if (on) setLive(null);
      }
    };
    poll();
    const id = setInterval(poll, LIVE_POLL_INTERVAL_MS);
    return () => { on = false; clearInterval(id); };
  }, []);

  // App-Version aus Electron lesen
  useEffect(() => {
    window.tft?.version?.().then(setVersion).catch(() => {});
  }, []);

  // F2 blendet das Overlay ein/aus
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        setHidden((h) => !h);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className={`relative h-full rounded-2xl bg-panel border border-white/10 p-3 flex flex-col ${hidden ? 'opacity-0 pointer-events-none' : ''}`}>
      {showSplash && <Splash onDone={() => setShowSplash(false)} />}
      <div className="drag flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 font-bold tracking-wide">
          <img src="./logo.jpeg" alt="Logo" className="w-8 h-8 rounded-full ring-1 ring-white/20" />
          <span>TFT <span className="text-accent">Overlay</span></span>
        </div>
        <div className="flex items-center gap-2 no-drag">
          <span className={`w-2 h-2 rounded-full ${live ? 'bg-green-400' : 'bg-red-400'}`} title={live ? t.live : t.noGame} />
          <SettingsMenu lang={lang} setLang={setLang} t={t} />
          <button onClick={() => window.tft?.resetLayout?.()} title={t.resetLayout} className="text-white/50 hover:text-white">⟲</button>
          <button onClick={() => window.tft?.quit()} className="text-white/50 hover:text-white">✕</button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto no-drag">
        <Comps game={game} lang={lang} t={t} />
      </div>
      <div className="flex items-center justify-between text-[10px] text-white/40 mt-2">
        <span>{t.hideHint}</span>
        {version && <span className="no-drag cursor-default" title={`TFT Overlay Version ${version}`}>v{version}</span>}
      </div>
    </div>
  );
}

export default function App() {
  return window.location.hash === '#/detail' ? <DetailView /> : <MainOverlay />;
}
