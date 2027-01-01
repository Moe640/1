import { ArrowLeft, CalendarPlus, Play, Star } from 'lucide-react';
import { aendern, useZustand } from '../lib/speicher';
import * as r from '../lib/rechnen';
import { dauerText, kurz } from '../lib/datum';
import { KATEGORIEN, STATUS, TEST_ERGEBNIS, type Iso, type Prio, type Projekt, type Test, type TestErgebnis } from '../lib/typen';
import { Auswahl, Balken, Feld, Haken, Karte, Leer, Loeschen, loesche, melde, Neu, Stufenbalken } from '../teile/ui';
import { DruckListe, TeileListe } from './Werkstatt';
import { aufgabeAnlegen } from './Heute';
import { gehe } from '../lib/haken';

export function ProjektSeite({ id, heute, fokus }: { id: string; heute: Iso; fokus: (projektId?: string | null) => void }) {
  const z = useZustand();
  const p = z.projekte.find((x) => x.id === id);
  if (!p) return <div className="seite"><Karte titel="Projekt nicht gefunden"><p>Vielleicht wurde es gelöscht. <a href="#/werkstatt">Zurück zur Werkstatt</a></p></Karte></div>;
  const setze = (f: (x: Projekt) => void) => aendern((y) => { const x = y.projekte.find((q) => q.id === id); if (x) f(x); });
  const schritt = r.naechsterSchritt(p), proz = r.projektProzent(p);
  const abschnitte = [...new Set(p.schritte.map((s) => s.abschnitt))];
  const zeit = z.zeiten.filter((t) => t.projektId === id).reduce((s, t) => s + t.minuten, 0);
  const istFokus = z.einstellungen.fokusProjekt === id;
  const bereiche = [...new Set([...KATEGORIEN, p.bereich])].map((k): [string, string] => [k, k]);

  return (
    <div className="seite projekt-seite">
      <a className="zurueck" href="#/werkstatt"><ArrowLeft size={18} aria-hidden="true" />Werkstatt</a>
      <section className="karte breit projekt-kopf">
        <Feld pflicht wert={p.titel} setze={(w) => setze((x) => { x.titel = w; })} label="Projektname" art="titel" />
        <Feld mehrzeilig wert={p.kurz} setze={(w) => setze((x) => { x.kurz = w; })} label="Kurzbeschreibung" platzhalter="Worum geht es in einem Satz?" />
        <Stufenbalken stufe={p.stufe} setze={(s) => setze((x) => r.setzeStufe(x, s))} name={p.titel} />
        {p.geschaetzt && <div className="hinweis reihe"><span className="wachs">Stufe und Status sind aus deinen Unterlagen geschätzt. Stimmt das so?</span><button className="knopf klein" onClick={() => setze((x) => { x.geschaetzt = false; })}>Stimmt</button></div>}
        <div className="reihe">
          <Auswahl sichtbar label="Status" wert={p.status} setze={(w) => setze((x) => r.setzeStatus(x, w))} werte={STATUS} />
          <Auswahl sichtbar label="Priorität" wert={String(p.prio)} setze={(w) => setze((x) => { x.prio = Number(w) as Prio; })} werte={[['1', 'Hoch'], ['2', 'Mittel'], ['3', 'Niedrig']]} />
          <Auswahl sichtbar label="Bereich" wert={p.bereich} setze={(w) => setze((x) => { x.bereich = w; })} werte={bereiche} />
          <button className={`knopf ${istFokus ? 'an' : ''}`} aria-pressed={istFokus} onClick={() => aendern((x) => { x.einstellungen.fokusProjekt = istFokus ? null : id; })}><Star size={18} />{istFokus ? 'Fokusprojekt' : 'Zum Fokusprojekt machen'}</button>
        </div>
      </section>

      <div className="spalte">
      <Karte titel="Nächster Schritt" art="schritt">
        <Feld mehrzeilig wert={p.naechster} setze={(w) => setze((x) => { x.naechster = w; })} label="Nächster Schritt" platzhalter={schritt || 'Was ist der kleinste nächste Handgriff?'} art="schritt-text" />
        {!p.naechster.trim() && schritt && <p className="leise-text">Kommt aus der Schrittliste. Schreib hier etwas rein, wenn zuerst etwas anderes dran ist.</p>}
        <div className="reihe">
          <button className="knopf haupt" onClick={() => fokus(id)}><Play size={18} />Fokus starten</button>
          <button className="knopf" disabled={!schritt} onClick={() => aufgabeAnlegen(schritt, heute, 'heute', id)}><CalendarPlus size={18} />Für heute</button>
          <button className="knopf" disabled={!schritt} onClick={() => { setze((x) => r.schrittErledigt(x, heute)); melde('Schritt geschafft'); }}>Geschafft</button>
        </div>
        {p.letzter && <p className="leise-text">Zuletzt: {p.letzter.text}{p.letzter.datum && ` (${kurz(p.letzter.datum)})`}</p>}
        <p className="leise-text">Gebuchte Zeit: {zeit ? dauerText(zeit) : '–'}</p>
      </Karte>
      <Karte titel="Offene Entscheidung">
        <Feld mehrzeilig wert={p.entscheidung} setze={(w) => setze((x) => { x.entscheidung = w; })} label="Offene Entscheidung" platzhalter="Was musst du noch festlegen?" />
        {p.entscheidung.trim() && <button className="knopf klein" onClick={() => { setze((x) => { x.letzter = { text: `Entschieden: ${x.entscheidung.trim()}`, datum: heute }; x.entscheidung = ''; if (x.status === 'entscheidung') x.status = 'aktiv'; }); melde('Entscheidung abgehakt'); }}>Ist entschieden</button>}
        <h3>Aktueller Bauabschnitt</h3>
        <Feld wert={p.abschnitt} setze={(w) => setze((x) => { x.abschnitt = w; })} label="Aktueller Bauabschnitt" platzhalter="Zum Beispiel: Gehäuse" />
      </Karte>
      <TeileListe projektId={id} />
      <DruckListe projektId={id} />
      <Karte titel="Notizen"><Feld mehrzeilig wert={p.notizen} setze={(w) => setze((x) => { x.notizen = w; })} label="Notizen" platzhalter="Links, Maße, Erkenntnisse" /></Karte>
      </div>
      <div className="spalte">
      <Karte titel="Bauschritte" rechts={<span className="leise-text">{proz === null ? 'noch keine' : `${proz} %`}</span>}>
        {proz !== null && <Balken prozent={proz} label={`Fortschritt ${p.titel}`} />}
        {abschnitte.map((a) => <div key={a} className="abschnitt">{a && <h3>{a}</h3>}<ul className="liste">{p.schritte.filter((s) => s.abschnitt === a).map((s) => {
          const aend = (f: (x: typeof s) => void) => setze((x) => { const y = x.schritte.find((q) => q.id === s.id); if (y) f(y); });
          return <li key={s.id} className={`aufgabe ${s.fertig ? 'fertig' : ''}`}><Haken an={s.fertig} label={s.text} setze={(an) => setze((x) => { const y = x.schritte.find((q) => q.id === s.id)!; y.fertig = an; if (an) x.letzter = { text: y.text, datum: heute }; if (an && x.naechster.trim() === y.text) x.naechster = ''; })} /><Feld pflicht wert={s.text} setze={(w) => aend((y) => { y.text = w; })} label="Bauschritt" /><Loeschen name="Schritt" weg={(y) => { const x = y.projekte.find((q) => q.id === id)!; x.schritte = x.schritte.filter((q) => q.id !== s.id); }} /></li>;
        })}</ul></div>)}
        <Neu label="Neuer Bauschritt" los={(text) => setze((x) => { x.schritte.push({ id: r.neueId(), text, abschnitt: x.schritte.at(-1)?.abschnitt ?? '', fertig: false }); })} />
      </Karte>
      <Tests id={id} />
      <Karte titel="Varianten und spätere Ausbaustufen">
        {!p.ausbau.length && <Leer>Sammle hier, was später noch dazukommen könnte.</Leer>}
        <ul className="liste">{p.ausbau.map((a) => <li key={a.id} className="zeile"><span className="wachs"><Feld pflicht wert={a.text} setze={(w) => setze((x) => { const y = x.ausbau.find((q) => q.id === a.id); if (y) y.text = w; })} label="Ausbaustufe" /></span>
          <Loeschen name="Eintrag" weg={(y) => { const x = y.projekte.find((q) => q.id === id)!; x.ausbau = x.ausbau.filter((q) => q.id !== a.id); }} /></li>)}</ul>
        <Neu label="Neue Ausbaustufe" los={(text) => setze((x) => { x.ausbau.push({ id: r.neueId(), text }); })} />
      </Karte>
      </div>

      <div className="reihe breit ende">
        {r.gruppe(p) !== 'archiv' && <button className="knopf" onClick={() => { setze((x) => r.setzeStatus(x, 'verworfen')); melde('Ins Archiv gelegt'); }}>Verwerfen und archivieren</button>}
        <button className="knopf gefahr" onClick={() => {
          loesche('Projekt', (x) => {
            x.projekte = x.projekte.filter((q) => q.id !== id);
            x.tests = x.tests.filter((t) => t.projektId !== id);
            for (const l of [x.teile, x.drucke, x.aufgaben, x.zeiten]) for (const e of l) if (e.projektId === id) e.projektId = null;
            if (x.einstellungen.fokusProjekt === id) x.einstellungen.fokusProjekt = null;
          });
          gehe('werkstatt');
        }}>Projekt löschen</button>
      </div>
    </div>
  );
}

