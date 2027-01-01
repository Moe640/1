import { useEffect, useRef, type ReactNode } from 'react';
import type { Muster } from '../lib/uebungen';
import type { Muskel } from '../lib/typen';

// Kleine Gliederfigur, die eine Übung vormacht. Jede Bewegung besteht nur aus zwei Haltungen;
// Ellbogen und Knie werden dazu ausgerechnet, damit Arme und Beine immer gleich lang bleiben.
type P = [number, number];
interface Haltung { h: P; t: number; g: P; f: P; f2?: P } // Hüfte, Richtung des Rumpfs in Grad, Hand, Knöchel
interface Bild { a: Haltung; b: Haltung; ellbogen?: 1 | -1; knie?: 1 | -1; fussFrei?: boolean; zehFest?: boolean; fest?: ReactNode; an?: 'hantel' | 'scheibe' | 'griff'; seil?: P; dauer?: number }
interface Vorn { vorn: true; a: VornHaltung; b: VornHaltung; an?: 'hantel' | 'griff'; fest?: ReactNode }
interface VornHaltung { s: number; g: P; f: P } // Schulterhöhe, Hand und Fuß als Abstand von der Mitte

const RUMPF = 27, OBERARM = 13.5, UNTERARM = 13, SCHENKEL = 20, WADE = 20, BILDER = 9;
const grad = (a: number) => (a * Math.PI) / 180;
const weiter = (p: P, w: number, l: number): P => [p[0] + Math.cos(grad(w)) * l, p[1] + Math.sin(grad(w)) * l];
const mitte = (a: number, b: number, k: number) => a + (b - a) * k;
const punkt = (a: P, b: P, k: number): P => [mitte(a[0], b[0], k), mitte(a[1], b[1], k)];
/** Gelenk zwischen zwei Punkten bei festen Längen, dazu das erreichbare Ende. */
const gelenk = (von: P, bis: P, l1: number, l2: number, seite: 1 | -1): [P, P] => {
  const dx = bis[0] - von[0], dy = bis[1] - von[1], d = Math.max(Math.abs(l1 - l2) + 0.1, Math.min(l1 + l2 - 0.05, Math.hypot(dx, dy) || 0.1));
  const w = Math.atan2(dy, dx), k = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  return [[von[0] + Math.cos(w + seite * k) * l1, von[1] + Math.sin(w + seite * k) * l1], [von[0] + Math.cos(w) * d, von[1] + Math.sin(w) * d]];
};

