import { memo, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Minus, Play, Plus, Square } from 'lucide-react';
import { gleich, gleicheLichterAb, messwerte, synth, useSynth } from '../klang/spieler';
import { AKKORDE, ARP, notenName, REGLER, STIMMEN, WERKSKLAENGE, type Klang, type RId, type Schritt } from '../klang/werte';
import { aendern, useZustand } from '../lib/speicher';
import { neueId } from '../lib/rechnen';
import { Feld, Karte, Loeschen, melde, Neu } from '../teile/ui';

const EFFEKTE: RId[] = ['zerre', 'leiern', 'zeit', 'echo', 'hall', 'groesse', 'laut'];
const GLAS: RId[] = ['algo', 'hell', 'biss', 'schief', 'gAn', 'gAb', 'gAus', 'gleiten'];
const SAMT: RId[][] = [['saege', 'puls', 'breite', 'tief', 'rausch'], ['duenn', 'filter', 'reso', 'hub'], ['vAn', 'vAb', 'vHalt', 'vAus'], ['lfo', 'vib', 'wah']];
// Nach Lage der Tasten, nicht nach Buchstabe: So passt es auf jeder Tastatur. Beschriftet ist es deutsch.
const TASTEN: [code: string, text: string][] = [['KeyA', 'A'], ['KeyW', 'W'], ['KeyS', 'S'], ['KeyE', 'E'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyT', 'T'], ['KeyG', 'G'], ['KeyY', 'Z'], ['KeyH', 'H'], ['KeyU', 'U'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyO', 'O'], ['KeyL', 'L'], ['KeyP', 'P'], ['Semicolon', 'Ö'], ['Quote', 'Ä']];
const SCHWARZ = [1, 3, 6, 8, 10];
const BLAETTER = ['Mischen', 'Glas', 'Samt', 'Takt'] as const;

/** Drehknopf und Schieber: ziehen, Pfeiltasten, Doppelklick holt den gespeicherten Wert zurück. */
const Dreh = memo(function Dreh({ id, wert, standard, art = 'rund', farbe = '' }: { id: RId; wert: number; standard: number; art?: 'rund' | 'schiene' | 'blende'; farbe?: string }) {
  const r = REGLER[id], zug = useRef<{ x: number; y: number; w: number } | null>(null), stufen = r.stufen ? r.stufen - 1 : 0;
  const rund = (w: number) => (stufen ? Math.round(Math.min(1, Math.max(0, w)) * stufen) / stufen : w);
  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId); synth.zeige(id);
    zug.current = { x: e.clientX, y: e.clientY, w: wert };
  };
  const ziehe = (e: PointerEvent<HTMLDivElement>) => {
    const z = zug.current; if (!z) return;
    const b = e.currentTarget.getBoundingClientRect(), dx = e.clientX - z.x, dy = z.y - e.clientY;
    const weg = art === 'blende' ? dx / (b.width - 56) : art === 'schiene' ? dy / (b.height - 50) : (dx + dy) / 170;
    synth.drehe(id, rund(z.w + weg * (e.shiftKey ? 0.2 : 1)));
  };
  const taste = (e: KeyboardEvent) => {
    const s = stufen ? 1 / stufen : e.shiftKey ? 0.01 : 0.04;
    const neu = ({ ArrowUp: wert + s, ArrowRight: wert + s, ArrowDown: wert - s, ArrowLeft: wert - s, PageUp: wert + 0.2, PageDown: wert - 0.2, Home: 0, End: 1 } as Record<string, number>)[e.key];
    if (neu !== undefined) { e.preventDefault(); synth.drehe(id, rund(neu)); }
  };
  const ende = () => { zug.current = null; };
  return (
    <div className={`dreh ${art} ${farbe}`} role="slider" tabIndex={0} aria-label={r.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(wert * 100)} aria-valuetext={r.text(wert)}
      aria-orientation={art === 'blende' ? 'horizontal' : 'vertical'} title={`${r.name}: ${r.info}`} data-regler={id} style={{ '--w': wert } as CSSProperties}
      onPointerDown={start} onPointerMove={ziehe} onPointerUp={ende} onPointerCancel={ende} onDoubleClick={() => synth.drehe(id, standard)} onKeyDown={taste} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) synth.zeige(id); }}>
      {art === 'rund' && <svg viewBox="0 0 56 56" aria-hidden="true"><path d="M13.5 42.5a20.5 20.5 0 1 1 29 0" className="bahn" /><path d="M13.5 42.5a20.5 20.5 0 1 1 29 0" className="wert" pathLength={100} strokeDasharray={`${wert * 100} 200`} /><g style={{ transform: `rotate(${wert * 270 - 135}deg)` }}><circle cx="28" cy="28" r="16" className="kappe" /><path d="M28 14v9" className="strich" /></g></svg>}
      {art === 'schiene' && <span className="bahn" aria-hidden="true"><i /></span>}
      {art === 'blende' && <i aria-hidden="true" />}
      {art !== 'blende' && <span aria-hidden="true">{r.kurz}</span>}
    </div>
  );
});

