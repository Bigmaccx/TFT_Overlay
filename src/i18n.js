import { useEffect, useState } from 'react';

/*
 * Übersetzungen für das Overlay.
 *
 * Struktur von STRINGS:
 *   STRINGS[lang][key] -> string ODER Funktion (z. B. tier)
 * Regel: Jeder Key muss in 'de' UND 'en' existieren, sonst fehlt der Text
 * in einer Sprache (es gibt keinen Key-Fallback, nur den Sprach-Fallback).
 *
 * Hook: useLanguage() -> { lang, setLang, t }
 *   - lang:    aktuelle Sprache ('de' | 'en')
 *   - setLang: Sprache wechseln (wird in localStorage gespeichert)
 *   - t:       Textobjekt der aktuellen Sprache
 */

const KEY = 'tft-overlay-lang';
const DEFAULT_LANG = 'de';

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
    // tier(t): erhält die Tier-Bezeichnung (z. B. 'S') und liefert die Gruppenüberschrift ('S-TIER').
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
    // tier(t): receives the tier label (e.g. 'S') and returns the group heading ('S-TIER').
    tier: (t) => `${t}-TIER`,
    other: 'OTHER',
    updated: 'Updated',
  },
};

function readSaved() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'de' || saved === 'en') return saved;
  } catch (err) {
    // localStorage kann fehlen oder gesperrt sein (Electron-Kontext, Privatmodus).
    // Kein Abbruch: Es wird die Standardsprache verwendet.
    console.warn('[i18n] Gespeicherte Sprache konnte nicht gelesen werden:', err);
  }
  return DEFAULT_LANG;
}

export function useLanguage() {
  const [lang, setLang] = useState(readSaved);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, lang);
    } catch (err) {
      // Speichern ist optional: Die Auswahl gilt weiter für diese Sitzung,
      // geht aber beim nächsten Start verloren.
      console.warn('[i18n] Sprache konnte nicht gespeichert werden:', err);
    }
  }, [lang]);
  const t = STRINGS[lang] || STRINGS[DEFAULT_LANG];
  return { lang, setLang, t };
}
