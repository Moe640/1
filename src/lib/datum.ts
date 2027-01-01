import type { Iso } from './typen';

const zwei = (n: number) => String(n).padStart(2, '0');

/** Kalendertag in lokaler Zeit. Bewusst nicht toISOString(): das würde nachts auf den falschen Tag springen. */
export const alsIso = (d: Date): Iso => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
/** Mittags gerechnet, damit Sommer- und Winterzeit keinen Tag verschieben. */
export const alsDatum = (iso: Iso): Date => {
  const [j, m, t] = iso.split('-').map(Number);
  return new Date(j, m - 1, t, 12);
};
export const plusTage = (iso: Iso, n: number): Iso => {
  const d = alsDatum(iso);
  d.setDate(d.getDate() + n);
  return alsIso(d);
};
export const abstand = (von: Iso, bis: Iso): number =>
  Math.round((alsDatum(bis).getTime() - alsDatum(von).getTime()) / 86_400_000);

/** 1 = Montag … 7 = Sonntag */
export const wochentag = (iso: Iso): number => alsDatum(iso).getDay() || 7;

/** Woche nach ISO 8601. Der 1.1.2027 gehört zum Beispiel noch zu KW 53 von 2026. */
export const isoWoche = (iso: Iso): { jahr: number; woche: number; schluessel: string } => {
  const donnerstag = plusTage(iso, 4 - wochentag(iso));
  const jahr = alsDatum(donnerstag).getFullYear();
  const woche = Math.floor(abstand(`${jahr}-01-01`, donnerstag) / 7) + 1;
  return { jahr, woche, schluessel: `${jahr}-W${zwei(woche)}` };
};
export const wochenTage = (iso: Iso): Iso[] => {
  const montag = plusTage(iso, 1 - wochentag(iso));
  return Array.from({ length: 7 }, (_, i) => plusTage(montag, i));
};

export const jahresStand = (iso: Iso) => {
  const jahr = alsDatum(iso).getFullYear();
  const gesamt = abstand(`${jahr}-01-01`, `${jahr + 1}-01-01`);
  const nummer = abstand(`${jahr}-01-01`, iso) + 1;
  // "Geschafft" sind nur ganz vergangene Tage, heute läuft ja noch.
  return { jahr, gesamt, nummer, rest: gesamt - nummer, prozent: Math.floor(((nummer - 1) / gesamt) * 100) };
};
export const quartal = (iso: Iso): string => `${alsDatum(iso).getFullYear()}-Q${Math.floor(alsDatum(iso).getMonth() / 3) + 1}`;

const fmt = (o: Intl.DateTimeFormatOptions) => (iso: Iso) => alsDatum(iso).toLocaleDateString('de-DE', o);
export const lang = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const kurz = fmt({ day: '2-digit', month: '2-digit', year: 'numeric' });
export const tagMonat = fmt({ day: 'numeric', month: 'numeric' });
export const tagKurz = fmt({ weekday: 'short' });
export const tagLang = fmt({ weekday: 'long' });

export const dauerText = (min: number | null): string => {
  if (min == null) return '–';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
};