const BODEN = <path className="bw-boden" d="M6 95.5h108" />;
const bank = <path className="bw-geraet" d="M20 68h54M30 68v26M64 68v26" />;
const sitz = <path className="bw-geraet" d="M36 76h26M40 74l-5-40M49 76v18" />;
const stange = <path className="bw-geraet" d="M30 5h52" />;
const STEHT: P = [52, 91];
const MUSTER: Record<Muster, Bild | Vorn> = {
  beuge: { a: { h: [52, 51.5], t: -90, g: [61, 36], f: STEHT }, b: { h: [39, 72], t: -56, g: [65, 53], f: STEHT }, an: 'hantel' },
  heben: { a: { h: [52, 51.5], t: -88, g: [57, 50], f: STEHT }, b: { h: [39, 55], t: -12, g: [63, 76], f: STEHT }, an: 'scheibe' },
  bank: { a: { h: [66, 62], t: 180, g: [47, 52], f: [84, 91] }, b: { h: [66, 62], t: 180, g: [41, 36], f: [84, 91] }, ellbogen: 1, an: 'scheibe', fest: bank },
  schraeg: { a: { h: [62, 72], t: 220, g: [54, 47], f: [84, 91] }, b: { h: [62, 72], t: 220, g: [49, 28], f: [84, 91] }, ellbogen: 1, an: 'hantel', fest: <path className="bw-geraet" d="M68 79h-8L32 55M58 79v15" /> },
  druecken: { a: { h: [48, 70], t: -96, g: [56, 50], f: [68, 91] }, b: { h: [48, 70], t: -96, g: [71, 47], f: [68, 91] }, an: 'griff', fest: sitz },
  ueberkopf: { a: { h: [48, 70], t: -92, g: [56, 38], f: [68, 91] }, b: { h: [48, 70], t: -92, g: [50, 16], f: [68, 91] }, ellbogen: 1, an: 'hantel', fest: sitz },
  latzug: { a: { h: [48, 70], t: -84, g: [57, 17], f: [68, 91] }, b: { h: [48, 70], t: -96, g: [58, 42], f: [68, 91] }, ellbogen: 1, an: 'griff', seil: [60, 0], fest: <path className="bw-geraet" d="M36 76h26M49 76v18" /> },
  rudern: { a: { h: [44, 70], t: -80, g: [74, 50], f: [78, 88] }, b: { h: [44, 70], t: -95, g: [52, 56], f: [78, 88] }, ellbogen: 1, an: 'griff', seil: [119, 52], fest: <path className="bw-geraet" d="M30 76h28M44 76v18M85 78v16" /> },
  vorgebeugt: { a: { h: [40, 54], t: -28, g: [65, 67], f: STEHT }, b: { h: [40, 54], t: -28, g: [57, 52], f: STEHT }, ellbogen: 1, an: 'scheibe' },
  gesichtszug: { a: { h: [48, 51.5], t: -90, g: [74, 24], f: [48, 91] }, b: { h: [48, 51.5], t: -94, g: [59, 17], f: [48, 91] }, ellbogen: 1, an: 'griff', seil: [119, 22] },
  curl: { a: { h: [52, 51.5], t: -90, g: [54, 50.5], f: STEHT }, b: { h: [52, 51.5], t: -90, g: [60, 28.5], f: STEHT }, ellbogen: 1, an: 'hantel' },
  trizeps: { a: { h: [50, 51.5], t: -84, g: [64, 32], f: [50, 91] }, b: { h: [50, 51.5], t: -84, g: [57, 50.5], f: [50, 91] }, ellbogen: 1, an: 'griff', seil: [68, 0] },
  beinpresse: { a: { h: [40, 76], t: 232, g: [42, 74], f: [62, 56] }, b: { h: [40, 76], t: 232, g: [42, 74], f: [73, 57] }, fussFrei: true, fest: <path className="bw-geraet" d="M46 84H36L16 52M40 84v10" /> },
  beinstrecker: { a: { h: [46, 68], t: -98, g: [50, 69], f: [63, 87] }, b: { h: [46, 68], t: -98, g: [50, 69], f: [85, 64] }, fussFrei: true, fest: <path className="bw-geraet" d="M34 74h28M38 72l-6-38M48 74v20" /> },
  beinbeuger: { a: { h: [46, 66], t: -98, g: [50, 67], f: [85, 66] }, b: { h: [46, 66], t: -98, g: [50, 67], f: [57, 85] }, fussFrei: true, fest: <path className="bw-geraet" d="M34 72h28M38 70l-6-38M46 72v22" /> },
  waden: { a: { h: [52, 51.5], t: -90, g: [54, 50], f: STEHT }, b: { h: [55, 45], t: -90, g: [57, 43.5], f: [55, 84.5] }, zehFest: true, an: 'hantel' },
  crunch: { a: { h: [66, 88], t: 180, g: [33, 82], f: [88, 91] }, b: { h: [66, 88], t: 207, g: [37, 68], f: [88, 91] }, ellbogen: -1 },
  stuetz: { a: { h: [66, 80], t: 187, g: [27, 90.5], f: [104, 89] }, b: { h: [66, 78.5], t: 185, g: [27, 90.5], f: [104, 89] }, ellbogen: -1, knie: -1 },
  haengen: { a: { h: [56, 58], t: -90, g: [56, 5.5], f: [48, 92] }, b: { h: [57, 58], t: -91, g: [56, 5.5], f: [51, 92] }, fest: stange, fussFrei: true },
  seitstuetz: { a: { h: [64, 87], t: 212, g: [29, 90.5], f: [103, 90] }, b: { h: [66, 78], t: 189, g: [29, 90.5], f: [103, 90] }, ellbogen: -1, knie: -1 },
  liegestuetz: { a: { h: [64, 75], t: 199, g: [37, 93], f: [100.5, 90] }, b: { h: [61.5, 85], t: 184, g: [37, 93], f: [100.5, 90] }, ellbogen: -1, knie: -1 },
  klimmzug: { a: { h: [54, 58.5], t: -90, g: [56, 5.5], f: [44, 90] }, b: { h: [51, 44], t: -94, g: [56, 5.5], f: [41, 76] }, ellbogen: 1, fest: stange, fussFrei: true },
  dips: { a: { h: [54, 50], t: -90, g: [57, 49], f: [42, 80] }, b: { h: [52, 62], t: -78, g: [57, 49], f: [36, 86] }, ellbogen: 1, fest: <path className="bw-geraet" d="M44 50.5h40M78 51v43" />, fussFrei: true },
  huefte: { a: { h: [56, 83], t: 217, g: [55, 76], f: [80, 91] }, b: { h: [61, 66], t: 181, g: [58, 61], f: [80, 91] }, an: 'scheibe', fest: <path className="bw-geraet" d="M14 74h22M18 74v20M32 74v20" /> },
  ruecken: { a: { h: [56, 58], t: 52, g: [67, 76], f: [28, 86] }, b: { h: [56, 58], t: -42, g: [73, 52], f: [28, 86] }, fest: <path className="bw-geraet" d="M60 65l-9 12v17M20 90l12 4" /> },
  beinheben: { a: { h: [56, 58], t: -90, g: [56, 5.5], f: [51, 93] }, b: { h: [55, 57], t: -93, g: [56, 5.5], f: [94, 50] }, fest: stange, fussFrei: true },
  ausfall: { a: { h: [52, 56], t: -90, g: [54, 54], f: [68, 91], f2: [34, 88] }, b: { h: [52, 71], t: -88, g: [54, 69], f: [68, 91], f2: [28, 88] }, an: 'hantel' },
  gehen: { a: { h: [56, 53], t: -88, g: [58, 52], f: [67, 91], f2: [43, 89] }, b: { h: [56, 53], t: -88, g: [58, 52], f: [45, 89], f2: [66, 91] }, an: 'hantel', dauer: 1.9 },
  seitheben: { vorn: true, a: { s: 29, g: [13, 55], f: [6, 91] }, b: { s: 29, g: [36, 28], f: [6, 91] }, an: 'hantel' },
  schultern: { vorn: true, a: { s: 30, g: [13, 56], f: [6, 91] }, b: { s: 25, g: [13, 51], f: [6, 91] }, an: 'hantel' },
  hochzug: { vorn: true, a: { s: 29, g: [5, 54], f: [6, 91] }, b: { s: 29, g: [6, 33], f: [6, 91] }, an: 'griff' },
  fliegend: { vorn: true, a: { s: 29, g: [34, 27], f: [6, 91] }, b: { s: 29, g: [3, 33], f: [6, 91] }, an: 'griff' },
  fliegendrueck: { vorn: true, a: { s: 29, g: [4, 35], f: [6, 91] }, b: { s: 29, g: [35, 28], f: [6, 91] }, an: 'griff' },
  abspreizen: { vorn: true, a: { s: 29, g: [12, 55], f: [4, 91] }, b: { s: 29, g: [12, 55], f: [22, 88] } },
  zusammen: { vorn: true, a: { s: 29, g: [12, 55], f: [22, 88] }, b: { s: 29, g: [12, 55], f: [4, 91] } },
};

