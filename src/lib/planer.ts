import { abstand, alsDatum, plusTage, wochentag } from './datum';
import type { Iso, Termin, Zustand } from './typen';

const zwei = (n: number) => String(n).padStart(2, '0');

/** Ostersonntag nach der gregorianischen Osterformel. */
export const ostern = (jahr: number): Iso => {
  const a = jahr % 19, b = Math.floor(jahr / 100), c = jahr % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return `${jahr}-${zwei(Math.floor(n / 31))}-${zwei((n % 31) + 1)}`;
};

/** Gesetzliche Feiertage in Nordrhein-Westfalen. */
export const feiertage = (jahr: number): Record<Iso, string> => {
  const o = ostern(jahr);
  return {
    [`${jahr}-01-01`]: 'Neujahr', [plusTage(o, -2)]: 'Karfreitag', [plusTage(o, 1)]: 'Ostermontag', [`${jahr}-05-01`]: 'Tag der Arbeit',
    [plusTage(o, 39)]: 'Christi Himmelfahrt', [plusTage(o, 50)]: 'Pfingstmontag', [plusTage(o, 60)]: 'Fronleichnam',
    [`${jahr}-10-03`]: 'Tag der Deutschen Einheit', [`${jahr}-11-01`]: 'Allerheiligen', [`${jahr}-12-25`]: '1. Weihnachtstag', [`${jahr}-12-26`]: '2. Weihnachtstag',
  };
};
export const feiertag = (tag: Iso): string => feiertage(Number(tag.slice(0, 4)))[tag] ?? '';
/** Einzelner Werktag zwischen Feiertag und Wochenende. */
export const brueckentag = (tag: Iso): boolean => {
  const w = wochentag(tag);
  return !feiertag(tag) && ((w === 5 && !!feiertag(plusTage(tag, -1))) || (w === 1 && !!feiertag(plusTage(tag, 1))));
};

/** Beginn eines jährlichen Termins im gewünschten Jahr. Der 29. Februar rückt sonst auf den 28. */
const beginnIn = (t: Termin, jahr: number): Iso => {
  const d = `${jahr}${t.datum.slice(4)}`;
  return d.endsWith('-02-29') && alsDatum(d).getMonth() !== 1 ? `${jahr}-02-28` : d;
};
/** Erster Tag des Termins, der den Tag `ab` noch berührt oder danach kommt. null = vorbei. */
export const naechsterBeginn = (t: Termin, ab: Iso): Iso | null => {
  const laenge = t.bis ? Math.max(0, abstand(t.datum, t.bis)) : 0;
  if (!t.jaehrlich) return plusTage(t.datum, laenge) >= ab ? t.datum : null;
  for (let j = Number(ab.slice(0, 4)) - 1; ; j++) {
    const d = beginnIn(t, j);
    if (d >= t.datum && plusTage(d, laenge) >= ab) return d;
  }
};
const nachZeit = (a: Termin, b: Termin) => a.zeit.localeCompare(b.zeit) || a.titel.localeCompare(b.titel, 'de');
export const termineAm = (z: Zustand, tag: Iso): Termin[] =>
  z.termine.filter((t) => { const d = naechsterBeginn(t, tag); return d !== null && d <= tag; }).sort(nachZeit);
/** Was nach `heute` als Nächstes beginnt. */
export const demnaechst = (z: Zustand, heute: Iso, anzahl = 5): { t: Termin; datum: Iso }[] =>
  z.termine.flatMap((t) => { const datum = naechsterBeginn(t, plusTage(heute, 1)); return datum && datum > heute ? [{ t, datum }] : []; })
    .sort((a, b) => a.datum.localeCompare(b.datum) || nachZeit(a.t, b.t)).slice(0, anzahl);

/** Alle Tage des Kalenderblatts, von Montag bis Sonntag aufgefüllt. */
export const monatsblatt = (monat: string): Iso[] => {
  const erster = `${monat}-01`, start = plusTage(erster, 1 - wochentag(erster));
  const letzter = plusTage(monatVerschoben(monat, 1) + '-01', -1);
  return Array.from({ length: abstand(start, plusTage(letzter, 7 - wochentag(letzter))) + 1 }, (_, i) => plusTage(start, i));
};
export const monatVerschoben = (monat: string, n: number): string => {
  const [j, m] = monat.split('-').map(Number), x = j * 12 + m - 1 + n;
  return `${Math.floor(x / 12)}-${zwei((x % 12) + 1)}`;
};
export const monatsName = (monat: string): string => alsDatum(`${monat}-01`).toLocaleDateString('de-DE', { month: 'long' });
export const inTagen = (heute: Iso, tag: Iso): string => { const n = abstand(heute, tag); return n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`; };
