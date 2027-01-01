import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { STUFEN, type Stufe } from '../lib/typen';
import { aendern, rueckgaengig } from '../lib/speicher';
import type { Zustand } from '../lib/typen';

// ---------- Kurzmeldungen ----------
interface Meldung { text: string; zurueck?: () => void; nr: number }
let melder: (m: Meldung | null) => void = () => {};
let nr = 0;
export const melde = (text: string, zurueck?: () => void) => melder({ text, zurueck, nr: ++nr });
/** Löschen ohne Nachfrage, dafür mit Rückgängig. */
export const loesche = (name: string, f: (z: Zustand) => void) => { aendern(f); melde(`${name} gelöscht`, rueckgaengig()); };

export function Meldungen() {
  const [m, setM] = useState<Meldung | null>(null);
  useEffect(() => { melder = setM; }, []);
  useEffect(() => { if (!m) return; const t = setTimeout(() => setM(null), m.zurueck ? 8000 : 4000); return () => clearTimeout(t); }, [m]);
  return (
    <div className="meldung-platz" role="status" aria-live="polite">
      {m && <div className="meldung" key={m.nr}><span>{m.text}</span>
        {m.zurueck && <button className="knopf klein" onClick={() => { m.zurueck!(); setM(null); }}>Rückgängig</button>}</div>}
    </div>
  );
}

// ---------- Grundgerüst ----------
export function Karte({ titel, rechts, children, art = '' }: { titel?: string; rechts?: ReactNode; children: ReactNode; art?: string }) {
  const id = useId();
  return (
    <section className={`karte ${art}`} aria-labelledby={titel ? id : undefined}>
      {titel && <header className="karte-kopf"><h2 id={id}>{titel}</h2>{rechts}</header>}
      {children}
    </section>
  );
}

