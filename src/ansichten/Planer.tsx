import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { aendern, useZustand } from '../lib/speicher';
import { gruppe, neueId, sortiert } from '../lib/rechnen';
import { isoWoche, lang, plusTage, tagKurz, tagMonat, wochenTage, wochentag } from '../lib/datum';
import { brueckentag, demnaechst, feiertag, inTagen, monatsblatt, monatsName, monatVerschoben, naechsterBeginn, termineAm } from '../lib/planer';
import { TERMIN_ART, type Iso, type Monatsplan, type Termin, type TerminArt } from '../lib/typen';
import { gehe } from '../lib/haken';
import { Auswahl, Feld, Karte, Leer, Loeschen } from '../teile/ui';

export const TerminMarke = ({ t }: { t: Termin }) => <span className={`marke ${t.art}`}>{t.zeit ? `${t.zeit} Uhr` : TERMIN_ART[t.art]}</span>;
const zeitraum = (t: Termin, beginn: Iso) => (t.bis ? `${tagMonat(beginn)} bis ${tagMonat(plusTage(beginn, Math.round((Date.parse(t.bis) - Date.parse(t.datum)) / 86_400_000)))}` : tagMonat(beginn));

/** Jahresplaner. Die Adresse trägt den Monat ("planer/2027-03") oder den Tag ("planer/2027-03-05"). */
export function Planer({ heute, wahl }: { heute: Iso; wahl?: string }) {
  const z = useZustand();
  const gueltig = wahl && /^\d{4}-(0[1-9]|1[0-2])(-\d{2})?$/.test(wahl) ? wahl : heute;
  const monat = gueltig.slice(0, 7), jahr = monat.slice(0, 4);
  const blatt = monatsblatt(monat);
  const tag = gueltig.length === 10 && blatt.includes(gueltig) ? gueltig : monat === heute.slice(0, 7) ? heute : `${monat}-01`;
  const plan = z.monate[monat] ?? {};
  const setze = (f: (x: Monatsplan) => void) => aendern((y) => f((y.monate[monat] ??= {})));
  const projekte = sortiert(z.projekte.filter((p) => gruppe(p) !== 'archiv' || p.id === plan.projektId));
  const gewaehlt = z.projekte.find((p) => p.id === plan.projektId);
  const bald = demnaechst(z, heute);

  return (
    <div className="seite planer">
      <header className="seiten-kopf"><h1>Planer {jahr}</h1>
        <div className="reihe"><button className="symbol rahmen" aria-label="Monat davor" onClick={() => gehe(`planer/${monatVerschoben(monat, -1)}`)}><ChevronLeft size={20} /></button>
          <button className="knopf" disabled={monat === heute.slice(0, 7)} onClick={() => gehe('planer')}>Dieser Monat</button>
          <button className="symbol rahmen" aria-label="Monat danach" onClick={() => gehe(`planer/${monatVerschoben(monat, 1)}`)}><ChevronRight size={20} /></button></div></header>

      <nav className="jahresplan breit" aria-label={`Monate ${jahr}`}>{Array.from({ length: 12 }, (_, i) => {
        const m = `${jahr}-${String(i + 1).padStart(2, '0')}`;
        return <a key={m} href={`#/planer/${m}`} className={`${m === monat ? 'hier' : ''} ${m < heute.slice(0, 7) ? 'vorbei' : ''}`} aria-current={m === monat ? 'true' : undefined}>
          <strong>{monatsName(m)}</strong><span>{z.monate[m]?.fokus?.trim() || 'Noch frei'}</span></a>;
      })}</nav>

      <Karte titel={`Schwerpunkt im ${monatsName(monat)}`} art="betont breit">
        <Feld mehrzeilig wert={plan.fokus ?? ''} setze={(w) => setze((x) => { x.fokus = w; })} label={`Schwerpunkt im ${monatsName(monat)}`} platzhalter="Eine Sache, die am Monatsende steht" art="schritt-text" />
        <div className="reihe"><Auswahl label="Projekt des Monats" sichtbar wert={plan.projektId && gewaehlt ? plan.projektId : ''} setze={(w) => setze((x) => { x.projektId = w || null; })} werte={[['', 'Kein Projekt'], ...projekte.map((p) => [p.id, p.titel] as [string, string])]} />
          {gewaehlt && <a href={`#/projekt/${gewaehlt.id}`}>Projekt öffnen</a>}</div>
      </Karte>

      <Karte titel={`${monatsName(monat)} ${jahr}`} art="kalender-karte">
        <div className="kalender" role="group" aria-label={`Kalender ${monatsName(monat)} ${jahr}`}>
          {blatt.slice(0, 7).map((t) => <span key={t} className="kopf" aria-hidden="true">{tagKurz(t)}</span>)}
          {blatt.map((t) => {
            const da = termineAm(z, t), fest = feiertag(t), bruecke = brueckentag(t);
            const text = [fest, bruecke ? 'Brückentag' : '', ...da.map((x) => x.titel)].filter(Boolean);
            return <button key={t} type="button" aria-pressed={t === tag} aria-label={`${lang(t)}${text.length ? `: ${text.join(', ')}` : ''}`} onClick={() => gehe(`planer/${t}`)}
              className={`${t.slice(0, 7) !== monat ? 'fremd' : ''} ${wochentag(t) > 5 || fest ? 'ruhe' : ''} ${t === heute ? 'heute' : ''} ${t === tag ? 'an' : ''}`}>
              <b>{Number(t.slice(8))}</b>
              {fest && <i className="frei">{fest}</i>}{bruecke && <i className="bruecke">Brückentag</i>}
              {da.slice(0, 2).map((x) => <i key={x.id} className={x.art}>{x.titel}</i>)}
              {da.length > 2 && <small>+{da.length - 2}</small>}
            </button>;
          })}
        </div>
      </Karte>

      <TagKarte key={tag} tag={tag} />

      <Karte titel="Als Nächstes">
        {bald.length ? <ul className="liste">{bald.map(({ t, datum }) => <li key={t.id} className="zeile"><TerminMarke t={t} /><span className="wachs"><a href={`#/planer/${datum}`}>{t.titel}</a><small>{zeitraum(t, datum)}, {inTagen(heute, datum)}</small></span></li>)}</ul> : <Leer>Kein Termin in Sicht. Tipp im Kalender auf einen Tag.</Leer>}
      </Karte>
      <Karte titel="Wochenrhythmus">
        <p className="leise-text">Wofür ist welcher Tag da? Steht unter Heute und in der Woche.</p>
        <ul className="rhythmus">{wochenTage(heute).map((t) => { const n = wochentag(t); return <li key={n}><b>{tagKurz(t)}</b><Feld mehrzeilig wert={z.rhythmus[n] ?? ''} setze={(w) => aendern((x) => { x.rhythmus[n] = w; })} label={`Rhythmus am ${tagKurz(t)}`} platzhalter="Frei" /></li>; })}</ul>
      </Karte>
    </div>
  );
}

