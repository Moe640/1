import { plusTage, wochentag } from './datum';
import type { Aufgabe, Idee, Iso, Projekt, Status, Stufe, Tag, Teil, Zeit, Ziel, Zustand } from './typen';

export const neueId = (): string => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);

const anteil = (fertig: number, gesamt: number): number | null => (gesamt ? Math.round((fertig / gesamt) * 100) : null);

// ---------- Heute ----------

export const MAX_TOP = 3;
export const aufgabenAm = (z: Zustand, tag: Iso): Aufgabe[] => z.aufgaben.filter((a) => a.tag === tag).sort((a, b) => a.prio - b.prio);
export const vorrat = (z: Zustand): Aufgabe[] => z.aufgaben.filter((a) => a.tag === null && !a.erledigt).sort((a, b) => a.prio - b.prio);
export const liegengeblieben = (z: Zustand, heute: Iso): Aufgabe[] =>
  z.aufgaben.filter((a) => a.tag !== null && a.tag < heute && !a.erledigt);

export const gewohnheitenAm = (z: Zustand, tag: Iso) =>
  z.gewohnheiten.filter((g) => g.seit <= tag && g.tage.includes(wochentag(tag)));

export interface Tagesstand { fertig: number; geplant: number; prozent: number | null; posten: { name: string; fertig: number; geplant: number }[] }

/** Tagesring: erledigt ÷ geplant. Was nicht geplant war, zählt nicht gegen dich. */
export const tagesstand = (z: Zustand, tag: Iso): Tagesstand => {
  const t: Tag = z.tage[tag] ?? {};
  const e = z.einstellungen;
  const aufgaben = aufgabenAm(z, tag);
  const erledigt = aufgaben.filter((a) => a.erledigt).length;
  const posten: Tagesstand['posten'] = [];
  const wasser = e.wasserZiel > 0 ? { name: 'Wasser', fertig: (t.wasser ?? 0) >= e.wasserZiel ? 1 : 0, geplant: 1 } : null;

  if (t.rau) {
    // Rauher Tag: eine Aufgabe und trinken reicht.
    if (aufgaben.length) posten.push({ name: 'Eine Aufgabe', fertig: Math.min(1, erledigt), geplant: 1 });
    if (wasser) posten.push(wasser);
  } else {
    const aufgabenGeplant = aufgaben.length + (t.verschoben ?? 0);
    if (aufgabenGeplant) posten.push({ name: 'Aufgaben', fertig: erledigt, geplant: aufgabenGeplant });
    const g = gewohnheitenAm(z, tag);
    if (g.length) posten.push({ name: 'Gewohnheiten', fertig: g.filter((x) => t.gewohnheiten?.includes(x.id)).length, geplant: g.length });
    if (e.bewegungsZiel.trim()) posten.push({ name: 'Bewegung', fertig: t.bewegung ? 1 : 0, geplant: 1 });
    if (wasser) posten.push(wasser);
  }
  const fertig = posten.reduce((s, p) => s + p.fertig, 0);
  const geplant = posten.reduce((s, p) => s + p.geplant, 0);
  return { fertig, geplant, prozent: anteil(fertig, geplant), posten };
};

/** Gibt es an dem Tag überhaupt Einträge? Sonst zeigen wir "–" statt 0 %. */
export const hatEintraege = (z: Zustand, tag: Iso): boolean =>
  z.aufgaben.some((a) => a.tag === tag) ||
  Object.entries(z.tage[tag] ?? {}).some(([, w]) => (Array.isArray(w) ? w.length > 0 : w !== undefined && w !== '' && w !== false));

export const neueAufgabe = (text: string, tag: Iso | null, projektId: string | null = null): Aufgabe => ({ id: neueId(), text, prio: 2, dauer: null, projektId, tag, erledigt: false });
/** Aufgabe auf einen Tag legen. Gibt false zurück, wenn dort schon drei liegen. */
export const planen = (z: Zustand, id: string, tag: Iso): boolean => {
  const a = z.aufgaben.find((x) => x.id === id);
  if (!a || (a.tag !== tag && aufgabenAm(z, tag).length >= MAX_TOP)) return false;
  if (a.tag && a.tag !== tag && !a.erledigt) {
    const alt = (z.tage[a.tag] ??= {});
    alt.verschoben = (alt.verschoben ?? 0) + 1; // der alte Tag bleibt ehrlich
  }
  a.tag = tag;
  return true;
};
/** Zurück in den Vorrat. Bei vergangenen Tagen bleibt die Lücke sichtbar, heute ist Parken eine freie Entscheidung. */
export const parken = (z: Zustand, id: string, heute: Iso) => {
  const a = z.aufgaben.find((x) => x.id === id);
  if (!a) return;
  if (a.tag && a.tag < heute && !a.erledigt) {
    const alt = (z.tage[a.tag] ??= {});
    alt.verschoben = (alt.verschoben ?? 0) + 1;
  }
  a.tag = null;
};

