import { useSyncExternalStore } from 'react';
import { baueMotor, type Motor } from './motor';
import { AKKORDE, arpTon, REGLER, saubererKlang, schrittDauer, swingVersatz, WERKSKLAENGE, type Klang, type RId } from './werte';

// Verbindet Finger, Tastatur und Takt mit dem Klangkern. Hier liegt auch der Klang, an dem gerade gedreht wird.
const SCHLUESSEL = 'lifeos.synth';
const GRUNDTON = 48; // C3: Tonhöhe 0 im Sequencer und unterste Taste bei Oktave 0

interface Stand {
  klang: Klang; oktave: number; laeuft: boolean;
  schritt: number; // leuchtender Schritt, -1 = keiner
  leuchtet: number[]; // klingende Tasten
  zeigt: RId | null; // zuletzt angefasster Regler, steht im Display
  fehler: string | null;
}
const laden = (): Pick<Stand, 'klang' | 'oktave'> => {
  try {
    const x = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '');
    return { klang: saubererKlang(x.klang), oktave: Math.max(-2, Math.min(2, Math.round(Number(x.oktave)) || 0)) };
  } catch { return { klang: WERKSKLAENGE[0], oktave: 0 }; }
};
let stand: Stand = { ...laden(), laeuft: false, schritt: -1, leuchtet: [], zeigt: null, fehler: null };
const hoerer = new Set<() => void>();
const setze = (x: Partial<Stand>) => { stand = { ...stand, ...x }; hoerer.forEach((h) => h()); };
export const useSynth = () => useSyncExternalStore((h) => { hoerer.add(h); return () => { hoerer.delete(h); }; }, () => stand);

let speicherUhr: ReturnType<typeof setTimeout> | undefined;
const jetztMerken = () => { clearTimeout(speicherUhr); try { localStorage.setItem(SCHLUESSEL, JSON.stringify({ klang: stand.klang, oktave: stand.oktave })); } catch { /* dann nur bis zum Neuladen */ } };
const merken = () => { clearTimeout(speicherUhr); speicherUhr = setTimeout(jetztMerken, 250); };
if (typeof window !== 'undefined') window.addEventListener('pagehide', jetztMerken);

// ---------- Ton an ----------
let ctx: AudioContext | null = null, motor: Motor | null = null, mess: AnalyserNode | null = null;
/** Browser erlauben Ton erst nach einer Berührung. Deshalb entsteht alles beim ersten Tastendruck. */
const wecken = () => {
  if (!ctx) {
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      motor = baueMotor(ctx, stand.klang); mess = ctx.createAnalyser(); mess.fftSize = 2048;
      motor.ausgang.connect(mess).connect(ctx.destination);
    } catch { ctx = null; setze({ fehler: 'Dieser Browser gibt keinen Ton frei. Probier es in Chrome, Edge oder Firefox.' }); return false; }
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  return true;
};

// ---------- Takt ----------
// Ein Zeitgeber im Browser ist ungenau. Er plant deshalb nur voraus, die genaue Zeit kennt die Audio-Uhr.
let uhr: ReturnType<typeof setInterval> | undefined, n = 0, seqAb = 0, arpN = 0, naechste = 0;
interface Ereignis { zeit: number; schritt?: number; an?: number[]; aus?: number[] }
let ereignisse: Ereignis[] = [];
const gehalten = new Map<string, number>(); // Finger oder Taste -> Ton
const akkord = (ton: number) => AKKORDE[stand.klang.akkord][1].map((x) => ton + x);
const wert = (id: RId) => REGLER[id].zu(stand.klang.werte[id]);

const spiele = (name: string, toene: number[], zeit: number, laenge: number) => {
  toene.forEach((t, i) => motor!.an(`${name}-${i}`, t, zeit).aus(zeit + laenge));
  ereignisse.push({ zeit, an: toene }, { zeit: zeit + laenge * 0.9, aus: toene });
};
const takten = () => {
  if (!ctx || !motor) return;
  const arpt = stand.klang.arp > 0 && gehalten.size > 0;
  if (!stand.laeuft && !arpt) { clearInterval(uhr); uhr = undefined; return; }
  const bpm = wert('tempo'), dauer = schrittDauer(bpm), laenge = dauer * wert('gate');
  if (naechste < ctx.currentTime - 0.05) naechste = ctx.currentTime + 0.02; // nach einer Denkpause nicht alles nachholen
  // Im Hintergrund weckt der Browser nur einmal pro Sekunde, dann weiter vorausplanen.
  for (const bis = ctx.currentTime + (document.hidden ? 1.6 : 0.12); naechste < bis; naechste += dauer, n++) {
    const i = n - seqAb, zeit = naechste + swingVersatz(i, stand.klang.werte.swing, bpm);
    if (stand.laeuft) {
      const s = stand.klang.schritte[i % 16];
      ereignisse.push({ zeit, schritt: i % 16 });
      if (s.an) spiele(`seq-${n}`, akkord(GRUNDTON + s.ton), zeit, laenge);
    }
    if (arpt) spiele(`arp-${n}`, [arpTon([...gehalten.values()].flatMap(akkord), stand.klang.arp, arpN++)], zeit, laenge);
  }
};
const uhrAn = () => {
  if (uhr) return;
  n = seqAb = 0; naechste = ctx!.currentTime + 0.03; uhr = setInterval(takten, 25); takten();
};
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (uhr) takten(); });

