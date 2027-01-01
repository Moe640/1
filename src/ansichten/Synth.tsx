import { Karte } from '../teile/ui';

/** Bewusst nur ein Ausblick: keine Knöpfe, die nichts tun. */
export function Synth() {
  return (
    <div className="seite">
      <header className="seiten-kopf"><h1>Synth</h1><span className="marke">Kommt später</span></header>
      <Karte art="breit synth-plan">
        <p>Hier kommt als letzte Ausbaustufe ein eigener Synthesizer hin. Geplant ist der volle Umfang, ganz ohne Internet und mit Bedienung per Tastatur:</p>
        <dl className="werte">
          <div><dt>Klangmaschinen</dt><dd>2</dd></div><div><dt>Stimmen gleichzeitig</dt><dd>8</dd></div><div><dt>Schritte im Sequencer</dt><dd>16</dd></div><div><dt>Regler, ungefähr</dt><dd>40</dd></div>
        </dl>
        <p className="leise-text">Dazu ein Überblendregler zwischen gläsern und weich, Effekte, Arpeggio und ein Display mit Roboterkopf.</p>
      </Karte>
    </div>
  );
}
