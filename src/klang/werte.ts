// Alle Regler, Klangfarben und mitgelieferten Klänge des Synthesizers.
// Gespeichert wird jeder Regler als Zahl von 0 bis 1, `zu` rechnet sie in die echte Größe um.

export const REGLER_IDS = [
  'misch', 'zerre', 'leiern', 'zeit', 'echo', 'hall', 'groesse', 'laut',
  'algo', 'hell', 'biss', 'schief', 'gAn', 'gAb', 'gAus', 'gleiten',
  'saege', 'puls', 'breite', 'tief', 'rausch', 'duenn', 'filter', 'reso', 'hub', 'vAn', 'vAb', 'vHalt', 'vAus', 'lfo', 'vib', 'wah',
  'tempo', 'swing', 'gate',
] as const;
export type RId = (typeof REGLER_IDS)[number];
export type Werte = Record<RId, number>;
export interface Schritt { an: boolean; ton: number } // ton: Halbtöne zum C, -12 bis 12
export const ARP = ['Aus', 'Hoch', 'Runter', 'Hin und her', 'Zufall'] as const;
export const AKKORDE: [string, number[]][] = [['Aus', [0]], ['Dur', [0, 4, 7]], ['Moll', [0, 3, 7]], ['Sept', [0, 3, 7, 10]], ['Quinte', [0, 7, 12]]];
export interface Klang {
  id: string; name: string; werte: Werte;
  stimme: number; // Klangfarbe von Glas, 0 bis 7
  chorus: 0 | 1 | 2; arp: number; akkord: number; schritte: Schritt[];
}

const exp = (min: number, max: number) => (x: number) => min * (max / min) ** x;
const linear = (min: number, max: number) => (x: number) => min + (max - min) * x;
const zahl = (n: number, stellen = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: stellen });
const proz = (x: number) => `${Math.round(x * 100)} %`;
const dauer = (s: number) => (s < 1 ? `${Math.round(s * 1000)} ms` : `${zahl(s, 1)} s`);
const hertz = (f: number) => (f < 1000 ? `${Math.round(f)} Hz` : `${zahl(f / 1000, 1)} kHz`);

/** Echo-Abstände in Schlägen: Das Echo bleibt dadurch immer im Takt. */
export const ABSTAENDE: [string, number][] = [['1/16', 0.25], ['1/8 Triole', 1 / 3], ['1/8', 0.5], ['1/8 punktiert', 0.75], ['1/4', 1], ['1/4 punktiert', 1.5], ['1/2', 2]];
export const stufe = (x: number, stufen: number) => Math.round(x * (stufen - 1));

interface Info { name: string; kurz: string; info: string; zu: (x: number) => number; text: (x: number) => string; stufen?: number }
const r = (name: string, kurz: string, info: string, zu: (x: number) => number = (x) => x, text: (w: number) => string = proz, stufen?: number): Info => ({ name, kurz, info, zu, text: (x) => text(zu(x)), stufen });
const zeit = (min: number, max: number) => exp(min, max);