/** Zeichnung der acht Klangfarben, damit man sie auch ohne Lesen wiederfindet. */
const ZEICHEN = ['M8 3v7a4 4 0 0 0 8 0V3M12 14v7', 'M6 17c2-2 2-4 2-7a4 4 0 0 1 8 0c0 3 0 5 2 7zM11 20h2', 'M2 12c3-8 6-8 10 0s7 8 10 0', 'M5 4v16M10 6v12M15 8v8M20 10v4', 'M3 12h18M8 12v-3M12 12v-3M16 12v-3M3 9v6', 'M5 20V4c5 0 6 5 14 6L5 20M9 6v11M13 8v6', 'M2 12h12l7-5v10l-7-5M6 12V9M10 12V9', 'M4 20v-8M8 20V7M12 20V3M16 20V7M20 20v-8'];

/** Schritt: antippen schaltet an und aus, nach oben oder unten ziehen ändert den Ton. */
const Kachel = memo(function Kachel({ i, s, jetzt }: { i: number; s: Schritt; jetzt: boolean }) {
  const zug = useRef<{ y: number; ton: number; bewegt: boolean } | null>(null);
  const name = notenName(synth.grundton + s.ton);
  return (
    <button type="button" className={`kachel ${s.an ? 'an' : ''} ${jetzt ? 'jetzt' : ''}`} aria-pressed={s.an} aria-label={`Schritt ${i + 1}, Ton ${name}`} style={{ '--h': (s.ton + 12) / 24 } as CSSProperties}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); zug.current = { y: e.clientY, ton: s.ton, bewegt: false }; }}
      onPointerMove={(e) => { const z = zug.current; if (!z) return; const ton = Math.max(-12, Math.min(12, z.ton + Math.round((z.y - e.clientY) / 6))); if (Math.abs(z.y - e.clientY) > 5) z.bewegt = true; if (z.bewegt && (ton !== s.ton || !s.an)) synth.schritt(i, { an: true, ton }); }}
      onPointerCancel={() => { zug.current = null; }}
      onClick={() => { const gezogen = zug.current?.bewegt; zug.current = null; if (!gezogen) synth.schritt(i, { an: !s.an }); }}
      onKeyDown={(e) => { const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (d) { e.preventDefault(); synth.schritt(i, { an: true, ton: s.ton + d }); } }}>
      <i aria-hidden="true" /><span aria-hidden="true">{s.an ? name : ''}</span>
    </button>
  );
});

