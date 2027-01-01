import { abstand, plusTage, wochentag } from './datum';
import { norm } from './rechnen';
import type { Iso, Mahlzeit, Rezept, Zustand } from './typen';

export const trainingsAm = (z: Zustand, tag: Iso) => z.trainings.filter((t) => t.tage.includes(wochentag(tag)));

/** Letztes eingetragenes Gewicht vor dem Tag. */
export const letztesGewicht = (z: Zustand, uebung: string, vor: Iso): { kg: number; tag: Iso } | null => {
  const tag = Object.keys(z.tage).filter((t) => t < vor && typeof z.tage[t].uebungen?.[uebung] === 'number').sort().at(-1);
  return tag ? { kg: z.tage[tag].uebungen![uebung]!, tag } : null;
};

/** Die letzten zwölf eingetragenen Gewichte, der Tag selbst zählt mit. */
export const gewichtsVerlauf = (z: Zustand, uebung: string, bis: Iso): { kg: number; tag: Iso }[] =>
  Object.keys(z.tage).filter((t) => t <= bis && typeof z.tage[t].uebungen?.[uebung] === 'number').sort().slice(-12).map((tag) => ({ tag, kg: z.tage[tag].uebungen![uebung]! }));

/** Zwei Wochenpläne im Wechsel. Gezählt ab Montag, 4.1.2027, damit auch nach KW 53 nichts doppelt kommt. */
export const planWoche = (tag: Iso): 'A' | 'B' => (Math.floor(abstand('2027-01-04', tag) / 7) % 2 === 0 ? 'A' : 'B');
export const planPlatz = (tag: Iso, m: Mahlzeit) => `${planWoche(tag)}${wochentag(tag)}-${m}`;
export const rezeptAm = (z: Zustand, tag: Iso, m: Mahlzeit): Rezept | null => z.rezepte.find((r) => r.id === z.essensplan[planPlatz(tag, m)]) ?? null;
/** Was es gibt. Ein freies Mittagessen füllt der Rest vom Vorabend, wenn dort für mehr als eine Person gekocht wurde. */
export const gerichtAm = (z: Zustand, tag: Iso, m: Mahlzeit): string => {
  const r = rezeptAm(z, tag, m);
  if (r) return r.name;
  const abend = m === 'mittag' ? rezeptAm(z, plusTage(tag, -1), 'abend') : null;
  return abend && abend.portionen > 1 ? `Rest ${abend.name}` : '';
};

export interface Posten { schluessel: string; name: string; menge: string }
const EINHEIT: Record<string, [string, number]> = { kg: ['g', 1000], g: ['g', 1], l: ['ml', 1000], ml: ['ml', 1] };
const MEHRZAHL: Record<string, string> = { Dose: 'Dosen', Packung: 'Packungen', Glas: 'Gläser' };
const zahl = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
const mengeText = (n: number, e: string) => (e === 'g' && n >= 1000 ? `${zahl(n / 1000)} kg` : e === 'ml' && n >= 1000 ? `${zahl(n / 1000)} l` : `${zahl(n)}${e ? ` ${MEHRZAHL[e] && n > 1 ? MEHRZAHL[e] : e}` : ''}`);
/** "400 g Reis" → Menge, Einheit, Name. Ohne Zahl zählt die ganze Zeile als Name. */
export const leseZutat = (zeile: string): { menge: number | null; einheit: string; name: string } | null => {
  const t = zeile.trim();
  if (!t) return null;
  const m = t.match(/^(\d+(?:[.,]\d+)?)\s*(?:(kg|g|ml|l|EL|TL|Dosen?|Bund|Packung(?:en)?|Scheiben?|Zehen?|Becher|Glas|Gläser)\s+)?(.+)$/);
  if (!m) return { menge: null, einheit: '', name: t };
  const [einheit, mal] = EINHEIT[m[2] ?? ''] ?? [m[2] ?? '', 1];
  return { menge: Number(m[1].replace(',', '.')) * mal, einheit: einheit.replace(/^Dosen$/, 'Dose').replace(/^Packungen$/, 'Packung').replace(/^Gläser$/, 'Glas').replace(/^Scheibe$/, 'Scheiben').replace(/^Zehe$/, 'Zehen'), name: m[3].trim() };
};
/** Alles, was in diesen Tagen gekocht wird, als zusammengefasste Liste. */
export const einkaufsliste = (z: Zustand, tage: Iso[]): Posten[] => {
  const summe = new Map<string, { name: string; einheit: string; menge: number | null }>();
  for (const tag of tage) for (const m of ['frueh', 'mittag', 'abend'] as const) for (const zeile of rezeptAm(z, tag, m)?.zutaten.split('\n') ?? []) {
    const x = leseZutat(zeile);
    if (!x) continue;
    const k = `${norm(x.name)}|${x.einheit}`, da = summe.get(k);
    if (da) da.menge = da.menge === null || x.menge === null ? (da.menge ?? x.menge) : da.menge + x.menge;
    else summe.set(k, x);
  }
  return [...summe].map(([schluessel, x]) => ({ schluessel, name: x.name, menge: x.menge === null ? '' : mengeText(x.menge, x.einheit) })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
};