type Teil = 'rumpf' | 'oberarm' | 'unterarm' | 'schenkel' | 'wade' | 'schulter' | 'huefte';
const TEIL: Record<Muskel, Teil> = { nacken: 'schulter', schulter: 'schulter', brust: 'rumpf', ruecken: 'rumpf', bauch: 'rumpf', seite: 'rumpf', kreuz: 'rumpf', bizeps: 'oberarm', trizeps: 'oberarm', unterarm: 'unterarm', po: 'huefte', vorderseite: 'schenkel', rueckseite: 'schenkel', innen: 'schenkel', waden: 'wade' };

/** Ein Strich durch mehrere Punkte, als Bildfolge hin und zurück. */
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const text = (l: P[]) => l.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
function Glied({ folge, art, dauer }: { folge: P[][]; art: string; dauer: number }) {
  const hin = folge.map(text);
  return <polyline className={`bw ${art}`} points={hin[ruhig() ? Math.floor(hin.length / 2) : 0]}>{!ruhig() && <animate attributeName="points" dur={`${dauer}s`} repeatCount="indefinite" values={[...hin, hin.at(-1), ...[...hin].reverse(), hin[0]].join(';')} />}</polyline>;
}

export function Bewegung({ muster, muskeln }: { muster: Muster; muskeln: Muskel[] }) {
  const ref = useRef<SVGSVGElement>(null);
  // Außerhalb des Bildschirms steht die Figur still, das spart Akku.
  useEffect(() => {
    const s = ref.current; if (!s) return;
    const w = new IntersectionObserver(([e]) => { if (e.isIntersecting) s.unpauseAnimations(); else s.pauseAnimations(); });
    w.observe(s); return () => w.disconnect();
  }, []);
  const m = MUSTER[muster], an = new Set(muskeln.map((x) => TEIL[x])), k = (t: Teil) => (an.has(t) ? 'aktiv' : '');
  // Weicher Anfang, weiches Ende
  const schritte = Array.from({ length: BILDER }, (_, i) => (1 - Math.cos((Math.PI * i) / (BILDER - 1))) / 2);
  let inhalt: ReactNode;
  if ('vorn' in m) {
    const seiten = ([1, -1] as const).map((s) => schritte.map((q) => {
      const sch: P = [60 + s * 9, mitte(m.a.s, m.b.s, q)], hue: P = [60 + s * 5, 54], g = punkt(m.a.g, m.b.g, q), f = punkt(m.a.f, m.b.f, q);
      const [e, hand] = gelenk(sch, [60 + s * g[0], g[1]], OBERARM, UNTERARM, s === 1 ? -1 : 1), [knie, fuss] = gelenk(hue, [60 + s * f[0], f[1]], SCHENKEL - 1, WADE - 1, s === 1 ? -1 : 1);
      return { sch, hue, e, hand, knie, fuss, zeh: [fuss[0] + s * 3, fuss[1] + 2.5] as P };
    }));
    const d = 2.8;
    inhalt = <>{BODEN}{seiten.map((l, i) => <g key={i}>
      <Glied art={`wade ${k('wade')}`} dauer={d} folge={l.map((x) => [x.knie, x.fuss, x.zeh])} /><Glied art={`schenkel ${k('schenkel')}`} dauer={d} folge={l.map((x) => [x.hue, x.knie])} /></g>)}
      <Glied art={`brustkorb ${k('rumpf')}`} dauer={d} folge={schritte.map((_, i) => [[56, 52], [64, 52], [seiten[0][i].sch[0] - 1, seiten[0][i].sch[1] + 2], [seiten[1][i].sch[0] + 1, seiten[1][i].sch[1] + 2], [56, 52]])} />
      <Glied art={`punkt ${k('huefte')}`} dauer={d} folge={schritte.map(() => [[56, 53], [64, 53]])} />
      <Glied art="kopf" dauer={d} folge={schritte.map(() => [[60, 15], [60, 15.1]])} />
      {seiten.map((l, i) => <g key={i}><Glied art={`unterarm ${k('unterarm')}`} dauer={d} folge={l.map((x) => [x.e, x.hand])} /><Glied art={`oberarm ${k('oberarm')}`} dauer={d} folge={l.map((x) => [x.sch, x.e])} /><Glied art={`punkt ${k('schulter')}`} dauer={d} folge={l.map((x) => [x.sch, [x.sch[0], x.sch[1] + 0.1]])} />
        {m.an && <Glied art={m.an} dauer={d} folge={l.map((x) => [[x.hand[0] - 4, x.hand[1]], [x.hand[0] + 4, x.hand[1]]])} />}</g>)}</>;
  } else {
    const d = m.dauer ?? 2.8, ell = m.ellbogen ?? 1, kn = m.knie ?? -1;
    const l = schritte.map((q) => {
      const h = punkt(m.a.h, m.b.h, q), t = mitte(m.a.t, m.b.t, q), sch = weiter(h, t, RUMPF), kopf = weiter(h, t, RUMPF + 10.5);
      const [e, hand] = gelenk(sch, punkt(m.a.g, m.b.g, q), OBERARM, UNTERARM, ell), [knie, fuss] = gelenk(h, punkt(m.a.f, m.b.f, q), SCHENKEL, WADE, kn);
      const wade = (Math.atan2(fuss[1] - knie[1], fuss[0] - knie[0]) * 180) / Math.PI;
      const zeh: P = m.zehFest ? [m.a.f[0] + 7, m.a.f[1] + 2.5] : m.knie === -1 && muster !== 'beuge' ? [fuss[0] + 1, fuss[1] + 4] : m.fussFrei ? weiter(fuss, wade - 80, 7) : [fuss[0] + 7, fuss[1] + 2];
      const hinten = m.a.f2 && m.b.f2 ? gelenk(h, punkt(m.a.f2, m.b.f2, q), SCHENKEL, WADE, kn) : null;
      return { h, sch, kopf, e, hand, knie, fuss, zeh, hinten };
    });
    inhalt = <>{BODEN}{m.fest}
      {l[0].hinten && <Glied art="schenkel fern" dauer={d} folge={l.map((x) => [x.h, x.hinten![0], x.hinten![1], [x.hinten![1][0] + 6, x.hinten![1][1] + 3]])} />}
      {m.seil && <Glied art="seil" dauer={d} folge={l.map((x) => [x.hand, m.seil!])} />}
      <Glied art={`wade ${k('wade')}`} dauer={d} folge={l.map((x) => [x.knie, x.fuss, x.zeh])} />
      <Glied art={`schenkel ${k('schenkel')}`} dauer={d} folge={l.map((x) => [x.h, x.knie])} />
      <Glied art={`rumpf ${k('rumpf')}`} dauer={d} folge={l.map((x) => [x.h, x.sch])} />
      <Glied art={`punkt ${k('huefte')}`} dauer={d} folge={l.map((x) => [x.h, [x.h[0], x.h[1] + 0.1]])} />
      <Glied art="kopf" dauer={d} folge={l.map((x) => [x.kopf, [x.kopf[0], x.kopf[1] + 0.1]])} />
      {muster === 'beinpresse' && <Glied art="platte" dauer={d} folge={l.map((x) => [[x.fuss[0] + 3, x.fuss[1] - 14], [x.fuss[0] + 9, x.fuss[1] + 12]])} />}
      <Glied art={`unterarm ${k('unterarm')}`} dauer={d} folge={l.map((x) => [x.e, x.hand])} />
      <Glied art={`oberarm ${k('oberarm')}`} dauer={d} folge={l.map((x) => [x.sch, x.e])} />
      <Glied art={`punkt ${k('schulter')}`} dauer={d} folge={l.map((x) => [x.sch, [x.sch[0], x.sch[1] + 0.1]])} />
      {m.an === 'scheibe' ? <><Glied art="scheibe" dauer={d} folge={l.map((x) => [x.hand, [x.hand[0], x.hand[1] + 0.1]])} /><Glied art="nabe" dauer={d} folge={l.map((x) => [x.hand, [x.hand[0], x.hand[1] + 0.1]])} /></>
        : m.an && <Glied art={m.an} dauer={d} folge={l.map((x) => [[x.hand[0] - 4, x.hand[1]], [x.hand[0] + 4, x.hand[1]]])} />}</>;
  }
  return <svg ref={ref} className="uebungsfigur" viewBox="0 0 120 100" aria-hidden="true">{inhalt}</svg>;
}
