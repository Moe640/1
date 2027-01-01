import { useState } from 'react';
import { Copy, House } from 'lucide-react';
import { aendern, useZustand } from '../lib/speicher';
import { neueId } from '../lib/rechnen';
import { isoWoche, plusTage, tagKurz, tagMonat, wochenTage, wochentag } from '../lib/datum';
import { einkaufsliste, gerichtAm, letztesGewicht, planPlatz, planWoche, trainingsAm } from '../lib/alltag';
import { sichereUrl } from '../lib/importieren';
import { MAHLZEITEN, WANN, type Iso, type Mahlzeit, type Mittel, type Rezept, type Training, type Wann, type Zustand } from '../lib/typen';
import { Auswahl, Feld, Haken, Karte, Leer, Loeschen, melde, Neu } from '../teile/ui';
import { aendereTag } from './Heute';

// ---------- Training ----------
export function TrainingSeite({ heute }: { heute: Iso }) {
  const z = useZustand();
  const dran = trainingsAm(z, heute), sortiert = [...dran, ...z.trainings.filter((t) => !dran.includes(t))];
  return <>
    {!z.trainings.length && <Karte art="breit"><Leer>Noch kein Trainingsplan. Leg unten dein erstes Training an, zum Beispiel „Ganzkörper A“.</Leer></Karte>}
    {sortiert.map((t) => <TrainingKarte key={t.id} t={t} heute={heute} dran={dran.includes(t)} />)}
    <Karte titel="Neues Training"><Neu label="Name des Trainings" los={(name) => aendern((x) => { x.trainings.push({ id: neueId(), name, tage: [wochentag(heute)], uebungen: [] }); })} /></Karte>
  </>;
}
function TrainingKarte({ t, heute, dran }: { t: Training; heute: Iso; dran: boolean }) {
  const z = useZustand();
  const gemacht = z.tage[heute]?.uebungen ?? {};
  const setze = (f: (x: Training) => void) => aendern((y) => { const x = y.trainings.find((v) => v.id === t.id); if (x) f(x); });
  return (
    <Karte titel={t.name} art={dran ? 'betont' : ''} rechts={<span className="reihe">{dran && <span className="marke">Heute dran</span>}<Loeschen name="Training" weg={(x) => { x.trainings = x.trainings.filter((y) => y.id !== t.id); }} /></span>}>
      <div className="tage-knoepfe" role="group" aria-label={`Trainingstage: ${t.name}`}>{wochenTage(heute).map((d) => { const n = wochentag(d), an = t.tage.includes(n); return <button key={n} type="button" aria-pressed={an} className={an ? 'an' : ''} onClick={() => setze((x) => { x.tage = an ? x.tage.filter((y) => y !== n) : [...x.tage, n]; })}>{tagKurz(d)}</button>; })}</div>
      <ul className="liste uebungen">{t.uebungen.map((u) => {
        const an = u.id in gemacht, zuletzt = letztesGewicht(z, u.id, heute);
        const eintrag = (w: number | null | undefined) => aendereTag(heute, (x) => { const neu = { ...x.uebungen }; if (w === undefined) delete neu[u.id]; else neu[u.id] = w; x.uebungen = Object.keys(neu).length ? neu : undefined; });
        return <li key={u.id}>
          <Haken an={an} label={`${u.name} gemacht`} setze={(a) => eintrag(a ? (zuletzt?.kg ?? null) : undefined)} />
          <span><Feld pflicht wert={u.name} setze={(w) => setze((x) => { x.uebungen.find((y) => y.id === u.id)!.name = w; })} label="Übung" />
            <Feld wert={u.umfang} setze={(w) => setze((x) => { x.uebungen.find((y) => y.id === u.id)!.umfang = w; })} label={`Sätze und Wiederholungen: ${u.name}`} platzhalter="3 × 8 bis 12" art="umfang" />
            {zuletzt && <small>Zuletzt {String(zuletzt.kg).replace('.', ',')} kg am {tagMonat(zuletzt.tag)}</small>}</span>
          <label><input type="number" inputMode="decimal" min={0} max={999} step={0.5} value={gemacht[u.id] ?? ''} placeholder="–" aria-label={`Gewicht ${u.name}`} onChange={(e) => eintrag(e.target.value === '' ? null : Math.min(999, Math.max(0, Number(e.target.value))))} />kg</label>
          <Loeschen name="Übung" weg={(x) => { const y = x.trainings.find((v) => v.id === t.id)!; y.uebungen = y.uebungen.filter((v) => v.id !== u.id); }} /></li>;
      })}</ul>
      <Neu label="Neue Übung" los={(name) => setze((x) => { x.uebungen.push({ id: neueId(), name, umfang: '3 × 8 bis 12' }); })} />
    </Karte>
  );
}

