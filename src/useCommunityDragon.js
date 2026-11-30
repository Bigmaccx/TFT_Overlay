import { useEffect, useState } from 'react';

// Lädt die aktuellen TFT-Daten (immer aktuelles Set) von Community Dragon
const URL = 'https://raw.communitydragon.org/latest/cdragon/tft/de_de.json';

export function useCommunityDragon() {
  const [state, setState] = useState({ setName: null, data: null });
  useEffect(() => {
    let on = true;
    fetch(URL)
      .then((r) => r.json())
      .then((d) => {
        if (!on) return;
        const sets = d.sets || {};
        const keys = Object.keys(sets).map(Number).sort((a, b) => b - a);
        const latest = sets[String(keys[0])];
        setState({ setName: latest ? `Set ${keys[0]} – ${latest.name}` : null, data: d });
      })
      .catch(() => on && setState({ setName: 'offline', data: null }));
    return () => { on = false; };
  }, []);
  return state;
}
