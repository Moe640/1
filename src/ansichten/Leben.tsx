import { aendern, useZustand } from '../lib/speicher';
import * as r from '../lib/rechnen';
import { plusTage, tagKurz, tagMonat, wochenTage, wochentag } from '../lib/datum';
import type { Iso } from '../lib/typen';
import { Feld, Haken, Karte, Leer, Loeschen, Neu, Regler } from '../teile/ui';
import { aendereTag } from './Heute';
import { EinkaufSeite, EssenSeite, VitamineSeite, WohnungSeite } from './Alltag';
import { TrainingSeite } from './Training';

const VORSCHLAEGE = ['10 Minuten aufräumen', 'Handy weg ab 23 Uhr', 'Dehnen', 'Eine Seite lesen', 'Drucker abwischen'];

const REITER = [['', 'Gewohnheiten'], ['training', 'Training'], ['vitamine', 'Vitamine'], ['essen', 'Essen'], ['einkauf', 'Einkauf'], ['wohnung', 'Wohnung']] as const;
export function Leben({ heute, reiter = '' }: { heute: Iso; reiter?: string }) {
  return (
    <div className="seite">
      <header className="seiten-kopf"><h1>Leben</h1></header>
      <nav className="reiter" aria-label="Leben">{REITER.map(([k, n]) => <a key={k} href={`#/leben${k && `/${k}`}`} className={reiter === k ? 'an' : ''} aria-current={reiter === k ? 'page' : undefined}>{n}</a>)}</nav>
      {reiter === 'training' ? <TrainingSeite heute={heute} /> : reiter === 'vitamine' ? <VitamineSeite heute={heute} /> : reiter === 'essen' ? <EssenSeite heute={heute} /> : reiter === 'einkauf' ? <EinkaufSeite heute={heute} /> : reiter === 'wohnung' ? <WohnungSeite /> : <Gewohnheiten heute={heute} />}
    </div>
  );
}