/** Läuft bei jedem Bild mit und schaltet Lichter genau dann, wenn der Ton zu hören ist. */
export const gleicheLichterAb = () => {
  if (!ctx || !ereignisse.length) return;
  const jetzt = ctx.currentTime - (ctx.outputLatency || 0), faellig = ereignisse.filter((e) => e.zeit <= jetzt).sort((a, b) => a.zeit - b.zeit);
  if (!faellig.length) return;
  ereignisse = ereignisse.filter((e) => e.zeit > jetzt);
  let { schritt, leuchtet } = stand;
  for (const e of faellig) {
    if (e.schritt !== undefined && stand.laeuft) schritt = e.schritt;
    if (e.aus) leuchtet = leuchtet.filter((t) => !e.aus!.includes(t) || haendisch().includes(t));
    if (e.an) leuchtet = [...new Set([...leuchtet, ...e.an])];
  }
  setze({ schritt, leuchtet });
};
const haendisch = () => (stand.klang.arp ? [] : [...gehalten.values()].flatMap(akkord));

export const messwerte = (ziel: Float32Array<ArrayBuffer>) => { if (!mess || ctx?.state !== 'running') return false; mess.getFloatTimeDomainData(ziel); return true; };

export const synth = {
  taste: (finger: string, ton: number) => {
    if (!wecken() || gehalten.get(finger) === ton) return;
    if (gehalten.has(finger)) synth.los(finger);
    if (!gehalten.size) arpN = 0;
    gehalten.set(finger, ton);
    if (stand.klang.arp) uhrAn();
    else akkord(ton).forEach((t, i) => motor!.an(`hand-${finger}-${i}`, t, 0));
    setze({ leuchtet: [...new Set([...stand.leuchtet, ...haendisch()])] });
  },
  los: (finger: string) => {
    const ton = gehalten.get(finger);
    if (ton === undefined || !ctx || !motor) return;
    gehalten.delete(finger);
    // Am Handy darf der Ton erst beim Loslassen starten. Die allererste Taste klingt deshalb kurz nach.
    const schlief = ctx.state !== 'running'; wecken();
    for (let i = 0; i < 4; i++) motor.aus(`hand-${finger}-${i}`, ctx.currentTime + (schlief ? 0.3 : 0));
    const noch = haendisch(), weg = akkord(ton);
    setze({ leuchtet: stand.leuchtet.filter((t) => !weg.includes(t) || noch.includes(t)) });
  },
  alleLos: () => [...gehalten.keys()].forEach(synth.los),
  start: () => {
    if (!wecken()) return;
    setze({ laeuft: true, schritt: -1 }); seqAb = n; uhrAn();
  },
  /** Hält Takt und alle Töne an. */
  stopp: () => {
    clearInterval(uhr); uhr = undefined; ereignisse = []; gehalten.clear(); motor?.stille();
    setze({ laeuft: false, schritt: -1, leuchtet: [] });
  },
  /** Seite verlassen: still sein und den Akku schonen. */
  schlafen: () => { synth.stopp(); jetztMerken(); void ctx?.suspend().catch(() => {}); },
  aendere: (x: Partial<Klang>) => {
    if (x.arp !== undefined || x.akkord !== undefined) { synth.alleLos(); }
    setze({ klang: { ...stand.klang, ...x } }); motor?.setze(stand.klang); merken();
  },
  drehe: (id: RId, w: number) => { synth.aendere({ werte: { ...stand.klang.werte, [id]: Math.min(1, Math.max(0, w)) } }); setze({ zeigt: id }); },
  zeige: (id: RId | null) => setze({ zeigt: id }),
  /** Anderer Klang, gleiche Lautstärke: Niemand soll beim Durchblättern erschrecken. */
  waehle: (k: Klang) => { synth.aendere({ ...saubererKlang(k), werte: { ...k.werte, laut: stand.klang.werte.laut } }); setze({ zeigt: null }); },
  schritt: (i: number, x: { an?: boolean; ton?: number }) => {
    const schritte = stand.klang.schritte.map((s, j) => (i === j ? { ...s, ...x, ton: Math.max(-12, Math.min(12, x.ton ?? s.ton)) } : s));
    synth.aendere({ schritte });
    if (!stand.laeuft && schritte[i].an && wecken()) spiele('probe', akkord(GRUNDTON + schritte[i].ton), ctx!.currentTime + 0.01, 0.18);
  },
  oktave: (d: number) => { synth.alleLos(); setze({ oktave: Math.max(-2, Math.min(2, stand.oktave + d)) }); merken(); },
  grundton: GRUNDTON,
};
/** Gleicht dieser Klang dem gespeicherten? Die Lautstärke zählt nicht dazu. */
export const gleich = (a: Klang, b: Klang) => { const x = (k: Klang) => JSON.stringify({ ...saubererKlang(k), werte: { ...saubererKlang(k).werte, laut: 0 } }); return x(a) === x(b); };
