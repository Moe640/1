import { useRef, useState } from 'react';
import { ClipboardPaste, Download, Upload } from 'lucide-react';
import { aendern, ersetzen, lesen, rueckgaengig, useZustand } from '../lib/speicher';
import { ergaenzeProjekte, leseJson, pruefeZustand } from '../lib/importieren';
import { leer, type Iso, type Zustand } from '../lib/typen';
import { kurz } from '../lib/datum';
import { Feld, Fenster, Karte, melde } from '../teile/ui';
import { gehe } from '../lib/haken';

const inhalt = (z: Zustand) => `${z.projekte.length} Projekte, ${z.ideen.length} Ideen, ${z.aufgaben.length} Aufgaben, ${z.ziele.length} Ziele, ${Object.keys(z.tage).length} Tage`;

export function EinstellungenSeite({ heute }: { heute: Iso }) {
  const z = useZustand(), e = z.einstellungen;
  const datei = useRef<HTMLInputElement>(null);
  const [neu, setNeu] = useState<Zustand | null>(null);
  const [fehler, setFehler] = useState('');
  const [reset, setReset] = useState(false);
  const [wort, setWort] = useState('');
  const [liste, setListe] = useState('');
  const [listeFehler, setListeFehler] = useState('');

  const sichern = () => {
    aendern((x) => { x.einstellungen.letzteSicherung = heute; });
    const url = URL.createObjectURL(new Blob([JSON.stringify(lesen(), null, 1)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `lifeos-sicherung-${heute}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    melde('Sicherung heruntergeladen');
  };
  const einlesen = async (f: File) => {
    setFehler('');
    try { setNeu(pruefeZustand(leseJson(await f.text()))); } catch (err) { setFehler((err as Error).message); }
  };
  const ergaenzen = () => {
    setListeFehler('');
    try {
      const roh = leseJson(liste);
      let erg = { neu: 0, schonDa: 0 };
      aendern((x) => { erg = ergaenzeProjekte(x, roh); });
      melde(`${erg.neu} neu, ${erg.schonDa} gab es schon`, erg.neu ? rueckgaengig() : undefined);
      setListe('');
    } catch (err) { setListeFehler((err as Error).message); }
  };

  return (
    <div className="seite">
      <header className="seiten-kopf"><h1>Einstellungen</h1></header>
      <Karte titel="Über dich">
        <label className="beschriftet block"><span>Wie soll ich dich nennen?</span><Feld wert={e.name} setze={(w) => aendern((x) => { x.einstellungen.name = w; })} label="Name" platzhalter="Name" art="rahmen" /></label>
        <label className="beschriftet block"><span>Gläser Wasser am Tag (250 ml, 0 schaltet es aus)</span><input type="number" min={0} max={20} value={e.wasserZiel} onChange={(ev) => aendern((x) => { x.einstellungen.wasserZiel = Math.min(20, Math.max(0, Math.round(Number(ev.target.value) || 0))); })} /></label>
        <label className="beschriftet block"><span>Bewegungsziel (leer schaltet es aus)</span><Feld wert={e.bewegungsZiel} setze={(w) => aendern((x) => { x.einstellungen.bewegungsZiel = w; })} label="Bewegungsziel" platzhalter="Zum Beispiel: 20 Minuten gehen" art="rahmen" /></label>
      </Karte>

      <Karte titel="Aussehen">
        <div className="chips" role="group" aria-label="Aussehen">{([['glas', 'Weißes Glas'], ['blau', 'Blaues Glas'], ['nacht', 'Nacht und Orange']] as const).map(([k, n]) => <button key={k} className={e.aussehen === k ? 'an' : ''} aria-pressed={e.aussehen === k} onClick={() => aendern((x) => { x.einstellungen.aussehen = k; })}>{n}</button>)}</div>
        <label className="beschriftet block abstand"><span>Eiweißziel in Gramm am Tag (0 heißt kein Ziel)</span><input type="number" min={0} max={400} value={e.eiweissZiel} onChange={(ev) => aendern((x) => { x.einstellungen.eiweissZiel = Math.min(400, Math.max(0, Math.round(Number(ev.target.value) || 0))); })} /></label>
      </Karte>

      <Karte titel="Sicherung">
        <p>Deine Daten liegen nur in diesem Browser. Mit der Sicherungsdatei bringst du sie auch auf ein anderes Gerät.</p>
        <div className="reihe"><button className="knopf haupt" onClick={sichern}><Download size={18} />Sicherung herunterladen</button>
          <button className="knopf" onClick={() => datei.current?.click()}><Upload size={18} />Datei einlesen</button><a className="knopf" href="#/uebernahme"><ClipboardPaste size={18} />Code einfügen</a></div>
        <input ref={datei} type="file" accept=".json,application/json" hidden aria-label="Sicherungsdatei" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) void einlesen(f); ev.target.value = ''; }} />
        {fehler && <p className="warn" role="alert">{fehler}</p>}
        <p className="leise-text">Letzte Sicherung: {e.letzteSicherung ? kurz(e.letzteSicherung) : 'noch keine'}. Gespeichert sind {inhalt(z)}.</p>
      </Karte>

      <Karte titel="Projektliste ergänzen">
        <p>Füge hier eine Projektliste aus ChatGPT oder Claude ein. Neues kommt dazu, Vorhandenes bleibt unverändert.</p>
        <textarea className="eingabe" rows={4} value={liste} onChange={(ev) => setListe(ev.target.value)} aria-label="Projektliste als JSON" placeholder="Den ganzen JSON-Codeblock hier einfügen" />
        {listeFehler && <p className="warn" role="alert">{listeFehler}</p>}
        <button className="knopf" disabled={!liste.trim()} onClick={ergaenzen}>Projekte ergänzen</button>
      </Karte>

      <Karte titel="Kurztasten">
        <dl className="tasten"><div><dt><kbd>N</kbd></dt><dd>Neue Idee</dd></div><div><dt><kbd>T</kbd></dt><dd>Neue Aufgabe</dd></div><div><dt><kbd>/</kbd></dt><dd>Suchen</dd></div><div><dt><kbd>F</kbd></dt><dd>Fokus</dd></div><div><dt><kbd>Esc</kbd></dt><dd>Fenster schließen</dd></div></dl>
      </Karte>

      <Karte titel="Alles zurücksetzen" art="breit">
        <p>Löscht alle Daten in diesem Browser. Lade vorher eine Sicherung herunter.</p>
        <button className="knopf gefahr" onClick={() => { setWort(''); setReset(true); }}>Zurücksetzen</button>
      </Karte>

      {neu && <Fenster titel="Datei einlesen?" zu={() => setNeu(null)}><div className="stapel">
        <p>In der Datei: <strong>{inhalt(neu)}</strong>.</p><p>Das ersetzt, was jetzt hier liegt: {inhalt(z)}.</p>
        <div className="reihe"><button className="knopf haupt" onClick={() => { ersetzen(neu); setNeu(null); melde('Datei eingelesen', rueckgaengig()); gehe('heute'); }}>Ersetzen</button><button className="knopf" onClick={() => setNeu(null)}>Abbrechen</button></div></div></Fenster>}
      {reset && <Fenster titel="Wirklich alles löschen?" zu={() => setReset(false)}><form className="stapel" onSubmit={(ev) => { ev.preventDefault(); if (wort.trim().toLowerCase() !== 'löschen') return; ersetzen(leer()); setReset(false); melde('Alles gelöscht', rueckgaengig()); }}>
        <p>Weg wären: {inhalt(z)}.</p><label className="beschriftet block"><span>Tipp zur Bestätigung „löschen“ ein</span><input className="eingabe" value={wort} onChange={(ev) => setWort(ev.target.value)} autoComplete="off" /></label>
        <div className="reihe"><button className="knopf gefahr" disabled={wort.trim().toLowerCase() !== 'löschen'}>Alles löschen</button><button type="button" className="knopf" onClick={() => setReset(false)}>Abbrechen</button></div></form></Fenster>}
    </div>
  );
}
