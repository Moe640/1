import { useEffect, useState } from 'react';
import { alsIso } from './datum';

const jetzt = () => new Date();

/** Aktueller Tag und Stunde. Springt auch dann um, wenn das Fenster über Nacht offen bleibt. */
export const useHeute = (): { heute: string; stunde: number } => {
  const [t, setT] = useState(jetzt);
  useEffect(() => {
    const neu = () => setT((alt) => { const n = jetzt(); return alsIso(n) === alsIso(alt) && n.getHours() === alt.getHours() && n.getMinutes() === alt.getMinutes() ? alt : n; });
    const i = setInterval(neu, 15_000);
    document.addEventListener('visibilitychange', neu);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', neu); };
  }, []);
  return { heute: alsIso(t), stunde: t.getHours() };
};

/** Adresse nach dem #, zum Beispiel "#/projekt/abc". Funktioniert auch als lokale Datei und mit der Zurück-Taste. */
export const useRoute = (): string[] => {
  const lesen = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [r, setR] = useState(lesen);
  useEffect(() => {
    const h = () => { setR(lesen()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  return r.length ? r : ['heute'];
};
export const gehe = (ziel: string) => { location.hash = `#/${ziel}`; };