function Gewohnheiten({ heute }: { heute: Iso }) {
  const z = useZustand();
  const tage = wochenTage(heute), t = z.tage[heute] ?? {};
  const neu = (name: string) => aendern((x) => { x.gewohnheiten.push({ id: r.neueId(), name, tage: [1, 2, 3, 4, 5, 6, 7], seit: heute }); });
  const letzte = Array.from({ length: 14 }, (_, i) => plusTage(heute, i - 13));
  const hatEnergie = letzte.some((d) => z.tage[d]?.energieMorgen !== undefined || z.tage[d]?.energieAbend !== undefined);
  const frei = VORSCHLAEGE.filter((v) => !z.gewohnheiten.some((g) => g.name === v));
  return (
    <>
      <Karte titel="Gewohnheiten diese Woche" art="breit">
        {!z.gewohnheiten.length && <Leer>Noch keine Gewohnheit. Fang mit einer einzigen an.</Leer>}
        {z.gewohnheiten.length > 0 && <div className="tabelle-rahmen"><table className="gewohnheiten-tabelle">
          <thead><tr><th scope="col">Gewohnheit</th>{tage.map((d) => <th key={d} scope="col" className={d === heute ? 'jetzt' : ''}>{tagKurz(d)}<small>{tagMonat(d)}</small></th>)}<th scope="col">Geschafft</th><th><span className="nur-vorlesen">Löschen</span></th></tr></thead>
          <tbody>{z.gewohnheiten.map((g) => { const s = r.gewohnheitWoche(z, g.id, tage); return <tr key={g.id}>
            <th scope="row"><Feld pflicht wert={g.name} setze={(w) => aendern((x) => { x.gewohnheiten.find((y) => y.id === g.id)!.name = w; })} label="Gewohnheit" />
              <span className="tage-wahl" role="group" aria-label={`An welchen Tagen: ${g.name}`}>{tage.map((d) => { const n = wochentag(d), an = g.tage.includes(n); return <button key={n} aria-pressed={an} className={an ? 'an' : ''} aria-label={`${tagKurz(d)} geplant`} onClick={() => aendern((x) => { const y = x.gewohnheiten.find((q) => q.id === g.id)!; const neuTage = an ? y.tage.filter((q) => q !== n) : [...y.tage, n]; if (neuTage.length) y.tage = neuTage; })}>{tagKurz(d)}</button>; })}</span></th>
            {tage.map((d) => { const an = !!z.tage[d]?.gewohnheiten?.includes(g.id); const geplant = g.seit <= d && g.tage.includes(wochentag(d)); return <td key={d}>{geplant && d <= heute ? <Haken an={an} label={`${g.name}, ${tagKurz(d)}`} setze={(a) => aendereTag(d, (x) => { x.gewohnheiten = [...(x.gewohnheiten ?? []).filter((i) => i !== g.id), ...(a ? [g.id] : [])]; })} /> : <span aria-hidden="true" className="strich">–</span>}</td>; })}
            <td className="summe">{s.fertig} von {s.geplant} {s.geplant === 1 ? 'Tag' : 'Tagen'}</td>
            <td><Loeschen name="Gewohnheit" weg={(x) => { x.gewohnheiten = x.gewohnheiten.filter((y) => y.id !== g.id); }} /></td></tr>; })}</tbody></table></div>}
        <Neu label="Neue Gewohnheit" los={neu} />
        {frei.length > 0 && z.gewohnheiten.length < 3 && <div className="chips"><span className="leise-text">Vorschläge:</span>{frei.map((v) => <button key={v} onClick={() => neu(v)}>{v}</button>)}</div>}
        <p className="leise-text">Ausgelassene Tage sind einfach leer. Es gibt keine Serie, die reißen kann.</p>
      </Karte>

      <Karte titel="Energie heute">
        <Regler label="Morgens" wert={t.energieMorgen} setze={(w) => aendereTag(heute, (x) => { x.energieMorgen = w; })} />
        <Regler label="Abends" wert={t.energieAbend} setze={(w) => aendereTag(heute, (x) => { x.energieAbend = w; })} />
      </Karte>
      <Karte titel="Energie der letzten 14 Tage">
        {hatEnergie ? <><div className="energie" role="img" aria-label={`Energie, letzte 14 Tage. ${letzte.map((d) => z.tage[d]?.energieMorgen !== undefined || z.tage[d]?.energieAbend !== undefined ? `${tagMonat(d)}: morgens ${z.tage[d]?.energieMorgen ?? 'leer'}, abends ${z.tage[d]?.energieAbend ?? 'leer'}` : '').filter(Boolean).join('; ')}`}>
          {letzte.map((d) => <div key={d}><span><i className="morgen" style={{ height: `${(z.tage[d]?.energieMorgen ?? 0) * 10}%` }} /><i className="abend" style={{ height: `${(z.tage[d]?.energieAbend ?? 0) * 10}%` }} /></span><small>{d.slice(8)}</small></div>)}</div>
          <p className="leise-text legende"><i className="morgen" />morgens <i className="abend" />abends</p></> : <Leer>Hier erscheint dein Verlauf, sobald du die Regler benutzt.</Leer>}
      </Karte>

      <Karte titel="Stimmung und Stress" rechts={<label className="schalter"><input type="checkbox" checked={z.einstellungen.privatWerte} onChange={(e) => aendern((x) => { x.einstellungen.privatWerte = e.target.checked; })} />Anzeigen</label>}>
        {z.einstellungen.privatWerte ? <>
          <Regler label="Stimmung" wert={t.stimmung} setze={(w) => aendereTag(heute, (x) => { x.stimmung = w; })} />
          <Regler label="Stress" wert={t.stress} setze={(w) => aendereTag(heute, (x) => { x.stress = w; })} />
          <p className="leise-text">Nur für dich. Liegt in diesem Browser und in deinen Sicherungen, ausgewertet wird nichts.</p></> : <Leer>Freiwillig und ausgeblendet.</Leer>}
      </Karte>

      <Karte titel="Hinweise im Dashboard">
        <p className="leise-text">Erscheinen ab der Uhrzeit unter Heute. Dein Handy klingelt dafür nicht.</p>
        <ul className="liste">{z.hinweise.map((h) => <li key={h.id} className="zeile"><input type="time" value={h.uhrzeit} aria-label={`Uhrzeit für ${h.text}`} onChange={(e) => e.target.value && aendern((x) => { x.hinweise.find((y) => y.id === h.id)!.uhrzeit = e.target.value; })} /><span className="wachs"><Feld pflicht wert={h.text} setze={(w) => aendern((x) => { x.hinweise.find((y) => y.id === h.id)!.text = w; })} label="Hinweis" /></span><Loeschen name="Hinweis" weg={(x) => { x.hinweise = x.hinweise.filter((y) => y.id !== h.id); }} /></li>)}</ul>
        <Neu label="Neuer Hinweis, startet um 20:00" los={(text) => aendern((x) => { x.hinweise.push({ id: r.neueId(), text, uhrzeit: '20:00' }); })} />
      </Karte>
    </>
  );
}