function TagKarte({ tag }: { tag: Iso }) {
  const z = useZustand();
  const [titel, setTitel] = useState('');
  const [zeit, setZeit] = useState('');
  const [bis, setBis] = useState('');
  const [art, setArt] = useState<TerminArt>('termin');
  const [jaehrlich, setJaehrlich] = useState(false);
  useEffect(() => { if (art === 'geburtstag') setJaehrlich(true); }, [art]);
  const da = termineAm(z, tag), fest = feiertag(tag);
  const setze = (id: string, f: (t: Termin) => void) => aendern((x) => { const t = x.termine.find((y) => y.id === id); if (t) f(t); });
  return (
    <Karte titel={lang(tag)} art="tag-karte" rechts={<span className="leise-text">KW {isoWoche(tag).woche}</span>}>
      {fest && <p><span className="marke frei">Feiertag</span> {fest}</p>}
      {brueckentag(tag) && <p><span className="marke bruecke">Brückentag</span> Ein Urlaubstag bringt vier freie Tage.</p>}
      {da.length > 0 ? <ul className="liste">{da.map((t) => <li key={t.id} className="zeile">
        <TerminMarke t={t} />
        <span className="wachs"><Feld pflicht wert={t.titel} setze={(w) => setze(t.id, (x) => { x.titel = w; })} label="Termin" />
          {(t.bis || t.jaehrlich) && <small>{[t.bis && zeitraum(t, naechsterBeginn(t, tag) ?? t.datum), t.jaehrlich && 'jedes Jahr'].filter(Boolean).join(', ')}</small>}
          <Feld mehrzeilig wert={t.notiz} setze={(w) => setze(t.id, (x) => { x.notiz = w; })} label={`Notiz zu ${t.titel}`} platzhalter="Notiz" art="notizfeld" /></span>
        <Loeschen name="Termin" weg={(x) => { x.termine = x.termine.filter((y) => y.id !== t.id); }} /></li>)}</ul> : !fest && <Leer>Noch kein Termin an diesem Tag.</Leer>}
      <form className="termin-neu" onSubmit={(e) => {
        e.preventDefault();
        if (!titel.trim()) return;
        aendern((x) => { x.termine.push({ id: neueId(), titel: titel.trim(), datum: tag, bis: bis > tag ? bis : null, zeit, art, jaehrlich, notiz: '' }); });
        setTitel(''); setZeit(''); setBis('');
      }}>
        <input type="text" className="eingabe" value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Neuer Termin" aria-label="Neuer Termin" />
        <div className="reihe">
          <Auswahl label="Art" sichtbar wert={art} setze={setArt} werte={TERMIN_ART} />
          <label className="beschriftet"><span>Uhrzeit</span><input type="time" value={zeit} onChange={(e) => setZeit(e.target.value)} /></label>
          <label className="beschriftet"><span>Letzter Tag</span><input type="date" min={tag} value={bis} onChange={(e) => setBis(e.target.value)} /></label>
          <label className="schalter"><input type="checkbox" checked={jaehrlich} onChange={(e) => setJaehrlich(e.target.checked)} />Jedes Jahr</label>
        </div>
        <button className="knopf" disabled={!titel.trim()}>Am {tagMonat(tag)} eintragen</button>
      </form>
    </Karte>
  );
}
