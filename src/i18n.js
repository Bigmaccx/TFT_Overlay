import { useEffect, useState } from 'react';

const KEY = 'tft-overlay-lang';

const STRINGS = {
  de: {
    settings: 'Einstellungen',
    language: 'Sprache',
    noComps: 'Noch keine Comps verfügbar.',
    setLoading: 'lädt…',
    hideHint: 'F2 = Ein-/Ausblenden · F4 = Reset',
    coreItems: 'Kern-Items:',
    recommendedItems: 'Empfohlene Items:',
    times: '×',
    live: 'Spiel erkannt',
    noGame: 'Kein Spiel',
    resetLayout: 'Layout zurücksetzen (F4)',
    tier: (t) => `${t}-TIER`,
    other: 'WEITERE',
    updated: 'Stand',
  },
  en: {
    settings: 'Settings',
    language: 'Language',
    noComps: 'No comps available yet.',
    setLoading: 'loading…',
    hideHint: 'F2 = show/hide · F4 = reset',
    coreItems: 'Core items:',
    recommendedItems: 'Recommended items:',
    times: '×',
    live: 'Game detected',
    noGame: 'No game',
    resetLayout: 'Reset layout (F4)',
    tier: (t) => `${t}-TIER`,
    other: 'OTHER',
    updated: 'Updated',
  },
};

function readSaved() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'de' || saved === 'en') return saved;
  } catch {}
  return 'de';
}

export function useLanguage() {
  const [lang, setLang] = useState(readSaved);
  useEffect(() => {
    try { localStorage.setItem(KEY, lang); } catch {}
  }, [lang]);
  const t = STRINGS[lang] || STRINGS.de;
  return { lang, setLang, t };
}
