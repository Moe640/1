// Prüft die fertige Datei dist/index.html so, wie sie per Doppelklick startet (file://).
// Aufruf: npm run build && npm run test:browser  (braucht ein installiertes Playwright)
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const SEITE = pathToFileURL(resolve('dist/index.html')).href;
const ergebnisse = [];
const browser = await chromium.launch();
const wahr = (x, was) => { if (!x) throw new Error(was); };
const gleich = (a, b, was = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${was} erwartet ${JSON.stringify(b)}, war ${JSON.stringify(a)}`); };
const daten = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('lifeos.v1')));
const zu = async (p, r) => { await p.evaluate((x) => { location.hash = `#/${x}`; }, r); await p.waitForTimeout(60); };
const ring = (p) => p.locator('.ring-text strong').innerText();

async function pruefe(name, f, { handy = false, zeit = '2027-01-04T08:00:00', ruhig = false } = {}) {
  const c = await browser.newContext({ ...(handy ? { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 860 } }), locale: 'de-DE', timezoneId: 'Europe/Berlin', acceptDownloads: true, reducedMotion: ruhig ? 'reduce' : 'no-preference' });
  await c.route(/^https?:/, (r) => r.abort());
  const p = await c.newPage(), fehler = [];
  p.setDefaultTimeout(5000);
  p.on('pageerror', (e) => fehler.push(e.message));
  try {
    await p.clock.install({ time: new Date(`${zeit}+01:00`) });
    await p.goto(SEITE); await p.locator('main h1').waitFor(); await p.waitForTimeout(150);
    await f(p, c);
    if (fehler.length) throw new Error(`Skriptfehler: ${fehler[0]}`);
    ergebnisse.push([true, name]);
  } catch (e) { ergebnisse.push([false, name, e.message.split('\n').slice(0, 3).join(' ')]); }
  await c.close();
}

const pegel = async (p) => { let m = 0; for (let i = 0; i < 8; i++) { m = Math.max(m, Number(await p.locator('.display canvas').getAttribute('data-pegel'))); await p.waitForTimeout(35); } return m; }; // lautester Ausschlag in der Wellenanzeige
const leuchtet = (p) => p.locator('.klaviatur .an').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')));
const neu = async (p, label, text) => { await p.getByRole('textbox', { name: label, exact: true }).fill(text); await p.keyboard.press('Enter'); };
const schritt = async (p) => { // kleines Beispielprojekt
  await p.keyboard.press('n'); await p.getByRole('radio', { name: 'Projekt' }).click();
  await p.locator('dialog input[type=text], dialog input:not([type])').first().fill('Beispielprojekt'); await p.keyboard.press('Enter');
  const id = (await daten(p)).projekte[0].id; await zu(p, `projekt/${id}`); return id;
};

