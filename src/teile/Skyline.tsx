import { useEffect, useState } from 'react';

// Selbst gezeichnete Ansicht vom Rhein. Die Lichter am Turm sind eine echte Uhr:
// wie beim Lichtzeitpegel am Rheinturm zählen Gruppen von Punkten Stunden, Minuten und Sekunden.
const GRUPPEN = [2, 9, 5, 9, 5, 9];

export function Skyline() {
  const [t, setT] = useState(() => new Date());
  useEffect(() => {
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const i = setInterval(() => { if (!document.hidden) setT(new Date()); }, ruhig ? 60_000 : 1000);
    return () => clearInterval(i);
  }, []);
  const tag = (t.getHours() + t.getMinutes() / 60 - 6) / 15;
  const ziffern = [t.getHours(), t.getMinutes(), t.getSeconds()].flatMap((n) => [Math.floor(n / 10), n % 10]);
  const punkte: { y: number; an: boolean; gross: boolean }[] = [];
  let y = 104;
  GRUPPEN.forEach((anzahl, g) => {
    for (let i = 0; i < anzahl; i++) { punkte.push({ y, an: i >= anzahl - ziffern[g], gross: g < 2 }); y += 4.1; }
    y += g % 2 ? 7 : 3.5;
  });
  const zeit = t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return (
    <svg className="skyline" viewBox="0 0 960 340" preserveAspectRatio="xMaxYMax meet" role="img" aria-label={`Ansicht von Düsseldorf. Die Lichter am Rheinturm zeigen die Uhrzeit: ${zeit}`}>
      <title>{`Die Lichter am Rheinturm zeigen die Uhrzeit: ${zeit}`}</title>
      <defs>
        <linearGradient id="fluss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="fluss-oben" /><stop offset="1" className="fluss-unten" /></linearGradient>
      </defs>
      {/* Die Sonne steht dort, wo der Tag gerade ist: 6 Uhr links am Horizont, 21 Uhr rechts. Nachts kommt der Mond. */}
      {tag > 0 && tag < 1 ? <circle className="sonne" cx={430 + tag * 190} cy={262 - Math.sin(tag * Math.PI) * 168} r="44" /> : <path className="mond" d="M560 62a30 30 0 1 0 26 44 25 25 0 0 1-26-44z" />}
      <g className="wolke"><path d="M330 120h92a15 15 0 0 0 0-30 24 24 0 0 0-46-7 18 18 0 0 0-31 8 15 15 0 0 0-15 29z" /></g>
      <g className="wolke zwei"><path d="M560 82h70a12 12 0 0 0 0-24 19 19 0 0 0-36-5 14 14 0 0 0-24 6 12 12 0 0 0-10 23z" /></g>
      {/* hintere Reihe */}
      <g className="haus1">
        <path d="M60 318V250h34v-14h26v82zM150 318v-96h18v-10h24v106zM330 318V206h17v112zM351 318V196h17v122zM372 318V210h17v108zM560 318v-62h46v62zM780 318v-88h30v88zM815 318v-60h60v60zM884 318v-74h34v74zM922 318v-44h38v44zM-60 318v-52h44v52zM-180 318v-80h32v80zM-140 318v-46h62v46zM-330 318v-58h54v58z" />
      </g>
      {/* St. Lambertus mit der verdrehten Spitze, Schlossturm */}
      <g className="haus2">
        <path d="M232 318v-78h24v78zM230 240c4-22 10-34 6-52 2-10 6-18 9-28 1 12 2 18 1 28 0 18 8 32 12 52z" />
        <path d="M276 318v-58h32v58zM272 260h40v-7h-40zM280 253a12 12 0 0 1 24 0z" />
      </g>
      {/* Gehry-Bauten im Hafen */}
      <g className="haus3">
        <path d="M430 318l-4-70 12-6 2-22 22 5 1 18 11 3-3 72z" />
        <path d="M478 318l5-98 16-9 20 7 6 24-5 76z" />
        <path d="M530 318l-6-62 20-8 18 9-3 61z" />
      </g>
      <g className="fenster-licht">
        {[[436, 258, -5], [450, 240, 4], [458, 270, 5], [440, 290, -4], [492, 232, 5], [507, 248, -5], [494, 266, 6], [508, 288, -4], [538, 268, 5], [548, 288, -5], [70, 262, 0], [104, 272, 0], [160, 232, 0], [176, 262, 0], [336, 226, 0], [356, 244, 0], [378, 232, 0], [376, 282, 0], [572, 272, 0], [590, 292, 0], [790, 246, 0], [830, 276, 0], [852, 292, 0]].map(([x, yy, r], i) => <rect key={i} x={x} y={yy} width="6" height="8" rx="1" transform={`rotate(${r} ${x} ${yy})`} />)}
      </g>
      {/* Rheinkniebrücke */}
      <g className="bruecke" strokeWidth="1.6" fill="none"><path d="M-900 306h1132M30 306V214M30 222L-60 306M30 236L-44 306M30 250L-28 306M30 222l60 84M30 236l44 70M30 250l28 56" /></g>
      {/* Rheinturm */}
      <g className="haus4">
        <path d="M683 318l7-222h10l7 222z" />
        <path d="M664 82c2 12 14 18 31 18s29-6 31-18l-8-10h-46z" /><path d="M676 70h38l-5-9h-28z" />
        <path d="M692 61l2-42h2l2 42z" />
      </g>
      <path d="M666 82h58" className="turmlicht" strokeWidth="2.4" strokeDasharray="3 2.4" opacity=".8" />
      <circle cx="695" cy="18" r="2" fill="#E8833A" />
      {punkte.map((p, i) => <circle key={i} cx="695" cy={p.y} r={p.gross ? 1.75 : 1.5} className={p.an ? 'pegel an' : 'pegel'} />)}
      <rect x="-900" y="318" width="1860" height="22" fill="url(#fluss)" />
      <g className="schiff"><path className="rumpf" d="M0 318h74l-7 11H8z" /><path className="kabine" d="M10 318v-9h40v9zM16 309v-6h12v6z" /><path className="turmlicht" d="M15 313.5h30" strokeWidth="3" strokeDasharray="4 4" /></g>
      <path d="M690 323h10M686 329h18M692 335h7M440 325h22M495 331h16" stroke="#E8833A" strokeOpacity=".28" strokeWidth="1.5" />
    </svg>
  );
}
