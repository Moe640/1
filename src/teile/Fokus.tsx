import { Pause, Play, RotateCcw } from 'lucide-react';
import { useZustand } from '../lib/speicher';
import { aufgabenAm, naechsterSchritt, sortiert, gruppe } from '../lib/rechnen';
import { LAENGE, timerTasten, uhr, useTimer } from '../lib/timer';
import type { Iso } from '../lib/typen';
import { Auswahl, Fenster, melde } from './ui';

/** Blendet alles aus bis auf eine Sache und die Uhr. */
export function Fokus({ heute, zu }: { heute: Iso; zu: () => void }) {
  const z = useZustand();
  const t = useTimer();
  const p = z.projekte.find((x) => x.id === t.projektId);
  const aufgabe = aufgabenAm(z, heute).find((a) => !a.erledigt);
  const text = p ? naechsterSchritt(p) || p.titel : aufgabe?.text ?? 'Eine Sache. Nur die.';
  const angefangen = t.rest < LAENGE;
  return (
    <Fenster titel="Fokus" zu={zu} art="fokus">
      <div className="fokus-innen">
        <p className="fokus-text">{text}</p>
        {p && <p className="leise-text">{p.titel}</p>}
        <div className="fokus-uhr" role="timer" aria-label={`Noch ${uhr(t.rest)}`}>{uhr(t.rest)}</div>
        <div className="reihe mitte">
          {t.laeuft
            ? <button className="knopf haupt gross" onClick={timerTasten.pause}><Pause size={20} />Pause</button>
            : <button className="knopf haupt gross" onClick={() => timerTasten.start()}><Play size={20} />{angefangen ? 'Weiter' : 'Start'}</button>}
          <button className="knopf gross" onClick={timerTasten.zurueck} disabled={!angefangen}><RotateCcw size={18} />Zurücksetzen</button>
        </div>
        {angefangen && <button className="knopf text" onClick={() => { const m = timerTasten.buchen(); melde(m ? `${m} Minuten gebucht` : 'Unter einer Minute, nichts gebucht'); }}>Aufhören und gelaufene Zeit buchen</button>}
        <Auswahl label="Zeit buchen auf" sichtbar wert={t.projektId ?? ''} setze={(w) => timerTasten.projekt(w || null)}
          werte={[['', 'Kein Projekt'], ...sortiert(z.projekte.filter((x) => gruppe(x) !== 'archiv')).map((x): [string, string] => [x.id, x.titel])]} />
      </div>
    </Fenster>
  );
}