// ---------- Vitamine ----------
const MITTEL_IDEEN: [string, Wann][] = [['Vitamin D', 'morgens'], ['Omega-3', 'mittags'], ['Magnesium', 'abends'], ['Kreatin', 'training'], ['Eiweißpulver', 'training']];
const nachZeit = (z: Zustand) => { const zeiten = Object.keys(WANN) as Wann[]; return [...z.mittel].sort((a, b) => zeiten.indexOf(a.wann) - zeiten.indexOf(b.wann)); };
const PILLEN = [
  <g key="kapsel" transform="rotate(45 32 32)"><rect x="12" y="21" width="40" height="22" rx="11" fill="#f2f8ff" /><path d="M32 21H23a11 11 0 0 0 0 22h9z" fill="#1d7fd6" /></g>,
  <g key="tablette"><circle cx="32" cy="32" r="18" fill="#e9f1fa" /><circle cx="32" cy="32" r="14.5" fill="#cfdeee" /><path d="M21 32h22" stroke="#8ea9c4" strokeWidth="2.5" strokeLinecap="round" /></g>,
  <g key="oel" transform="rotate(-38 32 32)"><rect x="11" y="21" width="42" height="22" rx="11" fill="#2db9ea" /><rect x="18" y="25" width="20" height="5" rx="2.5" fill="#fff" opacity=".65" /></g>,
  <g key="pulver"><path d="M17 27h30l-4 20a5 5 0 0 1-5 4H26a5 5 0 0 1-5-4z" fill="#1d7fd6" /><path d="M15 27c4-11 11-15 17-15s13 4 17 15z" fill="#f2f8ff" /></g>,
];
/** Antippen heißt genommen, noch einmal antippen nimmt es zurück. */
export function MittelKacheln({ heute }: { heute: Iso }) {
  const z = useZustand(), weg = z.tage[heute]?.mittel ?? [];
  const genommen = z.mittel.filter((m) => weg.includes(m.id)).length;
  return <>
    <div className="kacheln">{nachZeit(z).map((m) => { const an = weg.includes(m.id); return (
      <button key={m.id} type="button" className={`kachel ${an ? 'an' : ''}`} aria-pressed={an} aria-label={`${m.name} genommen`} onClick={() => aendereTag(heute, (x) => { x.mittel = [...(x.mittel ?? []).filter((i) => i !== m.id), ...(an ? [] : [m.id])]; })}>
        <svg viewBox="0 0 64 64" aria-hidden="true">{an ? <><path className="haekchen" d="M18 33l10 10 19-22" />{[0, 60, 120, 180, 240, 300].map((w) => <g key={w} transform={`rotate(${w + 15} 32 32)`}><circle className="kruemel" cx="32" cy="32" r="2.6" /></g>)}</> : PILLEN[z.mittel.indexOf(m) % PILLEN.length]}</svg>
        <strong>{m.name}</strong><small>{m.menge || WANN[m.wann]}</small>
      </button>); })}</div>
    <p className="leise-text" aria-live="polite">{genommen === z.mittel.length ? 'Alles genommen' : `${genommen} von ${z.mittel.length} genommen`}</p>
  </>;
}
function MittelListe() {
  const z = useZustand();
  const setze = (id: string, f: (m: Mittel) => void) => aendern((x) => { const m = x.mittel.find((y) => y.id === id); if (m) f(m); });
  return <ul className="liste">{nachZeit(z).map((m) => <li key={m.id} className="zeile umbruch">
    <span className="wachs"><Feld pflicht wert={m.name} setze={(w) => setze(m.id, (y) => { y.name = w; })} label="Mittel" /><Feld wert={m.menge} setze={(w) => setze(m.id, (y) => { y.menge = w; })} label={`Menge ${m.name}`} platzhalter="Menge laut Packung" art="umfang" /></span>
    <Auswahl label={`Wann ${m.name}`} wert={m.wann} setze={(w) => setze(m.id, (y) => { y.wann = w; })} werte={WANN} />
    <Loeschen name="Mittel" weg={(x) => { x.mittel = x.mittel.filter((y) => y.id !== m.id); }} />
  </li>)}</ul>;
}
export function VitamineSeite({ heute }: { heute: Iso }) {
  const z = useZustand();
  const neu = (name: string, wann: Wann = 'morgens') => aendern((x) => { x.mittel.push({ id: neueId(), name, menge: '', wann }); });
  const frei = MITTEL_IDEEN.filter(([n]) => !z.mittel.some((m) => m.name === n));
  const tage = wochenTage(heute);
  return <>
    {z.mittel.length > 0 && <Karte titel="Heute" art="breit"><MittelKacheln heute={heute} /></Karte>}
    <Karte titel="Was du nimmst" art="breit">
      {z.mittel.length ? <MittelListe /> : <Leer>Noch leer. Trag nur ein, was du wirklich nimmst.</Leer>}
      <Neu label="Neues Mittel" los={(n) => neu(n)} />
      {frei.length > 0 && <div className="chips"><span className="leise-text">Schnell eintragen:</span>{frei.map(([n, w]) => <button key={n} onClick={() => neu(n, w)}>{n}</button>)}</div>}
      <p className="leise-text">Das ist eine Merkliste, keine Empfehlung. Die Menge steht auf der Packung. Nimmst du Medikamente, frag vorher kurz in der Apotheke.</p>
    </Karte>
    {z.mittel.length > 0 && <Karte titel="Diese Woche" art="breit"><dl className="werte">{z.mittel.map((m) => <div key={m.id}><dt>{m.name}</dt><dd>{tage.filter((t) => z.tage[t]?.mittel?.includes(m.id)).length} von {tage.filter((t) => t <= heute).length} Tagen</dd></div>)}</dl></Karte>}
  </>;
}

