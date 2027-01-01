import type { CSSProperties } from 'react';
import { alsDatum, jahresStand } from '../lib/datum';
import { STUFEN, type Iso, type Projekt } from '../lib/typen';

// Bewegte Grafiken. Jede zeigt echte Werte, keine ist nur Schmuck.
const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const WELLE = 'M-120 0q15-9 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0v140h-240z';

/** Füllt sich mit jedem Glas. Oben schwappt es. */
export function WasserGlas({ glaeser, ziel }: { glaeser: number; ziel: number }) {
  const y = 128 - Math.min(1, glaeser / ziel) * 100;
  return (
    <svg className="wasserglas" viewBox="0 0 96 138" aria-hidden="true">
      <defs><clipPath id="glasform"><path d="M10 8h76l-9 114a8 8 0 0 1-8 8H27a8 8 0 0 1-8-8z" /></clipPath></defs>
      <path className="becher" d="M10 8h76l-9 114a8 8 0 0 1-8 8H27a8 8 0 0 1-8-8z" />
      {glaeser > 0 && <g clipPath="url(#glasform)"><g className="stand" style={{ transform: `translateY(${y}px)` }}><path className="welle hinten" d={WELLE} /><path className="welle" d={WELLE} /></g><path key={glaeser} className="tropfen" d="M48 4c6 9 9 13 9 18a9 9 0 0 1-18 0c0-5 3-9 9-18z" /></g>}
      <path className="glanz" d="M20 20l6 88" />
    </svg>
  );
}

/** Das Jahr als Rad: ein Strich je Tag, der Zeiger steht auf heute. Ein Tipp auf den Monat öffnet ihn im Planer. */
export function JahresRad({ heute }: { heute: Iso }) {
  const s = jahresStand(heute), winkel = (n: number) => (n / s.gesamt) * 360 - 90;
  const ort = (w: number, r: number) => [150 + Math.cos((w * Math.PI) / 180) * r, 150 + Math.sin((w * Math.PI) / 180) * r] as const;
  const striche = (von: number, bis: number) => Array.from({ length: bis - von }, (_, i) => { const w = winkel(von + i + 0.5), [a, b] = ort(w, 104), [c, d] = ort(w, 118); return `M${a.toFixed(1)} ${b.toFixed(1)}L${c.toFixed(1)} ${d.toFixed(1)}`; }).join('');
  const monat = alsDatum(heute).getMonth(), [hx, hy] = ort(winkel(s.nummer - 0.5), 111);
  return (
    <div className="jahresrad">
      <svg viewBox="0 0 300 300" role="group" aria-label={`Tag ${s.nummer} von ${s.gesamt}`}>
        <path className="tag" d={striche(0, s.gesamt)} /><path className="tag vorbei" d={striche(0, s.nummer)} />
        <circle className="heute-puls" cx={hx} cy={hy} r="9" /><circle className="heute-punkt" cx={hx} cy={hy} r="7" />
        {MONATE.map((m, i) => { const erster = (alsDatum(`${s.jahr}-${String(i + 1).padStart(2, '0')}-15`).getTime() - alsDatum(`${s.jahr}-01-01`).getTime()) / 86_400_000, [x, y] = ort(winkel(erster), 135); return <a key={m} href={`#/planer/${s.jahr}-${String(i + 1).padStart(2, '0')}`} className={i === monat ? 'jetzt' : ''}><circle cx={x} cy={y} r="15" /><text x={x} y={y + 5}>{m}</text></a>; })}
      </svg>
      <p><strong>{s.rest}</strong> {s.rest === 1 ? 'Tag' : 'Tage'} übrig<small>Heute ist Tag {s.nummer} von {s.gesamt}</small></p>
    </div>
  );
}

/** Jeder Punkt ist ein Projekt und fällt auf seine Baustufe. */
export function ProjektStapel({ projekte }: { projekte: Projekt[] }) {
  const saeulen = STUFEN.map((name, i) => ({ name, n: projekte.filter((p) => p.stufe === i).length }));
  return (
    <div className="projektstapel" role="img" aria-label={`Projekte je Baustufe: ${saeulen.map((s) => `${s.name} ${s.n}`).join(', ')}`}>
      {saeulen.map((s, i) => <div key={s.name}><span>{Array.from({ length: s.n }, (_, k) => <i key={k} style={{ '--n': k + i * 3 } as CSSProperties} />)}</span><b>{s.n}</b><small>{s.name}</small></div>)}
    </div>
  );
}

export const Topf = () => (
  <svg className="topf" viewBox="0 0 120 110" aria-hidden="true">
    <path className="dampf" d="M42 44c-8-9 8-14 0-26" /><path className="dampf zwei" d="M60 40c-8-9 8-14 0-28" /><path className="dampf drei" d="M78 44c-8-9 8-14 0-26" />
    <path className="topf-griff" d="M18 64H6M102 64h12" /><path className="topf-bauch" d="M18 56h84v30a16 16 0 0 1-16 16H34a16 16 0 0 1-16-16z" />
    <g className="topf-deckel"><rect x="14" y="49" width="92" height="9" rx="4.5" /><circle cx="60" cy="45" r="5" /></g>
  </svg>
);

/** Füllt sich, je mehr abgehakt ist. */
export function Korb({ da, alle }: { da: number; alle: number }) {
  const voll = alle ? Math.round((da / alle) * 12) : 0;
  const plaetze = Array.from({ length: 12 }, (_, i) => [36 + (i % 4) * 16 + (Math.floor(i / 4) % 2) * 3, 82 - Math.floor(i / 4) * 13] as const);
  return (
    <svg className="korb" viewBox="0 0 120 110" role="img" aria-label={`${da} von ${alle} Sachen im Wagen`}>
      {plaetze.slice(0, da ? Math.max(1, voll) : 0).map(([x, y], i) => <circle key={i} className={`ware w${i % 3}`} cx={x} cy={y} r="8.5" />)}
      <path className="korb-netz" d="M16 46h88l-10 48H26zM20 62h80M23 78h74M44 46l4 48M76 46l-4 48" /><path className="korb-henkel" d="M30 46c0-38 60-38 60 0" />
    </svg>
  );
}

/** Gewicht über die letzten Trainings. Die Linie zeichnet sich beim Öffnen. */
export function Verlauf({ werte, label }: { werte: number[]; label: string }) {
  const min = Math.min(...werte), spanne = Math.max(...werte) - min || 1;
  const p = werte.map((w, i) => [6 + (i / (werte.length - 1)) * 108, 36 - ((w - min) / spanne) * 28] as const);
  return <svg className="verlauf" viewBox="0 0 120 44" role="img" aria-label={label}><polyline pathLength="1" points={p.map((x) => x.map((n) => n.toFixed(1)).join(',')).join(' ')} />{p.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === p.length - 1 ? 4.5 : 2.5} />)}</svg>;
}