function Display({ klang, nummer, blaettern, laeuft, schritt, zeigt }: { klang: Klang; nummer: string; blaettern: (d: number) => void; laeuft: boolean; schritt: number; zeigt: RId | null }) {
  const leinwand = useRef<HTMLCanvasElement>(null), mund = useRef<SVGGElement>(null);
  const mix = klang.werte.misch, farbe = useRef(mix); farbe.current = mix;
  useEffect(() => {
    const c = leinwand.current!, g = c.getContext('2d')!, d = new Float32Array(2048), ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let bild = 0, zuletzt = -1e9;
    const male = (t: number) => {
      bild = requestAnimationFrame(male);
      gleicheLichterAb();
      if (t - zuletzt < (ruhig ? 300 : 30)) return; zuletzt = t;
      const b = c.clientWidth, h = c.clientHeight, dicht = Math.min(2, devicePixelRatio || 1);
      if (!b) return;
      if (c.width !== Math.round(b * dicht)) { c.width = Math.round(b * dicht); c.height = Math.round(h * dicht); }
      g.setTransform(dicht, 0, 0, dicht, 0, 0); g.clearRect(0, 0, b, h);
      const ton = messwerte(d);
      // Beim Nulldurchgang anfangen, sonst zappelt die Welle
      let ab = 0; if (ton) while (ab < 1000 && !(d[ab] <= 0 && d[ab + 1] > 0)) ab++;
      const m = farbe.current; g.strokeStyle = `rgb(${95 + (246 - 95) * m} ${180 + (150 - 180) * m} ${204 + (80 - 204) * m})`; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath();
      let spitze = 0;
      for (let x = 0; x <= b; x += 2) { const v = ton ? d[ab + Math.floor((x / b) * 1000)] : 0; spitze = Math.max(spitze, Math.abs(v)); g.lineTo(x, h / 2 - Math.max(-1, Math.min(1, v * 1.7)) * (h / 2 - 3)); }
      g.stroke();
      c.dataset.pegel = spitze.toFixed(3);
      mund.current?.childNodes.forEach((n, i) => { (n as SVGElement).style.transform = `scaleY(${ruhig ? 0.3 : 0.16 + Math.min(1, spitze * [1.1, 1.9, 2.4, 1.9, 1.1][i])})`; });
    };
    bild = requestAnimationFrame(male);
    return () => cancelAnimationFrame(bild);
  }, []);
  const r = zeigt && REGLER[zeigt];
  return (
    <div className="display" style={{ '--mix': mix } as CSSProperties}>
      <svg className={`robo ${laeuft && schritt % 4 === 0 ? 'nickt' : ''}`} viewBox="0 0 120 128" aria-hidden="true">
        <path d="M60 24V10" className="draht" /><circle cx="60" cy="8" r="5" className={laeuft && schritt % 4 === 0 ? 'lampe an' : 'lampe'} />
        <path d="M17 66C17 12 103 12 103 66" className="buegel" />
        <rect x="24" y="28" width="72" height="68" rx="16" className="kopf" /><rect x="33" y="40" width="54" height="26" rx="9" className="visier" />
        <g className="augen"><rect x="42" y="46" width="11" height="14" rx="3" /><rect x="67" y="46" width="11" height="14" rx="3" /></g>
        <g ref={mund} className="mund">{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={41 + i * 8} y="71" width="6" height="18" rx="1.5" />)}</g>
        <rect x="8" y="50" width="18" height="32" rx="8" className="muschel" /><rect x="94" y="50" width="18" height="32" rx="8" className="muschel" />
        <path d="M44 96h32l5 13H39zM26 128c0-12 9-19 20-19h28c11 0 20 7 20 19" className="kopf" /><circle cx="50" cy="119" r="2.5" className="niete" /><circle cx="70" cy="119" r="2.5" className="niete" />
      </svg>
      <div className="schirm">
        <div className="klangname"><b>{nummer}</b><strong aria-live="polite">{klang.name}</strong>
          <button className="symbol" onClick={() => blaettern(-1)} aria-label="Vorheriger Klang"><ChevronLeft size={22} /></button><button className="symbol" onClick={() => blaettern(1)} aria-label="Nächster Klang"><ChevronRight size={22} /></button></div>
        <canvas ref={leinwand} aria-hidden="true" />
        <div className="punkte" aria-hidden="true">{klang.schritte.map((s, i) => <i key={i} className={`${s.an ? 'an' : ''} ${i === schritt ? 'jetzt' : ''}`} />)}<span>{REGLER.tempo.text(klang.werte.tempo)}</span></div>
        <p className="ablesung">{r ? <><b>{r.name}</b> <em>{r.text(klang.werte[zeigt])}</em><span>{r.info}</span></> : <span>{laeuft ? 'Läuft. Jetzt dreh an irgendwas.' : 'Drück Start oder spiel auf den Tasten.'}</span>}</p>
      </div>
    </div>
  );
}

