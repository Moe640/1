import type { Klang } from '../klang/werte';
// Datenmodell. Regel: "nicht eingetragen" ist immer null/undefined, niemals 0.

export type Iso = string; // JJJJ-MM-TT, lokale Zeit

export type Prio = 1 | 2 | 3; // 1 = hoch

export interface Aufgabe {
  id: string;
  text: string;
  prio: Prio;
  dauer: number | null; // Minuten
  projektId: string | null;
  tag: Iso | null; // geplanter Tag, null = Vorrat
  erledigt: boolean;
}

/** Baustufe eines Projekts. Stufe 0 (Idee) lebt in der Ideenliste. */
export type Stufe = 1 | 2 | 3 | 4 | 5;
export const STUFEN = ['Idee', 'Plan', 'Entwurf', 'Bau', 'Test', 'Fertig'] as const;

export type Status = 'aktiv' | 'pausiert' | 'geplant' | 'teile' | 'entscheidung' | 'fertig' | 'verworfen';
export const STATUS: Record<Status, string> = {
  aktiv: 'Aktiv',
  pausiert: 'Pausiert',
  geplant: 'Geplant',
  teile: 'Wartet auf Teile',
  entscheidung: 'Wartet auf Entscheidung',
  fertig: 'Fertig',
  verworfen: 'Verworfen',
};

export interface Schritt { id: string; text: string; abschnitt: string; fertig: boolean }
export interface Notizpunkt { id: string; text: string }

export interface Projekt {
  id: string;
  titel: string;
  kurz: string;
  bereich: string;
  status: Status;
  stufe: Stufe;
  prio: Prio;
  abschnitt: string;
  naechster: string;
  entscheidung: string;
  letzter: { text: string; datum: Iso | null } | null;
  schritte: Schritt[];
  ausbau: Notizpunkt[]; // Varianten und spätere Erweiterungen
  notizen: string;
  geschaetzt: boolean; // Einstufung stammt nicht vom Nutzer
}

export type TeilStatus = 'vorhanden' | 'bestellen' | 'bestellt' | 'unterwegs' | 'eingebaut';
export const TEIL_STATUS: Record<TeilStatus, string> = {
  bestellen: 'Bestellen', bestellt: 'Bestellt', unterwegs: 'Unterwegs', vorhanden: 'Vorhanden', eingebaut: 'Eingebaut',
};
export interface Teil { id: string; projektId: string | null; name: string; menge: string; status: TeilStatus }

export type DruckStatus = 'geplant' | 'druckt' | 'fertig' | 'fehldruck';
export const DRUCK_STATUS: Record<DruckStatus, string> = {
  geplant: 'Geplant', druckt: 'Druckt', fertig: 'Fertig', fehldruck: 'Fehldruck',
};
export interface Druck { id: string; projektId: string | null; teil: string; material: string; minuten: number | null; status: DruckStatus }

export type TestErgebnis = 'offen' | 'bestanden' | 'durchgefallen';
export const TEST_ERGEBNIS: Record<TestErgebnis, string> = {
  offen: 'Noch nicht getestet', bestanden: 'Bestanden', durchgefallen: 'Durchgefallen',
};
export interface Test { id: string; projektId: string; test: string; ergebnis: TestErgebnis; datum: Iso | null; notiz: string }

export interface Zeit { id: string; datum: Iso; projektId: string | null; minuten: number }

export interface Tag {
  wasser?: number;
  schlafStunden?: number;
  schlafGuete?: number; // 1–5
  energieMorgen?: number; // 1–10
  energieAbend?: number;
  stimmung?: number;
  stress?: number;
  bewegung?: boolean;
  gewohnheiten?: string[];
  uebungen?: Record<string, number | null>; // gemachte Übungen, Wert = Gewicht in kg
  mittel?: string[];
  eiweiss?: number; // Gramm
  notiz?: string;
  rau?: boolean;
  verschoben?: number; // Aufgaben, die an diesem Tag geplant waren und weitergezogen sind
  hinweiseWeg?: string[];
}

export interface Gewohnheit { id: string; name: string; tage: number[]; seit: Iso } // tage: 1 = Mo … 7 = So
export interface Hinweis { id: string; text: string; uhrzeit: string }

export interface Woche { fokus?: string; nicht?: Notizpunkt[]; bewegt?: string; haengt?: string; schritt?: string }

export type TerminArt = 'termin' | 'frist' | 'geburtstag' | 'frei';
export const TERMIN_ART: Record<TerminArt, string> = { termin: 'Termin', frist: 'Frist', geburtstag: 'Geburtstag', frei: 'Frei' };
export interface Termin {
  id: string; titel: string; datum: Iso;
  bis: Iso | null; // letzter Tag bei mehrtägigen Terminen
  zeit: string; // "20:00", leer = ganztägig
  art: TerminArt; jaehrlich: boolean; notiz: string;
}
/** Muskelgruppen, wie sie am Körperbild angetippt werden. */
export const MUSKEL = {
  nacken: 'Nacken', schulter: 'Schultern', brust: 'Brust', ruecken: 'Oberer Rücken', bizeps: 'Bizeps', trizeps: 'Trizeps', unterarm: 'Unterarme', bauch: 'Bauch', seite: 'Seitlicher Bauch',
  kreuz: 'Unterer Rücken', po: 'Po', vorderseite: 'Oberschenkel vorn', rueckseite: 'Oberschenkel hinten', innen: 'Oberschenkel innen', waden: 'Waden',
} as const;
export type Muskel = keyof typeof MUSKEL;
export interface Uebung { id: string; name: string; umfang: string; muskeln?: Muskel[] } // umfang: "3 × 8 bis 12"
export interface Training { id: string; name: string; tage: number[]; uebungen: Uebung[] }
export type Wann = 'morgens' | 'mittags' | 'abends' | 'training';
export const WANN: Record<Wann, string> = { morgens: 'Morgens', mittags: 'Mittags', abends: 'Abends', training: 'Beim Training' };
export interface Mittel { id: string; name: string; menge: string; wann: Wann }
/** Zutaten stehen zeilenweise als Text ("400 g Reis"), daraus entsteht die Einkaufsliste. */
export interface Rezept { id: string; name: string; portionen: number; minuten: number | null; zutaten: string; schritte: string }
export const MAHLZEITEN = { frueh: 'Frühstück', mittag: 'Mittag', abend: 'Abend' } as const;
export type Mahlzeit = keyof typeof MAHLZEITEN;
export interface Kauf { id: string; text: string; da: boolean }
export interface Monatsplan { fokus?: string; projektId?: string | null }