// ---------- Essen ----------
export function EssenSeite({ heute }: { heute: Iso }) {
  const z = useZustand();
  const [anker, setAnker] = useState(heute);
  const tage = wochenTage(anker);
  const auswahl: [string, string][] = z.rezepte.map((r) => [r.id, r.name]);
  return <>
    <Karte titel={`Woche ${planWoche(anker)}`} art="breit" rechts={<button className="knopf klein" onClick={() => setAnker(anker === heute ? plusTage(heute, 7) : heute)}>{anker === heute ? 'Nächste Woche zeigen' : 'Diese Woche zeigen'}</button>}>
      <p className="leise-text">Woche A und B wechseln sich ab. Ein freies Mittagessen füllt der Rest vom Vorabend.</p>
      <div className="tabelle-rahmen"><table className="essens-tabelle">
        <thead><tr><th scope="col">Tag</th>{Object.values(MAHLZEITEN).map((m) => <th key={m} scope="col">{m}</th>)}</tr></thead>
        <tbody>{tage.map((t) => <tr key={t} className={t === heute ? 'jetzt' : ''}><th scope="row">{tagKurz(t)} <small>{tagMonat(t)}</small></th>{(Object.keys(MAHLZEITEN) as Mahlzeit[]).map((m) => { const platz = planPlatz(t, m); return <td key={m}><Auswahl label={`${MAHLZEITEN[m]} am ${tagKurz(t)}, ${tagMonat(t)}`} wert={auswahl.some(([id]) => id === z.essensplan[platz]) ? z.essensplan[platz] : ''} setze={(w) => aendern((x) => { if (w) x.essensplan[platz] = w; else delete x.essensplan[platz]; })} werte={[['', (!z.essensplan[platz] && gerichtAm(z, t, m)) || 'Frei'], ...auswahl]} /></td>; })}</tr>)}</tbody>
      </table></div>
      <div className="reihe"><a className="knopf" href="#/leben/einkauf">Zur Einkaufsliste</a></div>
    </Karte>
    <Karte titel="Rezepte" art="breit">
      {!z.rezepte.length && <Leer>Noch kein Rezept. Gib einem Gericht einen Namen, dann trägst du Zutaten und Schritte ein.</Leer>}
      {z.rezepte.map((r) => <RezeptEintrag key={r.id} r={r} />)}
      <Neu label="Neues Rezept" los={(name) => aendern((x) => { x.rezepte.push({ id: neueId(), name, portionen: 2, minuten: null, zutaten: '', schritte: '' }); })} />
    </Karte>
  </>;
}
function RezeptEintrag({ r }: { r: Rezept }) {
  const setze = (f: (x: Rezept) => void) => aendern((y) => { const x = y.rezepte.find((v) => v.id === r.id); if (x) f(x); });
  return (
    <details className="rezept"><summary>{r.name} <small>{r.minuten ? `${r.minuten} min, ` : ''}{r.portionen} {r.portionen === 1 ? 'Portion' : 'Portionen'}</small></summary>
      <div className="rezept-innen">
        <div><h3>Zutaten</h3><Feld mehrzeilig wert={r.zutaten} setze={(w) => setze((x) => { x.zutaten = w; })} label={`Zutaten ${r.name}`} platzhalter="Eine Zeile je Zutat, zum Beispiel: 400 g Reis" art="rahmen" /></div>
        <div><h3>So geht es</h3><Feld mehrzeilig wert={r.schritte} setze={(w) => setze((x) => { x.schritte = w; })} label={`Schritte ${r.name}`} platzhalter="Kurze Schritte" art="rahmen" /></div>
        <div className="reihe">
          <label className="beschriftet"><span>Name</span><input className="eingabe" defaultValue={r.name} onBlur={(e) => { const w = e.target.value.trim(); if (w) setze((x) => { x.name = w; }); }} /></label>
          <label className="beschriftet"><span>Portionen</span><input type="number" min={1} max={20} value={r.portionen} onChange={(e) => setze((x) => { x.portionen = Math.min(20, Math.max(1, Math.round(Number(e.target.value)) || 1)); })} /></label>
          <label className="beschriftet"><span>Minuten</span><input type="number" min={1} max={600} value={r.minuten ?? ''} onChange={(e) => setze((x) => { x.minuten = Number(e.target.value) || null; })} /></label>
          <Loeschen name="Rezept" weg={(x) => { x.rezepte = x.rezepte.filter((y) => y.id !== r.id); }} />
        </div>
      </div>
    </details>
  );
}