export function Fenster({ titel, zu, children, art = '' }: { titel: string; zu: () => void; children: ReactNode; art?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={`fenster ${art}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); zu(); }} onClick={(e) => { if (e.target === ref.current) zu(); }}>
      <div className="fenster-innen">
        <header className="karte-kopf"><h2 id={id}>{titel}</h2><button className="symbol" onClick={zu} aria-label="Schließen"><X size={22} /></button></header>
        {children}
      </div>
    </dialog>
  );
}

export const Leer = ({ children }: { children: ReactNode }) => <p className="leer">{children}</p>;

// ---------- Eingaben ----------
interface FeldProps { wert: string; setze: (w: string) => void; label: string; platzhalter?: string; mehrzeilig?: boolean; pflicht?: boolean; art?: string }
/** Text direkt an Ort und Stelle ändern. Speichert bei jedem Tastendruck, es geht also nichts verloren. */
export function Feld({ wert, setze, label, platzhalter, mehrzeilig, pflicht, art = '' }: FeldProps) {
  const [w, setW] = useState(wert);
  const aktiv = useRef(false);
  useEffect(() => { if (!aktiv.current) setW(wert); }, [wert]);
  // Ältere Browser kennen field-sizing nicht, dort wächst das Feld per Skript mit.
  const kasten = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const k = kasten.current; if (k && !CSS.supports('field-sizing', 'content')) { k.style.height = 'auto'; k.style.height = `${k.scrollHeight + 2}px`; } }, [w]);
  const gemeinsam = {
    value: w, 'aria-label': label, placeholder: platzhalter, className: `feld ${art}`,
    onFocus: () => { aktiv.current = true; },
    onChange: (e: { target: { value: string } }) => { setW(e.target.value); if (!pflicht || e.target.value.trim()) setze(e.target.value); },
    onBlur: () => { aktiv.current = false; if (pflicht && !w.trim()) setW(wert); },
  };
  if (mehrzeilig) return <textarea ref={kasten} {...gemeinsam} rows={1} />;
  // Listeneinträge brechen um, bleiben aber einzeilig gemeint: Enter schließt ab.
  if (pflicht) return <textarea ref={kasten} {...gemeinsam} rows={1} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />;
  return <input type="text" {...gemeinsam} onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}

export function Neu({ label, knopf = 'Hinzufügen', los, children }: { label: string; knopf?: string; los: (text: string) => void; children?: ReactNode }) {
  const [t, setT] = useState('');
  return (
    <form className="neu" onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; los(t.trim()); setT(''); }}>
      <input type="text" className="eingabe" value={t} onChange={(e) => setT(e.target.value)} placeholder={label} aria-label={label} />
      {children}
      <button className="knopf" disabled={!t.trim()}>{knopf}</button>
    </form>
  );
}

export function Auswahl<T extends string>({ label, wert, setze, werte, sichtbar = false }: { label: string; wert: T; setze: (w: T) => void; werte: Record<T, string> | [T, string][]; sichtbar?: boolean }) {
  const liste = Array.isArray(werte) ? werte : (Object.entries(werte) as [T, string][]);
  const s = <select value={wert} aria-label={label} onChange={(e) => setze(e.target.value as T)}>{liste.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;
  return sichtbar ? <label className="beschriftet"><span>{label}</span>{s}</label> : s;
}

export function Haken({ an, setze, label }: { an: boolean; setze: (an: boolean) => void; label: string }) {
  return <button type="button" role="checkbox" aria-checked={an} aria-label={label} className={`haken ${an ? 'an' : ''}`} onClick={() => setze(!an)}>{an && <Check size={18} strokeWidth={3} />}</button>;
}

/** Schieberegler, der "nicht eingetragen" kennt. */
export function Regler({ label, wert, setze, min = 1, max = 10, einheit = '' }: { label: string; wert: number | null | undefined; setze: (w: number | undefined) => void; min?: number; max?: number; einheit?: string }) {
  const leer = wert === null || wert === undefined;
  const mitte = Math.round((min + max) / 2);
  const fuell = leer ? 0 : ((wert - min) / (max - min)) * 100;
  return (
    <div className="regler">
      <div className="regler-kopf"><span>{label}</span><output>{leer ? '–' : `${wert}${einheit}`}</output>
        {!leer && <button className="symbol winzig" aria-label={`${label} leeren`} onClick={() => setze(undefined)}><X size={16} /></button>}</div>
      <input type="range" min={min} max={max} step={1} value={leer ? mitte : wert} aria-label={label} aria-valuetext={leer ? 'nicht eingetragen' : `${wert} von ${max}`}
        className={leer ? 'offen' : ''} style={{ '--fuell': `${fuell}%` } as React.CSSProperties}
        onChange={(e) => setze(Number(e.target.value))}
        onPointerUp={(e) => { if (leer) setze(Number(e.currentTarget.value)); }}
        onKeyDown={(e) => { if (leer && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setze(mitte); } }} />
    </div>
  );
}

/** Nach rechts schieben, um abzuhaken. Mit der Tastatur: Ende-Taste oder Enter. */
export function Schieber({ text, fertig }: { text: string; fertig: () => void }) {
  const [w, setW] = useState(0);
  const pruefen = () => { if (w >= 85) fertig(); setW(0); };
  return (
    <div className="schieber" style={{ '--weg': w / 100 } as React.CSSProperties}>
      <span aria-hidden="true">{text}</span>
      <input type="range" min={0} max={100} value={w} aria-label={`${text}. Ende-Taste zum Abschließen`} onChange={(e) => setW(Number(e.target.value))}
        onPointerUp={pruefen} onPointerCancel={() => setW(0)} onBlur={() => setW(0)}
        onKeyDown={(e) => { if (e.key === 'End' || e.key === 'Enter') { e.preventDefault(); fertig(); } }} />
    </div>
  );
}

export function Loeschen({ name, weg }: { name: string; weg: (z: Zustand) => void }) {
  return <button type="button" className="symbol leise" aria-label={`${name} löschen`} onClick={() => loesche(name, weg)}><Trash2 size={18} /></button>;
}

// ---------- Anzeigen ----------
export function Ring({ prozent, unten, gross = 184 }: { prozent: number | null; unten?: string; gross?: number }) {
  const r = 44, u = 2 * Math.PI * r;
  return (
    <div className={`ring ${prozent === 100 ? 'voll' : ''}`} style={{ width: gross, height: gross }} role="img" aria-label={prozent === null ? 'Heute ist noch nichts geplant' : `${prozent} Prozent vom Tagesplan geschafft, ${unten}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} className="ring-bahn" />
        <circle cx="50" cy="50" r={r} className="ring-wert" strokeDasharray={u} strokeDashoffset={u * (1 - (prozent ?? 0) / 100)} style={{ opacity: prozent ? 1 : 0 }} />
      </svg>
      <div className="ring-text"><strong>{prozent === null ? '–' : prozent}{prozent !== null && <small>%</small>}</strong>{unten && <span>{unten}</span>}</div>
    </div>
  );
}

export function Balken({ prozent, label }: { prozent: number | null; label: string }) {
  return <div className="balken" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={prozent ?? undefined} aria-valuetext={prozent === null ? 'noch keine Schritte' : `${prozent} Prozent`}><i style={{ width: `${prozent ?? 0}%` }} /></div>;
}

/** Sechs Stufen von Idee bis Fertig. Mit `setze` anklickbar. */
export function Stufenbalken({ stufe, setze, name }: { stufe: 0 | Stufe; setze?: (s: Stufe) => void; name: string }) {
  if (!setze) return <span className="stufen" role="img" aria-label={`${name}: Stufe ${STUFEN[stufe]}`}>{STUFEN.map((s, i) => <i key={s} className={i <= stufe ? 'an' : ''} />)}</span>;
  return (
    <div className="stufen wahl" role="radiogroup" aria-label={`Baustufe von ${name}`}>
      {STUFEN.map((s, i) => i === 0
        ? <span key={s} className="an"><i className="an" />{s}</span>
        : <button key={s} type="button" role="radio" aria-checked={i === stufe} className={`${i <= stufe ? 'an' : ''} ${i === stufe ? 'jetzt' : ''}`} onClick={() => setze(i as Stufe)}><i className={i <= stufe ? 'an' : ''} />{s}</button>)}
    </div>
  );
}