function Tests({ id }: { id: string }) {
  const z = useZustand();
  const liste = z.tests.filter((t) => t.projektId === id);
  const setze = (tid: string, f: (t: Test) => void) => aendern((x) => { const t = x.tests.find((y) => y.id === tid); if (t) f(t); });
  return (
    <Karte titel="Testliste">
      {!liste.length && <Leer>Noch keine Tests. Was muss funktionieren, bevor es weitergeht?</Leer>}
      <ul className="liste">{liste.map((t) => <li key={t.id} className="zeile umbruch">
        <span className="wachs"><Feld pflicht wert={t.test} setze={(w) => setze(t.id, (x) => { x.test = w; })} label="Test" /><Feld wert={t.notiz} setze={(w) => setze(t.id, (x) => { x.notiz = w; })} label={`Notiz zu ${t.test}`} platzhalter="Notiz" art="leise-text" /></span>
        <Auswahl<TestErgebnis> label={`Ergebnis von ${t.test}`} wert={t.ergebnis} setze={(w) => setze(t.id, (x) => { x.ergebnis = w; })} werte={TEST_ERGEBNIS} />
        <input type="date" value={t.datum ?? ''} aria-label={`Testdatum von ${t.test}`} onChange={(e) => setze(t.id, (x) => { x.datum = e.target.value || null; })} />
        <Loeschen name="Test" weg={(x) => { x.tests = x.tests.filter((y) => y.id !== t.id); }} />
      </li>)}</ul>
      <Neu label="Neuer Test" los={(test) => aendern((x) => { x.tests.push({ id: r.neueId(), projektId: id, test, ergebnis: 'offen', datum: null, notiz: '' }); })} />
    </Karte>
  );
}
