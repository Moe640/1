import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, ExternalLink, Lightbulb, RefreshCw } from 'lucide-react';
import { aendern, useZustand } from '../lib/speicher';
import { leseJson, neueIdee, saubereArtikel } from '../lib/importieren';
import { MIX, type Artikel, type Gemerkt, type Iso, type MixArt } from '../lib/typen';
import { abstand, isoWoche, lang, tagMonat } from '../lib/datum';
import { Auswahl, Fenster, Haken, Karte, Leer, Loeschen, melde } from '../teile/ui';
import { useRoute } from '../lib/haken';

// Die Web-Fassung liest ihre eigene Datei, die lokale Datei holt dieselbe aus dem Netz.
const QUELLE = location.protocol.startsWith('http') ? './zeitung.json' : 'https://moe640.github.io/1/zeitung.json';
const MERKER = 'lifeos.zeitung';
interface Ausgabe { stand: string | null; artikel: Artikel[]; fehler: string[] }
const saeubern = (x: unknown): Ausgabe => {
  const o = (x ?? {}) as Record<string, unknown>;
  return { stand: typeof o.stand === 'string' ? o.stand : null, artikel: saubereArtikel(o.artikel).filter((a) => a.deutsch), fehler: Array.isArray(o.fehler) ? o.fehler.map(String) : [] };
};
// Fremdsprachige Zielseiten öffnen übersetzt. Erst beim Antippen geht die Adresse an Google Übersetzer.
const aufDeutsch = (a: Artikel) => (a.url && (a.original || !new URL(a.url).hostname.endsWith('.de')) ? `https://translate.google.com/translate?sl=auto&tl=de&u=${encodeURIComponent(a.url)}` : a.url);
const zwischen = (): Ausgabe => { try { return saeubern(JSON.parse(localStorage.getItem(MERKER) ?? 'null')); } catch { return saeubern(null); } };

/** Drei Schlagzeilen für die Startseite. Holt höchstens alle sechs Stunden eine neue Ausgabe, offline bleibt die letzte. */
export function TechRadar() {
  const z = useZustand();
  const [auto, setAuto] = useState<Ausgabe>(zwischen);
  useEffect(() => {
    if (auto.stand && Date.now() - Date.parse(auto.stand) < 6 * 3_600_000) return;
    fetch(QUELLE, { cache: 'no-cache', signal: AbortSignal.timeout(12_000) }).then((a) => (a.ok ? a.json() : Promise.reject(new Error(String(a.status))))).then((roh) => {
      const neu = saeubern(roh);
      setAuto(neu);
      localStorage.setItem(MERKER, JSON.stringify(neu));
    }).catch(() => { /* ohne Netz bleibt die letzte Ausgabe stehen */ });
  }, []);
  const alle = [...(z.ausgabe?.artikel ?? []), ...auto.artikel].filter((a, i, l) => l.findIndex((b) => b.id === a.id) === i).sort((a, b) => (b.datum ?? '').localeCompare(a.datum ?? ''));
  if (!alle.length) return null;
  return <Karte titel="Tech-Radar" art="radar breit" rechts={<a href="#/zeitung">Ganze Ausgabe</a>}>
    <ul className="liste">{alle.slice(0, 3).map((a) => <li key={a.id} className="zeile"><span className="wachs">{a.url ? <a href={aufDeutsch(a)} target="_blank" rel="noopener noreferrer">{a.titel}</a> : a.titel}<small>{[a.quelle, a.datum && tagMonat(a.datum)].filter(Boolean).join(', ')}</small></span></li>)}</ul>
  </Karte>;
}

