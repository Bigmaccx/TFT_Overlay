import React, { useEffect, useState } from 'react';
import { LIVE_POLL_INTERVAL_MS } from './constants.js';

// Statuspunkt für das Live-Spiel: grün = TFT-Spiel aktiv, rot = kein Spiel / API nicht erreichbar.
// Kapselt den Poll (window.tft.liveGame) samt Fehlerbehandlung.
// Die Texte kommen als Props (liveLabel / noGameLabel), damit die Komponente
// selbst kein useLanguage aufrufen muss.
export default function StatusDot({ liveLabel, noGameLabel }) {
  const [live, setLive] = useState(null);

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

  return (
    <span className={`w-2 h-2 rounded-full ${live ? 'bg-green-400' : 'bg-red-400'}`} title={live ? liveLabel : noGameLabel} />
  );
}
