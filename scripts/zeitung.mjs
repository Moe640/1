// Holt die frei lesbaren Quellen und schreibt public/zeitung.json.
// Fällt eine Quelle aus, erscheint der Rest trotzdem und die Zeitung nennt die fehlende.
// Fremdsprachige Artikel werden vor dem Veröffentlichen übersetzt. Was nicht auf Deutsch vorliegt, erscheint nicht.
import { mkdir, writeFile } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';
import { uebersetzeAlle } from './deutsch.mjs';
import { starteUebersetzer } from './uebersetzer/uebersetzen.mjs';

const ALT = 'https://moe640.github.io/1/zeitung.json'; // letzte Ausgabe, damit Artikel 10 Tage lang stehen bleiben
const TAGE = 10;
const heute = new Date();
const vor = (n) => new Date(heute.getTime() - n * 864e5).toISOString().slice(0, 10);
const AGENT = { 'user-agent': 'life-os-zeitung/1.0', accept: '*/*' };

const hole = async (url, kopf = {}) => {
  const a = await fetch(url, { headers: { ...AGENT, ...kopf }, signal: AbortSignal.timeout(20_000) });
  if (!a.ok) throw new Error(`HTTP ${a.status}`);
  return a;
};
const text = (x) => (typeof x === 'object' && x !== null ? (x['#text'] ?? '') : (x ?? '')).toString();
const sauber = (x, max = 260) => {
  const t = text(x).replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/(\s*…\s*|\.{3}\s*)?read more\s*$/i, ' …').trim();
  return t.length > max ? `${t.slice(0, t.lastIndexOf(' ', max))} …` : t;
};
const tag = (x) => { const d = new Date(text(x)); return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10); };
const liste = (x) => (Array.isArray(x) ? x : x ? [x] : []);

const feed = async (url, quelle, rubrik, max, filter = () => true, deutsch = false) => {
  const x = new XMLParser({ ignoreAttributes: false }).parse(await (await hole(url)).text());
  const roh = liste(x.rss?.channel?.item ?? x.feed?.entry);
  return roh.map((i) => {
    const l = liste(i.link), link = typeof l[0] === 'string' ? l[0] : (l.find((y) => y['@_rel'] !== 'self') ?? {})['@_href'];
    return { titel: sauber(i.title, 160), url: link, kurz: sauber(i.description ?? i.summary ?? i.content), datum: tag(i.pubDate ?? i.published ?? i.updated), quelle, rubrik, deutsch: deutsch || undefined };
  }).filter((a) => a.titel && a.url && filter(a)).slice(0, max);
};
const github = async (suche, rubrik, max, sort = 'stars') => {
  const kopf = { accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) };
  const j = await (await hole(`https://api.github.com/search/repositories?q=${encodeURIComponent(suche)}&sort=${sort}&order=desc&per_page=${max}`, kopf)).json();
  return j.items.map((r) => ({ titel: r.name, name: true, url: r.html_url, kurz: sauber(r.description ?? ''), zusatz: `(${r.stargazers_count.toLocaleString('de-DE')} Sterne, neu seit ${r.created_at.slice(8, 10)}.${r.created_at.slice(5, 7)}.)`, datum: null, quelle: 'GitHub', rubrik }));
};
const spaces = async () => {
  const j = await (await hole('https://huggingface.co/api/spaces?sort=trendingScore&direction=-1&limit=20&full=true')).json();
  return j.map((s) => ({ titel: sauber(s.cardData?.title || s.id, 160), url: `https://huggingface.co/spaces/${s.id}`, kurz: sauber(s.cardData?.short_description ?? ''), zusatz: `(${s.likes} Likes)`, datum: null, quelle: 'Hugging Face', rubrik: 'KI' }))
    .filter((a) => a.kurz).slice(0, 8);
};
const technik = /\b(ki|ai|smart|3d|druck|robot|esp32|raspberry|arduino|matter|home assistant|gadget|akku|sensor|drohne|open.?source|llm|solar|balkonkraftwerk)/i;

const quellen = {
  Hackaday: () => feed('https://hackaday.com/blog/feed/', 'Hackaday', 'Basteln', 7),
  BerryBase: () => feed('https://blog.berrybase.de/feed/', 'BerryBase', 'Basteln', 5, () => true, true),
  Heise: () => feed('https://www.heise.de/rss/heise-atom.xml', 'Heise', 'Technik', 6, (a) => technik.test(a.titel), true),
  Kickstarter: () => feed('https://www.kickstarter.com/projects/feed.atom', 'Kickstarter', 'Crowdfunding', 6, (a) => technik.test(`${a.titel} ${a.kurz}`)),
  'GitHub-Aufsteiger': () => github(`created:>${vor(21)} stars:>200`, 'Aufsteiger', 6),
  'Claude-Code-Projekte': () => github(`topic:claude-code created:>${vor(45)}`, 'Claude Code', 5),
  'ESP32 und 3D-Druck': async () => [...await github(`topic:esp32 created:>${vor(60)}`, 'Basteln', 3), ...await github(`topic:3d-printing created:>${vor(60)}`, '3D-Druck', 3)],
  'Hugging Face': spaces,
};

const fehler = [], neu = [];
await Promise.all(Object.entries(quellen).map(async ([name, f]) => {
  try { const a = await f(); console.log(`${name}: ${a.length}`); neu.push(...a); }
  catch (e) { console.log(`${name}: Fehler, ${e.message}`); fehler.push(name); }
}));
let alt = [];
try { alt = (await (await hole(ALT)).json()).artikel ?? []; } catch { console.log('Keine frühere Ausgabe gefunden.'); }

const heuteIso = vor(0), frueher = new Map(alt.map((a) => [a.url, a.geholt ?? heuteIso])), gesehen = new Set();
const artikel = [...neu, ...alt].filter((a) => /^https?:\/\//.test(a.url) && !gesehen.has(a.url) && gesehen.add(a.url))
  .filter((a) => a.kurz && !/uncensored|nsfw/i.test(`${a.titel} ${a.kurz}`))
  .map((a) => ({ ...a, geholt: frueher.get(a.url) ?? heuteIso })) // so verschwinden auch Artikel ohne Datum nach ein paar Tagen
  .filter((a) => a.geholt >= vor(TAGE)).slice(0, 140);
// Reihum mischen, damit nicht eine Quelle die Titelseite füllt.
const stapel = Object.values(Object.groupBy(artikel, (a) => a.quelle + a.rubrik)).map((s) => s.sort((a, b) => (b.datum ?? '').localeCompare(a.datum ?? '')));
const gemischt = [];
while (stapel.some((s) => s.length)) for (const s of stapel) if (s.length) gemischt.push(s.shift());

// Zuerst das, was schon deutsch ist, als Rückfalllösung: Bricht das Modell ab, erscheint trotzdem eine Ausgabe.
const schreibe = (artikel, hinweis) => writeFile('public/zeitung.json', JSON.stringify({ stand: heute.toISOString(), fehler: [...fehler, ...hinweis].sort(), artikel }));
await mkdir('public', { recursive: true });
await schreibe(gemischt.filter((a) => a.deutsch), ['Übersetzung']);
const { fertig, offen } = await uebersetzeAlle(gemischt, alt, starteUebersetzer);
if (!fertig.length) throw new Error('Kein einziger Artikel liegt auf Deutsch vor.');
await schreibe(fertig, offen ? [`Übersetzung (${offen} Artikel fehlen)`] : []);
console.log(`${fertig.length} Artikel geschrieben, ${offen} ohne Übersetzung weggelassen.`);