export const REGLER: Record<RId, Info> = {
  misch: r('Mischung', 'Mischung', 'Links klingt Glas, rechts Samt.', (x) => x, (x) => `${Math.round((1 - x) * 100)} % Glas, ${Math.round(x * 100)} % Samt`),
  zerre: r('Zerre', 'Zerre', 'Macht den Klang dreckig und lauter.'),
  leiern: r('Leiern', 'Leiern', 'Eiert wie eine alte Kassette.'),
  zeit: r('Echo-Abstand', 'Abstand', 'So viel Zeit liegt zwischen den Echos.', (x) => stufe(x, ABSTAENDE.length), (n) => ABSTAENDE[n][0], ABSTAENDE.length),
  echo: r('Echo', 'Echo', 'Wie laut und wie oft es nachhallt.'),
  hall: r('Hall', 'Hall', 'Stellt den Klang in einen Raum.'),
  groesse: r('Raumgröße', 'Raum', 'Vom Badezimmer bis zur Kirche.', (x) => 0.4 + x * x * 5, dauer),
  laut: r('Lautstärke', 'Laut', 'Gesamtlautstärke.'),
  algo: r('Bauart', 'Bauart', 'Wie die vier Schwinger verschaltet sind.', (x) => stufe(x, 8), (n) => `${n + 1} von 8`, 8),
  hell: r('Helligkeit', 'Hell', 'Mehr Obertöne, mehr Glanz.'),
  biss: r('Biss', 'Biss', 'Macht den vierten Schwinger schärfer.'),
  schief: r('Schief', 'Schief', 'Verstimmt die Obertöne, klingt nach Metall.'),
  gAn: r('Glas: Anschlag', 'Anschlag', 'Wie langsam der Ton anschwillt.', zeit(0.002, 2), dauer),
  gAb: r('Glas: Abklang', 'Abklang', 'Wie lange der Ton nach dem Anschlag abfällt.', zeit(0.05, 8), dauer),
  gAus: r('Glas: Ausklang', 'Ausklang', 'Wie lange der Ton nach dem Loslassen bleibt.', zeit(0.03, 5), dauer),
  gleiten: r('Gleiten', 'Gleiten', 'Der Ton rutscht von Taste zu Taste.', (x) => (x < 0.01 ? 0 : exp(0.02, 1)(x)), (s) => (s ? dauer(s) : 'aus')),
  saege: r('Sägezahn', 'Säge', 'Der kräftige Grundklang von Samt.'),
  puls: r('Puls', 'Puls', 'Hohl und nasal, wie alte Videospiele.'),
  breite: r('Pulsbreite', 'Breite', 'Lässt den Puls wabern. Braucht etwas Puls.'),
  tief: r('Tiefe Oktave', 'Tief', 'Legt eine Oktave tiefer Bass darunter.'),
  rausch: r('Rauschen', 'Rausch', 'Wind, Regen und Luft.'),
  duenn: r('Hochpass', 'Dünn', 'Nimmt den Bass weg.', exp(20, 2000), hertz),
  filter: r('Filter', 'Filter', 'Unten dumpf, oben offen.', exp(60, 16000), hertz),
  reso: r('Resonanz', 'Reso', 'Betont die Stelle, an der das Filter schneidet.'),
  hub: r('Filterhub', 'Hub', 'Der Anschlag zieht das Filter auf.'),
  vAn: r('Samt: Anschlag', 'An', 'Wie langsam der Ton anschwillt.', zeit(0.002, 3), dauer),
  vAb: r('Samt: Abfall', 'Ab', 'Wie schnell er auf den Haltepegel fällt.', zeit(0.03, 5), dauer),
  vHalt: r('Samt: Halten', 'Halt', 'So laut bleibt der Ton, solange du drückst.'),
  vAus: r('Samt: Ausklang', 'Aus', 'Wie lange er nach dem Loslassen bleibt.', zeit(0.02, 5), dauer),
  lfo: r('Schwingtempo', 'LFO', 'Tempo für Vibrato, Wah und Pulsbreite.', exp(0.1, 14), (f) => `${zahl(f, 1)} Hz`),
  vib: r('Vibrato', 'Vib', 'Die Tonhöhe zittert.'),
  wah: r('Wah', 'Wah', 'Das Filter schwingt auf und zu.'),
  tempo: r('Tempo', 'Tempo', 'Schläge pro Minute.', (x) => Math.round(50 + x * 150), (n) => `${n} bpm`),
  swing: r('Swing', 'Swing', 'Jeder zweite Schritt kommt etwas später.'),
  gate: r('Notenlänge', 'Länge', 'Kurz und knackig oder lang gezogen.', linear(0.08, 1), proz),
};
export const tempoZu = (bpm: number) => (bpm - 50) / 150;

