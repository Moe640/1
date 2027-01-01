// Misst den Synthesizer, statt ihn nur anzusehen: Tonhöhe, Pegel, Ausklang, Wirkung jedes Reglers.
// Rechnet den Ton im Browser schneller als in Echtzeit aus. Aufruf: npm run test:klang (braucht Playwright)
import { createRequire } from 'node:module';
import { build } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const aus = await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: { motor: 'src/klang/motor.ts', werte: 'src/klang/werte.ts' }, formats: ['es'] } } });
const code = [aus].flat().flatMap((x) => x.output);
const browser = await chromium.launch();
const c = await browser.newContext();
await c.route('http://klang.test/**', (r) => { const n = new URL(r.request().url()).pathname.slice(1); const o = code.find((x) => x.fileName === n); return o ? r.fulfill({ contentType: 'text/javascript', body: o.code }) : r.fulfill({ contentType: 'text/html', body: '<title>Klang</title>' }); });
const datei = (n) => code.find((x) => x.isEntry && x.name === n).fileName;

const rechne = async (aufgabe) => {
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('Seitenfehler', e.message));
  await p.goto('http://klang.test/');
  const erg = await p.evaluate(async ({ m, w, aufgabe }) => {
    const { baueMotor } = await import(`/${m}`), W = await import(`/${w}`);
    const RATE = 44100;
    /** Spielt Töne [Note, Beginn, Länge] und liefert die Abtastwerte. */
    const spiele = async (klang, toene, sek, bewege) => {
      const ctx = new OfflineAudioContext(2, Math.ceil(RATE * sek), RATE), motor = baueMotor(ctx, klang); motor.ausgang.connect(ctx.destination);
      toene.forEach(([n, t, l], i) => { const x = motor.an(`t${i}`, n, t); x.aus(t + l); });
      if (bewege) ctx.suspend(bewege[0]).then(() => { motor.setze(bewege[1]); ctx.resume(); });
      const b = await ctx.startRendering(); return [b.getChannelData(0), b.getChannelData(1), motor];
    };
    const stueck = (d, a, e) => d.subarray(Math.floor(a * RATE), Math.floor(e * RATE));
    const rms = (d) => Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length), spitze = (d) => d.reduce((s, x) => Math.max(s, Math.abs(x)), 0);
    const amTon = (d, f) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / d.length); a += d[i] * h * Math.cos((2 * Math.PI * f * i) / RATE); b += d[i] * h * Math.sin((2 * Math.PI * f * i) / RATE); } return (4 * Math.hypot(a, b)) / d.length; };
    /** Klangfarbe grob: Energie in 24 Bändern, zum Vergleichen. */
    const bild = (d) => Array.from({ length: 24 }, (_, i) => amTon(d.subarray(0, 16384), 65.4 * 2 ** (i / 3)));
    const trocken = (x = {}) => ({ ...W.WERKSKLAENGE[0], chorus: 0, stimme: 2, ...x, werte: { ...W.WERKSKLAENGE[0].werte, echo: 0, hall: 0, leiern: 0, zerre: 0, vib: 0, wah: 0, gleiten: 0, laut: 0.7, ...x.werte } });
    const out = [];
    const pruefe = (name, ok, mehr = '') => out.push([!!ok, name, mehr]);

    if (aufgabe === 'ton') {
      for (const [name, misch, kl] of [['Glas', 0, { algo: 1, biss: 0, hell: 0, gAn: 0, gAb: 1, gAus: 0.2 }], ['Samt Säge', 1, { saege: 1, tief: 0, puls: 0, vAn: 0, vHalt: 1, filter: 1 }], ['Samt Puls', 1, { saege: 0, tief: 0, puls: 1, vAn: 0, vHalt: 1, filter: 1, breite: 0 }]])
        for (const n of [48, 69, 81]) {
          const [d] = await spiele(trocken({ werte: { misch, ...kl } }), [[n, 0.05, 1.2]], 1.3), s = stueck(d, 0.3, 1.2), f = W.hz(n);
          const ziel = amTon(s, f), daneben = Math.max(amTon(s, f * 2 ** (0.25 / 12)), amTon(s, f * 2 ** (-0.25 / 12)));
          pruefe(`${name}: ${W.notenName(n)} trifft ${Math.round(f)} Hz`, ziel > 0.02 && ziel > daneben * 2.5, `${ziel.toFixed(3)} gegen ${daneben.toFixed(3)}`);
        }
      const [o] = await spiele(trocken({ werte: { misch: 1, saege: 0, tief: 1, puls: 0, vAn: 0, vHalt: 1, filter: 1 } }), [[60, 0.05, 1]], 1); const s = stueck(o, 0.3, 0.95);
      pruefe('Tief liegt eine Oktave darunter', amTon(s, W.hz(48)) > 5 * amTon(s, W.hz(60)));
    }
    if (aufgabe === 'leben') {
      const [d, , m] = await spiele(trocken({ werte: { misch: 0.5, gAus: 0.2, vAus: 0.2 } }), [[60, 0.1, 0.4]], 3);
      pruefe('Vor dem Anschlag still', spitze(stueck(d, 0, 0.09)) < 1e-4); pruefe('Nach dem Ausklang still', spitze(stueck(d, 2, 3)) < 1e-4, spitze(stueck(d, 2, 3)).toExponential(1));
      const viele = Array.from({ length: 24 }, (_, i) => [48 + i, 0.05 + i * 0.01, 2]), [v, vr] = await spiele(trocken({ werte: { misch: 0.5, laut: 1, vHalt: 1, zerre: 1 } }), viele, 2.5);
      pruefe('24 Töne auf einmal übersteuern nicht', spitze(v) <= 1 && spitze(vr) <= 1 && rms(v) > 0.02, `Spitze ${spitze(v).toFixed(2)}`); pruefe('Keine ungültigen Werte', v.every(Number.isFinite));
      const echo = trocken({ werte: { misch: 1, echo: 0.8, zeit: 4 / 6, tempo: W.tempoZu(120), vAn: 0, vAb: 0.1, vHalt: 0, vAus: 0 } }), [e] = await spiele(echo, [[72, 0.1, 0.05]], 1.6);
      pruefe('Echo kommt genau im Takt (1/4 bei 120 bpm = 0,5 s)', rms(stueck(e, 0.61, 0.66)) > 5 * rms(stueck(e, 0.5, 0.59)) && rms(stueck(e, 1.11, 1.16)) > 3 * rms(stueck(e, 1, 1.09)));
      const g = trocken({ werte: { misch: 0, algo: 1, hell: 0, biss: 0, gleiten: 0.8, gAn: 0 } }), [x] = await spiele(g, [[48, 0, 0.4], [60, 0.5, 1.4]], 2);
      pruefe('Gleiten endet auf dem Zielton', amTon(stueck(x, 1.1, 1.8), W.hz(60)) > 5 * amTon(stueck(x, 1.1, 1.8), W.hz(59)));
      void m;
    }
    if (aufgabe.startsWith('regler')) {
      const teil = Number(aufgabe.slice(6));
      const grund = { misch: 0.5, hell: 0.5, puls: 0.5, saege: 0.5, tief: 0.3, filter: 0.5, hub: 0.3, reso: 0.2, lfo: 0.8, breite: 0.3, vib: 0.3, wah: 0.3, echo: 0.3, hall: 0.3, leiern: 0.3, zerre: 0.2, vHalt: 0.5, gleiten: 0.3, algo: 1 / 7, biss: 0.3, gAn: 0.2, gAb: 0.5, vAb: 0.5, rausch: 0.05 };
      const ids = W.REGLER_IDS.filter((i) => !['swing', 'gate'].includes(i)).filter((_, i) => i % 4 === teil), stimmen = { algo: 5, hell: 5, biss: 5, schief: 5 };
      for (const id of ids) {
        const mach = (x) => trocken({ stimme: stimmen[id] ?? 6, werte: { ...grund, [id]: x } }), toene = [[48, 0, 0.5], [55, 0.45, 0.35]];
        const [[a], [b]] = await Promise.all([spiele(mach(0.1), toene, 2), spiele(mach(0.9), toene, 2)]);
        const abst = [0.05, 0.5, 0.9, 1.4].reduce((s, t) => { const x = bild(stueck(a, t, t + 0.4)), y = bild(stueck(b, t, t + 0.4)); return s + Math.sqrt(x.reduce((q, v, i) => q + (v - y[i]) ** 2, 0)) / (Math.sqrt(x.reduce((q, v) => q + v * v, 0)) + Math.sqrt(y.reduce((q, v) => q + v * v, 0)) + 1e-4); }, 0) / 4;
        pruefe(`Regler „${W.REGLER[id].name}“ wirkt`, abst > 0.06 && b.every(Number.isFinite), abst.toFixed(2));
      }
      if (teil === 0) for (let s = 0; s < 8; s++) for (let t = s + 1; t < 8; t++) {
        const k = (n) => trocken({ stimme: n, werte: { misch: 0, ...W.STIMMEN[n].regler } });
        if (t !== s + 1) continue;
        const [[a], [b]] = await Promise.all([spiele(k(s), [[60, 0, 0.5]], 1), spiele(k(t), [[60, 0, 0.5]], 1)]), x = bild(stueck(a, 0.05, 0.45)), y = bild(stueck(b, 0.05, 0.45));
        pruefe(`${W.STIMMEN[s].name} klingt anders als ${W.STIMMEN[t].name}`, x.reduce((q, v, i) => q + Math.abs(v - y[i]), 0) > 0.15 * x.reduce((q, v) => q + v, 0));
      }
      if (teil === 1) { const [[a], [b]] = await Promise.all([0, 2].map((chorus) => spiele({ ...trocken({ werte: { misch: 1, vHalt: 1 } }), chorus }, [[60, 0, 1]], 1).then((x) => [x[0].map((v, i) => v - x[1][i])]))); pruefe('Chorus macht breit', rms(a) < 1e-4 && rms(b) > 0.01); }
      if (teil === 2) { const k1 = trocken({ werte: { misch: 1, filter: 0.2, saege: 1, vHalt: 1, vAn: 0 } }), k2 = trocken({ werte: { misch: 1, filter: 1, saege: 1, vHalt: 1, vAn: 0 } }); const [d] = await spiele(k1, [[48, 0, 2]], 2, [1, k2]); pruefe('Drehen wirkt auf einen Ton, der schon klingt', amTon(stueck(d, 1.3, 1.8), W.hz(48) * 8) > 5 * amTon(stueck(d, 0.4, 0.9), W.hz(48) * 8)); }
    }
    if (aufgabe.startsWith('werk')) {
      const n = Number(aufgabe.slice(4));
      for (const k of W.WERKSKLAENGE.filter((_, i) => i % 4 === n)) {
        const bpm = W.REGLER.tempo.zu(k.werte.tempo), sd = W.schrittDauer(bpm), toene = k.schritte.flatMap((s, i) => (s.an ? W.AKKORDE[k.akkord][1].map((x) => [48 + s.ton + x, 0.05 + i * sd + W.swingVersatz(i, k.werte.swing, bpm), sd * W.REGLER.gate.zu(k.werte.gate)]) : []));
        const [d, e] = await spiele(k, toene, 16 * sd + 0.3), pegel = (rms(d) + rms(e)) / 2, sp = Math.max(spitze(d), spitze(e));
        pruefe(`Klang „${k.name}“: Lautstärke passt`, pegel > 0.055 && pegel < 0.24 && sp <= 1, `Pegel ${pegel.toFixed(3)}, Spitze ${sp.toFixed(2)}`);
      }
    }
    return out;
  }, { m: datei('motor'), w: datei('werte'), aufgabe });
  await p.close(); return erg;
};

const alle = (await Promise.all(['ton', 'leben', 'regler0', 'regler1', 'regler2', 'regler3', 'werk0', 'werk1', 'werk2', 'werk3'].map(rechne))).flat();
await browser.close();
for (const [ok, n, m] of alle) if (!ok || process.argv.includes('-v')) console.log(`${ok ? 'OK    ' : 'FEHLER'} ${n}  ${m}`);
const schlecht = alle.filter(([ok]) => !ok).length;
console.log(`${alle.length - schlecht} von ${alle.length} Klangprüfungen bestanden`);
process.exit(schlecht ? 1 : 0);
