// Sorgt dafür, dass in der Zeitung nur deutsche Texte landen. Getrennt vom Modell, damit es sich ohne Modell testen lässt.

/** Abgehackten letzten Satz weglassen, wenn davor noch ein ganzer steht. */
export const ganzeSaetze = (roh) => {
  const t = roh.replace(/\s*…?\s*read more\s*$/i, ' …');
  if (!/…\s*$/.test(t)) return t;
  const ende = Math.max(...['. ', '! ', '? '].map((z) => t.lastIndexOf(z)));
  return ende > 50 ? t.slice(0, ende + 1) : t;
};
const ZUSATZ = /\s*(\([\d.]+ (?:Sterne|Likes)[^)]*\))$/;

/** Übersetzt, was fehlt, und nutzt Übersetzungen der letzten Ausgabe wieder. Was nicht klappt, fällt heraus. */
export const uebersetzeAlle = async (artikel, alt, starte, minuten = 30) => {
  const schonDa = new Map(alt.filter((a) => a.quelltext && a.original).map((a) => [a.url, a]));
  const schluss = Date.now() + minuten * 60_000;
  let uebersetzer = null, tot = false, offen = 0;
  const fertig = [];
  for (const a of artikel) {
    if (a.deutsch && !a.quelltext) { fertig.push({ ...a, kurz: ganzeSaetze(a.kurz) }); continue; }
    // Artikel aus einer früheren Ausgabe tragen ihren Ursprungstext schon bei sich.
    const quelltext = a.quelltext ?? ganzeSaetze(a.kurz.replace(ZUSATZ, ''));
    const original = a.original ?? a.titel, zusatz = a.zusatz ?? a.kurz.match(ZUSATZ)?.[1] ?? '';
    const name = a.name ?? a.quelle === 'GitHub'; // Projektnamen bleiben, wie sie sind
    const { deutsch: _, ...rest } = a;
    const baue = (titel, text) => ({ ...rest, titel, kurz: [text, zusatz].filter(Boolean).join(' '), text, zusatz, quelltext, original, name, deutsch: true });
    const frueher = schonDa.get(a.url);
    if (frueher?.text && frueher.quelltext === quelltext && frueher.original === original) { fertig.push(baue(frueher.titel, frueher.text)); continue; }
    if (!quelltext) continue; // ohne Beschreibung weiß niemand, worum es geht
    if (tot || Date.now() > schluss) { offen++; continue; }
    try {
      if (!uebersetzer) try { uebersetzer = await starte(); } catch (e) { tot = true; throw e; }
      fertig.push(baue(name ? original.split('/').at(-1) : await uebersetzer.uebersetze(original), await uebersetzer.uebersetze(quelltext)));
    } catch (e) { offen++; console.log(`Nicht übersetzt: ${original}, ${e.message}`); }
  }
  await uebersetzer?.ende();
  return { fertig, offen };
};
