import { alsDatum, alsIso, plusTage, tagKurz, tagMonat, wochentag } from './datum';
import { aufgabenAm, MAX_TOP, neueAufgabe, neueId, norm } from './rechnen';
import type { Iso, Zustand } from './typen';

/** Was das Feld „Wie läuft dein Tag?“ aus einem Satzstück macht. Alles mit festen Regeln im Browser, ohne KI. */
export type Eintrag =
  | { art: 'wasser'; glaeser: number } | { art: 'eiweiss'; gramm: number } | { art: 'schlaf'; stunden: number }
  | { art: 'mittel'; id: string; name: string } | { art: 'rau' } | { art: 'einkauf'; text: string }
  | { art: 'termin'; text: string; tag: Iso; zeit: string } | { art: 'aufgabe'; text: string; tag: Iso };

const WORT: Record<string, number> = { ein: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8 };
const Z = String.raw`(\d+(?:[.,]\d+)?|ein|eine|einen|zwei|drei|vier|fünf|sechs|sieben|acht)`;
const zahl = (s: string) => WORT[s.toLowerCase()] ?? Number(s.replace(',', '.'));
const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const TAGE = ['montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonntag'];

const messwert = (t: string, z: Zustand): Eintrag | null => {
  let m: RegExpMatchArray | null;
  if (/wasser/i.test(t)) {
    if ((m = t.match(new RegExp(`${Z}\\s*(?:gläser|glas)`, 'i')))) return { art: 'wasser', glaeser: Math.round(zahl(m[1])) };
    if ((m = t.match(/(\d+)\s*ml/i))) return { art: 'wasser', glaeser: Math.max(1, Math.round(Number(m[1]) / 250)) };
    if ((m = t.match(new RegExp(`${Z}\\s*(?:l|liter)(?![a-zäöü])`, 'i')))) return { art: 'wasser', glaeser: Math.max(1, Math.round(zahl(m[1]) * 4)) };
  }
  if ((m = t.match(/(\d+)\s*(?:g|gramm)?\s*(?:eiwei(?:ß|ss)|protein)(?![a-zäöü])/i))) return { art: 'eiweiss', gramm: Number(m[1]) };
  if (/schlaf|geschlafen/i.test(t) && (m = t.match(new RegExp(`${Z}\\s*(?:h|std|stunden?)(?![a-zäöü])`, 'i')))) return { art: 'schlaf', stunden: zahl(m[1]) };
  const n = norm(t.replace(/\b(genommen|eingenommen)\b/i, '')), mittel = z.mittel.find((x) => norm(x.name) === n);
  if (mittel) return { art: 'mittel', id: mittel.id, name: mittel.name };
  return /^(ich bin |bin |heute )?(sehr |total |voll )?(müde|kaputt|krank|platt|erschöpft)$/i.test(t) ? { art: 'rau' } : null;
};

const wannUndWas = (t: string, heute: Iso): { tag: Iso; text: string; zeit: string; fest: boolean } => {
  let rest = ` ${t} `, tag = heute, zeit = '', fest = false;
  const nimm = (muster: RegExp) => { const m = rest.match(muster); if (m) rest = rest.replace(m[0], ' '); return m; };
  const uhr = nimm(/\s(?:um\s)?([01]?\d|2[0-3])(?:[:.]([0-5]\d))?\s*uhr(?:\s([0-5]\d))?(?=\s)/i) ?? nimm(/\s(?:um\s)?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/i);
  if (uhr) zeit = `${uhr[1].padStart(2, '0')}:${uhr[2] ?? uhr[3] ?? '00'}`;
  const datum = nimm(/\s(?:am\s)?(\d{1,2})\.(\d{1,2})\.(\d{4})?(?=\s)/i);
  if (datum) {
    const in_ = (j: number) => `${j}-${datum[2].padStart(2, '0')}-${datum[1].padStart(2, '0')}`;
    const jahr = Number(datum[3] ?? heute.slice(0, 4)), d = !datum[3] && in_(jahr) < heute ? in_(jahr + 1) : in_(jahr);
    if (alsIso(alsDatum(d)) === d) { tag = d; fest = true; } else return { tag: heute, text: t, zeit: '', fest: false };
  } else {
    const wort = nimm(/\s(heute|morgen|übermorgen)(?=\s)/i)?.[1].toLowerCase() ?? '';
    if (wort) tag = plusTage(heute, { heute: 0, morgen: 1 }[wort] ?? 2);
    else { const w = nimm(new RegExp(`\\s(?:am\\s)?(${TAGE.join('|')})(?=\\s)`, 'i')); if (w) tag = plusTage(heute, (TAGE.indexOf(w[1].toLowerCase()) + 1 - wochentag(heute) + 7) % 7 || 7); }
  }
  const text = rest.replace(/\s+/g, ' ').trim();
  return text ? { tag, text, zeit, fest } : { tag: heute, text: t, zeit: '', fest: false };
};