// ---------- Einkauf ----------
export function EinkaufSeite({ heute }: { heute: Iso }) {
  const z = useZustand();
  const [naechste, setNaechste] = useState(wochentag(heute) >= 6);
  const tage = wochenTage(naechste ? plusTage(heute, 7) : heute), woche = isoWoche(tage[0]).schluessel;
  const liste = einkaufsliste(z, tage), da = z.eingekauft[woche] ?? [];
  const offen = [...liste.filter((p) => !da.includes(p.schluessel)).map((p) => [p.menge, p.name].filter(Boolean).join(' ')), ...z.einkauf.filter((k) => !k.da).map((k) => k.text)];
  const kopieren = async () => { try { await navigator.clipboard.writeText(offen.join('\n')); melde(`${offen.length} Sachen kopiert`); } catch { melde('Der Browser gibt die Zwischenablage nicht frei'); } };
  return <>
    <Karte titel="Aus dem Essensplan" art="breit" rechts={<span className="leise-text">{tagMonat(tage[0])} bis {tagMonat(tage[6])}</span>}>
      <div className="reihe"><div className="chips" role="group" aria-label="Woche">{[false, true].map((n) => <button key={String(n)} className={naechste === n ? 'an' : ''} aria-pressed={naechste === n} onClick={() => setNaechste(n)}>{n ? 'Nächste Woche' : 'Diese Woche'}</button>)}</div>
        <button className="knopf" disabled={!offen.length} onClick={() => void kopieren()}><Copy size={18} />Offenes kopieren</button></div>
      {liste.length ? <ul className="einkaufsliste abstand">{liste.map((p) => { const an = da.includes(p.schluessel); return <li key={p.schluessel} className={`aufgabe ${an ? 'fertig' : ''}`}><Haken an={an} label={`${p.name} im Wagen`} setze={(a) => aendern((x) => { x.eingekauft = { [woche]: [...(x.eingekauft[woche] ?? []).filter((k) => k !== p.schluessel), ...(a ? [p.schluessel] : [])], ...Object.fromEntries(Object.entries(x.eingekauft).filter(([k]) => k !== woche && k >= isoWoche(heute).schluessel)) }; })} /><span className="wachs">{p.name}</span><span className="leise-text">{p.menge}</span></li>; })}</ul>
        : <Leer>Für diese Woche ist nichts geplant. <a href="#/leben/essen">Zum Essensplan</a></Leer>}
    </Karte>
    <Karte titel="Außerdem" art="breit">
      <ul className="liste">{z.einkauf.map((k) => <li key={k.id} className={`aufgabe ${k.da ? 'fertig' : ''}`}><Haken an={k.da} label={`${k.text} im Wagen`} setze={(a) => aendern((x) => { x.einkauf.find((y) => y.id === k.id)!.da = a; })} /><span className="wachs">{k.text}</span><Loeschen name="Eintrag" weg={(x) => { x.einkauf = x.einkauf.filter((y) => y.id !== k.id); }} /></li>)}</ul>
      <Neu label="Fehlt noch etwas?" los={(text) => aendern((x) => { x.einkauf.push({ id: neueId(), text, da: false }); })} />
      {z.einkauf.some((k) => k.da) && <button className="knopf text" onClick={() => aendern((x) => { x.einkauf = x.einkauf.filter((k) => !k.da); })}>Erledigte entfernen</button>}
    </Karte>
  </>;
}

