import { saubererKlang } from '../klang/werte';
import { alsDatum, alsIso } from './datum';
import { neueId, norm } from './rechnen';
import { KATEGORIEN, leer, MUSKEL, TERMIN_ART, WANN, type Artikel, type Idee, type Muskel, type Projekt, type Termin, type Zustand } from './typen';

const istObjekt = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Prüft eine Sicherung und füllt fehlende Felder. Wirft mit verständlichem Text, wenn etwas nicht passt. */
export const pruefeZustand = (roh: unknown): Zustand => {
  if (!istObjekt(roh)) throw new Error('Das ist keine Life-OS-Sicherung.');
  if (roh.version !== 1) throw new Error('Diese Datei hat kein passendes Format (Version fehlt oder ist neuer).');
  const basis = leer();
  const aus = { ...basis } as Record<string, unknown>;
  for (const [k, standard] of Object.entries(basis)) {
    const w = roh[k];
    if (w === undefined || w === null) continue;
    const passt = Array.isArray(standard) ? Array.isArray(w) && w.every((x) => istObjekt(x) && typeof x.id === 'string') : typeof standard === 'object' && standard !== null ? istObjekt(w) : true;
    if (!passt) throw new Error(`Der Bereich „${k}“ in der Datei ist beschädigt. Es wurde nichts verändert.`);
    aus[k] = w;
  }
  const z = aus as unknown as Zustand;
  z.einstellungen = { ...basis.einstellungen, ...z.einstellungen };
  // Fehlende Felder je Eintrag ergänzen, damit auch von Hand gekürzte Dateien laufen.
  z.projekte = z.projekte.map((p) => ({ ...neuesProjekt(String(p.titel ?? 'Ohne Namen')), ...p }));
  z.ideen = z.ideen.map((i) => ({ ...neueIdee(String(i.titel ?? 'Ohne Namen')), ...i }));
  z.termine = z.termine.map(saubererTermin).filter((t) => t !== null);
  z.rhythmus = Object.fromEntries(Object.entries(z.rhythmus).filter(([k, v]) => /^[1-7]$/.test(k) && typeof v === 'string'));
  z.monate = Object.fromEntries(Object.entries(z.monate).filter(([k, v]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(k) && istObjekt(v)));
  z.trainings = z.trainings.map((t) => ({ id: t.id, name: String(t.name ?? 'Training'), tage: liste(t.tage).filter((n): n is number => Number(n) >= 1 && Number(n) <= 7), uebungen: liste(t.uebungen).filter(istObjekt).map((u) => ({ id: String(u.id), name: String(u.name ?? ''), umfang: String(u.umfang ?? ''), ...(muskeln(u.muskeln).length && { muskeln: muskeln(u.muskeln) }) })) }));
  z.mittel = z.mittel.map((m) => ({ id: m.id, name: String(m.name ?? ''), menge: String(m.menge ?? ''), wann: Object.hasOwn(WANN, String(m.wann)) ? m.wann : 'morgens' }));
  z.rezepte = z.rezepte.map((r) => ({ id: r.id, name: String(r.name ?? 'Rezept'), portionen: Number(r.portionen) || 1, minuten: Number(r.minuten) || null, zutaten: String(r.zutaten ?? ''), schritte: String(r.schritte ?? '') }));
  z.einstellungen.aussehen = (['blau', 'nacht'] as const).find((a) => a === z.einstellungen.aussehen) ?? 'glas';
  z.einstellungen.wohnungUrl = sichereUrl(z.einstellungen.wohnungUrl);
  z.klaenge = z.klaenge.map(saubererKlang);
  if (z.ausgabe) z.ausgabe = { stand: z.ausgabe.stand ?? null, artikel: saubereArtikel(z.ausgabe.artikel) };
  return z;
};

const muskeln = (x: unknown): Muskel[] => liste(x).filter((m): m is Muskel => typeof m === 'string' && Object.hasOwn(MUSKEL, m));
const liste = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const istTag = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && alsIso(alsDatum(x)) === x;
/** Ohne gültiges Datum kann der Kalender nichts anzeigen, so ein Eintrag fällt weg. */
const saubererTermin = (t: Termin): Termin | null => !istTag(t.datum) ? null : {
  id: t.id, titel: String(t.titel ?? 'Ohne Namen'), datum: t.datum, bis: istTag(t.bis) && t.bis > t.datum ? t.bis : null,
  zeit: /^\d{2}:\d{2}$/.test(String(t.zeit)) ? t.zeit : '', art: Object.hasOwn(TERMIN_ART, String(t.art)) ? t.art : 'termin', jaehrlich: t.jaehrlich === true, notiz: String(t.notiz ?? ''),
};
export const neuesProjekt = (titel: string): Projekt => ({
  id: neueId(), titel, kurz: '', bereich: 'Sonstiges', status: 'geplant', stufe: 1, prio: 2, abschnitt: '', naechster: '',
  entscheidung: '', letzter: null, schritte: [], ausbau: [], notizen: '', geschaetzt: false,
});
export const neueIdee = (titel: string, kategorie = 'Sonstiges'): Idee => ({
  id: neueId(), titel, kategorie, notiz: '', naechster: '', nutzen: null, spass: null, aufwand: null, status: 'neu', erstellt: null,
});

/** Aus einem Text das erste JSON holen, auch wenn drumherum Chat-Text oder ein Codeblock steht. */
export const leseJson = (text: string): unknown => {
  const block = text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] ?? text;
  const start = block.search(/[[{]/);
  const ende = Math.max(block.lastIndexOf(']'), block.lastIndexOf('}'));
  if (start < 0 || ende <= start) throw new Error('Darin steckt kein JSON. Kopiere den ganzen Codeblock.');
  try {
    return JSON.parse(block.slice(start, ende + 1));
  } catch {
    throw new Error('Das JSON ist unvollständig. Kopiere den Codeblock noch einmal ganz.');
  }
};

const txt = (x: unknown): string => (typeof x === 'string' && x.trim().toLowerCase() !== 'unbekannt' ? x.trim() : '');

const rateKategorie = (s: string): string => {
  const t = s.toLowerCase();
  const regeln: [RegExp, (typeof KATEGORIEN)[number]][] = [
    [/robot|bot\b|drohne/, 'Robotik'], [/smart.?home|home assistant|hue|sprachsteuerung/, 'Smart Home'],
    [/3d-druck|3d-gedruckt|stl|filament/, '3D-Druck'], [/app|software|dashboard|claude|prompt|ki-/, 'Software'],
    [/geschäft|verkauf|dienstleistung|service/, 'Geschäftsidee'], [/werkzeug|werkstatt/, 'Werkzeug'], [/kunst|skulptur|büste|design/, 'Kunst'],
  ];
  return regeln.find(([r]) => r.test(t))?.[1] ?? 'Sonstiges';
};

/** Projektliste im Format der ChatGPT-Vorlage ergänzen. Vorhandenes bleibt unangetastet. */
export const ergaenzeProjekte = (z: Zustand, roh: unknown): { neu: number; schonDa: number } => {
  if (!Array.isArray(roh) || !roh.every((x) => istObjekt(x) && typeof x.name === 'string'))
    throw new Error('Erwartet wird eine Liste mit Projekten, jedes mit „name“.');
  const bekannt = new Set([...z.projekte, ...z.ideen].flatMap((p) => [norm(p.titel), ...('ausbau' in p ? p.ausbau.map((a) => norm(a.text)) : [])]));
  let neu = 0, schonDa = 0;
  for (const x of roh as Record<string, unknown>[]) {
    const name = String(x.name).trim();
    if (!name || bekannt.has(norm(name))) { schonDa++; continue; }
    bekannt.add(norm(name));
    neu++;
    const kurz = txt(x.kurzbeschreibung), kat = rateKategorie(`${name} ${kurz}`);
    if (x.art === 'idee') {
      z.ideen.push({ ...neueIdee(name, kat), notiz: kurz, naechster: txt(x.naechster_schritt), status: 'geparkt' });
    } else {
      const p = neuesProjekt(name);
      z.projekte.push({
        ...p, kurz, bereich: kat, naechster: txt(x.naechster_schritt), entscheidung: txt(x.offene_entscheidung), geschaetzt: true,
        stufe: x.art === 'angepackt' ? 2 : 1, status: x.art === 'verworfen' ? 'verworfen' : x.art === 'angepackt' ? 'pausiert' : 'geplant',
        letzter: txt(x.erledigte_schritte) ? { text: txt(x.erledigte_schritte), datum: null } : null,
        notizen: txt(x.fehlende_teile) ? `Fehlende Teile: ${txt(x.fehlende_teile)}` : '',
      });
    }
  }
  return { neu, schonDa };
};

/** Nur echte Web-Adressen zulassen, damit aus fremden Daten kein Skript-Link wird. */
export const sichereUrl = (u: unknown): string => {
  try {
    const url = new URL(String(u));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch { return ''; }
};
export const saubereArtikel = (roh: unknown): Artikel[] =>
  (Array.isArray(roh) ? roh : []).filter(istObjekt).map((a) => {
    const url = sichereUrl(a.url);
    return {
      id: url || norm(String(a.titel ?? '')), titel: txt(a.titel), quelle: txt(a.quelle) || 'Unbekannte Quelle', url, kurz: txt(a.kurz),
      datum: /^\d{4}-\d{2}-\d{2}$/.test(String(a.datum)) ? String(a.datum) : null, rubrik: txt(a.rubrik) || 'Technik',
      aufhaenger: txt(a.aufhaenger) || undefined, deutsch: a.deutsch === true || undefined, original: txt(a.original) || undefined,
    };
  }).filter((a) => a.titel && a.id);
