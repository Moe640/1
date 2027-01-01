import { useState } from 'react';
import { ArrowUp, Minus } from 'lucide-react';
import { aendern, rueckgaengig, useZustand } from '../lib/speicher';
import { kurz, plusTage, tagKurz } from '../lib/datum';
import { alsText, leseTag, trageEin } from '../lib/tagfeld';
import type { Iso } from '../lib/typen';
import { Karte, melde } from './ui';

/** Ein Feld für alles. Was erkannt wurde, steht schon beim Tippen darunter. */
export function TagFeld({ heute }: { heute: Iso }) {
  const z = useZustand();
  const [text, setText] = useState('');
  const erkannt = leseTag(text, z, heute);
  const los = () => {
    if (!erkannt.length) return;
    aendern((x) => trageEin(x, erkannt, heute));
    melde(erkannt.length === 1 ? 'Eingetragen' : `${erkannt.length} Sachen eingetragen`, rueckgaengig());
    setText('');
  };
  return (
    <form className="karte breit tagfeld" onSubmit={(e) => { e.preventDefault(); los(); }}>
      <div className="tagfeld-zeile"><textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} aria-label="Wie läuft dein Tag?" aria-describedby="tagfeld-erkannt" placeholder="Wie läuft dein Tag? Schreib einfach los."
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); los(); } }} />
        <button className="senden" aria-label="Eintragen" disabled={!erkannt.length}><ArrowUp size={22} /></button></div>
      <div className="tagfeld-chips" id="tagfeld-erkannt" aria-live="polite">{erkannt.length
        ? erkannt.map((e, i) => <span key={i} className={`marke e-${e.art}`}>{alsText(e, heute)}</span>)
        : ['2 Gläser Wasser', '30 g Eiweiß', '7 h geschlafen', 'müde'].map((b) => <button key={b} type="button" className="marke" onClick={() => setText(b)}>{b}</button>)}</div>
    </form>
  );
}

export function Eiweiss({ heute }: { heute: Iso }) {
  const z = useZustand(), g = z.tage[heute]?.eiweiss, ziel = z.einstellungen.eiweissZiel;
  const voll = Math.max(120, ziel, g ?? 0), hoehe = Math.round(((g ?? 0) / voll) * 84);
  const plus = (n: number) => aendern((x) => { const t = (x.tage[heute] ??= {}); const neu = Math.min(999, Math.max(0, (t.eiweiss ?? 0) + n)); if (neu) t.eiweiss = neu; else delete t.eiweiss; });
  return (
    <Karte titel="Eiweiß" art="eiweiss" rechts={ziel > 0 && <span className="leise-text">{(g ?? 0) >= ziel ? 'Ziel erreicht' : `noch ${ziel - (g ?? 0)} g`}</span>}>
      <div className="shaker-zeile">
        <div><p className="gross-zahl" aria-live="polite">{g ?? '–'}<small> g{ziel > 0 && ` / ${ziel}`}</small></p>
          <div className="reihe"><button className="symbol rahmen" aria-label="10 Gramm Eiweiß weniger" disabled={!g} onClick={() => plus(-10)}><Minus size={18} /></button>{[10, 20, 30, 40].map((n) => <button key={n} className="knopf klein" aria-label={`${n} Gramm Eiweiß mehr`} onClick={() => plus(n)}>+{n}</button>)}</div></div>
        <svg className="shaker" viewBox="0 0 90 140" aria-hidden="true">
          <defs><clipPath id="becher"><path d="M14 40h62l-7 86a8 8 0 0 1-8 7H29a8 8 0 0 1-8-7z" /></clipPath></defs>
          <path className="becher" d="M14 40h62l-7 86a8 8 0 0 1-8 7H29a8 8 0 0 1-8-7z" />
          <g clipPath="url(#becher)"><rect className="pulver" x="8" y="133" width="74" height="84" style={{ transform: `translateY(-${hoehe}px)` }} /></g>
          <rect className="deckel" x="9" y="24" width="72" height="18" rx="6" /><rect className="deckel hell" x="26" y="10" width="26" height="14" rx="4" />
          {[1, 2, 3].map((i) => <path key={i} className="strich-marke" d={`M52 ${133 - i * 21}h12`} />)}
        </svg>
      </div>
    </Karte>
  );
}

/** Die letzten 14 Nächte. Nicht eingetragene Nächte bleiben leer und zählen nicht als null. */
export function SchlafBalken({ heute }: { heute: Iso }) {
  const z = useZustand();
  const naechte = Array.from({ length: 14 }, (_, i) => plusTage(heute, i - 13)).map((t) => ({ t, h: z.tage[t]?.schlafStunden }));
  const da = naechte.filter((n): n is { t: Iso; h: number } => typeof n.h === 'number');
  if (da.length < 2) return null;
  const schnitt = (da.reduce((s, n) => s + n.h, 0) / da.length).toFixed(1).replace('.', ',');
  return <figure className="schlafbalken" role="img" aria-label={`Schlaf in den letzten 14 Nächten, im Schnitt ${schnitt} Stunden`}>
    <div>{naechte.map(({ t, h }) => <span key={t} title={`${kurz(t)}: ${h === undefined ? 'nicht eingetragen' : `${String(h).replace('.', ',')} Stunden`}`}><i className={h === undefined ? 'offen' : ''} style={h === undefined ? undefined : { height: `${Math.min(100, (h / 10) * 100)}%` }} /><small>{tagKurz(t).slice(0, 1)}</small></span>)}</div>
    <figcaption className="leise-text">Im Schnitt {schnitt} h in {da.length} eingetragenen Nächten</figcaption>
  </figure>;
}
