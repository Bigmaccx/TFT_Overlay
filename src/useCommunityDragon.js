import { useEffect, useState } from 'react';

/*
 * Lädt die aktuellen TFT-Daten (immer aktuelles Set) von Community Dragon.
 *
 * Rückgabe von useCommunityDragon():
 *   { setName, data }
 *     - Beim Laden:   { setName: null, data: null }
 *     - Erfolg:       { setName: 'Set <Nr> – <Name>' oder null, data: <komplettes JSON> }
 *     - Fehler:       { setName: 'offline', data: null }
 *
 * Hinweis: Laut Codesuche ist dieser Hook aktuell nirgends eingebunden
 * (useGameData.js nutzt lokale JSONs, CommunityDragon nur noch für Icon-URLs).
 * Vor einer Löschung müssen main.jsx und alle Imports gezielt geprüft werden.
 */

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
      .catch((err) => {
        // Netzwerkfehler oder ungültiges JSON: Zustand 'offline' setzen, Fehler sichtbar loggen.
        console.warn('useCommunityDragon: Laden fehlgeschlagen', err);
        if (on) setState({ setName: 'offline', data: null });
      });
    return () => { on = false; };
  }, []);
  return state;
}
