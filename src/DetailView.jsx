import React, { useEffect, useMemo, useState } from 'react';
import champions from './data/champions.json';
import { useCommunityDragon } from './useCommunityDragon.js';

const CHAMP = Object.fromEntries(champions.champions.map((c) => [c.apiName, c]));
const CDRAGON = 'https://raw.communitydragon.org/latest/game/';
const assetUrl = (p) => p ? CDRAGON + String(p).toLowerCase().replace(/\.(tex|dds)$/, '.png') : null;
function lookups(data) {
  const items = {};
  (data?.items || []).forEach((it) => { if (it?.apiName) items[it.apiName] = { name: it.name || it.apiName, icon: assetUrl(it.icon) }; });
  return items;
}
function Tier({ value }) { return value ? <span className="detail-tier">{value}</span> : null; }

export default function DetailView() {
  const [comp, setComp] = useState(null);
  const cdn = useCommunityDragon();
  const items = useMemo(() => lookups(cdn.data), [cdn.data]);
  useEffect(() => {
    let active = true;
    window.tft?.getDetailComp?.().then((v) => { if (active) setComp(v); }).catch(() => {});
    const off = window.tft?.onDetailComp?.((v) => setComp(v));
    return () => { active = false; off?.(); };
  }, []);
  const units = (comp?.units || []).filter(Boolean);
  const core = units.filter((u) => (u.items || []).length >= Math.max(2, ...units.map((x) => (x.items || []).length)));
  const phaseUnits = [
    { title: 'Early', hint: 'Günstige Einheiten und Frontline stabilisieren', units: units.filter((u) => Number(CHAMP[u.id]?.cost) <= 2) },
    { title: 'Mid', hint: 'Übergang über 3–4-Kosten-Einheiten', units: units.filter((u) => [3, 4].includes(Number(CHAMP[u.id]?.cost))) },
    { title: 'Late', hint: '5-Kosten-Einheiten und Kern-Items', units: units.filter((u) => Number(CHAMP[u.id]?.cost) >= 5 || core.includes(u)) }
  ];
  return <main className="detail-shell">
    <header className="detail-header drag"><div><strong>Comp-Details</strong><div className="detail-subtitle">Strategie und Statistiken</div></div><button className="detail-close no-drag" onClick={() => window.tft?.closeDetail?.()} aria-label="Schließen">✕</button></header>
    {!comp ? <p className="detail-empty">Noch keine Comp-Daten verfügbar.</p> : <div className="detail-content no-drag">
      <section className="detail-title"><h1>{comp.name || units.slice(0, 3).map((u) => u.name_de || u.name_en || CHAMP[u.id]?.de || CHAMP[u.id]?.en || u.id).join(' / ') || 'Team-Komposition'}</h1><Tier value={comp.tier} /></section>
      <div className="detail-stats">{[['Ø Platz', comp.avgPlacement], ['Top 4', comp.top4Rate], ['Sieg', comp.winRate], ['Pick', comp.pickRate], ['Spiele', comp.games]].map(([label, val]) => <div key={label}><span>{label}</span><b>{val == null ? '–' : label === 'Spiele' ? val : `${Number(val).toFixed(1)}${label === 'Ø Platz' ? '' : '%'}`}</b></div>)}</div>
      <h2>Gameplan</h2>
      {phaseUnits.map(({ title, hint, units: phase }) => <section className="detail-phase" key={title}><h3>{title}</h3><p>{hint}</p><div className="detail-champs">{phase.length ? phase.map((u, index) => { const c = CHAMP[u.id] || {}; const name = c.de || c.en || u.name_de || u.name_en || u.id; return <div className="detail-champ" key={`${u.id}-${index}`}><span>{name}{c.cost != null ? ` · ${c.cost}¢` : ''}</span>{(core.includes(u) ? (u.items || []) : []).map((id) => { const it = items[id]; return <span className="detail-item" title={it?.name || id} key={id}>{it?.icon && <img src={it.icon} alt=""/>}{it?.name || id}</span>; })}</div>; }) : <span className="detail-muted">Keine Einheiten aus diesen Phasen in den Daten.</span>}</div></section>)}
    </div>}
  </main>;
}
