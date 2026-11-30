import React, { useEffect, useMemo, useState } from 'react';
import augments from './data/augments.json';
import compData from './data/comps.json';
import champions from './data/champions.json';
import { useCommunityDragon } from './useCommunityDragon.js';
import Splash from './Splash.jsx';
import DetailView from './DetailView.jsx';

const CHAMP = Object.fromEntries(champions.champions.map((c) => [c.apiName, c]));
// Nur gültige Comps übernehmen (Objekte mit units-Array)
const rawComps = Array.isArray(compData) ? compData : (compData?.comps || []);
const comps = rawComps.filter((c) => c && Array.isArray(c.units));

const TIER_COLOR = { S: '#f5c542', A: '#7c5cff', B: '#3fa7ff', C: '#8a8fb0' };
const COST_COLOR = { 1: '#8a8fb0', 2: '#3ddc84', 3: '#3fa7ff', 4: '#b16cff', 5: '#f5c542' };

const CDRAGON_ASSETS = 'https://raw.communitydragon.org/latest/game/';

// Icon-Pfad aus den CDragon-Daten in eine URL umwandeln
function iconUrl(path) {
  if (!path) return null;
  return CDRAGON_ASSETS + String(path).toLowerCase().replace(/\.(tex|dds)$/, '.png');
}

// Nachschlagetabellen (apiName -> {name, icon}) aus den CDragon-Daten bauen.
// Schlüssel werden klein geschrieben, damit Groß-/Kleinschreibung nicht stört.
function buildLookups(data) {
  const items = {};
  const traits = {};
  if (!data) return { items, traits };
  (data.items || []).forEach((it) => {
    if (it?.apiName) items[it.apiName] = { name: it.name, icon: iconUrl(it.icon) };
  });
  const latestKey = Object.keys(data.sets || {}).map(Number).sort((a, b) => b - a)[0];
  const latest = data.sets?.[String(latestKey)];
  (latest?.traits || []).forEach((t) => {
    if (t?.apiName) traits[String(t.apiName).toLowerCase()] = { name: t.name, icon: iconUrl(t.icon) };
  });
  return { items, traits };
}

// Rohen Trait-Schlüssel lesbar machen, falls CDragon nichts liefert:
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

function Tier({ t }) {
  if (!t) return null;
  return (
    <span className="inline-flex items-center justify-center w-6 h-6 rounded font-bold text-xs text-black"
      style={{ background: TIER_COLOR[t] || '#888' }}>{t}</span>
  );
}

function Augments() {
  const [stage, setStage] = useState('2-1');
  const list = augments.filter((a) => a.stages.includes(stage));
  return (
    <div>
      <div className="flex gap-2 mb-3 no-drag">
        {['2-1', '3-2', '4-2'].map((s) => (
          <button key={s} onClick={() => setStage(s)}
            className={`px-3 py-1 rounded text-sm ${stage === s ? 'bg-accent text-white' : 'bg-white/10'}`}>{s}</button>
        ))}
      </div>
      {list.map((a) => (
        <div key={a.name} className="flex items-center gap-3 p-2 mb-2 rounded-lg bg-white/5">
          <Tier t={a.tier} />
          <div className="flex-1">
            <div className="font-semibold text-sm">{a.name}</div>
            <div className="text-xs text-white/60">{a.desc}</div>
          </div>
          <div className="text-xs text-gold">{(a.avgPlace ?? 0).toFixed(2)}</div>
        </div>
      ))}
    </div>
  );
}

function ItemDot({ id, lookup }) {
  const it = lookup[id];
  const label = it?.name || id;
  return it?.icon ? (
    <img src={it.icon} alt={label} title={label} className="w-3.5 h-3.5 rounded-sm" />
  ) : (
    <span className="w-3 h-3 rounded-sm bg-white/20" title={label} />
  );
}

// Kern-Champion = Unit mit der maximalen Itemanzahl in der Comp (mindestens 2 Items).
// Bei mehreren Units mit dem Maximum gelten alle als Kern.
function isCore(u, comp) {
  const max = Math.max(0, ...comp.units.filter(Boolean).map((x) => (x.items || []).length));
  if (max < 2) return false;
  return (u.items || []).length === max;
}

// Stern-Badges sind nur eine Heuristik: Die Quelldaten enthalten Häufigkeiten, keine Sterne-Level.
function starEstimate(u, cost, core) {
  const total = Math.max(1, comps.find((c) => c.units?.some((unit) => unit === u))?.units?.reduce((n, unit) => n + (Number(unit?.count) || 0), 0) || 1);
  const share = (Number(u.count) || 0) / total;
  if (cost <= 2) return share >= 0.35 ? 3 : 0;
  if (cost === 3) return share >= 0.4 ? 3 : share >= 0.18 ? 2 : 0;
  return cost >= 4 && core ? 2 : 0;
}