function Klaviatur({ leuchtet, unterste, kinder }: { leuchtet: number[]; unterste: number; kinder: ReactNode }) {
  const finger = useRef(new Set<number>());
  const ton = (x: number, y: number) => { const t = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-ton]')?.dataset.ton; return t === undefined ? null : Number(t); };
  const los = (e: PointerEvent) => { finger.current.delete(e.pointerId); synth.los(`finger${e.pointerId}`); };
  let weiss = -1;
  return (
    <div className="klaviatur-zeile">{kinder}
      <div className="klaviatur" role="group" aria-label="Klaviatur. Am Computer spielst du mit A bis Ä und den Tasten darüber." onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => { const t = ton(e.clientX, e.clientY); if (e.button || t === null) return; e.currentTarget.setPointerCapture(e.pointerId); finger.current.add(e.pointerId); synth.taste(`finger${e.pointerId}`, t); }}
        onPointerMove={(e) => { if (!finger.current.has(e.pointerId)) return; const t = ton(e.clientX, e.clientY); if (t !== null) synth.taste(`finger${e.pointerId}`, t); }}
        onPointerUp={los} onPointerCancel={los}>
        {Array.from({ length: 29 }, (_, i) => {
          const s = SCHWARZ.includes(i % 12); if (!s) weiss++;
          const t = unterste + i;
          return <button key={i} type="button" tabIndex={-1} data-ton={t} data-weiss={weiss} className={`${s ? 'schwarz' : 'weiss'} ${leuchtet.includes(t) ? 'an' : ''}`} style={{ '--p': weiss } as CSSProperties} aria-label={notenName(t)}
            onClick={(e) => { if (e.detail === 0) { synth.taste('hilfe', t); setTimeout(() => synth.los('hilfe'), 350); } }}>
            <span aria-hidden="true">{TASTEN[i]?.[1]}</span>{i % 12 === 0 && <small aria-hidden="true">{notenName(t)}</small>}</button>;
        })}
      </div>
    </div>
  );
}

