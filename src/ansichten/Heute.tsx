import { useState } from 'react';
import { ArrowDownToLine, CalendarPlus, CloudRain, Droplet, House, Minus, Moon, Play, Plus, Undo2 } from 'lucide-react';
import { aendern, useZustand } from '../lib/speicher';
import * as r from '../lib/rechnen';
import { abstand, jahresStand, kurz, lang, plusTage, tagLang, wochentag } from '../lib/datum';
import { demnaechst, feiertag, inTagen, termineAm } from '../lib/planer';
import { MAHLZEITEN, type Aufgabe, type Iso, type Prio, type Tag } from '../lib/typen';
import { Balken, Feld, Fenster, Haken, Karte, Leer, Loeschen, melde, Neu, Regler, Ring, Schieber } from '../teile/ui';
import { TerminMarke } from './Planer';
import { TechRadar } from './Zeitung';
import { gerichtAm, trainingsAm } from '../lib/alltag';
import { MittelKacheln } from './Alltag';
import { Eiweiss, SchlafBalken, TagFeld } from '../teile/Tag';
import { Skyline } from '../teile/Skyline';
import type { Overlay } from '../App';

const gruss = (h: number) => (h < 5 ? 'Noch wach' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend');
const PRIO: Record<Prio, string> = { 1: 'Hoch', 2: 'Mittel', 3: 'Niedrig' };
export const aendereTag = (tag: Iso, f: (t: Tag) => void) => aendern((z) => f((z.tage[tag] ??= {})));

export function AufgabenZeile({ a, children }: { a: Aufgabe; children?: React.ReactNode }) {
  const setze = (f: (x: Aufgabe) => void) => aendern((z) => { const x = z.aufgaben.find((y) => y.id === a.id); if (x) f(x); });
  return (
    <li className={`aufgabe ${a.erledigt ? 'fertig' : ''}`}>
      <Haken an={a.erledigt} setze={(an) => setze((x) => { x.erledigt = an; })} label={`${a.text} erledigt`} />
      <Feld pflicht wert={a.text} setze={(w) => setze((x) => { x.text = w; })} label="Aufgabe" />
      <span className="aufgabe-rest">
        <select className={`prio p${a.prio}`} aria-label={`Priorität von ${a.text}`} value={a.prio} onChange={(e) => setze((x) => { x.prio = Number(e.target.value) as Prio; })}>{([1, 2, 3] as Prio[]).map((p) => <option key={p} value={p}>{PRIO[p]}</option>)}</select>
        <label className="dauer"><input type="number" min={0} max={600} step={5} value={a.dauer ?? ''} placeholder="–" aria-label={`Dauer von ${a.text} in Minuten`} onChange={(e) => setze((x) => { x.dauer = e.target.value === '' ? null : Math.max(0, Math.round(Number(e.target.value))); })} /> min</label>
        {children}
        <Loeschen name="Aufgabe" weg={(z) => { z.aufgaben = z.aufgaben.filter((x) => x.id !== a.id); }} />
      </span>
    </li>
  );
}

/** Legt eine Aufgabe an. Ist der Tag voll, landet sie im Vorrat. */
export const aufgabeAnlegen = (text: string, tag: Iso, wann: string, projektId: string | null = null) => {
  let passt = true;
  aendern((z) => { passt = r.aufgabenAm(z, tag).length < r.MAX_TOP; z.aufgaben.push(r.neueAufgabe(text, passt ? tag : null, projektId)); });
  melde(passt ? `Steht für ${wann}` : `Für ${wann} sind drei Aufgaben drin. Die neue liegt im Vorrat.`);
};

export function Heute({ heute, stunde, fokus, oeffne }: { heute: Iso; stunde: number; fokus: (projektId?: string | null) => void; oeffne: (o: Overlay) => void }) {
  const z = useZustand();
  const [abend, setAbend] = useState(false);
  const [vorratOffen, setVorratOffen] = useState(false);
  const t = z.tage[heute] ?? {};
  const e = z.einstellungen;
  const stand = r.tagesstand(z, heute);
  const top = r.aufgabenAm(z, heute);
  const sichtbar = t.rau ? top.slice(0, 1) : top;
  const alt = r.liegengeblieben(z, heute);
  const vorrat = r.vorrat(z);
  const projekt = r.fokusProjekt(z);
  const schritt = projekt ? r.naechsterSchritt(projekt) : '';
  const jahr = jahresStand(heute);
  const form = r.tagesform(t);
  const gewohnheiten = r.gewohnheitenAm(z, heute);
  const uhrzeit = new Date().toTimeString().slice(0, 5);
  const hinweise = z.hinweise.filter((h) => h.uhrzeit <= uhrzeit && !t.hinweiseWeg?.includes(h.id));
  const leer = !z.projekte.length && !z.aufgaben.length && !z.ideen.length;
  const setzeTag = (f: (t: Tag) => void) => aendereTag(heute, f);
  const wasser = t.wasser ?? 0;
  const termine = termineAm(z, heute), frei = feiertag(heute), rhythmus = z.rhythmus[wochentag(heute)]?.trim(), monat = z.monate[heute.slice(0, 7)]?.fokus?.trim(), bald = demnaechst(z, heute, 1)[0];
  const trainings = t.rau ? [] : trainingsAm(z, heute), essen = (['mittag', 'abend'] as const).map((m) => [MAHLZEITEN[m], gerichtAm(z, heute, m)] as const).filter(([, g]) => g);
  const mitEiweiss = !t.rau && (e.eiweissZiel > 0 || z.trainings.length > 0);
  const sicherungAlt = !leer && (!e.letzteSicherung || abstand(e.letzteSicherung, heute) >= 14);

  return (
    <div className={`seite heute ${t.rau ? 'rau' : ''}`}>
      <section className="held" aria-label="Überblick">
        <Skyline />
        <div className="held-text">
          <p className="datum">{lang(heute)}</p>
          <h1>{gruss(stunde)}{e.name.trim() ? `, ${e.name.trim()}` : ''}.</h1>
          <p className="meldung-tag">{r.tagesmeldung(z, heute, stunde)}</p>
          <div className="reihe">
            <button className="knopf haupt" onClick={() => setAbend(true)}><Moon size={18} />Morgen planen</button>
            <button className={`knopf ${t.rau ? 'an' : ''}`} aria-pressed={!!t.rau} onClick={() => setzeTag((x) => { x.rau = !x.rau; })}><CloudRain size={18} />{t.rau ? 'Rauher Tag ist an' : 'Rauher Tag'}</button>
          </div>
        </div>
        <Ring prozent={stand.prozent} unten={stand.geplant ? `${stand.fertig} von ${stand.geplant}` : 'nichts geplant'} />
      </section>

      <TagFeld heute={heute} />

      {leer && <Karte titel="Erster Start" art="breit betont">
        <p>Hier ist noch alles leer. Hast du eine Startdatei oder Sicherung? Dann lies sie ein. Sonst leg einfach los.</p>
        <div className="reihe"><a className="knopf haupt" href="#/einstellungen"><ArrowDownToLine size={18} />Datei einlesen</a><button className="knopf" onClick={() => oeffne('projekt')}>Erstes Projekt anlegen</button></div>
      </Karte>}

      {alt.length > 0 && <Karte titel="Liegen geblieben" art="breit">
        <ul className="liste">{alt.map((a) => <li key={a.id} className="zeile"><span className="wachs"><strong>{a.text}</strong><small>{abstand(a.tag!, heute) === 1 ? 'von gestern' : `vom ${kurz(a.tag!)}`}</small></span>
          <button className="knopf klein" disabled={top.length >= r.MAX_TOP} onClick={() => aendern((x) => { r.planen(x, a.id, heute); })}>Heute</button>
          <button className="knopf klein" onClick={() => aendern((x) => r.parken(x, a.id, heute))}>In den Vorrat</button>
          <Loeschen name="Aufgabe" weg={(x) => { x.aufgaben = x.aufgaben.filter((y) => y.id !== a.id); }} /></li>)}</ul>
      </Karte>}

      {hinweise.map((h) => <div key={h.id} className="hinweis breit reihe"><span className="wachs">{h.text}</span><button className="knopf klein" onClick={() => setzeTag((x) => { x.hinweiseWeg = [...(x.hinweiseWeg ?? []), h.id]; })}>Erledigt</button></div>)}

      {(termine.length > 0 || frei || rhythmus || monat || bald || trainings.length > 0 || essen.length > 0 || e.wohnungUrl) && <Karte titel="Heute im Planer" art="breit tagesplan" rechts={<a href="#/planer">Öffnen</a>}>
        {(termine.length > 0 || frei) && <ul className="liste">{frei && <li className="zeile"><span className="marke frei">Feiertag</span><span className="wachs">{frei}</span></li>}{termine.map((x) => <li key={x.id} className="zeile"><TerminMarke t={x} /><span className="wachs">{x.titel}</span></li>)}</ul>}
        <dl>
          {rhythmus && !t.rau && <div><dt>Dein {tagLang(heute)}</dt><dd>{rhythmus}</dd></div>}
          {monat && <div><dt>Diesen Monat</dt><dd>{monat}</dd></div>}
          {trainings.map((x) => <div key={x.id}><dt>Training</dt><dd><a href="#/leben/training">{x.name}</a>, {x.uebungen.filter((u) => t.uebungen && u.id in t.uebungen).length} von {x.uebungen.length} Übungen</dd></div>)}
          {essen.length > 0 && <div><dt>Essen</dt><dd>{essen.map(([m, g], i) => <span key={m}>{i > 0 && ', '}{m}: <a href="#/leben/essen">{g}</a></span>)}</dd></div>}
          {bald && <div><dt>Als Nächstes</dt><dd>{bald.t.titel}, {inTagen(heute, bald.datum)}</dd></div>}
        </dl>
        {e.wohnungUrl && <div className="reihe abstand"><a className="knopf" href={e.wohnungUrl} target="_blank" rel="noopener noreferrer"><House size={18} />Wohnung steuern</a></div>}
      </Karte>}

      <Karte titel="Nächster Schritt" art="schritt" rechts={projekt && <a href={`#/projekt/${projekt.id}`}>{projekt.titel}</a>}>
        {schritt ? <>
          <p className="schritt-text">{schritt}</p>
          <div className="reihe">
            <button className="knopf haupt" onClick={() => fokus(projekt!.id)}><Play size={18} />Fokus starten</button>
            <button className="knopf" onClick={() => aufgabeAnlegen(schritt, heute, 'heute', projekt!.id)}><CalendarPlus size={18} />Für heute</button>
            <button className="knopf" onClick={() => { aendern((x) => { const p = x.projekte.find((y) => y.id === projekt!.id); if (p) r.schrittErledigt(p, heute); }); melde('Schritt geschafft'); }}>Geschafft</button>
          </div>
        </> : <Leer>Kein aktives Projekt mit nächstem Schritt. <a href="#/werkstatt">Such dir eins in der Werkstatt aus.</a></Leer>}
      </Karte>

      <Karte titel="Top 3" art="top3" rechts={<span className="leise-text">{top.filter((a) => a.erledigt).length} von {top.length}</span>}>
        {sichtbar.length ? <ul className="liste">{sichtbar.map((a) => <AufgabenZeile key={a.id} a={a}><button className="symbol leise" aria-label={`${a.text} in den Vorrat legen`} title="In den Vorrat" onClick={() => aendern((x) => r.parken(x, a.id, heute))}><Undo2 size={18} /></button></AufgabenZeile>)}</ul> : <Leer>Was muss heute wirklich passieren? Eine Sache reicht.</Leer>}
        {t.rau && top.length > 1 && <p className="leise-text">{top.length - 1} weitere ausgeblendet, sie zählen heute nicht.</p>}
        {!t.rau && top.length < r.MAX_TOP && <Neu label="Aufgabe für heute" los={(x) => aufgabeAnlegen(x, heute, 'heute')} />}
        {!t.rau && vorrat.length > 0 && <>
          <button className="knopf text" aria-expanded={vorratOffen} onClick={() => setVorratOffen(!vorratOffen)}>Vorrat {vorratOffen ? 'zuklappen' : `zeigen (${vorrat.length})`}</button>
          {vorratOffen && <ul className="liste">{vorrat.map((a) => <AufgabenZeile key={a.id} a={a}><button className="knopf klein" disabled={top.length >= r.MAX_TOP} onClick={() => aendern((x) => { r.planen(x, a.id, heute); })}>Heute</button></AufgabenZeile>)}</ul>}
        </>}
      </Karte>

      {e.wasserZiel > 0 && <Karte titel="Wasser" art="wasser" rechts={wasser > 0 && <span className="leise-text">{wasser * 250 >= 1000 ? `${String(wasser * 0.25).replace('.', ',')} l` : `${wasser * 250} ml`}</span>}>
        <div className="wasser-zeile">
          <button className="symbol rahmen" aria-label="Ein Glas weniger" disabled={!wasser} onClick={() => setzeTag((x) => { x.wasser = Math.max(0, (x.wasser ?? 0) - 1); })}><Minus size={20} /></button>
          <p className="gross-zahl" aria-live="polite">{t.wasser ?? '–'}<small> / {e.wasserZiel}</small></p>
          <button className="symbol rahmen blau" aria-label="Ein Glas mehr" onClick={() => setzeTag((x) => { x.wasser = Math.min(40, (x.wasser ?? 0) + 1); })}><Plus size={20} /></button>
        </div>
        <div className="glaeser" aria-hidden="true">{Array.from({ length: Math.min(e.wasserZiel, 16) }, (_, i) => <Droplet key={i} size={18} className={i < wasser ? 'voll' : ''} />)}</div>
      </Karte>}

      {!t.rau && <Karte titel="Bewegung" art="bewegung">
        {e.bewegungsZiel.trim()
          ? t.bewegung
            ? <div className="reihe"><p className="geschafft wachs">{e.bewegungsZiel}: geschafft</p><button className="knopf klein" onClick={() => setzeTag((x) => { x.bewegung = false; })}>Zurücknehmen</button></div>
            : <Schieber text={e.bewegungsZiel} fertig={() => { setzeTag((x) => { x.bewegung = true; }); melde('Bewegung geschafft'); }} />
          : <><Leer>Was zählt für dich als Bewegung?</Leer><Neu label="Zum Beispiel: 20 Minuten gehen" knopf="Festlegen" los={(x) => aendern((y) => { y.einstellungen.bewegungsZiel = x; })} /></>}
      </Karte>}

      <Karte titel="Schlaf" art="schlaf" rechts={form && <span className={`marke ${form === 'leicht' ? 'blau' : ''}`}>{form === 'leicht' ? 'Mach heute langsam' : 'Normaler Tag'}</span>}>
        <label className="schlaf-stunden"><input type="number" inputMode="decimal" min={0} max={16} step={0.5} value={t.schlafStunden ?? ''} placeholder="–" aria-label="Geschlafene Stunden" onChange={(ev) => setzeTag((x) => { if (ev.target.value === '') delete x.schlafStunden; else x.schlafStunden = Math.min(16, Math.max(0, Number(ev.target.value))); })} /><span>Stunden</span></label>
        <Regler label="Qualität" max={5} wert={t.schlafGuete} setze={(w) => setzeTag((x) => { x.schlafGuete = w; })} />
        <SchlafBalken heute={heute} />
      </Karte>

      {!t.rau && <Karte titel="Gewohnheiten" art="gewohnheiten" rechts={<a href="#/leben">Bearbeiten</a>}>
        {gewohnheiten.length ? <ul className="liste">{gewohnheiten.map((g) => { const an = !!t.gewohnheiten?.includes(g.id); return <li key={g.id} className={`aufgabe ${an ? 'fertig' : ''}`}><Haken an={an} label={g.name} setze={(a) => setzeTag((x) => { x.gewohnheiten = [...(x.gewohnheiten ?? []).filter((i) => i !== g.id), ...(a ? [g.id] : [])]; })} /><span className="wachs">{g.name}</span></li>; })}</ul>
          : <Leer>Heute steht keine an. <a href="#/leben">Leg eine fest.</a></Leer>}
      </Karte>}

      {z.mittel.length > 0 && <Karte titel="Vitamine" art="vitamine" rechts={<a href="#/leben/vitamine">Bearbeiten</a>}><MittelKacheln heute={heute} /></Karte>}
      {mitEiweiss && <Eiweiss heute={heute} />}
      {!t.rau && <TechRadar />}

      <Karte titel="Tagesnotiz" art={`notiz ${!t.rau && mitEiweiss === z.mittel.length > 0 ? 'breit' : ''}`}>
        <Feld mehrzeilig wert={t.notiz ?? ''} setze={(w) => setzeTag((x) => { x.notiz = w; })} label="Tagesnotiz" platzhalter="Geistesblitz, Ärger, Fundstück" />
        {t.notiz?.trim() && <button className="knopf text" onClick={() => { const text = t.notiz!.trim(); aendern((x) => { x.ideen.unshift({ id: r.neueId(), titel: text.split('\n')[0].slice(0, 80), kategorie: 'Sonstiges', notiz: text, naechster: '', nutzen: null, spass: null, aufwand: null, status: 'neu', erstellt: heute }); }); melde('Als Idee gespeichert'); }}>Als Idee speichern</button>}
      </Karte>

      <a className="jahresleiste breit" href="#/jahr"><span>{jahr.jahr}</span><Balken prozent={jahr.prozent} label={`Jahr ${jahr.jahr}`} /><span>noch {jahr.rest} {jahr.rest === 1 ? 'Tag' : 'Tage'}</span></a>
      {sicherungAlt && <p className="leise-text breit mitte">{e.letzteSicherung ? `Letzte Sicherung: ${kurz(e.letzteSicherung)}.` : 'Noch keine Sicherung.'} <a href="#/einstellungen">Jetzt sichern</a></p>}
      {abend && <Abend heute={heute} zu={() => setAbend(false)} />}
    </div>
  );
}

function Abend({ heute, zu }: { heute: Iso; zu: () => void }) {
  const z = useZustand();
  const morgen = plusTage(heute, 1);
  const offen = r.aufgabenAm(z, heute).filter((a) => !a.erledigt);
  const plan = r.aufgabenAm(z, morgen);
  const voll = plan.length >= r.MAX_TOP;
  const vorrat = r.vorrat(z);
  const p = r.fokusProjekt(z);
  const vorschlag = p ? r.naechsterSchritt(p) : '';
  return (
    <Fenster titel="Morgen planen" zu={zu}>
      <div className="stapel">
        {offen.length > 0 && <div><h3>Heute noch offen</h3><ul className="liste">{offen.map((a) => <li key={a.id} className="zeile"><span className="wachs">{a.text}</span>
          <button className="knopf klein" disabled={voll} onClick={() => aendern((x) => { r.planen(x, a.id, morgen); })}>Morgen</button>
          <button className="knopf klein" onClick={() => aendern((x) => r.parken(x, a.id, heute))}>Vorrat</button></li>)}</ul></div>}
        <div><h3>{tagLang(morgen)}: {plan.length} von 3</h3>
          {plan.length > 0 && <ul className="liste">{plan.map((a) => <AufgabenZeile key={a.id} a={a} />)}</ul>}
          {!voll && <Neu label="Aufgabe für morgen" los={(x) => aufgabeAnlegen(x, morgen, 'morgen')} />}
          {!voll && vorschlag && !plan.some((a) => a.text === vorschlag) && <button className="knopf text" onClick={() => aufgabeAnlegen(vorschlag, morgen, 'morgen', p!.id)}>Vorschlag übernehmen: {vorschlag}</button>}
          {!voll && vorrat.length > 0 && <details><summary>Aus dem Vorrat nehmen ({vorrat.length})</summary><ul className="liste">{vorrat.map((a) => <li key={a.id} className="zeile"><span className="wachs">{a.text}</span><button className="knopf klein" onClick={() => aendern((x) => { r.planen(x, a.id, morgen); })}>Morgen</button></li>)}</ul></details>}
        </div>
        <Regler label="Energie heute Abend" wert={z.tage[heute]?.energieAbend} setze={(w) => aendereTag(heute, (x) => { x.energieAbend = w; })} />
        <Feld mehrzeilig wert={z.tage[heute]?.notiz ?? ''} setze={(w) => aendereTag(heute, (x) => { x.notiz = w; })} label="Tagesnotiz" platzhalter="Was war heute gut? Ein Satz reicht." art="rahmen" />
        <button className="knopf haupt" onClick={() => { melde('Morgen steht. Gute Nacht.'); zu(); }}>Fertig für heute</button>
      </div>
    </Fenster>
  );
}
