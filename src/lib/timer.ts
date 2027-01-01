import { useEffect, useSyncExternalStore } from 'react';
import { alsIso } from './datum';
import { aendern } from './speicher';
import { neueId } from './rechnen';

// Der Fokus-Timer merkt sich den Endzeitpunkt. So übersteht er Neuladen und gedrosselte Hintergrund-Tabs.
const SCHLUESSEL = 'lifeos.timer';
export const LAENGE = 25 * 60;
interface Timer { bis: number | null; rest: number; projektId: string | null }
const start = (): Timer => ({ bis: null, rest: LAENGE, projektId: null });

const ausSpeicher = (): Timer => {
  try { return { ...start(), ...JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '{}') }; } catch { return start(); }
};
let timer = ausSpeicher();
const hoerer = new Set<() => void>();
const setze = (t: Timer) => {
  timer = t;
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(t)); } catch { /* läuft dann nur bis zum Neuladen */ }
  hoerer.forEach((h) => h());
};

export const restSekunden = (t: Timer = timer) => (t.bis ? Math.max(0, Math.ceil((t.bis - Date.now()) / 1000)) : t.rest);
const buche = (sekunden: number, am: Date) => {
  const minuten = Math.round(sekunden / 60);
  if (minuten >= 1) aendern((z) => { z.zeiten.push({ id: neueId(), datum: alsIso(am), projektId: timer.projektId, minuten }); });
  return minuten;
};

export const timerTasten = {
  start: (projektId: string | null = timer.projektId) => setze({ ...timer, projektId, bis: Date.now() + restSekunden() * 1000 }),
  pause: () => setze({ ...timer, rest: restSekunden(), bis: null }),
  zurueck: () => setze({ ...start(), projektId: timer.projektId }),
  projekt: (projektId: string | null) => setze({ ...timer, projektId }),
  /** Früher Schluss: nur die wirklich gelaufene Zeit zählt. */
  buchen: () => { const m = buche(LAENGE - restSekunden(), new Date()); setze({ ...start(), projektId: timer.projektId }); return m; },
};

/** Läuft einmal zentral und bucht die Zeit, sobald der Timer durch ist, auch wenn das Fenster zwischendurch zu war. */
export const useTimerWaechter = (fertig: (minuten: number) => void) => {
  useEffect(() => {
    const pruefen = () => {
      if (!timer.bis) return;
      if (Date.now() < timer.bis) { hoerer.forEach((h) => h()); return; }
      const gespeichert = ausSpeicher();
      if (gespeichert.bis !== timer.bis) { timer = gespeichert; return; } // ein zweites Fenster hat schon gebucht
      const ende = new Date(timer.bis), projektId = timer.projektId;
      const m = buche(LAENGE, ende);
      setze({ ...start(), projektId });
      fertig(m);
    };
    pruefen();
    const i = setInterval(pruefen, 1000);
    return () => clearInterval(i);
  }, [fertig]);
};

let schnappschuss = '';
let wert = { laeuft: false, rest: LAENGE, projektId: null as string | null };
const lesen = () => {
  const neu = { laeuft: timer.bis !== null, rest: restSekunden(), projektId: timer.projektId };
  const s = JSON.stringify(neu);
  if (s !== schnappschuss) { schnappschuss = s; wert = neu; }
  return wert;
};
export const useTimer = () => useSyncExternalStore((h) => { hoerer.add(h); return () => { hoerer.delete(h); }; }, lesen);
export const uhr = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
