import { describe, expect, it } from 'vitest';
import { einkaufsliste, gerichtAm, leseZutat, letztesGewicht, planWoche, trainingsAm } from '../src/lib/alltag';
import { pruefeZustand } from '../src/lib/importieren';
import { brueckentag, demnaechst, feiertage, monatsblatt, monatVerschoben, ostern, termineAm } from '../src/lib/planer';
import { alsText, leseTag, trageEin } from '../src/lib/tagfeld';
import { leer, type Termin, type Zustand } from '../src/lib/typen';

const termin = (t: Partial<Termin>): Termin => ({ id: 'a', titel: 'Beispiel', datum: '2027-03-05', bis: null, zeit: '', art: 'termin', jaehrlich: false, notiz: '', ...t });
const mit = (x: Partial<Zustand>): Zustand => ({ ...leer(), ...x });
const HEUTE = '2027-01-04'; // Montag

describe('Kalender', () => {
  it('kennt Ostern und die Feiertage in NRW', () => {
    expect([2024, 2025, 2026, 2027, 2038].map(ostern)).toEqual(['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2038-04-25']);
    expect(Object.keys(feiertage(2027)).sort()).toEqual(['2027-01-01', '2027-03-26', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-17', '2027-05-27', '2027-10-03', '2027-11-01', '2027-12-25', '2027-12-26']);
  });
  it('findet Brückentage', () => { expect(['2027-05-07', '2027-05-28', '2027-05-05', '2027-03-26'].map(brueckentag)).toEqual([true, true, false, false]); });
  it('füllt das Monatsblatt von Montag bis Sonntag', () => {
    const b = monatsblatt('2027-08'); expect([b[0], b.at(-1), b.length]).toEqual(['2027-07-26', '2027-09-05', 42]); expect(monatsblatt('2027-02').length).toBe(28);
    expect([monatVerschoben('2027-01', -1), monatVerschoben('2027-12', 1)]).toEqual(['2026-12', '2028-01']);
  });
  it('zeigt mehrtägige und jährliche Termine', () => {
    const z = mit({ termine: [termin({ id: 'm', datum: '2027-07-09', bis: '2027-07-11' }), termin({ id: 'g', datum: '2020-07-10', jaehrlich: true }), termin({ id: 's', datum: '2026-12-30', bis: '2027-01-02', jaehrlich: true }), termin({ id: 'f', datum: '2024-02-29', jaehrlich: true })] });
    const am = (t: string) => termineAm(z, t).map((x) => x.id);
    expect(am('2027-07-10').sort()).toEqual(['g', 'm']); expect(am('2027-07-12')).toEqual([]); expect(am('2028-01-01')).toEqual(['s']); expect(am('2027-02-28')).toEqual(['f']); expect(am('2019-07-10')).toEqual([]);
    expect(demnaechst(z, HEUTE, 2).map((x) => x.datum)).toEqual(['2027-02-28', '2027-07-09']);
  });
  it('wirft Termine ohne echtes Datum weg', () => {
    const z = pruefeZustand({ ...leer(), termine: [termin({}), termin({ id: 'b', datum: '2027-02-30' }), { ...termin({ id: 'c' }), zeit: 'abends', art: 'quatsch', bis: '2027-01-01' }] });
    expect(z.termine.map((t) => [t.id, t.zeit, t.art, t.bis])).toEqual([['a', '', 'termin', null], ['c', '', 'termin', null]]);
  });
});

describe('Alltag', () => {
  it('wechselt Woche A und B, auch rückwärts', () => { expect(['2026-12-28', '2027-01-04', '2027-01-10', '2027-01-11', '2027-01-18'].map(planWoche)).toEqual(['B', 'A', 'A', 'B', 'A']); });
  it('liest Zutaten und fasst sie zusammen', () => {
    expect(leseZutat('0,5 kg Reis')).toEqual({ menge: 500, einheit: 'g', name: 'Reis' }); expect(leseZutat('2 große Zwiebeln')).toEqual({ menge: 2, einheit: '', name: 'große Zwiebeln' }); expect(leseZutat('Salz')).toEqual({ menge: null, einheit: '', name: 'Salz' });
    const r = (id: string, zutaten: string, portionen = 1) => ({ id, name: id, portionen, minuten: null, zutaten, schritte: '' });
    const z = mit({ rezepte: [r('x', '800 g Reis\nSalz', 2), r('y', '0,4 kg Reis\n1 Dose Bohnen')], essensplan: { 'A1-abend': 'x', 'A2-abend': 'y' } });
    expect(einkaufsliste(z, ['2027-01-04', '2027-01-05']).map((p) => [p.name, p.menge])).toEqual([['Bohnen', '1 Dose'], ['Reis', '1,2 kg'], ['Salz', '']]);
    expect([gerichtAm(z, '2027-01-05', 'mittag'), gerichtAm(z, '2027-01-06', 'mittag'), gerichtAm(z, '2027-01-05', 'abend')]).toEqual(['Rest x', '', 'y']);
  });
  it('findet Training und letztes Gewicht', () => {
    const z = mit({ trainings: [{ id: 't', name: 'A', tage: [1], uebungen: [] }], tage: { '2026-12-28': { uebungen: { u: 40 } }, '2027-01-02': { uebungen: { u: null } } } });
    expect([trainingsAm(z, HEUTE).length, trainingsAm(z, '2027-01-05').length, letztesGewicht(z, 'u', HEUTE)]).toEqual([1, 0, { kg: 40, tag: '2026-12-28' }]);
  });
});

describe('Feld „Wie läuft dein Tag?“', () => {
  const z = mit({ mittel: [{ id: 'd', name: 'Vitamin D', menge: '', wann: 'morgens' }] });
  const lies = (s: string) => leseTag(s, z, HEUTE).map((e) => alsText(e, HEUTE));
  it.each([
    ['2 Gläser Wasser und 30 g Eiweiß', ['2 Gläser Wasser', '30 g Eiweiß']], ['1,5 l Wasser, 7,5 h geschlafen', ['6 Gläser Wasser', '7,5 h Schlaf']],
    ['müde; vitamin d genommen', ['Rauher Tag', 'Vitamin D genommen']], ['Milch kaufen', ['Einkauf: Milch']], ['Mama und Papa anrufen', ['Mama und Papa anrufen']],
    ['morgen Keller aufräumen', ['Morgen: Keller aufräumen']], ['Freitag 14 Uhr Zahnarzt', ['Fr 8.1.: 14:00 Zahnarzt']], ['Montag 9:30 Besprechung', ['Mo 11.1.: 09:30 Besprechung']],
    ['Konzert am 5.3. 20 Uhr', ['Fr 5.3.: 20:00 Konzert']], ['2.1. Steuer', ['So 2.1.: Steuer']], ['Wasserhahn reparieren', ['Wasserhahn reparieren']], ['Version 31.2. prüfen', ['Version 31.2. prüfen']], [' , ', []],
  ])('%s', (ein, aus) => { expect(lies(ein).map((t) => t.replace(/(\d)\.$/, '$1'))).toEqual(aus); });
  it('trägt ein und lässt die vierte Aufgabe im Vorrat', () => {
    const y = structuredClone(z); trageEin(y, leseTag('a, b, c, d, 1 Glas Wasser, 20 g Protein, Brot kaufen', y, HEUTE), HEUTE);
    expect([y.aufgaben.map((a) => a.tag), y.tage[HEUTE].wasser, y.tage[HEUTE].eiweiss, y.einkauf[0].text]).toEqual([[HEUTE, HEUTE, HEUTE, null], 1, 20, 'Brot']);
  });
});