export function Zeitung({ heute }: { heute: Iso }) {
  const z = useZustand();
  const [, reiter] = useRoute();
  const [auto, setAuto] = useState<Ausgabe>(zwischen);
  const [laedt, setLaedt] = useState(false);
  const [offline, setOffline] = useState(false);
  const [einlesen, setEinlesen] = useState(false);
  const [rubrik, setRubrik] = useState('');
  const laden = async () => {
    setLaedt(true);
    try {
      const a = await fetch(QUELLE, { cache: 'no-cache', signal: AbortSignal.timeout(12_000) });
      if (!a.ok) throw new Error(String(a.status));
      const neu = saeubern(await a.json());
      setAuto(neu); setOffline(false);
      try { localStorage.setItem(MERKER, JSON.stringify(neu)); } catch { /* dann eben ohne Zwischenspeicher */ }
    } catch { setOffline(true); }
    setLaedt(false);
  };
  useEffect(() => { void laden(); }, []);

  const deutsch = z.ausgabe?.artikel ?? [];
  const schon = new Set(deutsch.map((a) => a.id));
  const alle = [...deutsch, ...auto.artikel.filter((a) => !schon.has(a.id))];
  const rubriken = [...new Set(alle.map((a) => a.rubrik))];
  const liste = alle.filter((a) => !rubrik || a.rubrik === rubrik);
  const gemerkt = new Set(z.gemerkt.map((a) => a.id));
  const merken = (a: Artikel) => aendern((x) => { x.gemerkt = gemerkt.has(a.id) ? x.gemerkt.filter((y) => y.id !== a.id) : [{ ...a, mix: null, fertig: false }, ...x.gemerkt]; });
  const alsIdee = (a: Artikel) => { aendern((x) => { x.ideen.unshift({ ...neueIdee(a.titel, 'Sonstiges'), notiz: [a.kurz, a.url].filter(Boolean).join('\n'), status: 'pruefen', erstellt: heute }); }); melde('Als Idee gespeichert'); };
  const freitag = [5, 6, 7].includes(new Date().getDay() || 7);

  return (
    <div className="seite zeitung">
      <header className="zeitungskopf">
        <h1>Technik-Trend-Radar</h1>
        <p><span>{lang(heute)}</span><span>Woche {isoWoche(heute).woche}</span><span>{freitag ? 'Wochenend-Ausgabe: Was baust du nach?' : 'Tagesausgabe'}</span></p>
      </header>
      <nav className="reiter" aria-label="Zeitung"><a href="#/zeitung" className={reiter ? '' : 'an'} aria-current={reiter ? undefined : 'page'}>Ausgabe</a><a href="#/zeitung/merkliste" className={reiter ? 'an' : ''} aria-current={reiter ? 'page' : undefined}>Merkliste ({z.gemerkt.length})</a></nav>
      {reiter ? <Merkliste alsIdee={alsIdee} /> : <>
        <div className="filter">
          <div className="chips" role="group" aria-label="Rubrik">{['', ...rubriken].map((k) => <button key={k} className={rubrik === k ? 'an' : ''} aria-pressed={rubrik === k} onClick={() => setRubrik(k)}>{k || 'Alles'}</button>)}</div>
          <div className="reihe"><button className="knopf" onClick={() => void laden()} disabled={laedt}><RefreshCw size={18} />{laedt ? 'Lädt' : 'Aktualisieren'}</button><button className="knopf" onClick={() => setEinlesen(true)}>Deutsche Ausgabe einlesen</button></div>
        </div>
        {offline && <p className="hinweis">{auto.artikel.length ? `Gerade keine Verbindung. Du siehst die letzte Ausgabe${auto.stand ? ` vom ${tagMonat(auto.stand.slice(0, 10))}` : ''}.` : 'Die automatische Ausgabe ist gerade nicht erreichbar. Eine eingelesene deutsche Ausgabe funktioniert trotzdem.'}</p>}
        {!offline && auto.fehler.length > 0 && <p className="leise-text">Heute unvollständig: {auto.fehler.join(', ')}.</p>}
        {!alle.length && !laedt && <Karte><Leer>Noch keine Artikel. Lies die deutsche Ausgabe aus deiner täglichen Claude-Nachricht ein oder aktualisiere später.</Leer></Karte>}
        <div className="artikel">{liste.map((a, i) => <ArtikelKarte key={a.id} a={a} gross={i === 0} gemerkt={gemerkt.has(a.id)} merken={() => merken(a)} alsIdee={() => alsIdee(a)} heute={heute} />)}</div>
      </>}
      {einlesen && <Einlesen heute={heute} zu={() => setEinlesen(false)} />}
    </div>
  );
}

function ArtikelKarte({ a, gross, gemerkt, merken, alsIdee, heute }: { a: Artikel; gross: boolean; gemerkt: boolean; merken: () => void; alsIdee: () => void; heute: Iso }) {
  const alter = a.datum ? abstand(a.datum, heute) : null;
  return (
    <article className={gross ? 'aufmacher' : ''}>
      <p className="quelle"><b>{a.rubrik}</b><span>{a.quelle}{alter !== null && `, ${alter <= 0 ? 'heute' : alter === 1 ? 'gestern' : `vor ${alter} Tagen`}`}</span></p>
      <h2>{a.url ? <a href={aufDeutsch(a)} target="_blank" rel="noopener noreferrer">{a.titel}<ExternalLink size={15} aria-label="öffnet neue Seite" /></a> : a.titel}</h2>
      {a.kurz && <p>{a.kurz}</p>}
      {a.original && <p className="leise-text">Automatisch übersetzt. <a href={a.url} target="_blank" rel="noopener noreferrer">{a.original === a.titel ? 'Original öffnen' : `Original: ${a.original}`}</a></p>}
      {a.aufhaenger && <p className="aufhaenger"><b>Aufhänger fürs Reel</b>{a.aufhaenger}</p>}
      <div className="reihe"><button className={`knopf klein ${gemerkt ? 'an' : ''}`} aria-pressed={gemerkt} onClick={merken}>{gemerkt ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}{gemerkt ? 'Gemerkt' : 'Merken'}</button><button className="knopf klein" onClick={alsIdee}><Lightbulb size={16} />Als Idee</button></div>
    </article>
  );
}