function ChampTile({ u, items, core }) {
  const [hover, setHover] = useState(false);
  const info = CHAMP[u.id] || {};
  const name = info.name || info.de || info.en || u.name_de || u.name_en || u.id || '?';
  const cost = info.cost;
  const color = COST_COLOR[cost] || '#888';
  const itemList = u.items || [];
  const stars = starEstimate(u, cost, core);
  const itemNames = itemList.map((it) => items[it]?.name || it);
  return (
    <div className="relative flex flex-col items-center"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="relative w-12 h-12 rounded-md flex items-center justify-center text-sm font-bold bg-black/40 overflow-hidden"
        style={{ border: `2px solid ${color}` }}>
        {info.icon ? <img src={info.icon} alt={name} className="w-full h-full object-cover" /> : name.charAt(0)}
        {stars > 0 && <span className="star-badge" aria-label={`${stars} Sterne`}>{'★'.repeat(stars)}</span>}
      </div>
      <div className="flex gap-0.5 mt-0.5">
        {/* Kern-Champions: volle Itemliste; übrige: nur das erste Item als Hinweis */}
        {(core ? itemList : itemList.slice(0, 1)).map((it) => <ItemDot key={it} id={it} lookup={items} />)}
      </div>
      {hover && (
        <div className="absolute z-10 bottom-full mb-2 w-48 p-2 rounded-lg bg-black/90 border border-white/20 text-xs">
          <div className="font-semibold">{name} {cost != null && <span style={{ color }}>({cost}¢)</span>}</div>
          {u.count > 1 && <div className="text-white/60">Häufigkeit in Boards: {u.count}×</div>}
          <div className="text-gold">{core ? 'Kern-Items:' : 'Empfohlene Items:'}</div>
          <div>{itemNames.join(', ') || '–'}</div>
        </div>
      )}
    </div>
  );
}

function Comps({ cdn }) {
  const { items, traits } = useMemo(() => buildLookups(cdn.data), [cdn.data]);
  // comps.json liefert den Trait-Schlüssel im Feld "name" (z. B. DA_Juggernaut18)
  const traitName = (t) => {
    const key = String(t?.apiName || t?.id || t?.name || '').toLowerCase();
    return traits[key]?.name || prettyTrait(t?.apiName || t?.id || t?.name);
  };
  return (
    <div>
      {comps.map((c, i) => (
        <div key={i} onClick={() => window.tft?.openDetail?.(c)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') window.tft?.openDetail?.(c); }} className="p-3 mb-2 rounded-lg bg-white/5 cursor-pointer hover:bg-white/10 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <div className="font-semibold text-sm">{c.name || (c.traits || []).map(traitName).filter(Boolean).join(' / ') || `Comp ${i + 1}`}</div>
            <Tier t={c.tier} />
          </div>
          <div className="flex flex-wrap gap-2">
            {[...c.units.filter(Boolean)].sort((a, b) => {
              const ca = CHAMP[a.id]?.cost; const cb = CHAMP[b.id]?.cost;
              if (ca == null && cb == null) return (Number(b.count) || 0) - (Number(a.count) || 0);
              if (ca == null) return 1; if (cb == null) return -1;
              return ca - cb || (Number(b.count) || 0) - (Number(a.count) || 0);
            }).map((u, j) => (
              <ChampTile key={`${u.id}-${j}`} u={u} items={items} core={isCore(u, c)} />
            ))}
          </div>
        </div>
      ))}
      <div className="text-[10px] text-white/40 mt-2">Set: {cdn.setName || 'lädt…'}</div>
    </div>
  );
}

function MainOverlay() {
  const [tab, setTab] = useState('augments');
  const [live, setLive] = useState(null);
  const [showSplash, setShowSplash] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [version, setVersion] = useState('');
  const cdn = useCommunityDragon();

  useEffect(() => {
    let on = true;
    const poll = async () => {
      if (!window.tft) return;
      const g = await window.tft.liveGame();
      if (on) setLive(g);
    };
    poll();
    const id = setInterval(poll, 3000);
    return () => { on = false; clearInterval(id); };
  }, []);

  // App-Version aus Electron lesen
  useEffect(() => {
    window.tft?.version?.().then(setVersion).catch(() => {});
  }, []);

  // Layout-Reset (F4 aus Electron): Tab zurück auf Standard
  useEffect(() => {
    const off = window.tft?.onLayoutReset?.(() => setTab('augments'));
    return () => { if (off) off(); };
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
          <span className={`w-2 h-2 rounded-full ${live ? 'bg-green-400' : 'bg-red-400'}`} title={live ? 'Spiel erkannt' : 'Kein Spiel'} />
          <button onClick={() => window.tft?.resetLayout?.()} title="Layout zurücksetzen (F4)" className="text-white/50 hover:text-white">⟲</button>
          <button onClick={() => window.tft?.quit()} className="text-white/50 hover:text-white">✕</button>
        </div>
      </div>
      <div className="flex gap-2 mb-3 no-drag">
        {[['augments', 'Augments'], ['comps', 'Comps']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`flex-1 py-1.5 rounded text-sm ${tab === k ? 'bg-accent' : 'bg-white/10'}`}>{l}</button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto no-drag">
        {tab === 'augments' ? <Augments /> : <Comps cdn={cdn} />}
      </div>
      <div className="flex items-center justify-between text-[10px] text-white/40 mt-2">
        <span>F2 = Ein-/Ausblenden · F4 = Reset</span>
        {version && <span className="no-drag cursor-default" title={`TFT Overlay Version ${version}`}>v{version}</span>}
      </div>
    </div>
  );
}

export default function App() {
  return window.location.hash === '#/detail' ? <DetailView /> : <MainOverlay />;
}
