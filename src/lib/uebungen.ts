import { plusTage } from './datum';
import { norm } from './rechnen';
import type { Iso, Muskel, Training, Uebung, Zustand } from './typen';

/** Bewegungsmuster für die animierte Figur, gezeichnet in teile/Bewegung.tsx. */
export type Muster = 'beuge' | 'heben' | 'bank' | 'schraeg' | 'druecken' | 'ueberkopf' | 'latzug' | 'rudern' | 'vorgebeugt' | 'gesichtszug' | 'curl' | 'trizeps' | 'beinpresse' | 'beinstrecker' | 'beinbeuger' | 'waden' | 'crunch' | 'stuetz' | 'seitstuetz' | 'liegestuetz' | 'klimmzug' | 'dips' | 'huefte' | 'ruecken' | 'beinheben' | 'ausfall' | 'gehen' | 'seitheben' | 'schultern' | 'fliegend' | 'fliegendrueck' | 'abspreizen' | 'zusammen' | 'hochzug' | 'haengen';
export const GERAET = { maschine: 'Maschine', hantel: 'Hanteln', koerper: 'Ohne Gerät' } as const;
export type Geraet = keyof typeof GERAET;
export interface Vorlage { name: string; haupt: Muskel[]; auch: Muskel[]; geraet: Geraet; bild: Muster; umfang: string; tipp: string }

const S = '3 × 8 bis 12', L = '3 × 12 bis 15';
const v = (name: string, haupt: Muskel[], auch: Muskel[], geraet: Geraet, bild: Muster, umfang: string, tipp: string): Vorlage => ({ name, haupt, auch, geraet, bild, umfang, tipp });
export const VORLAGEN: Vorlage[] = [
  v('Brustpresse', ['brust'], ['trizeps', 'schulter'], 'maschine', 'druecken', S, 'Schulterblätter bleiben hinten an der Lehne.'),
  v('Bankdrücken', ['brust'], ['trizeps', 'schulter'], 'hantel', 'bank', S, 'Stange ruhig zur Brust führen. Lass dir bei schwerem Gewicht helfen.'),
  v('Schrägbankdrücken mit Kurzhanteln', ['brust'], ['schulter', 'trizeps'], 'hantel', 'schraeg', S, 'Lehne flach stellen, etwa 30 Grad.'),
  v('Butterfly', ['brust'], [], 'maschine', 'fliegend', L, 'Ellbogen leicht gebeugt lassen.'),
  v('Liegestütz', ['brust'], ['trizeps', 'schulter', 'bauch'], 'koerper', 'liegestuetz', '3 × so viele wie sauber gehen', 'Körper bleibt gerade wie ein Brett. Zu schwer? Hände auf eine Bank.'),
  v('Latzug', ['ruecken'], ['bizeps'], 'maschine', 'latzug', S, 'Stange zur oberen Brust ziehen, nicht in den Nacken.'),
  v('Rudern am Kabel', ['ruecken'], ['bizeps', 'nacken'], 'maschine', 'rudern', S, 'Aufrecht sitzen, Ellbogen eng am Körper nach hinten.'),
  v('Rudern vorgebeugt', ['ruecken'], ['bizeps', 'kreuz'], 'hantel', 'vorgebeugt', S, 'Rücken gerade, Gewicht zum Bauchnabel.'),
  v('Klimmzug', ['ruecken'], ['bizeps', 'unterarm'], 'koerper', 'klimmzug', '3 × so viele wie sauber gehen', 'Ein Gummiband hilft am Anfang.'),
  v('Schulterdrücken mit Kurzhanteln', ['schulter'], ['trizeps'], 'hantel', 'ueberkopf', S, 'Bauch fest, kein Hohlkreuz.'),
  v('Seitheben', ['schulter'], [], 'hantel', 'seitheben', L, 'Leicht anfangen und nur bis Schulterhöhe heben.'),
  v('Butterfly rückwärts', ['schulter'], ['ruecken', 'nacken'], 'maschine', 'fliegendrueck', L, 'Ohne Schwung nach außen ziehen.'),
  v('Face Pull', ['schulter'], ['nacken', 'ruecken'], 'maschine', 'gesichtszug', L, 'Seil zur Stirn ziehen, Ellbogen hoch.'),
  v('Schulterheben', ['nacken'], ['unterarm'], 'hantel', 'schultern', L, 'Schultern gerade hoch, nicht kreisen.'),
  v('Aufrechtes Rudern am Kabel', ['nacken'], ['schulter'], 'maschine', 'hochzug', L, 'Nur bis zur Brust ziehen. Zwickt die Schulter, lass es weg.'),
  v('Bizepscurl', ['bizeps'], ['unterarm'], 'hantel', 'curl', S, 'Ellbogen bleiben am Körper.'),
  v('Hammercurl', ['bizeps'], ['unterarm'], 'hantel', 'curl', S, 'Daumen zeigen nach oben.'),
  v('Curl am Kabel', ['bizeps'], ['unterarm'], 'maschine', 'curl', L, 'Langsam ablassen.'),
  v('Trizepsdrücken am Kabel', ['trizeps'], [], 'maschine', 'trizeps', L, 'Nur der Unterarm bewegt sich.'),
  v('Enges Bankdrücken', ['trizeps'], ['brust'], 'hantel', 'bank', S, 'Hände schulterbreit, Ellbogen nah am Körper.'),
  v('Dips', ['trizeps'], ['brust', 'schulter'], 'koerper', 'dips', '3 × so viele wie sauber gehen', 'Nur so tief, wie es die Schulter mag.'),
  v('Farmers Walk', ['unterarm'], ['nacken', 'bauch'], 'hantel', 'gehen', '3 × 30 Meter', 'Groß machen und ruhig gehen.'),
  v('Hängen an der Stange', ['unterarm'], ['ruecken'], 'koerper', 'haengen', '3 × 20 bis 30 Sekunden', 'Ruhig hängen und weiter atmen.'),
  v('Unterarmstütz', ['bauch'], ['seite', 'kreuz'], 'koerper', 'stuetz', '3 × 30 bis 45 Sekunden', 'Po nicht hängen lassen, weiter atmen.'),
  v('Crunch', ['bauch'], [], 'koerper', 'crunch', L, 'Nur die Schulterblätter heben sich.'),
  v('Beinheben im Hang', ['bauch'], ['unterarm', 'seite'], 'koerper', 'beinheben', '3 × 8 bis 12', 'Mit angewinkelten Knien wird es leichter.'),
  v('Seitstütz', ['seite'], ['bauch', 'schulter'], 'koerper', 'seitstuetz', '3 × 20 bis 30 Sekunden je Seite', 'Hüfte oben halten.'),
  v('Crunch zur Seite', ['seite'], ['bauch'], 'koerper', 'crunch', '3 × 10 bis 15 je Seite', 'Schulter Richtung anderes Knie drehen.'),
  v('Rückenstrecker', ['kreuz'], ['po', 'rueckseite'], 'maschine', 'ruecken', L, 'Nur bis zur geraden Linie hochkommen.'),
  v('Kreuzheben', ['kreuz'], ['po', 'rueckseite', 'ruecken', 'unterarm'], 'hantel', 'heben', '3 × 5 bis 8', 'Lass dir die Technik zeigen, bevor es schwer wird.'),
  v('Hüftstoß', ['po'], ['rueckseite'], 'hantel', 'huefte', S, 'Oben kurz den Po anspannen.'),
  v('Beckenheben', ['po'], ['rueckseite', 'kreuz'], 'koerper', 'huefte', L, 'Fersen in den Boden drücken.'),
  v('Ausfallschritt', ['po'], ['vorderseite', 'rueckseite'], 'hantel', 'ausfall', '3 × 8 bis 10 je Bein', 'Großer Schritt, Oberkörper aufrecht.'),
  v('Abduktion', ['po'], [], 'maschine', 'abspreizen', L, 'Langsam zurück, nicht fallen lassen.'),
  v('Beinpresse', ['vorderseite'], ['po', 'rueckseite'], 'maschine', 'beinpresse', S, 'Knie oben nicht ganz durchdrücken.'),
  v('Kniebeuge mit Kurzhantel', ['vorderseite'], ['po', 'bauch'], 'hantel', 'beuge', S, 'Gewicht vor der Brust, Fersen bleiben am Boden.'),
  v('Beinstrecker', ['vorderseite'], [], 'maschine', 'beinstrecker', L, 'Ohne Schwung strecken.'),
  v('Kniebeuge ohne Gewicht', ['vorderseite'], ['po'], 'koerper', 'beuge', L, 'Hinsetzen wie auf einen Stuhl.'),
  v('Adduktion', ['innen'], [], 'maschine', 'zusammen', L, 'Langsam öffnen, ruhig schließen.'),
  v('Kniebeuge breiter Stand', ['innen'], ['po', 'vorderseite'], 'hantel', 'beuge', S, 'Zehen leicht nach außen, Knie folgen den Zehen.'),
  v('Rumänisches Kreuzheben', ['rueckseite'], ['po', 'kreuz'], 'hantel', 'heben', S, 'Hüfte nach hinten schieben, Rücken bleibt gerade.'),
  v('Beinbeuger', ['rueckseite'], [], 'maschine', 'beinbeuger', L, 'Langsam zurücklassen.'),
  v('Wadenheben', ['waden'], [], 'koerper', 'waden', '3 × 15 bis 20', 'Oben kurz halten, tief ablassen.'),
  v('Wadenheben an der Maschine', ['waden'], [], 'maschine', 'waden', L, 'Ganzer Weg, kein Wippen.'),
];

