import { aendern, useZustand } from '../lib/speicher';
import * as r from '../lib/rechnen';
import { alsDatum, jahresStand, quartal } from '../lib/datum';
import { ZIEL_STATUS, type Iso, type Ziel } from '../lib/typen';
import { Auswahl, Feld, Haken, Karte, Leer, Loeschen, Neu } from '../teile/ui';

const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

/** Ein Ziel als Berg: die Fahne steht oben, der Punkt wandert mit den Meilensteinen hoch. */
function Berg({ prozent, titel, stufen }: { prozent: number | null; titel: string; stufen: number }) {
  // Weg auf der linken Flanke, in Abschnitten von unten (0) nach oben (1)
  const weg: [number, number][] = [[14, 116], [70, 92], [108, 84], [150, 44], [182, 20]];
  const punkt = (a: number): [number, number] => {
    const x = Math.min(0.9999, a) * (weg.length - 1), i = Math.floor(x), f = x - i;
    return [weg[i][0] + (weg[i + 1][0] - weg[i][0]) * f, weg[i][1] + (weg[i + 1][1] - weg[i][1]) * f];
  };
  const [x, y] = punkt((prozent ?? 0) / 100);
  return (
    <svg className="berg" viewBox="0 0 320 130" role="img" aria-label={`${titel}: ${prozent === null ? 'noch keine Meilensteine' : `${prozent} Prozent des Wegs`}`}>
      <path d="M150 130l70-74 26 22 22-16 52 68z" fill="#172430" />
      <path d="M0 130l14-14 56-24 38-8 42-40 32-24 24 34 30 20 44 56z" fill="#22323F" />
      <path d="M182 20l-20 15 8 5 9-4 8 8 9-4z" fill="#F3EEE6" opacity=".85" />
      <polyline points={weg.map((p) => p.join(',')).join(' ')} fill="none" stroke="#F3EEE6" strokeOpacity=".35" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />
      {Array.from({ length: stufen }, (_, i) => { const [a, b] = punkt((i + 1) / stufen); return <circle key={i} cx={a} cy={b} r="3" fill={(prozent ?? 0) >= Math.round(((i + 1) / stufen) * 100) ? '#E8833A' : '#3A4D5D'} />; })}
      <path d="M182 20V4l15 5-15 5" fill="#E8833A" stroke="#F3EEE6" strokeWidth="1.5" />
      <circle cx={x} cy={y} r="6.5" fill="#E8833A" stroke="#0B1017" strokeWidth="2.5" className="kletterer" />
    </svg>
  );
}