const faelle = [
  ['Leerer Start zeigt keine erfundenen Werte', async (p) => {
    wahr(await p.getByText('Montag, 4. Januar 2027').isVisible(), 'Datum'); wahr(await p.getByText('Erster Start').isVisible(), 'Starthinweis');
    for (const r of ['werkstatt', 'werkstatt/teile', 'werkstatt/drucke', 'woche', 'planer', 'planer/2027-03', 'leben', 'leben/training', 'leben/vitamine', 'leben/essen', 'leben/einkauf', 'leben/wohnung', 'jahr', 'ideen', 'zeitung', 'zeitung/merkliste', 'synth', 'einstellungen', 'projekt/gibtsnicht']) { await zu(p, r); wahr(await p.locator('main h1, main h2').first().isVisible(), r); }
  }],
  ['Top 3: höchstens drei, vierte in den Vorrat, Ring rechnet, Neuladen behält alles', async (p) => {
    for (const t of ['Eins', 'Zwei', 'Drei']) await neu(p, 'Aufgabe für heute', t);
    gleich(await p.getByRole('textbox', { name: 'Aufgabe für heute' }).count(), 0, 'Eingabe');
    await p.keyboard.press('Escape'); await p.locator('h1').click(); await p.keyboard.press('t'); await p.locator('dialog input').first().fill('Vier'); await p.keyboard.press('Enter');
    gleich((await daten(p)).aufgaben.map((a) => a.tag), ['2027-01-04', '2027-01-04', '2027-01-04', null], 'Tage');
    await p.getByRole('checkbox', { name: 'Eins erledigt' }).click(); gleich(await ring(p), '25%', 'Ring 1 von 4 mit Wasser');
    await p.reload(); gleich(await ring(p), '25%', 'nach Neuladen'); gleich(await p.getByRole('checkbox', { name: 'Eins erledigt' }).getAttribute('aria-checked'), 'true');
  }],
  ['Aufgabe direkt ändern: Text, Priorität, Dauer, löschen, rückgängig', async (p) => {
    await neu(p, 'Aufgabe für heute', 'Alt'); await p.getByRole('textbox', { name: 'Aufgabe', exact: true }).fill('Neuer Text'); await p.keyboard.press('Enter');
    await p.getByLabel('Priorität von Neuer Text').selectOption('1'); await p.getByLabel('Dauer von Neuer Text in Minuten').fill('45');
    let a = (await daten(p)).aufgaben[0]; gleich([a.text, a.prio, a.dauer], ['Neuer Text', 1, 45]);
    await p.getByRole('button', { name: /Aufgabe löschen/ }).click(); gleich((await daten(p)).aufgaben.length, 0); await p.getByRole('button', { name: 'Rückgängig' }).click(); gleich((await daten(p)).aufgaben.length, 1);
  }],
  ['Wasser, Schlaf, Bewegung mit Wischregler', async (p) => {
    const plus = p.getByLabel('Ein Glas mehr'); for (let i = 0; i < 8; i++) await plus.click(); await p.getByLabel('Ein Glas weniger').click(); gleich((await daten(p)).tage['2027-01-04'].wasser, 7); gleich(await ring(p), '0%', '7 von 8 reicht nicht'); await plus.click(); gleich(await ring(p), '100%');
    await p.getByLabel('Geschlafene Stunden').fill('5'); wahr(await p.getByText('Mach heute langsam').isVisible(), 'Schlafhinweis');
    await neu(p, 'Zum Beispiel: 20 Minuten gehen', 'Spazieren'); const b = await p.locator('.schieber').boundingBox();
    await p.mouse.move(b.x + 30, b.y + 30); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2, b.y + 30, { steps: 5 }); await p.mouse.up(); wahr(!(await daten(p)).tage['2027-01-04'].bewegung, 'halb darf nicht zählen');
    await p.mouse.move(b.x + 30, b.y + 30); await p.mouse.down(); await p.mouse.move(b.x + b.width - 4, b.y + 30, { steps: 12 }); await p.mouse.up(); wahr((await daten(p)).tage['2027-01-04'].bewegung, 'ganz muss zählen');
  }],
  ['Rauher Tag: nur eine Aufgabe und Wasser', async (p) => {
    await neu(p, 'Aufgabe für heute', 'A'); await neu(p, 'Aufgabe für heute', 'B'); await p.getByRole('button', { name: 'Rauher Tag' }).click();
    gleich(await p.locator('.ring-text span').innerText(), '0 von 2', 'Ring'); gleich(await p.locator('.top3 .aufgabe').count(), 1); gleich(await p.locator('.gewohnheiten').count(), 0); await p.getByRole('button', { name: 'Rauher Tag ist an' }).click(); gleich(await p.locator('.top3 .aufgabe').count(), 2);
  }],
  ['Neuer Tag um Mitternacht bei offener Seite', async (p) => {
    await neu(p, 'Aufgabe für heute', 'Bleibt offen'); await p.getByLabel('Ein Glas mehr').click(); await p.clock.fastForward('03:00'); wahr(await p.getByText('Dienstag, 5. Januar 2027').isVisible(), 'Datum springt um');
    wahr(await p.getByText('von gestern').isVisible(), 'liegen geblieben'); wahr(await p.getByText('– / 8').isVisible(), 'Wasser leer'); await p.locator('.karte', { hasText: 'Liegen geblieben' }).getByRole('button', { name: 'Heute' }).click();
    const d = await daten(p); gleich(d.aufgaben[0].tag, '2027-01-05'); gleich(d.tage['2027-01-04'].verschoben, 1, 'alter Tag bleibt ehrlich'); gleich(d.tage['2027-01-04'].wasser, 1);
  }, { zeit: '2027-01-04T23:58:30' }],
  ['Jahreswechsel: 365 Tage, Jahr springt um, Ziel mitnehmen', async (p) => {
    await zu(p, 'jahr'); gleich(await p.locator('.jahresrad p').innerText().then((t) => t.replace(/\s+/g, ' ').trim()), '0 Tage übrig Heute ist Tag 365 von 365', 'letzter Tag'); await neu(p, 'Was soll 2027 klappen?', 'Beispielziel');
    await p.clock.fastForward('10:00'); wahr(await p.getByRole('heading', { name: 'Mein 2028' }).isVisible(), '2028'); gleich(await p.locator('.jahresrad p').innerText().then((t) => t.replace(/\s+/g, ' ').trim()), '365 Tage übrig Heute ist Tag 1 von 366', 'Schaltjahr'); await p.getByRole('button', { name: 'Mitnehmen' }).click(); gleich((await daten(p)).ziele[0].jahr, 2028);
  }, { zeit: '2027-12-31T23:55:00' }],
  ['Projekt: Schritte, Prozent, nächster Schritt, Status, Teile, Drucke, Tests', async (p) => {
    const id = await schritt(p); await neu(p, 'Neuer Bauschritt', 'Erst das'); await neu(p, 'Neuer Bauschritt', 'Dann das');
    await p.getByRole('checkbox', { name: 'Erst das' }).click(); wahr(await p.getByText('50 %').isVisible(), 'Prozent'); await p.getByRole('button', { name: 'Geschafft' }).click(); wahr(await p.getByText('100 %', { exact: true }).isVisible(), '100');
    await neu(p, 'Neues Teil', 'Servo SG90'); await neu(p, 'Neues Teil', 'servo sg90'); gleich(await p.getByText('Doppelt: Bestellen').count(), 2, 'Dublettenwarnung');
    await neu(p, 'Neues Druckteil', 'Halter'); await p.getByLabel('Druckzeit von Halter in Minuten').fill('95'); wahr(await p.getByText('Geplante Druckzeit: 1 h 35 min').isVisible(), 'Druckzeit');
    await neu(p, 'Neuer Test', 'Dreht sauber'); gleich((await daten(p)).tests[0].ergebnis, 'offen', 'kein erfundenes Ergebnis');
    await p.getByRole('combobox', { name: 'Status', exact: true }).selectOption('teile'); await zu(p, 'werkstatt'); await p.getByRole('button', { name: /Wartet auf Teile/ }).click(); wahr(await p.getByText('Beispielprojekt').isVisible(), 'Filter');
    await zu(p, `projekt/${id}`); await p.getByRole('button', { name: 'Verwerfen und archivieren' }).click(); await zu(p, 'werkstatt'); await p.getByRole('button', { name: 'Aufklappen' }).click(); wahr(await p.getByText('Beispielprojekt').isVisible(), 'Archiv');
    await zu(p, `projekt/${id}`); await p.getByRole('button', { name: 'Projekt löschen' }).click(); gleich((await daten(p)).projekte.length, 0); gleich((await daten(p)).teile.length, 2, 'Teile bleiben'); await p.getByRole('button', { name: 'Rückgängig' }).click(); gleich((await daten(p)).projekte.length, 1);
  }],
  ['Tastatur: N, T, /, F, Esc und kein Auslösen beim Tippen', async (p) => {
    for (const [t, titel] of [['n', 'Neu eintragen'], ['t', 'Neu eintragen'], ['/', /Suche/]]) { await p.keyboard.press(t); wahr(await p.locator('dialog[open]').getByRole('heading', { name: titel }).isVisible(), t); await p.keyboard.press('Escape'); gleich(await p.locator('dialog[open]').count(), 0, `${t} Esc`); }
    await p.keyboard.press('f'); wahr(await p.locator('dialog.fokus[open]').isVisible(), 'f'); await p.keyboard.press('Escape');
    await p.getByRole('textbox', { name: 'Aufgabe für heute' }).pressSequentially('nft/'); gleich(await p.locator('dialog[open]').count(), 0); gleich(await p.getByRole('textbox', { name: 'Aufgabe für heute' }).inputValue(), 'nft/');
    await p.reload(); await p.keyboard.press('Tab'); gleich(await p.evaluate(() => document.activeElement.textContent), 'Zum Inhalt springen');
  }],
  ['Idee: erfassen, bewerten, in Projekt verwandeln', async (p) => {
    await p.keyboard.press('n'); await p.locator('dialog input').first().fill('Leuchtwürfel'); await p.keyboard.press('Enter'); await zu(p, 'ideen'); await p.getByRole('button', { name: /Leuchtwürfel/ }).click();
    for (const [n, w] of [['Nutzen', 7], ['Spaß', 9], ['Aufwand', 4]]) await p.getByRole('slider', { name: n }).fill(String(w)); wahr(await p.getByText('Wertung 12: Nutzen plus Spaß minus Aufwand.').isVisible(), 'Wertung');
    await p.getByRole('button', { name: 'In Projekt verwandeln' }).click(); const d = await daten(p); gleich([d.ideen.length, d.projekte.length, d.projekte[0].titel], [0, 1, 'Leuchtwürfel']); await p.getByRole('textbox', { name: 'Projektname' }).waitFor();
  }],
  ['Fokus-Timer: Start, Pause, Neuladen, Ablauf bucht 25 Minuten', async (p) => {
    const id = await schritt(p); await p.getByRole('button', { name: 'Fokus starten' }).click(); const uhr = p.locator('.fokus-uhr'); gleich(await uhr.innerText(), '25:00');
    await p.getByRole('button', { name: /^(Start|Starten|Los)/ }).click(); await p.clock.runFor(65_000); wahr(/^23:5\d$/.test(await uhr.innerText()), 'läuft'); await p.getByRole('button', { name: /Pause/ }).click(); const vorher = await uhr.innerText(); await p.clock.runFor(30_000); gleich(await uhr.innerText(), vorher, 'Pause hält');
    await p.getByRole('button', { name: /^(Weiter|Start)/ }).click(); await p.reload(); wahr(await p.locator('.timer-chip').isVisible(), 'läuft nach Neuladen weiter'); await p.clock.runFor(25 * 60_000); const z = (await daten(p)).zeiten; gleich(z.map((x) => [x.projektId, x.minuten]), [[id, 25]], 'Buchung');
  }],
  ['Suche findet Projekte, Aufgaben, Ideen und Teile', async (p) => {
    await schritt(p); await neu(p, 'Neues Teil', 'Beispielmagnet'); await zu(p, 'heute'); await neu(p, 'Aufgabe für heute', 'Beispielaufgabe'); await zu(p, 'ideen'); await neu(p, 'Was ist dir eingefallen?', 'Beispielidee');
    await p.locator('h1').click(); await p.keyboard.press('/'); await p.locator('dialog input').fill('beispiel'); gleich(await p.locator('dialog .treffer a').count(), 4);
  }],
  ['Leben: Gewohnheit „x von y Tagen“, Energie, private Werte erst auf Wunsch', async (p) => {
    await zu(p, 'leben'); await p.getByRole('button', { name: 'Dehnen' }).click(); await p.getByRole('checkbox', { name: 'Dehnen, Mi' }).click(); wahr(await p.getByText(/^1 von 5 Tagen$/).isVisible(), 'zählt ab Anlagetag'); gleich(await p.getByText('Stress', { exact: true }).count(), 0); await p.getByLabel('Anzeigen').check(); wahr(await p.getByRole('slider', { name: 'Stress' }).isVisible(), 'Stress');
    await p.getByRole('slider', { name: 'Morgens' }).fill('7'); gleich((await daten(p)).tage['2027-01-06'].energieMorgen, 7);
    await neu(p, 'Neuer Hinweis, startet um 20:00', 'Licht aus'); await zu(p, 'heute'); gleich(await p.getByText('Licht aus').count(), 0, 'vor 20 Uhr'); await p.clock.fastForward('12:10:00'); wahr(await p.getByText('Licht aus').isVisible(), 'nach 20 Uhr');
  }, { zeit: '2027-01-06T08:00:00' }],
  ['Woche: Zahlen stimmen, Rückblick und „Nicht diese Woche“ bleiben', async (p) => {
    await neu(p, 'Aufgabe für heute', 'X'); await p.getByRole('checkbox', { name: 'X erledigt' }).click(); await p.getByLabel('Geschlafene Stunden').fill('7.5'); await zu(p, 'woche'); wahr(await p.getByRole('heading', { name: 'Woche 1' }).isVisible(), 'KW'); wahr(await p.locator('tr.jetzt').getByText('50 %').isVisible(), '1 von 2'); wahr(await p.locator('tr.jetzt').getByText('7,5 h').isVisible(), 'Schlaf');
    await p.getByRole('textbox', { name: 'Was hängt und warum?' }).fill('Lieferung'); await neu(p, 'Bleibt liegen', 'Garage'); await p.reload(); gleich(await p.getByRole('textbox', { name: 'Was hängt und warum?' }).inputValue(), 'Lieferung'); wahr(await p.getByText('Garage').isVisible(), 'Liste');
    await p.getByRole('button', { name: 'Woche davor' }).click(); wahr(await p.getByRole('heading', { name: 'Woche 53' }).isVisible(), 'KW 53'); wahr(await p.getByText('noch nichts eingetragen').isVisible(), 'leer');
  }],
  ['Jahr: Meilensteine bewegen den Berg', async (p) => {
    await zu(p, 'jahr'); await neu(p, 'Was soll 2027 klappen?', 'Beispielziel'); for (const m of ['M1', 'M2', 'M3', 'M4']) await neu(p, 'Neuer Meilenstein', m); await p.getByRole('checkbox', { name: 'M1' }).click(); wahr(await p.getByRole('img', { name: 'Beispielziel: 25 Prozent des Wegs' }).isVisible(), '25'); gleich((await daten(p)).ziele[0].status, 'laeuft');
  }],
  ['Sichern, zurücksetzen mit Bestätigung, wieder einlesen', async (p) => {
    await neu(p, 'Aufgabe für heute', 'Wichtig'); await zu(p, 'einstellungen'); const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Sicherung herunterladen' }).click()]); gleich(d.suggestedFilename(), 'lifeos-sicherung-2027-01-04.json'); const pfad = await d.path();
    gleich(JSON.parse(await readFile(pfad, 'utf8')).aufgaben[0].text, 'Wichtig');
    await p.getByRole('button', { name: 'Zurücksetzen' }).click(); wahr(await p.getByRole('button', { name: 'Alles löschen' }).isDisabled(), 'gesperrt ohne Wort'); await p.locator('dialog input').fill('löschen'); await p.getByRole('button', { name: 'Alles löschen' }).click(); gleich((await daten(p)).aufgaben.length, 0);
    await p.locator('input[type=file]').setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{"hallo":1}') }); await p.getByRole('alert').waitFor(); gleich(await p.locator('dialog[open]').count(), 0);
    await p.locator('input[type=file]').setInputFiles(pfad); await p.getByRole('button', { name: 'Ersetzen' }).click(); gleich((await daten(p)).aufgaben[0].text, 'Wichtig');
  }],
  ['Projektliste ergänzen: neu, doppelt, kaputt', async (p) => {
    await zu(p, 'einstellungen'); const f = p.getByLabel('Projektliste als JSON'), k = p.getByRole('button', { name: 'Projekte ergänzen' }); const l = 'Hier:\n```json\n[{"name":"Probe A","art":"angepackt"},{"name":"Probe B","art":"idee"}]\n```';
    await f.fill(l); await k.click(); wahr(await p.getByText('2 neu, 0 gab es schon').isVisible(), 'neu'); await f.fill(l); await k.click(); wahr(await p.getByText('0 neu, 2 gab es schon').isVisible(), 'doppelt'); await f.fill('Quatsch'); await k.click(); wahr(await p.getByRole('alert').isVisible(), 'Fehler'); const d = await daten(p); gleich([d.projekte.length, d.ideen.length], [1, 1]);
  }],
  ['Übernahme-Link: zeigt Inhalt, behält Eigenes, räumt die Adresse auf, Rückgängig', async (p) => {
    await schritt(p);
    const code = await p.evaluate(async () => {
      const z = JSON.parse(localStorage.getItem('lifeos.v1')); z.projekte = [{ ...z.projekte[0], id: 'neu1', titel: 'Aus dem Link' }];
      const b = new Uint8Array(await new Response(new Blob([JSON.stringify({ zustand: z, alt: {} })]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
      return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    });
    await zu(p, `uebernahme/${code}`); await p.getByText('1 Projekte und 0 Ideen', { exact: true }).waitFor();
    gleich(await p.evaluate(() => location.hash), '#/uebernahme', 'Adresse'); gleich((await daten(p)).projekte.length, 1, 'vor dem Tippen');
    await p.getByRole('button', { name: 'Übernehmen' }).click(); await p.locator('h1', { hasText: 'Werkstatt' }).waitFor();
    gleich((await daten(p)).projekte.map((x) => x.titel), ['Beispielprojekt', 'Aus dem Link']);
    await p.getByRole('button', { name: 'Rückgängig' }).click(); gleich((await daten(p)).projekte.length, 1, 'Rückgängig');
    await zu(p, 'uebernahme/kaputt'); wahr(await p.getByText('Der Link ist unvollständig').isVisible(), 'Fehlertext');
  }],
  ['Automatische Zeitung: nur Deutsches, Original und übersetzte Zielseite', async (p, c) => {
    const a = (x) => ({ titel: 'T', url: 'https://beispiel.de/a', kurz: 'K', quelle: 'Q', rubrik: 'KI', ...x });
    await c.route(/zeitung\.json/, (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { stand: '2027-01-04T05:00:00Z', fehler: [], artikel: [a({ titel: 'Pappbecher macht Musik', original: 'Paper Cup', deutsch: true }), a({ titel: 'Only English', url: 'https://beispiel.de/b' }), a({ titel: 'Von Heise', url: 'https://beispiel.de/c', deutsch: true })] } }));
    await zu(p, 'zeitung'); await p.getByText('Pappbecher macht Musik').waitFor(); gleich(await p.locator('article').count(), 2, 'Artikel');
    wahr((await p.getByRole('link', { name: /Pappbecher/ }).getAttribute('href')).startsWith('https://translate.google.com/translate?sl=auto&tl=de&u=https%3A%2F%2Fbeispiel.de%2Fa'), 'Ziel auf Deutsch');
    gleich(await p.getByRole('link', { name: 'Original: Paper Cup' }).getAttribute('href'), 'https://beispiel.de/a'); gleich(await p.getByRole('link', { name: /Von Heise/ }).getAttribute('href'), 'https://beispiel.de/c');
  }],
  ['Zeitung: einlesen, merken, Mix, als Idee, offline, böse Links', async (p) => {
    await zu(p, 'zeitung'); wahr(await p.getByText('gerade nicht erreichbar').isVisible(), 'offline'); await p.getByRole('button', { name: 'Deutsche Ausgabe einlesen' }).click();
    await p.getByLabel('Ausgabe als JSON').fill('```json\n{"artikel":[{"titel":"Beispielartikel","quelle":"Test","url":"https://example.com/a","kurz":"Text","datum":"2027-01-04","rubrik":"Technik","aufhaenger":"Schau mal"},{"titel":"Böse","quelle":"Test","url":"javascript:alert(1)","kurz":"","datum":null,"rubrik":"KI"}]}\n```'); await p.getByRole('button', { name: 'Einlesen', exact: true }).click();
    gleich(await p.locator('a[href^="javascript"]').count(), 0); await p.getByRole('button', { name: 'Merken' }).first().click(); await p.getByRole('button', { name: 'Als Idee' }).first().click(); await p.getByRole('link', { name: 'Merkliste (1)' }).click(); await p.getByLabel('Sorte von Beispielartikel').selectOption('reichweite'); wahr(await p.getByText('1 von 5 im Vorrat').isVisible(), 'Mix'); gleich((await daten(p)).ideen[0].titel, 'Beispielartikel');
  }],
  ['Abendroutine: Vorschlag, offene Aufgabe auf morgen', async (p) => {
    await neu(p, 'Aufgabe für heute', 'Rest'); await p.getByRole('button', { name: 'Morgen planen' }).click(); await p.locator('dialog').getByRole('button', { name: 'Morgen', exact: true }).click(); await neu(p, 'Aufgabe für morgen', 'Frisch'); gleich((await daten(p)).aufgaben.map((a) => a.tag), ['2027-01-05', '2027-01-05']); await p.getByRole('button', { name: 'Fertig für heute' }).click(); gleich(await p.locator('dialog[open]').count(), 0);
  }, { zeit: '2027-01-04T21:00:00' }],
  ['Zwei Fenster gleichzeitig überschreiben sich nicht', async (p, c) => {
    const q = await c.newPage(); await q.goto(SEITE); await neu(p, 'Aufgabe für heute', 'Aus Fenster 1'); await q.getByRole('checkbox', { name: 'Aus Fenster 1 erledigt' }).waitFor(); await q.getByLabel('Ein Glas mehr').click(); const d = await daten(p); gleich([d.aufgaben.length, Object.values(d.tage)[0].wasser], [1, 1]);
  }],
  ['Handy: Leiste, Plus-Knopf, Mehr-Menü, keine Seitwärtsbewegung', async (p) => {
    await p.getByRole('button', { name: 'Neu eintragen' }).tap(); await p.locator('dialog input').first().fill('Unterwegs'); await p.locator('dialog button.haupt').tap(); await p.getByRole('button', { name: 'Mehr', exact: true }).tap(); await p.locator('dialog').getByRole('link', { name: 'Ideen' }).tap(); await p.locator('.idee-kopf', { hasText: 'Unterwegs' }).waitFor(); gleich(await p.locator('dialog[open]').count(), 0, 'Menü zu');
    await schrittHandy(p); for (const w of [412, 360, 320]) { await p.setViewportSize({ width: w, height: 800 }); for (const r of ['heute', 'werkstatt', 'werkstatt/teile', `projekt/${(await daten(p)).projekte[0].id}`, 'woche', 'planer', 'planer/2027-03', 'leben', 'leben/training', 'leben/vitamine', 'leben/essen', 'leben/einkauf', 'leben/wohnung', 'jahr', 'ideen', 'zeitung', 'synth', 'einstellungen']) { await zu(p, r); const b = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); wahr(b[0] <= b[1], `${r} ist bei ${w} zu breit: ${b}`); } }
  }, { handy: true }],
  ['Synth: Start klingt, Schritte liegen genau im Takt, Stopp und Seitenwechsel sind still', async (p) => {
    await zu(p, 'synth'); gleich(await pegel(p), 0, 'vorher still');
    await p.evaluate(() => { window.starts = []; const f = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (t) { if (this.type === 'square') window.starts.push(t); return f.call(this, t); }; });
    await p.getByRole('button', { name: 'Start', exact: true }).click(); await p.waitForTimeout(2600); wahr(await pegel(p) > 0.02, 'hörbar'); gleich(await p.locator('.kachel.jetzt').count(), 1, 'leuchtender Schritt'); gleich(new Set(await p.locator('.geraet .kachel').evaluateAll((l) => l.map((x) => x.offsetTop))).size, 1, '16 Schritte in einer Reihe');
    const abst = await p.evaluate(() => window.starts.filter((t) => t > 0).map((t, i, a) => t - a[i - 1]).slice(1)), s = 60 / 84 / 4; // Muster 1: jeder zweite Schritt klingt
    wahr(abst.length >= 4 && abst.every((d) => Math.abs(d - 2 * s) < 0.002), `Abstände ${abst.map((x) => x.toFixed(3))} statt ${(2 * s).toFixed(3)}`);
    await p.getByRole('button', { name: 'Stopp' }).click(); await p.waitForTimeout(250); gleich([await p.locator('.kachel.jetzt').count(), await p.locator('.klaviatur .an').count()], [0, 0], 'Lichter aus');
    await p.getByRole('button', { name: 'Start', exact: true }).click(); await p.waitForTimeout(200); await zu(p, 'heute'); const n = await p.evaluate(() => window.starts.length); await p.waitForTimeout(700); gleich(await p.evaluate(() => window.starts.length), n, 'nach Seitenwechsel'); await zu(p, 'synth'); await p.getByRole('button', { name: 'Start', exact: true }).waitFor();
  }],
  ['Synth: Computertasten spielen, ohne Fenster zu öffnen, Loslassen und Fensterwechsel lassen nichts hängen', async (p) => {
    await zu(p, 'synth'); await p.keyboard.down('f'); await p.keyboard.down('t'); gleich(await leuchtet(p), ['F3', 'Fis3']); gleich(await p.locator('dialog[open]').count(), 0, 'Fenster'); await p.waitForTimeout(200); wahr(await pegel(p) > 0.02, 'hörbar');
    await p.keyboard.up('f'); gleich(await leuchtet(p), ['Fis3']); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); gleich(await leuchtet(p), []); await p.keyboard.up('t');
    await p.keyboard.press('x'); await p.keyboard.down('a'); gleich(await leuchtet(p), ['C4'], 'Oktave höher'); await p.keyboard.up('a');
    await p.keyboard.press('Space'); await p.getByRole('button', { name: 'Stopp' }).waitFor(); await p.keyboard.press('Space'); await p.getByRole('button', { name: 'Start', exact: true }).waitFor();
    await p.getByLabel('Name für einen neuen Klang').pressSequentially('fast'); gleich([await p.getByLabel('Name für einen neuen Klang').inputValue(), await leuchtet(p)], ['fast', []], 'Tippen bleibt Tippen');
    await p.locator('h1').click(); await p.keyboard.press('n'); await p.locator('dialog[open]').waitFor(); await p.keyboard.press('Escape'); await zu(p, 'heute'); await p.keyboard.press('t'); await p.locator('dialog[open]').waitFor();
  }],
  ['Synth: Regler ziehen, Pfeiltasten, Doppelklick, Display, Neuladen', async (p) => {
    await zu(p, 'synth'); const f = p.getByRole('slider', { name: 'Filter', exact: true }), b = await f.boundingBox(), w = async () => Number(await f.getAttribute('aria-valuenow'));
    gleich(await w(), 50); await p.mouse.move(b.x + b.width / 2, b.y + 60); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2, b.y + 20, { steps: 4 }); await p.mouse.up(); const hoch = await w(); wahr(hoch > 60 && hoch < 80, `gezogen ${hoch}`);
    gleich(await p.locator('.ablesung b').innerText(), 'Filter'); await f.press('End'); gleich(await f.getAttribute('aria-valuetext'), '16 kHz'); await p.waitForTimeout(350); await p.reload(); gleich(await w(), 100, 'nach Neuladen'); await f.dblclick(); gleich(await w(), 50, 'Doppelklick');
    const a = p.getByRole('slider', { name: 'Echo-Abstand' }); await a.press('ArrowUp'); gleich(await a.getAttribute('aria-valuetext'), '1/4'); await p.getByRole('button', { name: 'Zurück zum Original' }).click(); gleich(await a.getAttribute('aria-valuetext'), '1/8 punktiert'); gleich(await p.getByRole('slider').count(), 35, 'Regler');
    await p.getByRole('radio', { name: 'Trompete' }).click(); gleich(await p.getByRole('radio', { name: 'Trompete' }).getAttribute('aria-checked'), 'true'); await p.getByRole('radio', { name: 'Chorus 2' }).click(); gleich(await p.getByRole('radio', { name: 'Chorus 2' }).getAttribute('aria-checked'), 'true');
  }],
  ['Synth: Schritte setzen, Akkord und Arpeggio', async (p) => {
    await zu(p, 'synth'); const k = (n, t) => p.getByRole('button', { name: `Schritt ${n}, Ton ${t}`, exact: true }); await k(2, 'C3').click(); gleich(await k(2, 'C3').getAttribute('aria-pressed'), 'true'); await k(2, 'C3').press('ArrowUp'); gleich(await k(2, 'Cis3').count(), 1);
    const b = await k(2, 'Cis3').boundingBox(); await p.mouse.move(b.x + 10, b.y + 60); await p.mouse.down(); await p.mouse.move(b.x + 10, b.y + 30, { steps: 3 }); await p.mouse.up(); gleich(await k(2, 'Fis3').getAttribute('aria-pressed'), 'true', 'gezogen'); await k(2, 'Fis3').click(); gleich(await k(2, 'Fis3').getAttribute('aria-pressed'), 'false');
    await p.waitForTimeout(500); await p.getByRole('button', { name: /^Akkord/ }).click(); await p.keyboard.down('a'); gleich(await leuchtet(p), ['C3', 'E3', 'G3'], 'Dur'); await p.keyboard.up('a');
    await p.getByRole('button', { name: /^Arpeggio/ }).click(); await p.keyboard.down('a'); const gesehen = new Set(); for (let i = 0; i < 40; i++) { const l = await leuchtet(p); wahr(l.length < 2, `einzeln: ${l}`); l.forEach((x) => gesehen.add(x)); await p.waitForTimeout(20); } gleich([...gesehen].sort(), ['C3', 'E3', 'G3'], 'Arpeggio'); await p.keyboard.up('a'); await p.waitForTimeout(400); gleich(await leuchtet(p), []);
  }],
  ['Synth: eigenen Klang speichern, umbenennen, ändern, löschen, zurückholen', async (p) => {
    await zu(p, 'synth'); await p.getByRole('button', { name: 'Kirmes' }).click(); gleich(await p.locator('.klangname').innerText().then((t) => t.replace(/\s+/g, ' ').trim()), '09 Kirmes'); await p.getByRole('slider', { name: 'Zerre' }).press('End'); await neu(p, 'Name für einen neuen Klang', 'Beispielklang');
    let d = await daten(p); gleich([d.klaenge.length, d.klaenge[0].name, d.klaenge[0].werte.zerre], [1, 'Beispielklang', 1]); await p.getByRole('textbox', { name: 'Name des Klangs' }).fill('Brummer'); await p.keyboard.press('Enter'); await p.getByRole('slider', { name: 'Zerre' }).press('Home'); await p.getByRole('button', { name: 'Änderungen speichern' }).click();
    d = await daten(p); gleich([d.klaenge[0].name, d.klaenge[0].werte.zerre], ['Brummer', 0]); await p.reload(); await p.locator('.klangname strong', { hasText: 'Brummer' }).waitFor(); await p.getByRole('button', { name: 'Klang Brummer löschen' }).click(); gleich((await daten(p)).klaenge.length, 0); await p.getByRole('button', { name: 'Rückgängig' }).click(); gleich((await daten(p)).klaenge.length, 1);
    await p.getByRole('button', { name: 'Nächster Klang' }).click(); await p.locator('.klangname strong', { hasText: 'Rheinufer bei Nacht' }).waitFor();
  }],
  ['Synth am Handy: vier Felder, Tasten tippen und wischen, Tasten immer im Bild', async (p) => {
    await p.getByRole('button', { name: 'Mehr', exact: true }).tap(); await p.locator('dialog').getByRole('link', { name: 'Synth' }).tap(); await p.locator('.geraet').waitFor(); await p.waitForTimeout(150); gleich(await p.locator('.klaviatur button:visible').count(), 13, 'Tasten');
    for (const [b, r] of [['Glas', 'Helligkeit'], ['Samt', 'Filter'], ['Takt', 'Swing'], ['Mischen', 'Mischung']]) { await p.locator('.blaetter').getByRole('button', { name: b }).tap(); wahr(await p.getByRole('slider', { name: r, exact: true }).isVisible(), b); const k = await p.locator('.klaviatur').boundingBox(), u = await p.locator('nav.unten').boundingBox(); wahr(k.y + k.height <= u.y + 1, `${b}: Tasten verdeckt`); }
    const t = async (n) => { const b = await p.getByRole('button', { name: n, exact: true }).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height - 15 }; }, c = await p.context().newCDPSession(p), sende = (type, touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints });
    const [e, g, h] = [await t('E3'), await t('G3'), await t('A3')]; await sende('touchStart', [{ ...e, id: 1 }]); await sende('touchStart', [{ ...e, id: 1 }, { ...g, id: 2 }]); gleich(await leuchtet(p), ['E3', 'G3'], 'zwei Finger'); await sende('touchMove', [{ ...e, id: 1 }, { ...h, id: 2 }]); gleich(await leuchtet(p), ['E3', 'A3'], 'wischen'); await p.waitForTimeout(150); wahr(await pegel(p) > 0.02, 'hörbar'); await sende('touchEnd', []); gleich(await leuchtet(p), []);
  }, { handy: true }],
  ['Planer: Termin eintragen, Monat und Rhythmus, steht unter Heute und in der Woche', async (p) => {
    await zu(p, 'planer'); await p.getByRole('button', { name: /^Mittwoch, 6\. Januar 2027/ }).click(); await p.getByRole('heading', { name: 'Mittwoch, 6. Januar 2027' }).waitFor(); await p.getByRole('textbox', { name: 'Neuer Termin' }).fill('Probetermin'); await p.getByLabel('Uhrzeit').fill('18:30'); await p.getByRole('button', { name: /eintragen$/ }).click();
    gleich((await daten(p)).termine.map((t) => [t.titel, t.datum, t.zeit]), [['Probetermin', '2027-01-06', '18:30']]); wahr(await p.getByRole('button', { name: /^Mittwoch, 6\. Januar 2027: Probetermin/ }).isVisible(), 'im Kalender');
    await p.getByRole('textbox', { name: 'Schwerpunkt im Januar' }).fill('Ein Regal bauen'); await p.getByRole('textbox', { name: 'Rhythmus am Mo' }).fill('Werkstatt'); await p.getByRole('textbox', { name: 'Rhythmus am Mo' }).blur();
    await zu(p, 'heute'); const k = p.locator('.tagesplan'); for (const t of ['Werkstatt', 'Ein Regal bauen', 'Probetermin, in 2 Tagen']) wahr(await k.getByText(t).isVisible(), t);
    await zu(p, 'woche'); wahr(await p.getByText('18:30 Probetermin').isVisible(), 'Woche'); await zu(p, 'planer/2027-05'); wahr(await p.getByRole('button', { name: /7\. Mai 2027: Brückentag/ }).isVisible(), 'Brückentag');
  }],
  ['Tagesfeld: erkennt mehreres auf einmal, ein Rückgängig nimmt alles zurück', async (p) => {
    await neu(p, 'Wie läuft dein Tag?', '2 Gläser Wasser, 30 g Eiweiß, Regal streichen, morgen 14 Uhr Probetermin, Milch kaufen'); let d = await daten(p);
    gleich([d.tage['2027-01-04'], d.aufgaben[0].text, d.termine[0].datum, d.termine[0].zeit, d.einkauf[0].text], [{ wasser: 2, eiweiss: 30 }, 'Regal streichen', '2027-01-05', '14:00', 'Milch']);
    await p.getByRole('button', { name: 'Rückgängig' }).click(); d = await daten(p); gleich([d.aufgaben.length, d.termine.length, d.einkauf.length, d.tage['2027-01-04']?.wasser ?? null], [0, 0, 0, null]);
  }],
  ['Training am Körper bauen: Muskel antippen, Übungen wählen, heute abhaken', async (p) => {
    await zu(p, 'leben/training'); const brust = p.getByRole('button', { name: 'Brust, vorne' }); await brust.click({ force: true }); gleich(await brust.getAttribute('aria-pressed'), 'true', 'Brust gewählt'); gleich(await p.locator('.uebungs-karte.an').count(), 1, 'erste Übung liegt bereit');
    await p.getByRole('button', { name: 'Trizeps, hinten' }).focus(); await p.keyboard.press('Enter'); gleich(await p.locator('.uebungs-karte.an').count(), 2, 'auch per Tastatur');
    await p.getByRole('button', { name: 'Training erstellen (2)' }).click(); let d = await daten(p); gleich([d.trainings.length, d.trainings[0].name, d.trainings[0].uebungen.length, d.trainings[0].tage], [1, 'Brust und Trizeps', 2, [1]]);
    await p.getByRole('button', { name: 'Bauch', exact: true }).click(); await p.getByLabel('Wohin damit?').selectOption(d.trainings[0].id); await p.getByRole('button', { name: 'Hinzufügen (1)' }).click(); gleich((await daten(p)).trainings[0].uebungen.length, 3, 'zu bestehendem Training');
    await zu(p, 'heute'); const b = await p.locator('.training-heute .uebungsfigur').boundingBox(); wahr(b.width < 260, `Figur zu breit: ${b.width}`); wahr(await p.getByRole('img', { name: '0 von 3 geschafft' }).isVisible(), 'Fortschritt');
    await zu(p, 'leben/training'); await p.getByRole('checkbox').first().click(); await zu(p, 'leben/training'); wahr(await p.locator('.baukasten .muskel.trainiert').count() > 0, 'trainierte Muskeln leuchten');
  }],
  ['Aussehen: weißes Glas ist Vorgabe, Wechsel bleibt nach dem Neuladen', async (p) => {
    const a = () => p.evaluate(() => document.documentElement.dataset.aussehen); gleich(await a(), 'glas'); wahr(await p.evaluate(() => matchMedia('(prefers-reduced-motion: no-preference)').matches), 'Bewegung erlaubt');
    await zu(p, 'einstellungen'); await p.getByText('Blaues Glas', { exact: true }).click(); gleich(await a(), 'blau'); await p.waitForTimeout(400); await p.reload(); await p.locator('main h1').waitFor(); gleich(await a(), 'blau', 'nach Neuladen');
  }],
  ['Training, Vitamine, Eiweiß', async (p) => {
    await zu(p, 'leben/training'); await neu(p, 'Name des Trainings', 'Ganzkörper'); await neu(p, 'Neue Übung', 'Kniebeuge'); await p.getByLabel('Gewicht Kniebeuge').fill('42.5'); wahr(await p.getByText('Heute dran').isVisible(), 'heute dran');
    await zu(p, 'leben/vitamine'); await p.getByRole('button', { name: 'Vitamin D', exact: true }).click(); await p.getByRole('button', { name: 'Vitamin D genommen' }).click();
    await zu(p, 'heute'); wahr(await p.getByText('1 von 1 Übungen').isVisible(), 'Übungen'); gleich(await p.getByRole('button', { name: 'Vitamin D genommen' }).getAttribute('aria-pressed'), 'true'); await p.getByRole('button', { name: '30 Gramm Eiweiß mehr' }).click();
    const t = (await daten(p)).tage['2027-01-04']; gleich([Object.values(t.uebungen), t.mittel.length, t.eiweiss], [[42.5], 1, 30]);
    await p.clock.setFixedTime(new Date('2027-01-11T08:00:00+01:00')); await p.reload(); await zu(p, 'leben/training'); wahr(await p.getByText('Zuletzt 42,5 kg am 4.1.').isVisible(), 'letztes Gewicht');
  }],
  ['Essen: Rezept, Wochenplan, Einkaufsliste', async (p) => {
    await zu(p, 'leben/essen'); await neu(p, 'Neues Rezept', 'Testpfanne'); await p.locator('summary', { hasText: 'Testpfanne' }).click(); await p.getByRole('textbox', { name: 'Zutaten Testpfanne' }).fill('400 g Reis\n1 Dose Bohnen'); await p.getByRole('textbox', { name: 'Zutaten Testpfanne' }).blur();
    for (const t of [/^Abend am Mo/, /^Abend am Di/]) await p.getByLabel(t).selectOption({ label: 'Testpfanne' }); await zu(p, 'leben/einkauf'); wahr(await p.getByText('800 g').isVisible(), 'Menge'); await p.getByRole('checkbox', { name: 'Reis im Wagen' }).click();
    await p.reload(); gleich(await p.getByRole('checkbox', { name: 'Reis im Wagen' }).getAttribute('aria-checked'), 'true'); await zu(p, 'heute'); wahr(await p.locator('.tagesplan').getByText('Testpfanne').isVisible(), 'unter Heute');
  }],
  ['Wohnung: nur echte Webadressen, Knopf unter Heute', async (p) => {
    await zu(p, 'leben/wohnung'); await neu(p, 'Adresse der Haussteuerung', 'javascript:alert(1)'); gleich((await daten(p))?.einstellungen.wohnungUrl ?? '', ''); await neu(p, 'Adresse der Haussteuerung', 'haus.local:8123');
    await zu(p, 'heute'); gleich(await p.getByRole('link', { name: 'Wohnung steuern' }).getAttribute('href'), 'http://haus.local:8123/');
  }],
  ['Aussehen umschalten bleibt nach dem Neuladen', async (p) => {
    await zu(p, 'einstellungen'); await p.getByRole('button', { name: 'Nacht und Orange' }).click(); await p.reload(); await p.locator('main h1').waitFor(); await p.waitForTimeout(100); gleich(await p.evaluate(() => document.documentElement.dataset.aussehen), 'nacht');
  }],
  ['Weniger Bewegung: Animationen sind aus', async (p) => { gleich(await p.evaluate(() => getComputedStyle(document.querySelector('.ring-wert')).transitionDuration), '0s'); }, { ruhig: true }],
];
async function schrittHandy(p) { await p.getByRole('button', { name: 'Neu eintragen' }).tap(); await p.getByRole('radio', { name: 'Projekt' }).tap(); await p.locator('dialog input').first().fill('EinUnglaublichLangerProjektnameOhneLeerzeichenZumTesten'); await p.locator('dialog button.haupt').tap(); }

const nur = process.argv[2];
const warte = faelle.filter(([n]) => !nur || n.includes(nur));
await Promise.all(Array.from({ length: 4 }, async () => { while (warte.length) await pruefe(...warte.shift()); }));
await browser.close();
for (const [ok, name, grund] of ergebnisse) console.log(`${ok ? 'OK    ' : 'FEHLER'} ${name}${grund ? `\n       ${grund}` : ''}`);
const schlecht = ergebnisse.filter(([ok]) => !ok).length;
console.log(`\n${ergebnisse.length - schlecht} von ${ergebnisse.length} bestanden`);
process.exit(schlecht ? 1 : 0);