function Merkliste({ alsIdee }: { alsIdee: (a: Artikel) => void }) {
  const z = useZustand();
  const offen = z.gemerkt.filter((a) => !a.fertig);
  const setze = (id: string, f: (a: Gemerkt) => void) => aendern((x) => { const a = x.gemerkt.find((y) => y.id === id); if (a) f(a); });
  return <>
    <Karte titel="Content-Mix">
      <p className="leise-text">Ordne gemerkte Artikel einer Sorte zu. Voll wäre die Woche mit sieben Beiträgen, zum Start reichen zwei.</p>
      <div className="mix">{(Object.keys(MIX) as MixArt[]).map((m) => { const n = offen.filter((a) => a.mix === m).length; return <div key={m}><strong>{MIX[m].name}</strong><span className="kaestchen" aria-hidden="true">{Array.from({ length: MIX[m].ziel }, (_, i) => <i key={i} className={i < n ? 'an' : ''} />)}</span><small>{n} von {MIX[m].ziel} im Vorrat</small></div>; })}</div>
    </Karte>
    <Karte titel="Gemerkt">
      {!z.gemerkt.length && <Leer>Noch nichts gemerkt. Tipp in der Ausgabe auf „Merken“.</Leer>}
      <ul className="liste">{z.gemerkt.map((a) => <li key={a.id} className={`zeile umbruch ${a.fertig ? 'fertig' : ''}`}><Haken an={a.fertig} label={`${a.titel} veröffentlicht`} setze={(an) => setze(a.id, (x) => { x.fertig = an; })} />
        <span className="wachs">{a.url ? <a href={aufDeutsch(a)} target="_blank" rel="noopener noreferrer">{a.titel}</a> : a.titel}<small>{a.aufhaenger || a.quelle}</small></span>
        <Auswahl label={`Sorte von ${a.titel}`} wert={a.mix ?? ''} setze={(w) => setze(a.id, (x) => { x.mix = (w || null) as MixArt | null; })} werte={[['', 'Noch offen'], ...(Object.keys(MIX) as MixArt[]).map((m): [MixArt, string] => [m, MIX[m].name])]} />
        <button className="knopf klein" onClick={() => alsIdee(a)}>Als Idee</button>
        <Loeschen name="Artikel" weg={(x) => { x.gemerkt = x.gemerkt.filter((y) => y.id !== a.id); }} /></li>)}</ul>
      {z.gemerkt.length > 0 && <p className="leise-text">Der Haken bedeutet: Beitrag ist veröffentlicht.</p>}
    </Karte>
  </>;
}

function Einlesen({ heute, zu }: { heute: Iso; zu: () => void }) {
  const [text, setText] = useState('');
  const [fehler, setFehler] = useState('');
  const los = (roh: string) => {
    try {
      const j = leseJson(roh) as Record<string, unknown> | unknown[];
      const artikel = saubereArtikel(Array.isArray(j) ? j : j.artikel).map((a) => ({ ...a, deutsch: true }));
      if (!artikel.length) throw new Error('In dem Text sind keine Artikel. Kopiere den Codeblock am Ende der Claude-Nachricht.');
      aendern((x) => { x.ausgabe = { stand: heute, artikel }; });
      melde(`${artikel.length} Artikel eingelesen`); zu();
    } catch (e) { setFehler((e as Error).message); }
  };
  return (
    <Fenster titel="Deutsche Ausgabe einlesen" zu={zu}><div className="stapel">
      <p>Kopiere in deiner täglichen Claude-Nachricht den Codeblock und füge ihn hier ein.</p>
      <textarea className="eingabe" rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-label="Ausgabe als JSON" />
      {fehler && <p className="warn" role="alert">{fehler}</p>}
      <div className="reihe"><button className="knopf haupt" disabled={!text.trim()} onClick={() => los(text)}>Einlesen</button>
        {'clipboard' in navigator && <button className="knopf" onClick={async () => { try { const t = await navigator.clipboard.readText(); setText(t); los(t); } catch { setFehler('Der Browser gibt die Zwischenablage nicht frei. Füge den Text von Hand ein.'); } }}>Aus Zwischenablage</button>}</div>
    </div></Fenster>
  );
}
