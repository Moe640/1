import { useEffect, useRef, useState } from 'react';
import { Hammer } from 'lucide-react';
import { aendern, rueckgaengig, useZustand } from '../lib/speicher';
import { ideeZuProjekt, norm } from '../lib/rechnen';
import { neueIdee } from '../lib/importieren';
import { IDEE_STATUS, KATEGORIEN, type Idee, type IdeeStatus, type Iso } from '../lib/typen';
import { kurz } from '../lib/datum';
import { Auswahl, Feld, Karte, Leer, Loeschen, melde, Neu, Regler } from '../teile/ui';
import { gehe, useRoute } from '../lib/haken';

const wert = (i: Idee) => (i.nutzen ?? 0) + (i.spass ?? 0) - (i.aufwand ?? 0);
const bewertet = (i: Idee) => i.nutzen !== null && i.spass !== null && i.aufwand !== null;

export function Ideen({ heute }: { heute: Iso }) {
  const z = useZustand();
  const [, ziel] = useRoute();
  const [kat, setKat] = useState('');
  const [status, setStatus] = useState<IdeeStatus | 'offen'>('offen');
  const [sort, setSort] = useState<'neu' | 'wert'>('neu');
  const [offen, setOffen] = useState<string | null>(ziel ?? null);
  const [neuKat, setNeuKat] = useState('Sonstiges');
  const [menge, setMenge] = useState(30);
  useEffect(() => { if (ziel) setOffen(ziel); }, [ziel]);
  let liste = z.ideen.filter((i) => i.id === ziel || ((!kat || i.kategorie === kat) && (status === 'offen' ? i.status !== 'verworfen' : i.status === status)));
  if (sort === 'wert') liste = [...liste].sort((a, b) => Number(bewertet(b)) - Number(bewertet(a)) || wert(b) - wert(a));
  if (ziel) liste = [...liste].sort((a, b) => Number(b.id === ziel) - Number(a.id === ziel));
  return (
    <div className="seite">
      <header className="seiten-kopf"><h1>Ideen</h1><span className="leise-text">{z.ideen.filter((i) => i.status !== 'verworfen').length} offen</span></header>
      <Karte art="breit"><Neu label="Was ist dir eingefallen?" knopf="Speichern" los={(t) => {
        const doppelt = [...z.ideen, ...z.projekte].find((x) => norm(x.titel) === norm(t));
        aendern((x) => { x.ideen.unshift({ ...neueIdee(t, neuKat), erstellt: heute }); });
        melde(doppelt ? `Gespeichert. Achtung, „${doppelt.titel}“ gibt es schon.` : 'Idee gespeichert');
      }}><Auswahl label="Kategorie der neuen Idee" wert={neuKat} setze={setNeuKat} werte={KATEGORIEN.map((k): [string, string] => [k, k])} /></Neu></Karte>
      <div className="filter breit">
        <div className="chips" role="group" aria-label="Nach Status filtern">{([['offen', 'Alle offenen'], ...Object.entries(IDEE_STATUS)] as [IdeeStatus | 'offen', string][]).map(([k, n]) => <button key={k} className={status === k ? 'an' : ''} aria-pressed={status === k} onClick={() => setStatus(k)}>{n}</button>)}</div>
        <div className="reihe"><Auswahl label="Kategorie filtern" wert={kat} setze={setKat} werte={[['', 'Alle Kategorien'], ...KATEGORIEN.map((k): [string, string] => [k, k])]} />
          <Auswahl label="Sortierung" wert={sort} setze={setSort} werte={[['neu', 'Neueste zuerst'], ['wert', 'Lohnt sich zuerst']]} /></div>
      </div>
      {!liste.length && <Karte art="breit"><Leer>Keine Ideen in dieser Ansicht.</Leer></Karte>}
      <div className="ideen breit">{liste.slice(0, menge).map((i) => <IdeeKarte key={i.id} i={i} offen={offen === i.id} ziel={ziel === i.id} auf={() => setOffen(offen === i.id ? null : i.id)} />)}</div>
      {liste.length > menge && <button className="knopf breit" onClick={() => setMenge(menge + 60)}>Weitere {Math.min(60, liste.length - menge)} zeigen</button>}
    </div>
  );
}

function IdeeKarte({ i, offen, auf, ziel }: { i: Idee; offen: boolean; auf: () => void; ziel: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { if (ziel) ref.current?.scrollIntoView({ block: 'center' }); }, [ziel]);
  const setze = (f: (x: Idee) => void) => aendern((y) => { const x = y.ideen.find((q) => q.id === i.id); if (x) f(x); });
  return (
    <article ref={ref} className={`karte idee ${offen ? 'offen' : ''}`}>
      <button className="idee-kopf" aria-expanded={offen} onClick={auf}><strong>{i.titel}</strong><small>{i.kategorie}, {IDEE_STATUS[i.status]}{bewertet(i) && `, Wertung ${wert(i)}`}</small></button>
      {offen && <div className="stapel">
        <Feld pflicht wert={i.titel} setze={(w) => setze((x) => { x.titel = w; })} label="Titel" art="rahmen" />
        <Feld mehrzeilig wert={i.notiz} setze={(w) => setze((x) => { x.notiz = w; })} label="Notiz" platzhalter="Details" art="rahmen" />
        <Regler label="Nutzen" wert={i.nutzen} setze={(w) => setze((x) => { x.nutzen = w ?? null; })} />
        <Regler label="Spaß" wert={i.spass} setze={(w) => setze((x) => { x.spass = w ?? null; })} />
        <Regler label="Aufwand" wert={i.aufwand} setze={(w) => setze((x) => { x.aufwand = w ?? null; })} />
        {bewertet(i) && <p className="leise-text">Wertung {wert(i)}: Nutzen plus Spaß minus Aufwand.</p>}
        <div className="reihe">
          <Auswahl sichtbar label="Status" wert={i.status} setze={(w) => setze((x) => { x.status = w; })} werte={IDEE_STATUS} />
          <Auswahl sichtbar label="Kategorie" wert={i.kategorie} setze={(w) => setze((x) => { x.kategorie = w; })} werte={[...new Set([...KATEGORIEN, i.kategorie])].map((k): [string, string] => [k, k])} />
        </div>
        {i.erstellt && <p className="leise-text">Eingetragen am {kurz(i.erstellt)}</p>}
        <div className="reihe"><button className="knopf haupt" onClick={() => { aendern((x) => { x.projekte.unshift(ideeZuProjekt(x.ideen.find((q) => q.id === i.id)!)); x.ideen = x.ideen.filter((q) => q.id !== i.id); }); melde('Ist jetzt ein Projekt', rueckgaengig()); gehe(`projekt/${i.id}`); }}><Hammer size={18} />In Projekt verwandeln</button>
          <Loeschen name="Idee" weg={(x) => { x.ideen = x.ideen.filter((q) => q.id !== i.id); }} /></div>
      </div>}
    </article>
  );
}
