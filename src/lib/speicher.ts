import { useSyncExternalStore } from 'react';
import { leer, type Zustand } from './typen';
import { pruefeZustand } from './importieren';

const SCHLUESSEL = 'lifeos.v1';

let zustand: Zustand = leer();
let vorher: Zustand | null = null; // für "Rückgängig"
let fehler: string | null = null;
const hoerer = new Set<() => void>();
const melden = () => hoerer.forEach((h) => h());

const laden = () => {
  let roh: string | null = null;
  try {
    roh = localStorage.getItem(SCHLUESSEL);
    zustand = roh ? pruefeZustand(JSON.parse(roh)) : leer();
  } catch {
    // Kaputte Daten nie überschreiben: erst beiseitelegen, dann leer starten.
    try { if (roh) localStorage.setItem(`${SCHLUESSEL}.defekt`, roh); } catch { /* Speicher gesperrt */ }
    zustand = leer();
    fehler = roh
      ? 'Deine gespeicherten Daten waren nicht lesbar. Sie liegen unverändert als „lifeos.v1.defekt“ im Browser. Spiel am besten deine letzte Sicherung ein.'
      : 'Der Browser erlaubt hier kein Speichern. Was du einträgst, ist nach dem Schließen weg.';
  }
};
laden();

const sichern = () => {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(zustand));
    if (fehler?.startsWith('Speichern')) fehler = null;
  } catch {
    fehler = 'Speichern hat nicht geklappt. Lade unter Einstellungen eine Sicherung herunter, bevor du das Fenster schließt.';
  }
};

/** Einziger Weg, Daten zu ändern: Kopie bearbeiten, sichern, neu zeichnen. */
export const aendern = (f: (z: Zustand) => void) => {
  const kopie = structuredClone(zustand);
  f(kopie);
  vorher = zustand;
  zustand = kopie;
  sichern();
  melden();
};
export const ersetzen = (neu: Zustand) => { vorher = zustand; zustand = neu; sichern(); melden(); };
/** Merkt sich den Stand von jetzt und gibt eine Funktion zurück, die genau dorthin zurückspringt. */
export const rueckgaengig = (): (() => void) => {
  const ziel = vorher;
  return () => { if (ziel) ersetzen(ziel); };
};
export const lesen = () => zustand;
export const fehlerWeg = () => { fehler = null; melden(); };

const abo = (h: () => void) => { hoerer.add(h); return () => { hoerer.delete(h); }; };
export const useZustand = () => useSyncExternalStore(abo, () => zustand);
export const useFehler = () => useSyncExternalStore(abo, () => fehler);

// Zweites Fenster offen? Dann dessen Stand übernehmen statt ihn zu überschreiben.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => { if (e.key === SCHLUESSEL) { laden(); melden(); } });