/** Die acht Klangfarben von Glas. Vier Schwinger: Verhältnis zur Tonhöhe, Stärke, Abklingfaktor, Haltepegel. */
export interface Stimme { name: string; r: number[]; m: number[]; z: number[]; halt: number; haltM: number; regler: Partial<Werte> }
const algo = (n: number) => (n - 1) / 7;
export const STIMMEN: Stimme[] = [
  { name: 'Stimmgabel', r: [1, 14, 1, 1], m: [1, 0.35, 0.8, 1.3], z: [1, 0.12, 1.2, 0.6], halt: 0, haltM: 0.1, regler: { algo: algo(5), hell: 0.45, biss: 0, schief: 0, gAn: 0, gAb: 0.72, gAus: 0.42 } },
  { name: 'Glocke', r: [1, 3.5, 2, 2.76], m: [1, 2.2, 0.5, 1.6], z: [1, 0.7, 0.6, 0.5], halt: 0, haltM: 0, regler: { algo: algo(5), hell: 0.5, biss: 0.05, schief: 0.1, gAn: 0, gAb: 0.85, gAus: 0.8 } },
  { name: 'Welle', r: [1, 2, 3, 0.5], m: [1, 0.35, 0.16, 0.5], z: [1, 1, 1, 1], halt: 0.85, haltM: 0.8, regler: { algo: algo(8), hell: 0.4, biss: 0.1, schief: 0, gAn: 0.66, gAb: 0.7, gAus: 0.72 } },
  { name: 'Klangstäbe', r: [1, 4, 10, 1], m: [1, 0.3, 0.12, 0.6], z: [1, 0.35, 0.15, 0.2], halt: 0, haltM: 0, regler: { algo: algo(7), hell: 0.45, biss: 0.1, schief: 0, gAn: 0, gAb: 0.5, gAus: 0.45 } },
  { name: 'Flöte', r: [1, 2, 1, 1], m: [1, 0.25, 0.3, 0.35], z: [1, 1, 0.5, 0.3], halt: 0.85, haltM: 0.6, regler: { algo: algo(3), hell: 0.35, biss: 0.35, schief: 0, gAn: 0.5, gAb: 0.5, gAus: 0.38 } },
  { name: 'Harfe', r: [1, 1, 3, 1], m: [1, 1.1, 0.5, 0.7], z: [1, 0.45, 0.25, 0.2], halt: 0, haltM: 0, regler: { algo: algo(1), hell: 0.45, biss: 0.1, schief: 0, gAn: 0, gAb: 0.66, gAus: 0.62 } },
  { name: 'Trompete', r: [1, 1, 1, 1], m: [1, 1.9, 0.7, 0.6], z: [1, 0.8, 0.7, 0.6], halt: 0.8, haltM: 0.7, regler: { algo: algo(1), hell: 0.5, biss: 0.5, schief: 0, gAn: 0.48, gAb: 0.5, gAus: 0.3 } },
  { name: 'Orgel', r: [1, 2, 3, 0.5], m: [1, 0.7, 0.5, 0.7], z: [1, 1, 1, 1], halt: 1, haltM: 1, regler: { algo: algo(8), hell: 0.5, biss: 0, schief: 0, gAn: 0.1, gAb: 0.5, gAus: 0.12 } },
];

