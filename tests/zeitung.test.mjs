import { describe, expect, it } from 'vitest';
import { ganzeSaetze, uebersetzeAlle } from '../scripts/deutsch.mjs';

const starter = (f = async (t) => `DE ${t}`) => { const s = { gestartet: 0, texte: [] }; s.start = async () => { s.gestartet++; return { uebersetze: async (t) => { s.texte.push(t); return f(t); }, ende: async () => {} }; }; return s; };
const en = { titel: 'Paper Cup', url: 'https://a.de/1', kurz: 'A cup that plays music.', quelle: 'Hackaday' };

describe('Zeitung auf Deutsch', () => {
  it('lässt abgehackte Satzreste weg', () => {
    const satz = 'Das ist ein vollständiger Satz mit mehr als fünfzig Zeichen Länge.';
    expect(ganzeSaetze(`${satz} Und dann …`)).toBe(satz); expect(ganzeSaetze(`${satz} Und …read more `)).toBe(satz); expect(ganzeSaetze('Nur ein Rest …')).toBe('Nur ein Rest …');
  });
  it('übersetzt Fremdes, lässt Deutsches und Projektnamen in Ruhe', async () => {
    const s = starter(), { fertig, offen } = await uebersetzeAlle([en, { titel: 'Hallo', url: 'https://a.de/2', kurz: 'Text', deutsch: true }, { titel: 'wer/super-tool', url: 'https://a.de/3', kurz: 'A tool (1.234 Sterne, neu seit 01.12.)', quelle: 'GitHub' }], [], s.start);
    expect(offen).toBe(0); expect(fertig.every((a) => a.deutsch)).toBe(true);
    expect(fertig.map((a) => a.titel)).toEqual(['DE Paper Cup', 'Hallo', 'super-tool']);
    expect(fertig[2].kurz).toBe('DE A tool (1.234 Sterne, neu seit 01.12.)'); expect(fertig[0].original).toBe('Paper Cup');
  });
  it('nutzt frühere Übersetzungen, auch wenn sich nur die Sterne ändern', async () => {
    const a = { titel: 'tool', name: true, url: 'https://a.de/3', kurz: 'A tool', zusatz: '(1 Sterne)', quelle: 'GitHub' };
    const eins = await uebersetzeAlle([a, en], [], starter().start), alt = JSON.parse(JSON.stringify(eins.fertig));
    const s = starter(), zwei = await uebersetzeAlle([{ ...a, zusatz: '(9 Sterne)' }, alt[1]], alt, s.start);
    expect(s.gestartet).toBe(0); expect(zwei.fertig[0].kurz).toBe('DE A tool (9 Sterne)'); expect(zwei.fertig[1]).toEqual(alt[1]);
  });
  it('zeigt nie Unübersetztes, wenn das Modell ausfällt', async () => {
    const de = { titel: 'Hallo', url: 'https://a.de/2', kurz: 'Text', deutsch: true };
    expect(await uebersetzeAlle([en, de], [], async () => { throw new Error('kein Modell'); })).toEqual({ fertig: [de], offen: 1 });
    expect((await uebersetzeAlle([en, de], [], starter(async () => { throw new Error('Murks'); }).start)).offen).toBe(1);
  });
});
