import { ABSTAENDE, hz, REGLER, STIMMEN, type Klang, type RId } from './werte';

// Der Klangkern aus Bausteinen, die jeder Browser mitbringt. Er kennt weder Tasten noch Takt
// und läuft deshalb im Test genauso (OfflineAudioContext) wie live.
//
//   Glas  (4 Schwinger, FM) ───────────► ┐
//                                         ├ Mischung ► Zerre ► Leiern ► Echo + Hall ► Lautstärke ► Begrenzer
//   Samt  (Säge, Puls, Tief, Rausch) ► Chorus ┘

export const STIMMENZAHL = 8;

/** Welche Schwinger (1–4) welche anderen verbiegen, und welche man hört. */
const BAUARTEN: { mod: [von: number, zu: number][]; hoerbar: number[] }[] = [
  { mod: [[3, 2], [2, 1], [1, 0]], hoerbar: [0] },
  { mod: [[3, 1], [2, 1], [1, 0]], hoerbar: [0] },
  { mod: [[3, 0], [2, 1], [1, 0]], hoerbar: [0] },
  { mod: [[3, 2], [2, 0], [1, 0]], hoerbar: [0] },
  { mod: [[3, 2], [1, 0]], hoerbar: [0, 2] },
  { mod: [[3, 0], [3, 1], [3, 2]], hoerbar: [0, 1, 2] },
  { mod: [[3, 2]], hoerbar: [0, 1, 2] },
  { mod: [], hoerbar: [0, 1, 2, 3] },
];

/** Besselfunktion J_n(x), numerisch aus ihrer Integraldarstellung. */
export const bessel = (n: number, x: number) => {
  const teile = 240; let s = 0;
  for (let i = 0; i < teile; i++) { const t = ((i + 0.5) / teile) * Math.PI; s += Math.cos(n * t - x * Math.sin(t)); }
  return s / teile;
};
/** Ein Schwinger, der sich selbst verbiegt: y = sin(t + b*y). Die Obertöne davon sind 2*J_n(n*b)/(n*b). */
const bissWelle = (ctx: BaseAudioContext, biss: number) => {
  const n = 32, re = new Float32Array(n), im = new Float32Array(n), b = biss * 0.98;
  for (let k = 1; k < n; k++) im[k] = b < 0.01 ? (k === 1 ? 1 : 0) : (2 * bessel(k, k * b)) / (k * b);
  return ctx.createPeriodicWave(re, im, { disableNormalization: true });
};

const kurve = (f: (x: number) => number) => Float32Array.from({ length: 2049 }, (_, i) => f(i / 1024 - 1));
const RUND = 0.7;
const weich = (x: number) => { const a = Math.abs(x); return a < RUND ? x : Math.sign(x) * (RUND + (1 - RUND) * Math.tanh((a - RUND) / (1 - RUND))); };

const hallRaum = (ctx: BaseAudioContext, sekunden: number) => {
  const laenge = Math.ceil(ctx.sampleRate * sekunden), vor = Math.floor(ctx.sampleRate * 0.012), b = ctx.createBuffer(2, laenge + vor, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let tp = 0;
    for (let i = 0; i < laenge; i++) {
      const t = i / laenge; // der Nachhall wird beim Ausklingen dumpfer
      tp += (Math.random() * 2 - 1 - tp) * (0.75 - 0.55 * t);
      d[i + vor] = tp * Math.exp(-6.9 * t);
    }
  }
  return b;
};

interface Ton { id: string; start: number; los: number; ende: number; aus: (t: number) => void; weg: (t: number) => void }