// ---------- Mitgelieferte Klänge ----------
const GRUND: Werte = {
  misch: 0.5, zerre: 0, leiern: 0.08, zeit: 3 / 6, echo: 0.22, hall: 0.25, groesse: 0.5, laut: 0.7,
  algo: algo(5), hell: 0.45, biss: 0, schief: 0, gAn: 0, gAb: 0.7, gAus: 0.45, gleiten: 0,
  saege: 0.7, puls: 0, breite: 0, tief: 0.3, rausch: 0, duenn: 0, filter: 0.6, reso: 0.15, hub: 0.25, vAn: 0.05, vAb: 0.5, vHalt: 0.6, vAus: 0.4, lfo: 0.75, vib: 0, wah: 0,
  tempo: tempoZu(110), swing: 0, gate: 0.5,
};
/** "0 . 12 ." heißt: Ton, Pause, Ton eine Oktave höher, Pause. */
const folge = (s: string): Schritt[] => s.split(' ').map((t) => (t === '.' ? { an: false, ton: 0 } : { an: true, ton: Number(t) }));
const werk = (name: string, bpm: number, stimme: number, chorus: 0 | 1 | 2, w: Partial<Werte>, muster: string, arp = 0, akkord = 0): Klang =>
  ({ id: `werk-${name}`, name, stimme, chorus, arp, akkord, schritte: folge(muster), werte: { ...GRUND, ...STIMMEN[stimme].regler, tempo: tempoZu(bpm), ...w } });

export const WERKSKLAENGE: Klang[] = [
  werk('Rheinufer bei Nacht', 84, 0, 1, { misch: 0.35, hall: 0.45, groesse: 0.7, echo: 0.35, leiern: 0.2, filter: 0.5, vAn: 0.5, vAus: 0.65 }, '0 . 7 . 10 . 7 . 3 . 7 . 12 . 10 .'),
  werk('Sicherung raus', 124, 6, 0, { misch: 0.9, zerre: 0.55, saege: 0.9, puls: 0.4, tief: 0.6, filter: 0.42, reso: 0.5, hub: 0.5, vAb: 0.35, vHalt: 0.2, vAus: 0.2, echo: 0.15, hall: 0.1, gate: 0.4 }, '0 0 . 0 12 . 0 . 0 0 . 3 . 5 . 10'),
  werk('Glasfaser', 118, 5, 0, { misch: 0.1, echo: 0.45, hall: 0.35, hell: 0.55, groesse: 0.6 }, '0 7 12 7 3 7 12 7 -2 5 10 5 -4 3 8 3'),
  werk('Samtpfote', 92, 2, 2, { misch: 0.75, saege: 0.5, puls: 0.5, breite: 0.5, lfo: 0.35, filter: 0.48, vAn: 0.55, vAb: 0.6, vHalt: 0.8, vAus: 0.7, hall: 0.45, groesse: 0.7, gate: 0.95 }, '0 . . . . . . . -4 . . . -2 . . .', 0, 2),
  werk('Hutschiene', 128, 3, 0, { misch: 0.25, echo: 0.3, zeit: 1 / 6, hall: 0.18, gate: 0.25, tief: 0.6, filter: 0.4, vHalt: 0, vAb: 0.3 }, '0 . 12 0 . 7 . 12 0 . 12 10 . 7 . 3'),
  werk('Altbier-Orgel', 104, 7, 2, { misch: 0.15, leiern: 0.3, vib: 0.25, zerre: 0.2, hall: 0.25, echo: 0.05, swing: 0.45, gate: 0.6 }, '0 . 4 7 9 . 7 4 5 . 9 12 7 . 4 .', 0, 1),
  werk('Drehstrom', 132, 6, 0, { misch: 1, saege: 0.9, tief: 0.8, zerre: 0.3, filter: 0.3, reso: 0.62, hub: 0.6, vAb: 0.38, vHalt: 0, vAus: 0.15, gleiten: 0.3, gate: 0.55, hall: 0.08, echo: 0.18 }, '-12 . -12 0 . -12 . 3 -12 . -12 0 -2 . 3 .'),
  werk('Nieselregen', 76, 1, 1, { misch: 0.3, rausch: 0.35, saege: 0.1, tief: 0, filter: 0.55, vAn: 0.6, vAus: 0.8, echo: 0.5, hall: 0.6, groesse: 0.85, zeit: 5 / 6 }, '12 . . 7 . . 10 . . 3 . . 7 . . .'),
  werk('Kirmes', 138, 6, 1, { misch: 0.4, puls: 0.7, saege: 0.2, breite: 0.3, tief: 0.2, filter: 0.7, echo: 0.2, hall: 0.3, gate: 0.35 }, '0 . 7 . 4 . 7 . 5 . 9 . 7 . 11 12', 1, 1),
  werk('Phasenprüfer', 112, 4, 0, { misch: 0.2, puls: 0.6, breite: 0.2, saege: 0, tief: 0, hell: 0.5, wah: 0.4, lfo: 0.6, echo: 0.4, gleiten: 0.45, vib: 0.3, hall: 0.2 }, '0 . . 3 . . 7 . 6 . . 3 . . -2 .'),
  werk('Nachtschicht', 100, 0, 2, { misch: 0.6, saege: 0.6, puls: 0.3, tief: 0.5, filter: 0.38, reso: 0.3, hub: 0.35, wah: 0.2, lfo: 0.2, hall: 0.3, swing: 0.3, zerre: 0.15 }, '-12 . . 0 . . -2 . -12 . . 0 3 . -2 .', 0, 3),
  werk('Schlagbohrer', 145, 3, 0, { misch: 0.65, rausch: 0.4, zerre: 0.7, saege: 0.6, tief: 0.7, filter: 0.35, reso: 0.4, hub: 0.7, vAb: 0.2, vHalt: 0, vAus: 0.1, schief: 0.4, hall: 0.1, echo: 0.1, gate: 0.2 }, '-12 -12 -12 . -12 0 -12 . -12 -12 1 . -12 0 3 1'),
];

