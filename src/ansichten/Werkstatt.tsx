import { useState } from 'react';
import { Plus } from 'lucide-react';
import { aendern, useZustand } from '../lib/speicher';
import * as r from '../lib/rechnen';
import { DRUCK_STATUS, STATUS, STUFEN, TEIL_STATUS, type Druck, type DruckStatus, type Idee, type Projekt, type Teil, type TeilStatus } from '../lib/typen';
import { dauerText } from '../lib/datum';
import { Auswahl, Feld, Karte, Leer, Loeschen, Neu, Stufenbalken } from '../teile/ui';
import { ProjektStapel } from '../teile/Grafik';
import type { Overlay } from '../App';

const FILTER = { alle: 'Alle', aktiv: 'Aktiv', pausiert: 'Pausiert', ideen: 'Ideen', teile: 'Wartet auf Teile', entscheidung: 'Wartet auf Entscheidung' } as const;
type Filter = keyof typeof FILTER;

export function Werkstatt({ reiter = 'projekte', oeffne }: { reiter?: string; oeffne: (o: Overlay) => void }) {
  return (
    <div className="seite">
      <header className="seiten-kopf"><h1>Werkstatt</h1><button className="knopf haupt" onClick={() => oeffne(reiter === 'teile' ? 'teil' : 'projekt')}><Plus size={18} />{reiter === 'teile' ? 'Teil' : 'Projekt'}</button></header>
      <nav className="reiter" aria-label="Werkstatt">
        {[['projekte', 'Alle Projekte'], ['teile', 'Teile'], ['drucke', 'Druckliste']].map(([k, n]) => <a key={k} href={`#/werkstatt/${k}`} className={reiter === k ? 'an' : ''} aria-current={reiter === k ? 'page' : undefined}>{n}</a>)}
      </nav>
      {reiter === 'teile' ? <TeileListe /> : reiter === 'drucke' ? <DruckListe /> : <Projekte />}
    </div>
  );
}

function Projekte() {
  const z = useZustand();
  const [filter, setFilter] = useState<Filter>('alle');
  const [bereich, setBereich] = useState('');
  const ideen = z.ideen.filter((i) => !bereich || i.kategorie === bereich);
  const ps = r.sortiert(z.projekte.filter((p) => !bereich || p.bereich === bereich));
  const bereiche = [...new Set([...z.projekte.map((p) => p.bereich), ...z.ideen.map((i) => i.kategorie)])].sort((a, b) => a.localeCompare(b, 'de'));
  const zahl = (f: Filter) => (f === 'alle' ? ps.length + ideen.length : f === 'ideen' ? ideen.filter((i) => i.status !== 'verworfen').length : ps.filter((p) => p.status === f).length);
  const g = (n: r.Gruppe) => ps.filter((p) => r.gruppe(p) === n);
  if (!z.projekte.length && !z.ideen.length) return <Karte><Leer>Noch keine Projekte. Leg eins an oder lies unter <a href="#/einstellungen">Einstellungen</a> eine Projektliste ein.</Leer></Karte>;
  const offeneIdeen = ideen.filter((i) => i.status !== 'verworfen'), tote = ideen.filter((i) => i.status === 'verworfen');
  return <>
    <div className="filter">
      <div className="chips" role="group" aria-label="Nach Status filtern">{(Object.keys(FILTER) as Filter[]).map((f) => <button key={f} className={filter === f ? 'an' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)}>{FILTER[f]}<b>{zahl(f)}</b></button>)}</div>
      <Auswahl label="Bereich" wert={bereich} setze={setBereich} werte={[['', 'Alle Bereiche'], ...bereiche.map((b): [string, string] => [b, b])]} />
    </div>
    {filter === 'alle' && ps.length > 0 && <Karte titel="Wo deine Projekte stehen" art="breit"><ProjektStapel projekte={ps} /></Karte>}
    {filter === 'alle' ? <>
      <Gruppe titel="Angepackt" dazu="Hier ist schon etwas gebaut, gedruckt oder programmiert." ps={g('angepackt')} />
      <Gruppe titel="Geplant" dazu="Plan oder Entwurf steht, gebaut ist noch nichts." ps={g('geplant')} />
      <IdeenGruppe ideen={offeneIdeen} />
      <Gruppe titel="Archiv" dazu="Fertig oder verworfen." ps={g('archiv')} zu tote={tote} />
    </> : filter === 'ideen' ? <IdeenGruppe ideen={offeneIdeen} auf /> : <Gruppe titel={FILTER[filter]} dazu="" ps={ps.filter((p) => p.status === filter)} />}
  </>;
}