export const tagesmeldung = (z: Zustand, heute: Iso, stunde: number): string => {
  const t = z.tage[heute] ?? {};
  const s = tagesstand(z, heute);
  const aufgaben = aufgabenAm(z, heute);
  const offen = aufgaben.filter((a) => !a.erledigt).length;
  if (t.rau) return offen === aufgaben.length && aufgaben.length ? 'Rauher Tag. Eine Sache und genug trinken, mehr muss heute nicht.' : aufgaben.length ? 'Eine Sache ist geschafft. Für heute reicht das locker.' : 'Rauher Tag. Trink was und lass den Rest liegen.';
  if (s.prozent === 100 && aufgaben.length) return 'Alles Geplante ist durch. Feierabend, den hast du dir verdient.';
  if (!aufgaben.length) return stunde >= 18 ? 'Für heute war nichts geplant. Kein Drama, plan einfach kurz morgen.' : 'Noch nichts geplant. Eine Sache reicht, um loszulegen.';
  if (!offen) return 'Die Aufgaben sind durch. Der Rest ist Kür.';
  if (t.schlafStunden !== undefined && t.schlafStunden < 6) return `Nur ${String(t.schlafStunden).replace('.', ',')} Stunden Schlaf. Nimm die kleinste Aufgabe zuerst.`;
  if (stunde >= 20) return `Noch ${offen} offen. Morgen ist auch ein Tag, verschieb ruhig.`;
  return offen === 1 ? 'Eine Aufgabe wartet noch auf dich.' : `${offen} Aufgaben warten. Fang mit der obersten an.`;
};

/** Hinweis für einen leichten oder normalen Tag, nur aus eigenen Eingaben. Keine Gesundheitsaussage. */
export const tagesform = (t: Tag): 'leicht' | 'normal' | null => {
  if (t.schlafStunden === undefined && t.schlafGuete === undefined) return null;
  return (t.schlafStunden ?? 8) < 6 || (t.schlafGuete ?? 5) <= 2 ? 'leicht' : 'normal';
};

// ---------- Projekte ----------

export const projektProzent = (p: Projekt): number | null => anteil(p.schritte.filter((s) => s.fertig).length, p.schritte.length);
export const zielProzent = (z: Ziel): number | null => (z.status === 'geschafft' ? 100 : anteil(z.meilensteine.filter((m) => m.fertig).length, z.meilensteine.length));

export type Gruppe = 'angepackt' | 'geplant' | 'archiv';
export const gruppe = (p: Projekt): Gruppe =>
  p.status === 'fertig' || p.status === 'verworfen' ? 'archiv' : p.stufe >= 3 ? 'angepackt' : 'geplant';

/** Status und Baustufe hängen zusammen, hier bleiben sie widerspruchsfrei. */
export const setzeStatus = (p: Projekt, status: Status) => {
  if (status === 'fertig') p.stufe = 5;
  else if (p.stufe === 5 && status !== 'verworfen') p.stufe = 4;
  p.status = status;
  p.geschaetzt = false;
};
export const setzeStufe = (p: Projekt, stufe: Stufe) => {
  p.stufe = stufe;
  if (stufe === 5) p.status = 'fertig';
  else if (p.status === 'fertig' || p.status === 'verworfen') p.status = 'aktiv';
  p.geschaetzt = false;
};

/** Der eingetragene nächste Schritt hat Vorrang, sonst der erste offene Bauschritt. */
export const naechsterSchritt = (p: Projekt): string => p.naechster.trim() || p.schritte.find((s) => !s.fertig)?.text || '';

export const schrittErledigt = (p: Projekt, heute: Iso) => {
  const text = naechsterSchritt(p);
  if (!text) return;
  const s = p.schritte.find((x) => !x.fertig && x.text === text);
  if (s) s.fertig = true;
  p.letzter = { text, datum: heute };
  p.naechster = '';
};

const rang: Record<Status, number> = { aktiv: 0, entscheidung: 1, teile: 2, geplant: 3, pausiert: 4, fertig: 5, verworfen: 6 };
export const sortiert = (ps: Projekt[]): Projekt[] =>
  [...ps].sort((a, b) => rang[a.status] - rang[b.status] || a.prio - b.prio || a.titel.localeCompare(b.titel, 'de'));

export const fokusProjekt = (z: Zustand): Projekt | null => {
  const wahl = z.projekte.find((p) => p.id === z.einstellungen.fokusProjekt && gruppe(p) !== 'archiv');
  return wahl ?? sortiert(z.projekte.filter((p) => p.status === 'aktiv' && naechsterSchritt(p)))[0] ?? null;
};

export const ideeZuProjekt = (i: Idee): Projekt => ({
  id: i.id, titel: i.titel, kurz: '', bereich: i.kategorie, status: 'geplant', stufe: 1, prio: 2, abschnitt: '',
  naechster: i.naechster, entscheidung: '', letzter: null, schritte: [], ausbau: [], notizen: i.notiz, geschaetzt: false,
});

export const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '');
/** Gleiches Teil schon irgendwo auf der Liste? */
export const doppelteTeile = (teile: Teil[], name: string, ausserId?: string): Teil[] => {
  const n = norm(name);
  return n.length < 2 ? [] : teile.filter((t) => t.id !== ausserId && t.status !== 'eingebaut' && norm(t.name) === n);
};

export const minuten = (zeiten: Zeit[], tage: Iso[], projektId?: string): number =>
  zeiten.filter((x) => tage.includes(x.datum) && (projektId === undefined || x.projektId === projektId)).reduce((s, x) => s + x.minuten, 0);

/** Gewohnheit in einer Woche: geschafft von geplanten Tagen. */
export const gewohnheitWoche = (z: Zustand, id: string, tage: Iso[]) => {
  const g = z.gewohnheiten.find((x) => x.id === id);
  if (!g) return { fertig: 0, geplant: 0 };
  const plan = tage.filter((t) => g.seit <= t && g.tage.includes(wochentag(t)));
  return { fertig: plan.filter((t) => z.tage[t]?.gewohnheiten?.includes(id)).length, geplant: plan.length };
};

export const durchschnitt = (w: (number | undefined)[]): number | null => {
  const da = w.filter((x): x is number => x !== undefined);
  return da.length ? Math.round((da.reduce((a, b) => a + b, 0) / da.length) * 10) / 10 : null;
};

export const gestern = (heute: Iso) => plusTage(heute, -1);