export interface Meilenstein { id: string; text: string; fertig: boolean }
export interface Ziel {
  id: string; jahr: number; titel: string; warum: string; naechster: string;
  meilensteine: Meilenstein[]; status: 'offen' | 'laeuft' | 'geschafft' | 'losgelassen';
}
export const ZIEL_STATUS: Record<Ziel['status'], string> = {
  offen: 'Noch nicht gestartet', laeuft: 'Läuft', geschafft: 'Geschafft', losgelassen: 'Losgelassen',
};

export const KATEGORIEN = ['Robotik', 'Smart Home', '3D-Druck', 'Mechanik', 'Werkzeug', 'Software', 'Kunst', 'Geschäftsidee', 'Sonstiges'] as const;
export type IdeeStatus = 'neu' | 'pruefen' | 'geparkt' | 'verworfen';
export const IDEE_STATUS: Record<IdeeStatus, string> = { neu: 'Neu', pruefen: 'Prüfen', geparkt: 'Geparkt', verworfen: 'Verworfen' };
export interface Idee {
  id: string; titel: string; kategorie: string; notiz: string; naechster: string;
  nutzen: number | null; spass: number | null; aufwand: number | null;
  status: IdeeStatus; erstellt: Iso | null;
}

export interface Artikel {
  id: string; titel: string; quelle: string; url: string; kurz: string; datum: Iso | null;
  rubrik: string; aufhaenger?: string; deutsch?: boolean;
  original?: string; // Titel vor der automatischen Übersetzung
}
export type MixArt = 'reichweite' | 'einordnung' | 'selberbauen';
export const MIX: Record<MixArt, { name: string; ziel: number }> = {
  reichweite: { name: 'Reichweite', ziel: 5 },
  einordnung: { name: 'Ehrliche Einordnung', ziel: 1 },
  selberbauen: { name: 'Selberbauen', ziel: 1 },
};
export interface Gemerkt extends Artikel { mix: MixArt | null; fertig: boolean }

export interface Einstellungen {
  name: string;
  wasserZiel: number; // 0 = aus
  bewegungsZiel: string; // leer = aus
  privatWerte: boolean; // Stimmung/Stress anzeigen
  fokusProjekt: string | null;
  letzteSicherung: Iso | null;
  eiweissZiel: number; // Gramm am Tag, 0 = kein Ziel
  aussehen: 'glas' | 'blau' | 'nacht';
  wohnungUrl: string; // Adresse der Haussteuerung, leer = noch keine
}

export interface Zustand {
  version: 1;
  einstellungen: Einstellungen;
  aufgaben: Aufgabe[];
  projekte: Projekt[];
  teile: Teil[];
  drucke: Druck[];
  tests: Test[];
  zeiten: Zeit[];
  tage: Record<Iso, Tag>;
  wochen: Record<string, Woche>;
  gewohnheiten: Gewohnheit[];
  hinweise: Hinweis[];
  ziele: Ziel[];
  quartale: Record<string, { fokus?: string; rueckblick?: string }>; // Schlüssel "2027-Q1"
  termine: Termin[];
  monate: Record<string, Monatsplan>; // Schlüssel "2027-03"
  rhythmus: Record<string, string>; // Schlüssel 1 = Mo … 7 = So
  trainings: Training[];
  mittel: Mittel[]; // Vitamine und Nahrungsergänzung
  rezepte: Rezept[];
  essensplan: Record<string, string>; // "A1-abend" (Woche A, Montag) → Rezept-Id
  einkauf: Kauf[]; // selbst ergänzt
  eingekauft: Record<string, string[]>; // abgehakte Zutaten je Woche
  ideen: Idee[];
  gemerkt: Gemerkt[];
  ausgabe: { stand: Iso | null; artikel: Artikel[] } | null; // eingelesene deutsche Ausgabe
  klaenge: Klang[]; // eigene Klänge aus dem Synthesizer
}

export const leer = (): Zustand => ({
  version: 1,
  einstellungen: { name: '', wasserZiel: 8, bewegungsZiel: '', privatWerte: false, fokusProjekt: null, letzteSicherung: null, eiweissZiel: 0, aussehen: 'glas', wohnungUrl: '' },
  aufgaben: [], projekte: [], teile: [], drucke: [], tests: [], zeiten: [],
  tage: {}, wochen: {}, gewohnheiten: [], hinweise: [], ziele: [], quartale: {}, termine: [], monate: {}, rhythmus: {}, trainings: [], mittel: [], rezepte: [], essensplan: {}, einkauf: [], eingekauft: {}, ideen: [], gemerkt: [], ausgabe: null, klaenge: [],
});
