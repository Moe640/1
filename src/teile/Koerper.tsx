import type { KeyboardEvent } from 'react';
import { MUSKEL, type Muskel } from '../lib/typen';
import { FORM, REST, type Sicht } from './koerper-daten';

const RAHMEN: Record<Sicht, string> = { vorn: '48 70 628 1330', hinten: '772 70 628 1330' };

/** Körper von vorne und hinten. Mit `waehle` sind die Muskeln Knöpfe, sonst ist es nur ein Bild. */
export function Koerper({ an, tage = {}, waehle, name }: { an: Muskel[]; tage?: Partial<Record<Muskel, number>>; waehle?: (m: Muskel) => void; name?: string }) {
  const taste = (m: Muskel) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); waehle!(m); } };
  return (
    <div className={`koerper ${waehle ? 'wahl' : ''}`} role={waehle ? 'group' : 'img'} aria-label={waehle ? 'Muskeln antippen' : `${name ?? 'Muskeln'}: ${an.map((m) => MUSKEL[m]).join(', ') || 'keine'}`}>
      {(['vorn', 'hinten'] as const).map((s) => <svg key={s} viewBox={RAHMEN[s]} role={waehle ? 'group' : undefined} aria-label={waehle ? (s === 'vorn' ? 'Von vorne' : 'Von hinten') : undefined} aria-hidden={waehle ? undefined : true}>
        <path className="rest" d={REST[s]} />
        {FORM[s].map(([m, d]) => {
          const klasse = `muskel ${an.includes(m) ? 'an' : tage[m] ? 'trainiert' : ''}`;
          return waehle ? <path key={m} d={d} className={klasse} role="button" tabIndex={0} aria-pressed={an.includes(m)} aria-label={`${MUSKEL[m]}, ${s === 'vorn' ? 'vorne' : 'hinten'}`} onClick={() => waehle(m)} onKeyDown={taste(m)}><title>{MUSKEL[m]}</title></path> : <path key={m} d={d} className={klasse} />;
        })}
      </svg>)}
    </div>
  );
}
