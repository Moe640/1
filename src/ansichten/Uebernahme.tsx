import { useEffect, useState } from 'react';
import { ClipboardPaste, Download } from 'lucide-react';
import { aendern, rueckgaengig, useZustand } from '../lib/speicher';
import { pruefeZustand } from '../lib/importieren';
import { entpacke, fuehreZusammen, type Paket } from '../lib/paket';
import { gehe } from '../lib/haken';
import { Karte, melde } from '../teile/ui';

/** Zielseite des Übernahme-Links. Es passiert nichts, bevor du auf „Übernehmen“ tippst. */
export function Uebernahme({ code }: { code?: string }) {
  const z = useZustand();
  const [paket, setPaket] = useState<Paket | null>(null);
  const [fehler, setFehler] = useState('');
  const [text, setText] = useState('');
  const oeffne = async (roh: string) => {
    setFehler('');
    try {
      const p = (await entpacke(roh)) as Partial<Paket> | null;
      setPaket({ zustand: pruefeZustand(p?.zustand), alt: p?.alt && typeof p.alt === 'object' ? p.alt : {} });
    } catch (e) { setFehler((e as Error).message); }
  };
  useEffect(() => {
    if (!code) return;
    history.replaceState(null, '', '#/uebernahme'); // die Daten sollen nicht in der Adresszeile stehen bleiben
    void oeffne(code);
  }, [code]);
  const neu = paket?.zustand, monate = Object.keys(neu?.monate ?? {}).length;
  const planer = !!neu && (monate > 0 || neu.termine.length > 0 || Object.keys(neu.rhythmus).length > 0);
  const los = () => {
    if (!paket) return;
    let erg = { neu: 0, aktualisiert: 0, behalten: 0 };
    aendern((x) => { erg = fuehreZusammen(x, structuredClone(paket)); });
    melde(`${erg.neu} neu, ${erg.aktualisiert} aktualisiert${erg.behalten ? `, ${erg.behalten} eigene behalten` : ''}`, rueckgaengig());
    gehe(planer ? 'planer' : 'werkstatt');
  };
  return (
    <div className="seite">
      <header className="seiten-kopf"><h1>Projekte übernehmen</h1></header>
      {paket ? <Karte>
        <p>Dabei sind <strong>{paket.zustand.projekte.length} Projekte und {paket.zustand.ideen.length} Ideen</strong>. Hier liegen gerade {z.projekte.length} Projekte und {z.ideen.length} Ideen.</p>
        {planer && <p>Dazu kommt ein <strong>Jahresplan</strong>: {monate} Monate mit Schwerpunkt, {neu.termine.length} Termine, {neu.gewohnheiten.length} Gewohnheiten und dein Wochenrhythmus.</p>}
        {neu && neu.trainings.length + neu.rezepte.length > 0 && <p>Für den Alltag: <strong>{neu.trainings.length} Trainings und {neu.rezepte.length} Rezepte</strong> samt Essensplan.</p>}
        <p>Was du selbst eingetragen oder geändert hast, bleibt.</p>
        <div className="reihe"><button className="knopf haupt" onClick={los}><Download size={18} />Übernehmen</button><button className="knopf" onClick={() => gehe('heute')}>Abbrechen</button></div>
      </Karte> : <Karte>
        {fehler && <p className="warn" role="alert">{fehler}</p>}
        {code && !fehler ? <p>Wird geöffnet …</p> : <>
          <p>Füge hier den kopierten Code ein.</p>
          <textarea className="eingabe" rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-label="Übernahme-Code" />
          <div className="reihe"><button className="knopf haupt" disabled={!text.trim()} onClick={() => void oeffne(text)}>Öffnen</button>
            {'clipboard' in navigator && <button className="knopf" onClick={async () => { try { await oeffne(await navigator.clipboard.readText()); } catch { setFehler('Der Browser gibt die Zwischenablage nicht frei. Füge den Code von Hand ein.'); } }}><ClipboardPaste size={18} />Aus Zwischenablage</button>}</div>
        </>}
      </Karte>}
    </div>
  );
}