/** Macht aus beliebigen Daten einen gültigen Klang, damit eine kaputte Datei nichts zum Absturz bringt. */
export const saubererKlang = (roh: unknown): Klang => {
  const o = (typeof roh === 'object' && roh ? roh : {}) as Record<string, unknown>;
  const w = (typeof o.werte === 'object' && o.werte ? o.werte : {}) as Record<string, unknown>;
  const ganz = (x: unknown, max: number, min = 0) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : 0);
  const s = Array.isArray(o.schritte) ? o.schritte : [];
  return {
    id: typeof o.id === 'string' ? o.id : 'eigen', name: typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 40) : 'Ohne Namen',
    werte: Object.fromEntries(REGLER_IDS.map((k) => [k, typeof w[k] === 'number' && Number.isFinite(w[k]) ? Math.min(1, Math.max(0, w[k] as number)) : GRUND[k]])) as Werte,
    stimme: ganz(o.stimme, 7), chorus: ganz(o.chorus, 2) as 0 | 1 | 2, arp: ganz(o.arp, ARP.length - 1), akkord: ganz(o.akkord, AKKORDE.length - 1),
    schritte: Array.from({ length: 16 }, (_, i) => { const x = (s[i] ?? {}) as Partial<Schritt>; return { an: x.an === true, ton: ganz(x.ton, 12, -12) }; }),
  };
};

const NOTEN = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'];
/** Deutsche Notennamen, 60 ist das eingestrichene C. */
export const notenName = (midi: number) => `${NOTEN[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Reihenfolge der gehaltenen Töne beim Arpeggio. */
export const arpTon = (toene: number[], art: number, n: number, zufall = Math.random()): number => {
  const t = [...toene].sort((a, b) => a - b), l = t.length;
  if (art === 2) return t[l - 1 - (n % l)];
  if (art === 3 && l > 1) { const p = n % (2 * l - 2); return t[p < l ? p : 2 * l - 2 - p]; }
  if (art === 4) return t[Math.min(l - 1, Math.floor(zufall * l))];
  return t[n % l];
};
/** Beginn eines Schritts relativ zum Taktanfang. Swing schiebt jeden zweiten nach hinten. */
export const schrittDauer = (bpm: number) => 60 / bpm / 4;
export const swingVersatz = (schritt: number, swing: number, bpm: number) => (schritt % 2 ? swing * 0.5 * schrittDauer(bpm) : 0);