// ---------- Wohnung ----------
export function WohnungSeite() {
  const z = useZustand(), url = z.einstellungen.wohnungUrl;
  const [text, setText] = useState(url);
  const speichern = () => {
    const neu = text.trim() && sichereUrl(/^https?:\/\//i.test(text.trim()) ? text.trim() : `http://${text.trim()}`);
    if (text.trim() && !neu) { melde('Das ist keine gültige Adresse'); return; }
    aendern((x) => { x.einstellungen.wohnungUrl = neu; }); setText(neu); melde(neu ? 'Knopf steht jetzt unter Heute' : 'Adresse entfernt');
  };
  return (
    <Karte titel="Wohnung steuern" art="breit">
      {url ? <p>Der Knopf öffnet deine Haussteuerung. Er steht auch unter Heute.</p> : <Leer>Noch keine Haussteuerung verbunden. Sobald zum Beispiel Home Assistant läuft, trag hier seine Adresse ein.</Leer>}
      {url && <div className="reihe"><a className="knopf haupt gross" href={url} target="_blank" rel="noopener noreferrer"><House size={20} />Wohnung öffnen</a></div>}
      <form className="neu" onSubmit={(e) => { e.preventDefault(); speichern(); }}><input type="text" inputMode="url" className="eingabe" value={text} onChange={(e) => setText(e.target.value)} placeholder="http://homeassistant.local:8123" aria-label="Adresse der Haussteuerung" /><button className="knopf" disabled={text.trim() === url}>Speichern</button></form>
      <p className="leise-text">Im Heimnetz klappt das nur in deinem WLAN. Trag hier kein Passwort ein.</p>
    </Karte>
  );
}
