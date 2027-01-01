import { useEffect, useRef, useState } from 'react';
import { useZustand } from '../lib/speicher';
import { norm } from '../lib/rechnen';
import { kurz } from '../lib/datum';
import { Fenster, Leer } from './ui';

interface Treffer { art: string; titel: string; dazu: string; ziel: string }

export function Suche({ zu }: { zu: () => void }) {
  const z = useZustand();
  const [q, setQ] = useState('');
  const feld = useRef<HTMLInputElement>(null);
  useEffect(() => { feld.current?.focus(); }, []);
  const n = norm(q);
  const passt = (...t: string[]) => norm(t.join(' ')).includes(n);
  const name = (id: string | null) => z.projekte.find((p) => p.id === id)?.titel ?? '';
  const treffer: Treffer[] = n.length < 2 ? [] : [
    ...z.projekte.filter((p) => passt(p.titel, p.kurz, p.naechster, p.notizen, ...p.ausbau.map((a) => a.text))).map((p) => ({ art: 'Projekt', titel: p.titel, dazu: p.kurz, ziel: `projekt/${p.id}` })),
    ...z.aufgaben.filter((a) => passt(a.text)).map((a) => ({ art: 'Aufgabe', titel: a.text, dazu: a.erledigt ? 'erledigt' : 'offen', ziel: 'heute' })),
    ...z.termine.filter((t) => passt(t.titel, t.notiz)).map((t) => ({ art: 'Termin', titel: t.titel, dazu: kurz(t.datum), ziel: `planer/${t.datum}` })),
    ...z.rezepte.filter((r) => passt(r.name, r.zutaten)).map((r) => ({ art: 'Rezept', titel: r.name, dazu: '', ziel: 'leben/essen' })),
    ...z.ideen.filter((i) => passt(i.titel, i.notiz)).map((i) => ({ art: 'Idee', titel: i.titel, dazu: i.notiz, ziel: `ideen/${i.id}` })),
    ...z.teile.filter((t) => passt(t.name)).map((t) => ({ art: 'Teil', titel: t.name, dazu: name(t.projektId), ziel: t.projektId ? `projekt/${t.projektId}` : 'werkstatt/teile' })),
    ...z.gemerkt.filter((a) => passt(a.titel, a.kurz)).map((a) => ({ art: 'Artikel', titel: a.titel, dazu: a.quelle, ziel: 'zeitung/merkliste' })),
  ];
  return (
    <Fenster titel="Suchen" zu={zu}>
      <input ref={feld} type="search" className="eingabe gross" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Projekte, Aufgaben, Termine, Ideen" aria-label="Suchbegriff" />
      <div className="treffer" aria-live="polite">
        {n.length >= 2 && !treffer.length && <Leer>Nichts gefunden. Probier ein kürzeres Wort.</Leer>}
        {treffer.slice(0, 40).map((t, i) => <a key={i} href={`#/${t.ziel}`} onClick={zu}><span className="marke">{t.art}</span><strong>{t.titel}</strong>{t.dazu && <small>{t.dazu}</small>}</a>)}
        {treffer.length > 40 && <Leer>{treffer.length - 40} weitere Treffer. Tipp genauer, dann wird die Liste kürzer.</Leer>}
      </div>
    </Fenster>
  );
}