function Gruppe({ titel, dazu, ps, zu = false, tote = [] }: { titel: string; dazu: string; ps: Projekt[]; zu?: boolean; tote?: Idee[] }) {
  const [offen, setOffen] = useState(!zu);
  const n = ps.length + tote.length;
  return (
    <section className="gruppe">
      <header><h2>{titel} <b>{n}</b></h2>{dazu && <p>{dazu}</p>}{zu && n > 0 && <button className="knopf klein" aria-expanded={offen} onClick={() => setOffen(!offen)}>{offen ? 'Zuklappen' : 'Aufklappen'}</button>}</header>
      {!n && <Leer>Gerade nichts hier.</Leer>}
      {offen && n > 0 && <ul className="projekte">{ps.map((p) => <ProjektZeile key={p.id} p={p} />)}{tote.map((i) => <IdeeZeile key={i.id} i={i} />)}</ul>}
    </section>
  );
}

function ProjektZeile({ p }: { p: Projekt }) {
  const proz = r.projektProzent(p), schritt = r.naechsterSchritt(p);
  return (
    <li><a href={`#/projekt/${p.id}`} className="projekt">
      <span className="projekt-name"><strong>{p.titel}</strong><small>{p.kurz || p.bereich}</small></span>
      <span className={`status s-${p.status}`}>{STATUS[p.status]}</span>
      <span className="projekt-stand"><Stufenbalken stufe={p.stufe} name={p.titel} /><small>{STUFEN[p.stufe]}{p.geschaetzt && <em title="Aus deinen Unterlagen geschätzt, noch nicht von dir bestätigt"> (geschätzt)</em>}{proz !== null && `, ${proz} %`}</small></span>
      <span className="projekt-schritt">{p.status === 'entscheidung' && p.entscheidung ? <><small>Entscheiden</small>{p.entscheidung}</> : schritt ? <><small>Als Nächstes</small>{schritt}</> : <small>{r.gruppe(p) === 'archiv' ? p.letzter?.text : 'Kein nächster Schritt'}</small>}</span>
    </a></li>
  );
}

function IdeenGruppe({ ideen, auf = false }: { ideen: Idee[]; auf?: boolean }) {
  const [alle, setAlle] = useState(auf);
  const zeig = alle ? ideen : ideen.slice(0, 8);
  return (
    <section className="gruppe">
      <header><h2>Ideen <b>{ideen.length}</b></h2><p>Nur angeschnitten, noch nicht angegangen.</p></header>
      {!ideen.length && <Leer>Gerade nichts hier.</Leer>}
      <ul className="projekte">{zeig.map((i) => <IdeeZeile key={i.id} i={i} />)}</ul>
      {ideen.length > zeig.length && <button className="knopf" onClick={() => setAlle(true)}>Alle {ideen.length} Ideen zeigen</button>}
    </section>
  );
}
const IdeeZeile = ({ i }: { i: Idee }) => (
  <li><a href={`#/ideen/${i.id}`} className="projekt idee-zeile">
    <span className="projekt-name"><strong>{i.titel}</strong><small>{i.kategorie}</small></span>
    <span className="projekt-stand"><Stufenbalken stufe={0} name={i.titel} /><small>Idee</small></span>
    <span className="projekt-schritt"><small>{i.notiz}</small></span>
  </a></li>
);

// ---------- Teile und Drucke, global und im Projekt benutzt ----------

const projektWahl = (ps: Projekt[]): [string, string][] => [['', 'Ohne Projekt'], ...r.sortiert(ps).map((p): [string, string] => [p.id, p.titel])];