export function Jahr({ heute }: { heute: Iso }) {
  const z = useZustand();
  const s = jahresStand(heute), q = quartal(heute), monat = alsDatum(heute).getMonth();
  const ziele = z.ziele.filter((x) => x.jahr === s.jahr);
  const alte = z.ziele.filter((x) => x.jahr < s.jahr && (x.status === 'offen' || x.status === 'laeuft'));
  const setze = (id: string, f: (x: Ziel) => void) => aendern((y) => { const x = y.ziele.find((v) => v.id === id); if (x) f(x); });
  return (
    <div className="seite">
      <header className="seiten-kopf"><h1>Mein {s.jahr}</h1></header>
      <section className="karte breit jahr-kopf">
        <p><strong>{s.rest}</strong> {s.rest === 1 ? 'Tag' : 'Tage'} übrig, heute ist Tag {s.nummer} von {s.gesamt}</p>
        <div className="monate" role="img" aria-label={`${s.prozent} Prozent des Jahres sind vorbei`}>{MONATE.map((m, i) => {
          const tage = new Date(s.jahr, i + 1, 0).getDate();
          const f = i < monat ? 100 : i > monat ? 0 : ((alsDatum(heute).getDate() - 1) / tage) * 100;
          return <div key={m} className={i === monat ? 'jetzt' : ''}><span><i style={{ width: `${f}%` }} /></span><small>{m}</small></div>;
        })}</div>
      </section>

      {alte.length > 0 && <Karte titel="Noch offen aus früheren Jahren" art="breit"><ul className="liste">{alte.map((a) => <li key={a.id} className="zeile"><span className="wachs">{a.titel} <small>({a.jahr})</small></span><button className="knopf klein" onClick={() => setze(a.id, (x) => { x.jahr = s.jahr; })}>Mitnehmen</button><button className="knopf klein" onClick={() => setze(a.id, (x) => { x.status = 'losgelassen'; })}>Loslassen</button></li>)}</ul></Karte>}

      {ziele.map((g) => <Karte key={g.id} art="ziel">
        <Berg prozent={r.zielProzent(g)} titel={g.titel} stufen={g.meilensteine.length} />
        <Feld pflicht mehrzeilig wert={g.titel} setze={(w) => setze(g.id, (x) => { x.titel = w; })} label="Ziel" art="titel klein" />
        <div className="reihe"><Auswahl label={`Status von ${g.titel}`} wert={g.status} setze={(w) => setze(g.id, (x) => { x.status = w; })} werte={ZIEL_STATUS} /><span className="leise-text wachs">{r.zielProzent(g) === null ? 'noch keine Meilensteine' : `${r.zielProzent(g)} % des Wegs`}</span><Loeschen name="Ziel" weg={(x) => { x.ziele = x.ziele.filter((y) => y.id !== g.id); }} /></div>
        <h3>Warum</h3><Feld mehrzeilig wert={g.warum} setze={(w) => setze(g.id, (x) => { x.warum = w; })} label="Warum" platzhalter="Wofür lohnt sich das?" />
        <h3>Nächster Schritt</h3><Feld mehrzeilig wert={g.naechster} setze={(w) => setze(g.id, (x) => { x.naechster = w; })} label="Nächster Schritt" platzhalter="Klein und konkret" />
        <h3>Meilensteine</h3>
        <ul className="liste">{g.meilensteine.map((m) => <li key={m.id} className={`aufgabe ${m.fertig ? 'fertig' : ''}`}><Haken an={m.fertig} label={m.text} setze={(an) => setze(g.id, (x) => { x.meilensteine.find((y) => y.id === m.id)!.fertig = an; if (an && x.status === 'offen') x.status = 'laeuft'; })} /><Feld pflicht wert={m.text} setze={(w) => setze(g.id, (x) => { x.meilensteine.find((y) => y.id === m.id)!.text = w; })} label="Meilenstein" /><Loeschen name="Meilenstein" weg={(y) => { const x = y.ziele.find((v) => v.id === g.id)!; x.meilensteine = x.meilensteine.filter((v) => v.id !== m.id); }} /></li>)}</ul>
        <Neu label="Neuer Meilenstein" los={(text) => setze(g.id, (x) => { x.meilensteine.push({ id: r.neueId(), text, fertig: false }); })} />
      </Karte>)}

      <Karte titel="Neues Ziel" art="breit">
        {!ziele.length && <Leer>Noch kein Ziel für {s.jahr}. Zwei bis vier reichen völlig.</Leer>}
        <Neu label={`Was soll ${s.jahr} klappen?`} los={(titel) => aendern((x) => { x.ziele.push({ id: r.neueId(), jahr: s.jahr, titel, warum: '', naechster: '', meilensteine: [], status: 'offen' }); })} />
      </Karte>

      <section className="quartale breit" aria-label="Quartale">{[1, 2, 3, 4].map((n) => {
        const k = `${s.jahr}-Q${n}`, d = z.quartale[k] ?? {};
        const sq = (f: (x: { fokus?: string; rueckblick?: string }) => void) => aendern((y) => f((y.quartale[k] ??= {})));
        return <Karte key={k} titel={`Q${n}`} art={k === q ? 'betont' : ''} rechts={k === q ? <span className="marke">Jetzt</span> : undefined}>
          <h3>Fokus</h3><Feld mehrzeilig wert={d.fokus ?? ''} setze={(w) => sq((x) => { x.fokus = w; })} label={`Fokus Q${n}`} platzhalter="Worum geht es?" />
          <h3>Rückblick</h3><Feld mehrzeilig wert={d.rueckblick ?? ''} setze={(w) => sq((x) => { x.rueckblick = w; })} label={`Rückblick Q${n}`} platzhalter="Was bleibt hängen?" />
        </Karte>;
      })}</section>
    </div>
  );
}
