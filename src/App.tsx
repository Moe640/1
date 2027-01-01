import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CalendarRange, Hammer, Home, Lightbulb, Menu, Mountain, Newspaper, Piano, Plus, Repeat, Search, Settings } from 'lucide-react';
import { useHeute, useRoute } from './lib/haken';
import { fehlerWeg, lesen, useFehler, useZustand } from './lib/speicher';
import { fokusProjekt } from './lib/rechnen';
import { timerTasten, uhr, useTimer, useTimerWaechter } from './lib/timer';
import { alsDatum } from './lib/datum';
import { Fenster, melde, Meldungen } from './teile/ui';
import { Suche } from './teile/Suche';
import { Schnell, type Was } from './teile/Schnell';
import { Fokus } from './teile/Fokus';
import { Heute } from './ansichten/Heute';
import { Werkstatt } from './ansichten/Werkstatt';
import { ProjektSeite } from './ansichten/Projekt';
import { WocheSeite } from './ansichten/Woche';
import { Planer } from './ansichten/Planer';
import { Leben } from './ansichten/Leben';
import { Jahr } from './ansichten/Jahr';
import { Ideen } from './ansichten/Ideen';
import { Uebernahme } from './ansichten/Uebernahme';
import { Zeitung } from './ansichten/Zeitung';
import { Synth } from './ansichten/Synth';
import { EinstellungenSeite } from './ansichten/Einstellungen';

export type Overlay = 'suche' | 'fokus' | 'mehr' | Was | null;

export function App() {
  const route = useRoute();
  const { heute, stunde } = useHeute();
  const fehler = useFehler();
  const [offen, setOffen] = useState<Overlay>(null);
  const timer = useTimer();
  useTimerWaechter(useCallback((m: number) => melde(`Fokuszeit geschafft: ${m} Minuten gebucht`), []));

  // Kurztasten greifen nur, wenn gerade nirgends getippt wird und kein Fenster offen ist.
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const z = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || z.closest('input:not([type=range]), textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
      const ziel = ({ n: 'idee', t: 'aufgabe', '/': 'suche', f: 'fokus' } as Record<string, Overlay>)[e.key.toLowerCase()];
      if (ziel) { e.preventDefault(); setOffen(ziel); }
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, []);
  const aussehen = useZustand().einstellungen.aussehen;
  useEffect(() => {
    document.documentElement.dataset.aussehen = aussehen;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', { glas: '#FFF3E8', blau: '#0A3A7C', nacht: '#0B1017' }[aussehen]);
  }, [aussehen]);
  const pfad = route.join('/');
  useEffect(() => setOffen(null), [pfad]); // Seitenwechsel schließt offene Fenster

  const jahr = alsDatum(heute).getFullYear();
  const punkte = [
    ['heute', 'Heute', Home], ['werkstatt', 'Werkstatt', Hammer], ['planer', 'Planer', CalendarRange], ['woche', 'Woche', CalendarDays], ['leben', 'Leben', Repeat],
    ['jahr', `Mein ${jahr}`, Mountain], ['ideen', 'Ideen', Lightbulb], ['zeitung', 'Zeitung', Newspaper], ['synth', 'Synth', Piano], ['einstellungen', 'Einstellungen', Settings],
  ] as const;
  const hier = route[0] === 'projekt' ? 'werkstatt' : route[0];
  const punkt = ([ziel, name, Symbol]: (typeof punkte)[number]) => (
    <a key={ziel} href={`#/${ziel}`} className={hier === ziel ? 'hier' : ''} aria-current={hier === ziel ? 'page' : undefined}>
      <Symbol size={21} aria-hidden="true" /><span>{name}</span>
    </a>
  );
  const fokusStart = (projektId?: string | null) => { timerTasten.projekt(projektId ?? fokusProjekt(lesen())?.id ?? null); setOffen('fokus'); };

  const seite = () => {
    switch (route[0]) {
      case 'werkstatt': return <Werkstatt reiter={route[1]} oeffne={setOffen} />;
      case 'projekt': return <ProjektSeite key={route[1]} id={route[1]} heute={heute} fokus={fokusStart} />;
      case 'planer': return <Planer heute={heute} wahl={route[1]} />;
      case 'woche': return <WocheSeite heute={heute} />;
      case 'leben': return <Leben heute={heute} reiter={route[1]} />;
      case 'jahr': return <Jahr heute={heute} />;
      case 'ideen': return <Ideen heute={heute} />;
      case 'zeitung': return <Zeitung heute={heute} />;
      case 'synth': return <Synth />;
      case 'uebernahme': return <Uebernahme code={route[1]} />;
      case 'einstellungen': return <EinstellungenSeite heute={heute} />;
      default: return <Heute heute={heute} stunde={stunde} fokus={fokusStart} oeffne={setOffen} />;
    }
  };

  return (
    <div className="app">
      <a className="sprung" href="#inhalt" onClick={(e) => { e.preventDefault(); document.getElementById('inhalt')?.focus(); }}>Zum Inhalt springen</a>
      <nav className="leiste" aria-label="Hauptbereiche">
        <div className="leiste-knoepfe">
          <button className="knopf haupt" onClick={() => setOffen('idee')}><Plus size={20} />Neu</button>
          <button className="symbol rahmen" onClick={() => setOffen('suche')} aria-label="Suchen"><Search size={20} /></button>
        </div>
        {punkte.map(punkt)}
      </nav>
      <main id="inhalt" tabIndex={-1}>
        {fehler && <div className="warnung" role="alert"><p>{fehler}</p><button className="knopf klein" onClick={fehlerWeg}>Verstanden</button></div>}
        {seite()}
      </main>
      {timer.laeuft && offen !== 'fokus' && <button className="timer-chip" onClick={() => setOffen('fokus')} aria-label={`Fokus läuft, noch ${uhr(timer.rest)}. Öffnen`}>{uhr(timer.rest)}</button>}
      <nav className="unten" aria-label="Schnellzugriff">
        {punkt(punkte[0])}{punkt(punkte[1])}
        <button className="plus" onClick={() => setOffen('idee')} aria-label="Neu eintragen"><Plus size={28} /></button>
        {punkt(punkte[2])}
        <button onClick={() => setOffen('mehr')} className={['heute', 'werkstatt', 'planer'].includes(hier) ? '' : 'hier'}><Menu size={21} aria-hidden="true" /><span>Mehr</span></button>
      </nav>
      {offen === 'mehr' && <Fenster titel="Mehr" zu={() => setOffen(null)} art="mehr">
        <div className="mehr-liste"><button onClick={() => setOffen('suche')}><Search size={21} aria-hidden="true" /><span>Suchen</span></button>{[3, 4, 5, 6, 7, 8, 9].map((i) => punkt(punkte[i]))}</div>
      </Fenster>}
      {offen === 'suche' && <Suche zu={() => setOffen(null)} />}
      {offen === 'fokus' && <Fokus heute={heute} zu={() => setOffen(null)} />}
      {(offen === 'idee' || offen === 'aufgabe' || offen === 'projekt' || offen === 'teil') && <Schnell start={offen} heute={heute} zu={() => setOffen(null)} />}
      <Meldungen />
    </div>
  );
}