export function TeileListe({ projektId }: { projektId?: string }) {
  const z = useZustand();
  const [f, setF] = useState<TeilStatus | 'alle'>('alle');
  const meine = z.teile.filter((t) => projektId === undefined || t.projektId === projektId);
  const liste = meine.filter((t) => f === 'alle' || t.status === f);
  const setze = (id: string, g: (t: Teil) => void) => aendern((x) => { const t = x.teile.find((y) => y.id === id); if (t) g(t); });
  return (
    <Karte titel={projektId ? 'Teile' : undefined}>
      {!projektId && <div className="chips" role="group" aria-label="Teile filtern">{([['alle', 'Alle'], ...Object.entries(TEIL_STATUS)] as [TeilStatus | 'alle', string][]).map(([k, n]) => <button key={k} className={f === k ? 'an' : ''} aria-pressed={f === k} onClick={() => setF(k)}>{n}<b>{k === 'alle' ? meine.length : meine.filter((t) => t.status === k).length}</b></button>)}</div>}
      {!liste.length && <Leer>{projektId ? 'Noch keine Teile eingetragen.' : 'Keine Teile in dieser Ansicht.'}</Leer>}
      <ul className="liste">{liste.map((t) => {
        const d = r.doppelteTeile(z.teile, t.name, t.id);
        return <li key={t.id} className="zeile umbruch">
          <input className="menge" value={t.menge} aria-label={`Menge von ${t.name}`} onChange={(e) => setze(t.id, (x) => { x.menge = e.target.value; })} />
          <span className="wachs"><Feld pflicht wert={t.name} setze={(w) => setze(t.id, (x) => { x.name = w; })} label="Teil" />
            {d.length > 0 && <small className="warn">Doppelt: {d.map((x) => `${TEIL_STATUS[x.status]}${x.projektId && x.projektId !== t.projektId ? ` bei ${z.projekte.find((p) => p.id === x.projektId)?.titel ?? '?'}` : ''}`).join(', ')}</small>}</span>
          {!projektId && <Auswahl label={`Projekt von ${t.name}`} wert={t.projektId ?? ''} setze={(w) => setze(t.id, (x) => { x.projektId = w || null; })} werte={projektWahl(z.projekte)} />}
          <Auswahl label={`Status von ${t.name}`} wert={t.status} setze={(w) => setze(t.id, (x) => { x.status = w; })} werte={TEIL_STATUS} />
          <Loeschen name="Teil" weg={(x) => { x.teile = x.teile.filter((y) => y.id !== t.id); }} />
        </li>;
      })}</ul>
      <Neu label="Neues Teil" los={(name) => aendern((x) => { x.teile.push({ id: r.neueId(), projektId: projektId ?? null, name, menge: '1', status: 'bestellen' }); })} />
    </Karte>
  );
}

export function DruckListe({ projektId }: { projektId?: string }) {
  const z = useZustand();
  const meine = z.drucke.filter((d) => projektId === undefined || d.projektId === projektId);
  const offen = meine.filter((d) => d.status === 'geplant' && d.minuten !== null);
  const setze = (id: string, g: (t: Druck) => void) => aendern((x) => { const t = x.drucke.find((y) => y.id === id); if (t) g(t); });
  return (
    <Karte titel={projektId ? 'Drucke' : undefined} rechts={offen.length > 0 ? <span className="leise-text">Geplante Druckzeit: {dauerText(offen.reduce((s, d) => s + d.minuten!, 0))}</span> : undefined}>
      {!projektId && offen.length > 0 && <p className="leise-text">Geplante Druckzeit: {dauerText(offen.reduce((s, d) => s + d.minuten!, 0))}</p>}
      {!meine.length && <Leer>Noch keine Drucke eingetragen.</Leer>}
      <ul className="liste">{meine.map((d) => <li key={d.id} className="zeile umbruch">
        <span className="wachs"><Feld pflicht wert={d.teil} setze={(w) => setze(d.id, (x) => { x.teil = w; })} label="Druckteil" /></span>
        <span className="schmal"><Feld wert={d.material} setze={(w) => setze(d.id, (x) => { x.material = w; })} label={`Material von ${d.teil}`} platzhalter="Material" art="rahmen" /></span>
        <label className="dauer"><input type="number" min={0} step={5} value={d.minuten ?? ''} placeholder="–" aria-label={`Druckzeit von ${d.teil} in Minuten`} onChange={(e) => setze(d.id, (x) => { x.minuten = e.target.value === '' ? null : Math.max(0, Math.round(Number(e.target.value))); })} /> min</label>
        {!projektId && <Auswahl label={`Projekt von ${d.teil}`} wert={d.projektId ?? ''} setze={(w) => setze(d.id, (x) => { x.projektId = w || null; })} werte={projektWahl(z.projekte)} />}
        <Auswahl<DruckStatus> label={`Status von ${d.teil}`} wert={d.status} setze={(w) => setze(d.id, (x) => { x.status = w; })} werte={DRUCK_STATUS} />
        <Loeschen name="Druck" weg={(x) => { x.drucke = x.drucke.filter((y) => y.id !== d.id); }} />
      </li>)}</ul>
      <Neu label="Neues Druckteil" los={(teil) => aendern((x) => { x.drucke.push({ id: r.neueId(), projektId: projektId ?? null, teil, material: '', minuten: null, status: 'geplant' }); })} />
    </Karte>
  );
}
