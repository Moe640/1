import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { aendern, useZustand } from '../lib/speicher';
import * as r from '../lib/rechnen';
import { dauerText, isoWoche, plusTage, tagKurz, tagMonat, wochenTage, wochentag } from '../lib/datum';
import { brueckentag, feiertag, termineAm } from '../lib/planer';
import { muskelTage } from '../lib/uebungen';
import { Koerper } from '../teile/Koerper';
import type { Iso, Muskel, Woche } from '../lib/typen';
import { Feld, Karte, Leer, Neu } from '../teile/ui';
import { X } from 'lucide-react';

export function WocheSeite({ heute }: { heute: Iso }) {
  const z = useZustand();
  const [anker, setAnker] = useState(heute);
  const w = isoWoche(anker), tage = wochenTage(anker), jetzt = isoWoche(heute).schluessel === w.schluessel;
  const daten = z.wochen[w.schluessel] ?? {};
  const setze = (f: (x: Woche) => void) => aendern((y) => f((y.wochen[w.schluessel] ??= {})));
  const erledigt = z.aufgaben.filter((a) => a.tag && tage.includes(a.tag) && a.erledigt).length;
  const schlaf = r.durchschnitt(tage.map((t) => z.tage[t]?.schlafStunden));
  const zeit = r.minuten(z.zeiten, tage);
  const bewegung = tage.filter((t) => z.tage[t]?.bewegung).length;
  const trainiert = muskelTage(z, tage[6]);
  const jeProjekt = z.projekte.map((p) => ({ p, m: r.minuten(z.zeiten, tage, p.id) })).filter((x) => x.m).sort((a, b) => b.m - a.m);
  const ohne = z.zeiten.filter((x) => tage.includes(x.datum) && !z.projekte.some((p) => p.id === x.projektId)).reduce((s, x) => s + x.minuten, 0);
  const eintraege = tage.some((t) => r.hatEintraege(z, t)) || zeit > 0;
  const groesste = Math.max(...jeProjekt.map((x) => x.m), ohne, 1);

  return (
    <div className="seite">
      <header className="seiten-kopf"><h1>Woche {w.woche}</h1>
        <div className="reihe"><button className="symbol rahmen" aria-label="Woche davor" onClick={() => setAnker(plusTage(anker, -7))}><ChevronLeft size={20} /></button>
          <button className="knopf" disabled={jetzt} onClick={() => setAnker(heute)}>{tagMonat(tage[0])} bis {tagMonat(tage[6])}{!jetzt && ', zurück zu heute'}</button>
          <button className="symbol rahmen" aria-label="Woche danach" onClick={() => setAnker(plusTage(anker, 7))}><ChevronRight size={20} /></button></div></header>
      <Karte titel="Wochenfokus" art="betont breit"><Feld mehrzeilig wert={daten.fokus ?? ''} setze={(t) => setze((x) => { x.fokus = t; })} label="Wochenfokus" platzhalter="Ein Satz: Was soll am Sonntag anders sein?" art="schritt-text" /></Karte>

      <Karte titel="Tage" art="breit">
        <div className="tabelle-rahmen"><table className="wochen-tabelle">
          <thead><tr><th scope="col">Tag</th><th scope="col">Plan</th><th scope="col">Tagesziel</th><th scope="col">Aufgaben</th><th scope="col">Projektzeit</th><th scope="col">Schlaf</th><th scope="col">Bewegung</th></tr></thead>
          <tbody>{tage.map((t) => {
            const da = r.hatEintraege(z, t) && t <= heute, d = z.tage[t] ?? {}, s = r.tagesstand(z, t), a = r.aufgabenAm(z, t), m = r.minuten(z.zeiten, [t]);
            return <tr key={t} className={t === heute ? 'jetzt' : ''} aria-current={t === heute ? 'date' : undefined}>
              <th scope="row">{tagKurz(t)} <small>{tagMonat(t)}</small></th>
              <td className="tagesplan-zelle">{[feiertag(t) || (brueckentag(t) ? 'Brückentag' : ''), ...termineAm(z, t).map((x) => `${x.zeit ? `${x.zeit} ` : ''}${x.titel}`)].filter(Boolean).map((x, i) => <strong key={i}>{x}</strong>)}{z.rhythmus[wochentag(t)] && <small>{z.rhythmus[wochentag(t)]}</small>}</td>
              <td>{da && s.prozent !== null ? <span className="mini"><i style={{ height: `${Math.max(4, s.prozent)}%` }} /><b>{s.prozent} %</b></span> : '–'}</td>
              <td>{a.length || d.verschoben ? `${a.filter((x) => x.erledigt).length} von ${a.length + (d.verschoben ?? 0)}` : '–'}</td>
              <td>{m ? dauerText(m) : '–'}</td><td>{d.schlafStunden !== undefined ? `${String(d.schlafStunden).replace('.', ',')} h` : '–'}</td><td>{d.bewegung ? 'Ja' : '–'}</td>
            </tr>;
          })}</tbody>
        </table></div>
      </Karte>

      <Karte titel="Summe der Woche">
        {eintraege ? <dl className="werte"><div><dt>Aufgaben erledigt</dt><dd>{erledigt}</dd></div><div><dt>Projektzeit</dt><dd>{zeit ? dauerText(zeit) : '–'}</dd></div><div><dt>Schlaf im Schnitt</dt><dd>{schlaf === null ? '–' : `${String(schlaf).replace('.', ',')} h`}</dd></div><div><dt>Tage mit Bewegung</dt><dd>{bewegung || '–'}</dd></div></dl> : <Leer>In dieser Woche ist noch nichts eingetragen.</Leer>}
      </Karte>
      <Karte titel="Zeit je Projekt">
        {jeProjekt.length || ohne ? <ul className="zeit-balken">{jeProjekt.map(({ p, m }) => <li key={p.id}><a href={`#/projekt/${p.id}`}>{p.titel}</a><i style={{ width: `${(m / groesste) * 100}%` }} /><span>{dauerText(m)}</span></li>)}{ohne > 0 && <li><span>Ohne Projekt</span><i style={{ width: `${(ohne / groesste) * 100}%` }} /><span>{dauerText(ohne)}</span></li>}</ul> : <Leer>Noch keine Zeit gebucht. Das macht der Fokus-Timer für dich.</Leer>}
      </Karte>

      {Object.keys(trainiert).length > 0 && <Karte titel="Trainierte Muskeln" art="breit"><Koerper an={Object.keys(trainiert) as Muskel[]} name="Diese Woche trainiert" /></Karte>}
      <Karte titel="Nicht diese Woche">
        {!daten.nicht?.length && <Leer>Was lässt du bewusst liegen? Aufschreiben entlastet.</Leer>}
        <ul className="liste">{daten.nicht?.map((n) => <li key={n.id} className="zeile"><span className="wachs">{n.text}</span><button className="symbol leise" aria-label={`${n.text} entfernen`} onClick={() => setze((x) => { x.nicht = x.nicht?.filter((y) => y.id !== n.id); })}><X size={18} /></button></li>)}</ul>
        <Neu label="Bleibt liegen" los={(text) => setze((x) => { x.nicht = [...(x.nicht ?? []), { id: r.neueId(), text }]; })} />
      </Karte>
      <Karte titel="Rückblick">
        {([['bewegt', 'Was hat sich bewegt?'], ['haengt', 'Was hängt und warum?'], ['schritt', 'Was ist der nächste Schritt?']] as const).map(([k, frage]) => <div key={k} className="frage"><h3>{frage}</h3><Feld mehrzeilig wert={daten[k] ?? ''} setze={(t) => setze((x) => { x[k] = t; })} label={frage} platzhalter="Ein, zwei Sätze" art="rahmen" /></div>)}
      </Karte>
    </div>
  );
}
