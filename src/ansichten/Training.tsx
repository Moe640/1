import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { aendern, useZustand } from '../lib/speicher';
import { neueId } from '../lib/rechnen';
import { kurz, tagKurz, tagMonat, wochenTage, wochentag } from '../lib/datum';
import { gewichtsVerlauf, letztesGewicht, trainingsAm } from '../lib/alltag';
import { GERAET, hauptMuskeln, muskelnVon, muskelTage, VORLAGEN, vorlageZu, type Geraet, type Vorlage } from '../lib/uebungen';
import { MUSKEL, type Iso, type Muskel, type Training, type Uebung } from '../lib/typen';
import { Auswahl, Feld, Haken, Karte, Leer, Loeschen, melde, Neu } from '../teile/ui';
import { Bewegung } from '../teile/Bewegung';
import { Koerper } from '../teile/Koerper';
import { Verlauf } from '../teile/Grafik';
import { aendereTag } from './Heute';

const ALLE = Object.keys(MUSKEL) as Muskel[];
const aufzaehlen = (l: string[]) => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} und ${l.at(-1)}`);

export function TrainingSeite({ heute }: { heute: Iso }) {
  const z = useZustand();
  const dran = trainingsAm(z, heute), sortiert = [...dran, ...z.trainings.filter((t) => !dran.includes(t))];
  return <>
    <Baukasten heute={heute} />
    {sortiert.map((t) => <TrainingKarte key={t.id} t={t} heute={heute} dran={dran.includes(t)} />)}
    <Karte titel="Leeres Training"><p className="leise-text">Wenn du die Übungen lieber selbst eintippst.</p><Neu label="Name des Trainings" los={(name) => aendern((x) => { x.trainings.push({ id: neueId(), name, tage: [wochentag(heute)], uebungen: [] }); })} /></Karte>
  </>;
}

function TageWahl({ tage, setze, heute, label }: { tage: number[]; setze: (t: number[]) => void; heute: Iso; label: string }) {
  return <div className="tage-knoepfe" role="group" aria-label={label}>{wochenTage(heute).map((d) => { const n = wochentag(d), an = tage.includes(n); return <button key={n} type="button" aria-pressed={an} className={an ? 'an' : ''} onClick={() => setze(an ? tage.filter((y) => y !== n) : [...tage, n])}>{tagKurz(d)}</button>; })}</div>;
}

/** Muskeln antippen, Übungen aussuchen, fertig ist das Training. */
function Baukasten({ heute }: { heute: Iso }) {
  const z = useZustand();
  const [muskeln, setMuskeln] = useState<Muskel[]>([]);
  const [wahl, setWahl] = useState<string[]>([]);
  const [geraet, setGeraet] = useState<Geraet | ''>('');
  const [name, setName] = useState('');
  const [tage, setTage] = useState<number[]>([wochentag(heute)]);
  const [ziel, setZiel] = useState('');
  const trainiert = muskelTage(z, heute), pause = ALLE.filter((m) => !trainiert[m]);
  const passt = (v: Vorlage) => !geraet || v.geraet === geraet;
  const tippe = (m: Muskel) => {
    const neu = muskeln.includes(m) ? muskeln.filter((x) => x !== m) : [...muskeln, m];
    const bleibt = wahl.filter((n) => VORLAGEN.find((v) => v.name === n)!.haupt.some((h) => neu.includes(h)));
    // Zu jedem neuen Muskel liegt schon eine Übung bereit, den Rest sucht man selbst aus.
    const erste = neu.length > muskeln.length ? VORLAGEN.find((v) => v.haupt.includes(m) && passt(v)) : undefined;
    setMuskeln(neu); setWahl(erste && !bleibt.includes(erste.name) ? [...bleibt, erste.name] : bleibt);
  };
  const vorschlag = aufzaehlen(muskeln.map((m) => MUSKEL[m])), ziel_ = z.trainings.find((t) => t.id === ziel);
  const fertig = () => {
    const uebungen: Uebung[] = wahl.map((n) => { const v = VORLAGEN.find((x) => x.name === n)!; return { id: neueId(), name: v.name, umfang: v.umfang, muskeln: v.haupt }; });
    if (ziel_) {
      const neu = uebungen.filter((u) => !ziel_.uebungen.some((y) => y.name === u.name));
      aendern((x) => { x.trainings.find((t) => t.id === ziel_.id)!.uebungen.push(...neu); });
      melde(neu.length ? `${neu.length} ${neu.length === 1 ? 'Übung' : 'Übungen'} zu ${ziel_.name} hinzugefügt` : `Alles schon in ${ziel_.name}`);
    } else {
      aendern((x) => { x.trainings.push({ id: neueId(), name: name.trim() || vorschlag, tage, uebungen }); });
      melde('Training erstellt');
    }
    setMuskeln([]); setWahl([]); setName(''); setZiel('');
  };
  return (
    <Karte titel="Training bauen" art="breit baukasten" rechts={muskeln.length > 0 && <button className="knopf klein" onClick={() => { setMuskeln([]); setWahl([]); }}>Auswahl leeren</button>}>
      <div className="baukasten-innen">
        <div>
          <Koerper an={muskeln} tage={trainiert} waehle={tippe} />
          <p className="legende koerper-legende"><i className="l-an" />Ausgewählt<i className="l-trainiert" />Letzte 7 Tage trainiert</p>
        </div>
        <div className="stapel">
          <div><h3>Was willst du trainieren?</h3>
            <div className="chips muskel-chips" role="group" aria-label="Muskeln nach Namen">{ALLE.map((m) => <button key={m} type="button" className={muskeln.includes(m) ? 'an' : ''} aria-pressed={muskeln.includes(m)} onClick={() => tippe(m)}>{MUSKEL[m]}</button>)}</div>
            {pause.length < ALLE.length && pause.length > 0 && <p className="leise-text">In den letzten 7 Tagen nicht dran: {aufzaehlen(pause.map((m) => MUSKEL[m]))}.</p>}
          </div>
          {!muskeln.length ? <Leer>Tippe am Körper auf einen Muskel. Dann siehst du passende Übungen.</Leer> : <>
            <div className="chips" role="group" aria-label="Womit?">{([['', 'Alles'], ...Object.entries(GERAET)] as [Geraet | '', string][]).map(([k, n]) => <button key={k} type="button" className={geraet === k ? 'an' : ''} aria-pressed={geraet === k} onClick={() => setGeraet(k)}>{n}</button>)}</div>
            {muskeln.map((m) => { const l = VORLAGEN.filter((v) => v.haupt.includes(m) && (passt(v) || wahl.includes(v.name))); return <section key={m} aria-label={`Übungen für ${MUSKEL[m]}`}><h3>{MUSKEL[m]}</h3>
              {!l.length && <Leer>Dafür habe ich hier keine Übung. Wähl oben „Alles“.</Leer>}
              <div className="uebungs-wahl">{l.map((v) => { const an = wahl.includes(v.name); return <button key={v.name} type="button" className={`uebungs-karte ${an ? 'an' : ''}`} aria-pressed={an} aria-label={v.name} onClick={() => setWahl(an ? wahl.filter((n) => n !== v.name) : [...wahl, v.name])}>
                <Bewegung muster={v.bild} muskeln={v.haupt} /><strong>{v.name}</strong><small>{v.tipp}</small></button>; })}</div></section>; })}
            <div className="bau-ende">
              {z.trainings.length > 0 && <label className="beschriftet"><span>Wohin damit?</span><Auswahl label="Wohin damit?" wert={ziel} setze={setZiel} werte={[['', 'Neues Training'], ...z.trainings.map((t): [string, string] => [t.id, `Zu ${t.name}`])]} /></label>}
              {!ziel_ && <><label className="beschriftet wachs"><span>Wie soll es heißen?</span><input className="eingabe" value={name} onChange={(e) => setName(e.target.value)} placeholder={vorschlag} /></label>
                <div><p className="leise-text">An welchen Tagen?</p><TageWahl tage={tage} setze={setTage} heute={heute} label="Tage für das neue Training" /></div></>}
              <button className="knopf haupt gross" disabled={!wahl.length} onClick={fertig}><Plus size={20} />{ziel_ ? 'Hinzufügen' : 'Training erstellen'} ({wahl.length})</button>
            </div></>}
        </div>
      </div>
      <p className="leise-text">Allgemeine Vorschläge, kein Ersatz für einen Trainer oder Arzt. Bei Schmerzen hör auf.</p>
    </Karte>
  );
}

function TrainingKarte({ t, heute, dran }: { t: Training; heute: Iso; dran: boolean }) {
  const z = useZustand();
  const gemacht = z.tage[heute]?.uebungen ?? {}, muskeln = muskelnVon(t);
  const setze = (f: (x: Training) => void) => aendern((y) => { const x = y.trainings.find((v) => v.id === t.id); if (x) f(x); });
  const uebung = (id: string, f: (u: Uebung) => void) => setze((x) => { const u = x.uebungen.find((y) => y.id === id); if (u) f(u); });
  return (
    <Karte titel={t.name} art={`training ${dran ? 'betont' : ''}`} rechts={<span className="reihe">{dran && <span className="marke">Heute dran</span>}<Loeschen name="Training" weg={(x) => { x.trainings = x.trainings.filter((y) => y.id !== t.id); }} /></span>}>
      <div className="training-kopf">
        {muskeln.length > 0 && <Koerper an={muskeln} name={t.name} />}
        <div><TageWahl tage={t.tage} setze={(n) => setze((x) => { x.tage = n; })} heute={heute} label={`Trainingstage: ${t.name}`} />
          {muskeln.length > 0 && <p className="leise-text">{aufzaehlen(muskeln.map((m) => MUSKEL[m]))}</p>}</div>
      </div>
      <ul className="liste uebungen">{t.uebungen.map((u) => {
        const an = u.id in gemacht, zuletzt = letztesGewicht(z, u.id, heute), vorlage = vorlageZu(u.name), haupt = hauptMuskeln(u), verlauf = gewichtsVerlauf(z, u.id, heute);
        const eintrag = (w: number | null | undefined) => aendereTag(heute, (x) => { const neu = { ...x.uebungen }; if (w === undefined) delete neu[u.id]; else neu[u.id] = w; x.uebungen = Object.keys(neu).length ? neu : undefined; });
        return <li key={u.id} className={an ? 'gemacht' : ''}>
          <Haken an={an} label={`${u.name} gemacht`} setze={(a) => eintrag(a ? (zuletzt?.kg ?? null) : undefined)} />
          <span><Feld pflicht wert={u.name} setze={(w) => uebung(u.id, (y) => { y.name = w; if (vorlageZu(w)) delete y.muskeln; })} label="Übung" />
            <Feld wert={u.umfang} setze={(w) => uebung(u.id, (y) => { y.umfang = w; })} label={`Sätze und Wiederholungen: ${u.name}`} platzhalter="3 × 8 bis 12" art="umfang" />
            {zuletzt && <small>Zuletzt {String(zuletzt.kg).replace('.', ',')} kg am {tagMonat(zuletzt.tag)}</small>}</span>
          <label><input type="number" inputMode="decimal" min={0} max={999} step={0.5} value={gemacht[u.id] ?? ''} placeholder="–" aria-label={`Gewicht ${u.name}`} onChange={(e) => eintrag(e.target.value === '' ? null : Math.min(999, Math.max(0, Number(e.target.value))))} />kg</label>
          <Loeschen name="Übung" weg={(x) => { const y = x.trainings.find((v) => v.id === t.id)!; y.uebungen = y.uebungen.filter((v) => v.id !== u.id); }} />
          <div className="uebung-bild">
            {vorlage && <Bewegung muster={vorlage.bild} muskeln={haupt} />}
            {!vorlage && (haupt.length ? <span className="chips">{haupt.map((m) => <button key={m} type="button" aria-label={`${MUSKEL[m]} von ${u.name} entfernen`} onClick={() => uebung(u.id, (y) => { y.muskeln = y.muskeln?.filter((x) => x !== m); })}>{MUSKEL[m]} <X size={14} /></button>)}</span>
              : <Auswahl label={`Muskel für ${u.name}`} wert="" setze={(w) => { if (w) uebung(u.id, (y) => { y.muskeln = [w as Muskel]; }); }} werte={[['', 'Welcher Muskel?'], ...Object.entries(MUSKEL)]} />)}
            {verlauf.length > 1 && <Verlauf werte={verlauf.map((v) => v.kg)} label={`Gewichtsverlauf ${u.name}: ${verlauf.map((v) => `${kurz(v.tag)} ${String(v.kg).replace('.', ',')} kg`).join(', ')}`} />}
          </div></li>;
      })}</ul>
      <Neu label="Neue Übung" los={(name) => setze((x) => { x.uebungen.push({ id: neueId(), name, umfang: vorlageZu(name)?.umfang ?? '3 × 8 bis 12' }); })} />
    </Karte>
  );
}

/** Auf der Startseite: was heute dran ist, mit Körper und der nächsten offenen Übung in Bewegung. */
export function TrainingHeute({ heute }: { heute: Iso }) {
  const z = useZustand(), gemacht = z.tage[heute]?.uebungen ?? {};
  const liste = trainingsAm(z, heute).filter((t) => t.uebungen.length);
  if (!liste.length) return null;
  const alle = liste.flatMap((t) => t.uebungen), offen = alle.find((u) => !(u.id in gemacht)), vorlage = offen && vorlageZu(offen.name);
  const fertig = alle.length - alle.filter((u) => !(u.id in gemacht)).length;
  return (
    <Karte titel="Training heute" art="breit training-heute" rechts={<a href="#/leben/training">Zum Training</a>}>
      <div className="training-heute-innen">
        <Koerper an={[...new Set(liste.flatMap(muskelnVon))]} name={aufzaehlen(liste.map((t) => t.name))} />
        <div><p className="schritt-text">{aufzaehlen(liste.map((t) => t.name))}</p>
          <div className="etappen" role="img" aria-label={`${fertig} von ${alle.length} geschafft`}>{alle.map((u) => <i key={u.id} className={u.id in gemacht ? 'an' : ''} />)}</div>
          {offen ? <p>Als Nächstes: <strong>{offen.name}</strong>, {offen.umfang}</p> : <p className="geschafft">Alles geschafft</p>}
          {vorlage && <p className="leise-text">{vorlage.tipp}</p>}</div>
        {vorlage && <Bewegung key={vorlage.bild} muster={vorlage.bild} muskeln={vorlage.haupt} />}
      </div>
    </Karte>
  );
}