export function baueMotor(ctx: BaseAudioContext, anfang: Klang) {
  let k = anfang;
  const w = (id: RId) => REGLER[id].zu(k.werte[id]);
  const regel = (gain = 1) => { const g = ctx.createGain(); g.gain.value = gain; return g; };
  const fest = (wert = 0) => { const s = ctx.createConstantSource(); s.offset.value = wert; s.start(); return s; };
  const verz = (max: number, zeit: number) => { const d = ctx.createDelay(max); d.delayTime.value = zeit; return d; };
  const schwinger = (typ: OscillatorType, f: number) => { const o = ctx.createOscillator(); o.type = typ; o.frequency.value = f; o.start(); return o; };
  const reihe = (...n: AudioNode[]) => { n.reduce((a, b) => a.connect(b)); return n[n.length - 1]; };

  // ---------- Steuerleitungen: ein Regler bewegt alle klingenden Töne gleichzeitig ----------
  const st = { saege: fest(), puls: fest(), tief: fest(), rausch: fest(), duenn: fest(), filter: fest(), reso: fest(), hub: fest(), hell: fest(), breite: fest() };
  const lfo = schwinger('triangle', 5), vib = regel(0), wah = regel(0);
  lfo.connect(vib); lfo.connect(wah);
  const rauschen = ctx.createBufferSource();
  rauschen.buffer = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  rauschen.loop = true; rauschen.start();

  // ---------- Effektweg ----------
  const glasBus = regel(), samtBus = regel(), glasPegel = regel(0), samtPegel = regel(0), summe = regel();
  glasBus.connect(glasPegel).connect(summe);
  const chorusLfo = schwinger('triangle', 0.5), chorusNass = regel(0), samtTrocken = regel();
  samtBus.connect(samtTrocken).connect(samtPegel);
  for (const seite of [-1, 1]) {
    const d = verz(0.05, 0.0055), hub = regel(0.0021 * seite), pan = ctx.createStereoPanner();
    pan.pan.value = seite * 0.8; chorusLfo.connect(hub).connect(d.delayTime); reihe(samtBus, d, pan, chorusNass);
  }
  chorusNass.connect(samtPegel); samtPegel.connect(summe);

  const sauber = regel(), zerrRein = regel(), zerrForm = ctx.createWaveShaper(), zerrRaus = regel(0), zusammen = regel();
  zerrForm.curve = kurve((x) => Math.tanh(x * 3)); zerrForm.oversample = '2x';
  summe.connect(sauber).connect(zusammen); reihe(summe, zerrRein, zerrForm, zerrRaus, zusammen);

  const leier = verz(0.05, 0.012), leierHub = regel(0), flatterHub = regel(0);
  schwinger('sine', 0.7).connect(leierHub).connect(leier.delayTime); schwinger('sine', 5.3).connect(flatterHub).connect(leier.delayTime);
  zusammen.connect(leier);

  const echo = verz(3, 0.3), echoDumpf = ctx.createBiquadFilter(), echoZurueck = regel(0), echoNass = regel(0), laut = regel(0);
  echoDumpf.type = 'lowpass'; echoDumpf.frequency.value = 3800; echoDumpf.Q.value = -3;
  reihe(leier, echo, echoDumpf, echoZurueck, echo); echoDumpf.connect(echoNass);
  const hall = ctx.createConvolver(), hallNass = regel(0), nass = regel();
  leier.connect(nass); echoNass.connect(nass); reihe(nass, hall, hallNass, laut); nass.connect(laut);

  const begrenzer = ctx.createDynamicsCompressor(), rund = ctx.createWaveShaper(), ausgang = regel();
  begrenzer.threshold.value = -9; begrenzer.knee.value = 6; begrenzer.ratio.value = 12; begrenzer.attack.value = 0.003; begrenzer.release.value = 0.18;
  rund.curve = kurve(weich);
  reihe(laut, begrenzer, regel(0.8), rund, ausgang);

  // ---------- Regler übernehmen ----------
  let raum = -1, raumUhr: ReturnType<typeof setTimeout> | undefined, wellen = new Map<number, PeriodicWave>();
  const biss = () => { const n = Math.round(k.werte.biss * 40); if (!wellen.has(n)) wellen.set(n, bissWelle(ctx, n / 40)); return wellen.get(n)!; };
  const toene: Ton[] = [];
  const setze = (neu: Klang, sofort = false) => {
    k = neu;
    const nach = (p: AudioParam, wert: number, traege = 0.015) => { if (sofort) p.value = wert; else p.setTargetAtTime(wert, ctx.currentTime, traege); };
    const cent = (f: number) => 1200 * Math.log2(f / 20);
    nach(st.saege.offset, w('saege') * 0.34); nach(st.puls.offset, w('puls') * 0.3); nach(st.tief.offset, w('tief') * 0.3); nach(st.rausch.offset, w('rausch') * 0.28);
    nach(st.duenn.offset, cent(w('duenn'))); nach(st.filter.offset, cent(w('filter'))); nach(st.reso.offset, w('reso') * 20); nach(st.hub.offset, w('hub') * 6000);
    nach(st.hell.offset, k.werte.hell ** 1.6 * 3); nach(st.breite.offset, w('breite') * 0.44);
    nach(lfo.frequency, w('lfo')); nach(vib.gain, w('vib') ** 2 * 120); nach(wah.gain, w('wah') * 2600);
    nach(glasPegel.gain, Math.cos((w('misch') * Math.PI) / 2)); nach(samtPegel.gain, Math.sin((w('misch') * Math.PI) / 2));
    nach(chorusNass.gain, k.chorus ? 0.75 : 0); nach(samtTrocken.gain, k.chorus ? 0.75 : 1); nach(chorusLfo.frequency, k.chorus === 2 ? 0.9 : 0.5);
    const z = w('zerre'); nach(sauber.gain, 1 - Math.min(1, z * 1.6)); nach(zerrRein.gain, 0.6 + z * z * 9); nach(zerrRaus.gain, Math.min(1, z * 1.6) * (0.62 - z * 0.2));
    nach(leierHub.gain, w('leiern') ** 1.5 * 0.0042); nach(flatterHub.gain, w('leiern') ** 2 * 0.0003);
    nach(echo.delayTime, (ABSTAENDE[w('zeit')][1] * 60) / w('tempo'), 0.08); nach(echoZurueck.gain, w('echo') * 0.74); nach(echoNass.gain, w('echo') * 0.75);
    nach(hallNass.gain, w('hall') ** 1.3 * 1.5); nach(laut.gain, w('laut') ** 2 * 1.9);
    const g = Math.round(w('groesse') * 5) / 5;
    // Ein neuer Raum kostet Rechenzeit. Beim Drehen wird deshalb erst gebaut, wenn der Regler kurz ruht.
    clearTimeout(raumUhr);
    const baue = () => { raum = g; hall.buffer = hallRaum(ctx, g); };
    if (g !== raum) { if (sofort) baue(); else raumUhr = setTimeout(baue, 140); }
  };
  setze(k, true);

  // ---------- Ein Ton ----------
  let letzteNote = 0;
  const an = (id: string, midi: number, zeit: number) => {
    const t = Math.max(zeit, ctx.currentTime);
    for (const x of toene) if (x.id === id && x.los > t) x.aus(t);
    const klingen = toene.filter((x) => x.ende > t && x.start <= t + 1e-4);
    // Alle acht belegt: erst ausklingende, dann die ältesten Töne weichen.
    klingen.sort((a, b) => Number(a.los > t) - Number(b.los > t) || a.start - b.start).slice(0, Math.max(0, klingen.length - STIMMENZAHL + 1)).forEach((x) => x.weg(t));

    const f = hz(midi), von = w('gleiten') && letzteNote ? hz(letzteNote) : f, gleit = w('gleiten');
    letzteNote = midi;
    const alle: AudioNode[] = [], osz: OscillatorNode[] = [];
    // Gemeinsame Quellen leben weiter, wenn der Ton endet. Diese Verbindungen werden am Schluss einzeln gelöst.
    const fremd: [AudioNode, AudioNode | AudioParam][] = [];
    const leite = (q: AudioNode, z: AudioNode | AudioParam) => { if (z instanceof AudioParam) q.connect(z); else q.connect(z); fremd.push([q, z]); };
    const merke = <N extends AudioNode>(n: N) => { alle.push(n); return n; };
    const tonhoehe = (p: AudioParam, faktor: number, kehr = false) => {
      const ziel = kehr ? faktor / f : f * faktor, a = kehr ? faktor / von : von * faktor;
      p.setValueAtTime(a, t); if (von !== f) p.exponentialRampToValueAtTime(ziel, t + gleit);
    };
    const osc = (faktor: number, typ?: OscillatorType) => { const o = merke(ctx.createOscillator()); if (typ) o.type = typ; tonhoehe(o.frequency, faktor); o.start(t); osz.push(o); return o; };
    /** Hüllkurve: anschwellen, auf den Haltepegel fallen. Das Loslassen macht ein eigener Regler dahinter. */
    const huelle = (spitze: number, an_: number, ab: number, halt: number) => {
      const g = merke(regel(0)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(spitze, t + an_); g.gain.setTargetAtTime(spitze * halt, t + an_, ab / 4); return g;
    };
    const losG = merke(regel()), losS = merke(regel()), losF = merke(regel());

    // Glas
    const s = STIMMEN[k.stimme], bau = BAUARTEN[w('algo')], gAn = w('gAn'), gAb = w('gAb'), schief = w('schief') * 0.5;
    const ops = s.r.map((r, i) => { const o = osc(r * (1 + schief * [0, 0.29, 0.41, 0.53][i])); if (i === 3) o.setPeriodicWave(biss()); return o; });
    for (let i = 0; i < 4; i++) {
      const ziele = bau.mod.filter(([v]) => v === i);
      if (ziele.length) {
        const h = huelle(s.m[i] * 1.6 * f * s.r[i], gAn, gAb * s.z[i], s.haltM), g = merke(regel(0));
        leite(st.hell, g.gain); reihe(ops[i], h, g); ziele.forEach(([, zu]) => g.connect(ops[zu].frequency));
      }
      if (bau.hoerbar.includes(i)) {
        // Bei mehreren hörbaren Schwingern regelt „Hell“ die oberen mit, sonst hätte es dort keine Wirkung.
        const h = huelle((0.3 * Math.min(1, s.m[i])) / Math.sqrt(bau.hoerbar.length), gAn, gAb * (i ? s.z[i] : 1), s.halt);
        ops[i].connect(h);
        if (i && !ziele.length && bau.mod.length < 2) { const g = merke(regel(0.25)), h2 = merke(regel(0.9)); leite(st.hell, h2); h2.connect(g.gain); h.connect(g).connect(losG); } else h.connect(losG);
      }
    }
    losG.connect(glasBus);

    // Samt: der Puls entsteht aus zwei versetzten Sägezähnen, so bleibt er sauber
    const saege = osc(1, 'sawtooth'), tief = osc(0.5, 'square');
    leite(vib, saege.detune); leite(vib, tief.detune);
    const misch = merke(regel());
    const quelle = (n: AudioNode, c: ConstantSourceNode) => { const g = merke(regel(0)); leite(c, g.gain); leite(n, g); g.connect(misch); };
    quelle(saege, st.saege); quelle(tief, st.tief); quelle(rauschen, st.rausch);
    const versatz = merke(verz(0.1, 0)), umkehr = merke(regel(-1)), puls = merke(regel(0.7)), breite = merke(regel(0)), periode = merke(regel(1 / f));
    tonhoehe(versatz.delayTime, 0.5, true);
    leite(st.breite, breite.gain); leite(lfo, breite); reihe(breite, periode).connect(versatz.delayTime);
    reihe(saege, versatz, umkehr, puls); saege.connect(puls); quelle(puls, st.puls);

    const filter = (typ: BiquadFilterType, f0: number, q: number) => { const b = merke(ctx.createBiquadFilter()); b.type = typ; b.frequency.value = f0; b.Q.value = q; return b; };
    const folgt = 20 * 2 ** (((midi - 60) / 12) * 0.4); // hohe Töne öffnen das Filter etwas
    const hp = filter('highpass', 20, -3), tp1 = filter('lowpass', folgt, -4), tp2 = filter('lowpass', folgt, 0);
    leite(st.duenn, hp.detune); leite(st.reso, tp2.Q);
    const hubH = merke(regel(0)), eins = merke(ctx.createConstantSource()); eins.start(t);
    const fH = huelle(1, w('vAn'), w('vAb'), k.werte.vHalt); reihe(eins, fH, losF, hubH); leite(st.hub, hubH.gain);
    for (const b of [tp1, tp2]) { leite(st.filter, b.detune); leite(wah, b.detune); hubH.connect(b.detune); }
    reihe(misch, hp, tp1, tp2, huelle(0.8, w('vAn'), w('vAb'), k.werte.vHalt), losS, samtBus);

    const ton: Ton = {
      id, start: t, los: Infinity, ende: Infinity,
      aus: (tt) => {
        const q = Math.max(tt, t + 0.005), g = w('gAus'), v = w('vAus');
        losG.gain.setTargetAtTime(0, q, g / 5); losS.gain.setTargetAtTime(0, q, v / 5); losF.gain.setTargetAtTime(0, q, v / 5);
        ton.los = q; schluss(q + Math.max(g, v) * 1.5 + 0.05);
      },
      weg: (tt) => { for (const g of [losG, losS]) g.gain.setTargetAtTime(0, Math.max(tt, ctx.currentTime), 0.004); ton.los = Math.min(ton.los, tt); schluss(Math.max(tt, t) + 0.04); },
    };
    const schluss = (e: number) => { if (e >= ton.ende) return; ton.ende = e; osz.forEach((o) => o.stop(e)); eins.stop(e); };
    saege.onended = () => {
      for (const [q, z] of fremd) if (z instanceof AudioParam) q.disconnect(z); else q.disconnect(z);
      alle.forEach((n) => n.disconnect());
      const i = toene.indexOf(ton); if (i >= 0) toene.splice(i, 1);
    };
    toene.push(ton);
    return ton;
  };

  return {
    ausgang, setze, an,
    aus: (id: string, zeit: number) => toene.forEach((x) => { if (x.id === id && x.los > zeit) x.aus(zeit); }),
    /** Alles sofort leise, optional nur Töne mit passendem Namen. */
    stille: (passt: (id: string) => boolean = () => true) => [...toene].forEach((x) => { if (passt(x.id)) x.weg(ctx.currentTime); }),
    klingt: () => toene.length,
  };
}
export type Motor = ReturnType<typeof baueMotor>;