export function Synth() {
  const { klang, oktave, laeuft, schritt, leuchtet, zeigt, fehler } = useSynth();
  const { klaenge: eigene } = useZustand();
  const [blatt, setBlatt] = useState<(typeof BLAETTER)[number]>('Mischen');
  const alle = [...WERKSKLAENGE, ...eigene], platz = alle.findIndex((k) => k.id === klang.id), original = alle[platz];
  const eigener = eigene.some((k) => k.id === klang.id), veraendert = !original || !gleich(klang, original);
  const unterste = synth.grundton + oktave * 12;

  // Auf dieser Seite sind Buchstaben Klaviertasten. Die Kurztasten F und T ruhen deshalb hier, N und / gehen weiter.
  useEffect(() => {
    const frei = (e: globalThis.KeyboardEvent) => !(e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]'));
    const runter = (e: globalThis.KeyboardEvent) => {
      if (!frei(e)) return;
      const i = TASTEN.findIndex(([c]) => c === e.code);
      if (i >= 0) { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) synth.taste(e.code, unterste + i); }
      else if (e.code === 'KeyZ' || e.code === 'KeyX') { e.stopImmediatePropagation(); if (!e.repeat) synth.oktave(e.code === 'KeyZ' ? -1 : 1); }
      else if (e.code === 'Space' && !(e.target as HTMLElement).closest('button, a, summary')) { e.preventDefault(); if (!e.repeat) (laeuft ? synth.stopp : synth.start)(); }
    };
    const hoch = (e: globalThis.KeyboardEvent) => synth.los(e.code);
    window.addEventListener('keydown', runter, true); window.addEventListener('keyup', hoch, true); window.addEventListener('blur', synth.alleLos);
    return () => { window.removeEventListener('keydown', runter, true); window.removeEventListener('keyup', hoch, true); window.removeEventListener('blur', synth.alleLos); };
  }, [unterste, laeuft]);
  useEffect(() => synth.schlafen, []); // beim Verlassen der Seite ist Ruhe

  const knopf = (id: RId, farbe = '') => <Dreh key={id} id={id} wert={klang.werte[id]} standard={original?.werte[id] ?? 0.5} farbe={farbe} />;
  const teil = (name: (typeof BLAETTER)[number]) => `feldteil ${blatt === name ? 'vorn' : ''}`;
  const speichere = (name: string) => {
    const k = { ...klang, id: neueId(), name: name.slice(0, 40) };
    aendern((z) => { z.klaenge.push(k); }); synth.waehle(k); melde(`„${k.name}“ gespeichert`);
  };
  const reihe = (k: Klang) => <button key={k.id} className={k.id === klang.id ? 'an' : ''} aria-pressed={k.id === klang.id} onClick={() => synth.waehle(k)}>{k.name}</button>;

  return (
    <div className="seite synth-seite">
      <header className="seiten-kopf"><h1>Synth</h1></header>
      {fehler && <div className="warnung breit" role="alert"><p>{fehler}</p></div>}
      <section className="geraet breit" aria-label="Synthesizer">
        <Display klang={klang} nummer={platz < 0 ? '--' : String(platz + 1).padStart(2, '0')} blaettern={(d) => synth.waehle(alle[(Math.max(0, platz) + d + alle.length) % alle.length])} laeuft={laeuft} schritt={schritt} zeigt={zeigt} />
        <div className="blaetter" role="group" aria-label="Bedienfeld wählen">{BLAETTER.map((b) => <button key={b} aria-pressed={blatt === b} className={blatt === b ? 'an' : ''} onClick={() => setBlatt(b)}>{b}</button>)}</div>

        <div className={`${teil('Mischen')} mischen`}>
          <p className="schild" aria-hidden="true">Brummkiste</p>
          <div className="blende-kopf" aria-hidden="true"><span>Glas</span><span>Samt</span></div>
          <Dreh id="misch" wert={klang.werte.misch} standard={original?.werte.misch ?? 0.5} art="blende" />
          <div className="knoepfe sieben">{EFFEKTE.map((id) => knopf(id, id === 'laut' ? 'dunkel' : id === 'hall' || id === 'groesse' ? 'blau' : id === 'zeit' || id === 'echo' ? 'warm' : ''))}</div>
        </div>

        <div className={`${teil('Glas')} glas`}>
          <h2>Glas</h2>
          <div className="stimmen" role="radiogroup" aria-label="Klangfarbe von Glas">{STIMMEN.map((s, i) => (
            <button key={s.name} role="radio" aria-checked={klang.stimme === i} className={klang.stimme === i ? 'an' : ''} onClick={() => synth.aendere({ stimme: i, werte: { ...klang.werte, ...s.regler } })}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ZEICHEN[i]} /></svg>{s.name}</button>))}</div>
          <div className="knoepfe vier">{GLAS.map((id, i) => knopf(id, i < 4 ? '' : i < 7 ? 'blau' : 'dunkel'))}</div>
        </div>

        <div className={`${teil('Samt')} samt`}>
          <div className="samt-kopf"><h2>Samt</h2><div className="chorus" role="radiogroup" aria-label="Chorus"><span aria-hidden="true">Chorus</span>{(['Aus', 'I', 'II'] as const).map((t, i) => <button key={t} role="radio" aria-checked={klang.chorus === i} aria-label={i ? `Chorus ${i}` : 'Chorus aus'} className={klang.chorus === i ? 'an' : ''} onClick={() => synth.aendere({ chorus: i as 0 | 1 | 2 })}>{t}</button>)}</div></div>
          <div className="schienen">{SAMT.map((gruppe, g) => <div key={g} style={{ '--n': gruppe.length } as CSSProperties}>{gruppe.map((id) => <Dreh key={id} id={id} wert={klang.werte[id]} standard={original?.werte[id] ?? 0.5} art="schiene" farbe={['', 'warm', '', 'blau'][g]} />)}</div>)}</div>
        </div>

        <div className={`${teil('Takt')} takt`}>
          <div className="knoepfe drei">{knopf('tempo')}{knopf('swing')}{knopf('gate')}</div>
          <div className="wechsler">
            <button onClick={() => synth.aendere({ arp: (klang.arp + 1) % ARP.length })}><span>Arpeggio</span><b>{ARP[klang.arp]}</b></button>
            <button onClick={() => synth.aendere({ akkord: (klang.akkord + 1) % AKKORDE.length })}><span>Akkord</span><b>{AKKORDE[klang.akkord][0]}</b></button>
          </div>
          <div className="kacheln" role="group" aria-label="Sequencer, 16 Schritte. Pfeil hoch und runter ändert den Ton.">{klang.schritte.map((s, i) => <Kachel key={i} i={i} s={s} jetzt={i === schritt} />)}</div>
        </div>

        <Klaviatur leuchtet={leuchtet} unterste={unterste} kinder={
          <div className="griffe">
            <button className="start" onClick={laeuft ? synth.stopp : synth.start} aria-label={laeuft ? 'Stopp' : 'Start'}>{laeuft ? <Square size={24} fill="currentColor" /> : <Play size={26} fill="currentColor" />}</button>
            <div className="oktave" role="group" aria-label={`Oktave, steht auf ${oktave}`}><button className="symbol" disabled={oktave <= -2} onClick={() => synth.oktave(-1)} aria-label="Oktave tiefer"><Minus size={20} /></button><span aria-hidden="true">Oktave</span><button className="symbol" disabled={oktave >= 2} onClick={() => synth.oktave(1)} aria-label="Oktave höher"><Plus size={20} /></button></div>
          </div>} />
      </section>

      <Karte titel="Klänge" rechts={veraendert && original ? <button className="knopf klein" onClick={() => synth.waehle(original)}>Zurück zum Original</button> : undefined}>
        <div className="chips">{WERKSKLAENGE.map(reihe)}</div>
        <h3>Deine eigenen</h3>
        {eigene.length ? <div className="chips">{eigene.map(reihe)}</div> : <p className="leise-text">Noch keine. Dreh dir was zurecht und gib ihm unten einen Namen.</p>}
        {eigener && <div className="reihe eigener"><Feld pflicht wert={klang.name} label="Name des Klangs" setze={(name) => { const kurz = name.trim().slice(0, 40); aendern((z) => { const k = z.klaenge.find((x) => x.id === klang.id); if (k) k.name = kurz; }); synth.aendere({ name: kurz }); }} />
          <button className="knopf klein" disabled={!veraendert} onClick={() => { aendern((z) => { z.klaenge = z.klaenge.map((k) => (k.id === klang.id ? klang : k)); }); melde('Änderungen gespeichert'); }}>Änderungen speichern</button>
          <Loeschen name={`Klang ${klang.name}`} weg={(z) => { z.klaenge = z.klaenge.filter((k) => k.id !== klang.id); }} /></div>}
        <Neu label="Name für einen neuen Klang" knopf="Speichern" los={speichere} />
      </Karte>
      <Karte titel="So spielst du">
        <dl className="spielhilfe">
          <div><dt><kbd>A</kbd> bis <kbd>Ä</kbd></dt><dd>weiße Tasten, die Reihe darüber sind die schwarzen</dd></div>
          <div><dt><kbd>Y</kbd> <kbd>X</kbd></dt><dd>eine Oktave tiefer oder höher</dd></div>
          <div><dt><kbd>Leertaste</kbd></dt><dd>Start und Stopp</dd></div>
          <div><dt>Regler</dt><dd>ziehen oder Pfeiltasten, mit Umschalt feiner. Doppelklick holt den gespeicherten Wert zurück.</dd></div>
          <div><dt>Schritte</dt><dd>antippen für an und aus, nach oben oder unten ziehen ändert den Ton</dd></div>
          <div><dt>Arpeggio</dt><dd>spielt gehaltene Tasten nacheinander im Takt</dd></div>
        </dl>
        <p className="leise-text">Solange du hier bist, ruhen die Kurztasten F und T.</p>
      </Karte>
    </div>
  );
}