const einzeln = (t: string, z: Zustand, heute: Iso): Eintrag => {
  const wert = messwert(t, z);
  if (wert) return wert;
  const kauf = t.match(/^(?:einkaufen|kaufen):\s*(.+)$/i) ?? t.match(/^(.+?)\s+(?:kaufen|einkaufen|besorgen)$/i);
  const { tag, text, zeit, fest } = wannUndWas(kauf?.[1] ?? t, heute);
  if (kauf && !zeit && tag === heute) return { art: 'einkauf', text: gross(text) };
  const was = kauf ? t : text;
  return zeit || fest ? { art: 'termin', text: gross(was), tag, zeit } : { art: 'aufgabe', text: gross(was), tag };
};
export const leseTag = (eingabe: string, z: Zustand, heute: Iso): Eintrag[] =>
  eingabe.split(/[;\n]|,(?!\d)/).flatMap((s) => {
    const stuecke = s.split(/\s+und\s+/i).map((x) => x.trim()).filter(Boolean);
    // „Mama und Papa anrufen“ bleibt eine Aufgabe, „2 Gläser Wasser und 30 g Eiweiß“ wird geteilt.
    return stuecke.length > 1 && stuecke.some((x) => messwert(x, z)) ? stuecke : [s.trim()];
  }).filter(Boolean).map((s) => einzeln(s, z, heute));

export const alsText = (e: Eintrag, heute: Iso): string => {
  const wann = (tag: Iso) => (tag === heute ? '' : tag === plusTage(heute, 1) ? 'Morgen: ' : `${tagKurz(tag)} ${tagMonat(tag)}: `);
  switch (e.art) {
    case 'wasser': return `${e.glaeser} ${e.glaeser === 1 ? 'Glas' : 'Gläser'} Wasser`;
    case 'eiweiss': return `${e.gramm} g Eiweiß`;
    case 'schlaf': return `${String(e.stunden).replace('.', ',')} h Schlaf`;
    case 'mittel': return `${e.name} genommen`;
    case 'rau': return 'Rauher Tag';
    case 'einkauf': return `Einkauf: ${e.text}`;
    case 'termin': return `${wann(e.tag)}${e.zeit ? `${e.zeit} ` : ''}${e.text}`;
    case 'aufgabe': return `${wann(e.tag)}${e.text}`;
  }
};
/** Trägt alles in einem Schritt ein, damit ein Rückgängig genügt. */
export const trageEin = (z: Zustand, liste: Eintrag[], heute: Iso) => {
  const t = (z.tage[heute] ??= {});
  for (const e of liste) {
    if (e.art === 'wasser') t.wasser = Math.min(40, (t.wasser ?? 0) + e.glaeser);
    else if (e.art === 'eiweiss') t.eiweiss = Math.min(999, (t.eiweiss ?? 0) + e.gramm);
    else if (e.art === 'schlaf') t.schlafStunden = Math.min(16, Math.max(0, e.stunden));
    else if (e.art === 'mittel') t.mittel = [...(t.mittel ?? []).filter((i) => i !== e.id), e.id];
    else if (e.art === 'rau') t.rau = true;
    else if (e.art === 'einkauf') z.einkauf.push({ id: neueId(), text: e.text, da: false });
    else if (e.art === 'termin') z.termine.push({ id: neueId(), titel: e.text, datum: e.tag, bis: null, zeit: e.zeit, art: 'termin', jaehrlich: false, notiz: '' });
    else z.aufgaben.push(neueAufgabe(e.text, aufgabenAm(z, e.tag).length < MAX_TOP ? e.tag : null));
  }
};