const SUCHE = VORLAGEN.map((x) => ({ x, n: norm(x.name) })).sort((a, b) => b.n.length - a.n.length);
/** Findet die passende Vorlage auch bei eigenen Zusätzen ("Rumänisches Kreuzheben, leicht") und Kurznamen ("Kniebeuge"). */
export const vorlageZu = (name: string): Vorlage | null => {
  const n = norm(name);
  if (!n) return null;
  return (SUCHE.find((s) => s.n === n) ?? SUCHE.find((s) => n.includes(s.n)) ?? (n.length >= 5 ? SUCHE.filter((s) => s.n.startsWith(n)).at(-1) : undefined))?.x ?? null;
};
/** Selbst festgelegte Muskeln gehen vor, sonst zählt die Vorlage. */
export const hauptMuskeln = (u: Uebung): Muskel[] => (u.muskeln?.length ? u.muskeln : (vorlageZu(u.name)?.haupt ?? []));
export const muskelnVon = (t: Training): Muskel[] => [...new Set(t.uebungen.flatMap(hauptMuskeln))];

/** An wie vielen der letzten sieben Tage (heute zählt mit) ein Muskel dran war. Zählt nur abgehakte Übungen. */
export const muskelTage = (z: Zustand, heute: Iso): Partial<Record<Muskel, number>> => {
  const alle = new Map(z.trainings.flatMap((t) => t.uebungen).map((u) => [u.id, hauptMuskeln(u)]));
  const aus: Partial<Record<Muskel, number>> = {};
  for (let i = 0; i < 7; i++) for (const m of new Set(Object.keys(z.tage[plusTage(heute, -i)]?.uebungen ?? {}).flatMap((id) => alle.get(id) ?? []))) aus[m] = (aus[m] ?? 0) + 1;
  return aus;
};
