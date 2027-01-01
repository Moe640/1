import { useEffect, useRef, useState } from 'react';
import { aendern, lesen } from '../lib/speicher';
import { aufgabenAm, doppelteTeile, MAX_TOP, neueId } from '../lib/rechnen';
import { neueIdee, neuesProjekt } from '../lib/importieren';
import { KATEGORIEN, type Iso, type Prio } from '../lib/typen';
import { Fenster, melde } from './ui';

export type Was = 'idee' | 'aufgabe' | 'projekt' | 'teil';
const NAMEN: Record<Was, string> = { idee: 'Idee', aufgabe: 'Aufgabe', projekt: 'Projekt', teil: 'Teil' };

/** Ein Fenster für alles Neue. Öffnet mit N (Idee) oder T (Aufgabe). */
export function Schnell({ start, heute, zu }: { start: Was; heute: Iso; zu: () => void }) {
  const [was, setWas] = useState<Was>(start);
  const [text, setText] = useState('');
  const [kat, setKat] = useState<string>('Sonstiges');
  const voll = aufgabenAm(lesen(), heute).length >= MAX_TOP;
  const [fuerHeute, setFuerHeute] = useState(!voll);
  const [prio, setPrio] = useState('2');
  const feld = useRef<HTMLInputElement>(null);
  useEffect(() => { feld.current?.focus(); }, [was]);
  const doppelt = was === 'teil' ? doppelteTeile(lesen().teile, text) : [];

  const speichern = () => {
    const t = text.trim();
    if (!t) return;
    aendern((z) => {
      if (was === 'idee') z.ideen.unshift({ ...neueIdee(t, kat), erstellt: heute });
      if (was === 'projekt') z.projekte.unshift({ ...neuesProjekt(t), bereich: kat });
      if (was === 'teil') z.teile.unshift({ id: neueId(), projektId: null, name: t, menge: '1', status: 'bestellen' });
      if (was === 'aufgabe') z.aufgaben.push({ id: neueId(), text: t, prio: Number(prio) as Prio, dauer: null, projektId: null, tag: fuerHeute && !voll ? heute : null, erledigt: false });
    });
    melde(was === 'aufgabe' ? (fuerHeute && !voll ? 'Aufgabe steht für heute' : 'Aufgabe liegt im Vorrat') : `${NAMEN[was]} gespeichert`);
    zu();
  };

  return (
    <Fenster titel="Neu eintragen" zu={zu}>
      <form className="stapel" onSubmit={(e) => { e.preventDefault(); speichern(); }}>
        <div className="reiter" role="radiogroup" aria-label="Was trägst du ein?">
          {(Object.keys(NAMEN) as Was[]).map((w) => <button type="button" key={w} role="radio" aria-checked={was === w} className={was === w ? 'an' : ''} onClick={() => setWas(w)}>{NAMEN[w]}</button>)}
        </div>
        <input ref={feld} className="eingabe gross" value={text} onChange={(e) => setText(e.target.value)} aria-label={NAMEN[was]}
          placeholder={{ idee: 'Was ist dir eingefallen?', aufgabe: 'Was ist zu tun?', projekt: 'Wie heißt das Projekt?', teil: 'Welches Teil fehlt?' }[was]} />
        {(was === 'idee' || was === 'projekt') && <label className="beschriftet"><span>Kategorie</span><select value={kat} onChange={(e) => setKat(e.target.value)}>{KATEGORIEN.map((k) => <option key={k}>{k}</option>)}</select></label>}
        {was === 'aufgabe' && <div className="reihe">
          <label className="beschriftet"><span>Priorität</span><select value={prio} onChange={(e) => setPrio(e.target.value)}><option value="1">Hoch</option><option value="2">Mittel</option><option value="3">Niedrig</option></select></label>
          <label className="schalter"><input type="checkbox" checked={fuerHeute && !voll} disabled={voll} onChange={(e) => setFuerHeute(e.target.checked)} />{voll ? 'Heute ist mit drei Aufgaben voll, sie kommt in den Vorrat' : 'Für heute einplanen'}</label>
        </div>}
        {doppelt.length > 0 && <p className="hinweis" role="alert">Achtung, das steht schon auf der Teileliste: {doppelt.map((d) => d.name).join(', ')}.</p>}
        <button className="knopf haupt" disabled={!text.trim()}>{NAMEN[was]} speichern</button>
      </form>
    </Fenster>
  );
}
