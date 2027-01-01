import type { Zustand } from './typen';

// Übernahme-Paket: bringt vorbereitete Projekte in die App, ohne eigene Einträge zu überschreiben.
// Die Daten stehen im Link hinter dem #. Diesen Teil schickt der Browser nie an einen Server.

const LISTEN = ['projekte', 'ideen', 'teile', 'drucke', 'tests', 'ziele', 'termine', 'gewohnheiten', 'hinweise', 'trainings', 'mittel', 'rezepte'] as const;
/** Texte je Zeitraum. Hier füllt die Übernahme nur leere Felder. */
const PLAENE = ['quartale', 'monate'] as const;
/**
 * „alt“: je Eintrag die Fingerabdrücke aller ausgelieferten Fassungen und die Nummer der ersten, in der er vorkam.
 * Daran erkennt die App, was du selbst geändert oder gelöscht hast.
 */
export interface Paket { zustand: Zustand; alt: Record<string, { seit: number; f: string[] }> }
export interface Ergebnis { neu: number; aktualisiert: number; behalten: number }

const geordnet = (x: unknown): unknown =>
  Array.isArray(x) ? x.map(geordnet)
  : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, geordnet(v)]))
  : x;
/** Kurzer Fingerabdruck eines Eintrags, unabhängig von der Reihenfolge der Felder. */
export const fingerabdruck = (x: unknown): string => {
  const t = JSON.stringify(geordnet(x));
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};
export const fingerabdruecke = (fassungen: Zustand[]): Paket['alt'] => {
  const aus: Paket['alt'] = {};
  fassungen.forEach((z, seit) => {
    for (const l of LISTEN) for (const e of z[l]) {
      const f = fingerabdruck(e), bekannt = (aus[e.id] ??= { seit, f: [] });
      if (!bekannt.f.includes(f)) bekannt.f.push(f);
    }
  });
  return aus;
};

/** Führt zusammen: Neues kommt dazu, Unverändertes wird aktualisiert, selbst Geändertes und selbst Gelöschtes bleibt so. */
export const fuehreZusammen = (z: Zustand, { zustand: neu, alt }: Paket): Ergebnis => {
  const erg: Ergebnis = { neu: 0, aktualisiert: 0, behalten: 0 };
  const leer = !z.projekte.length && !z.ideen.length;
  // Welche Fassung liegt hier schon? Nur was darin vorkam und jetzt fehlt, hast du selbst gelöscht.
  const stand = Math.max(-1, ...LISTEN.flatMap((l) => z[l].map((e) => alt[e.id]?.seit ?? -1)));
  for (const l of LISTEN) {
    type Eintrag = { id: string };
    const hier = z[l] as Eintrag[], da = new Map((neu[l] as Eintrag[]).map((e) => [e.id, e]));
    const zaehlt = l === 'projekte' || l === 'ideen';
    const bleibt = hier.flatMap((e) => {
      const n = da.get(e.id);
      da.delete(e.id);
      const f = fingerabdruck(e), unberuehrt = !!alt[e.id]?.f.includes(f);
      if (!n) return unberuehrt ? [] : [e]; // in der neuen Fassung zusammengelegt
      if (fingerabdruck(n) === f) return [e];
      if (zaehlt) erg[unberuehrt ? 'aktualisiert' : 'behalten']++;
      return [unberuehrt ? n : e];
    });
    const dazu = [...da.values()].filter((e) => !alt[e.id] || alt[e.id]!.seit > stand);
    if (zaehlt) erg.neu += dazu.length;
    (z[l] as Eintrag[]) = [...bleibt, ...dazu];
  }
  for (const k of PLAENE) for (const [zeitraum, plan] of Object.entries(neu[k])) {
    const hier = ((z[k] as Record<string, Record<string, unknown>>)[zeitraum] ??= {});
    for (const [feld, wert] of Object.entries(plan)) if (!hier[feld]) hier[feld] = wert;
  }
  for (const k of ['rhythmus', 'essensplan'] as const) for (const [feld, text] of Object.entries(neu[k])) if (!z[k][feld]?.trim()) z[k][feld] = text;
  if (leer) z.einstellungen = { ...z.einstellungen, name: neu.einstellungen.name || z.einstellungen.name, fokusProjekt: neu.einstellungen.fokusProjekt ?? z.einstellungen.fokusProjekt };
  return erg;
};

const strom = async (bytes: Uint8Array<ArrayBuffer>, art: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(art)).arrayBuffer());
export const packe = async (p: Paket): Promise<string> => {
  const b = await strom(new TextEncoder().encode(JSON.stringify(p)), new CompressionStream('deflate-raw'));
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
/** Liest den Code aus einem Link oder aus eingefügtem Text. */
export const entpacke = async (text: string): Promise<unknown> => {
  const code = (text.split('uebernahme/').at(-1) ?? '').trim();
  try {
    const b = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(await strom(b, new DecompressionStream('deflate-raw'))));
  } catch { throw new Error('Der Link ist unvollständig. Öffne ihn noch einmal oder füge den kopierten Code ein.'); }
};
