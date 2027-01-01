import { describe, expect, it } from 'vitest';
import { abstand, alsIso, isoWoche, jahresStand, plusTage, quartal, wochenTage } from '../src/lib/datum';
import * as r from '../src/lib/rechnen';
import { arpTon, hz, notenName, REGLER, saubererKlang, schrittDauer, swingVersatz, tempoZu, WERKSKLAENGE } from '../src/klang/werte';
import { ergaenzeProjekte, leseJson, neueIdee, neuesProjekt, pruefeZustand, saubereArtikel } from '../src/lib/importieren';
import { leer, type Aufgabe, type Zustand } from '../src/lib/typen';

const H = '2027-01-01';
const aufgabe = (id: string, tag: string | null, erledigt = false): Aufgabe => ({ id, text: id, prio: 2, dauer: null, projektId: null, tag, erledigt });
const mit = (f: (z: Zustand) => void) => { const z = leer(); f(z); return z; };

describe('Datum', () => {
  it('Tageswechsel folgt der lokalen Zeit', () => {
    expect(alsIso(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(alsIso(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
  });
  it('Jahreswechsel, Schaltjahr und Zeitumstellung', () => {
    expect(plusTage('2026-12-31', 1)).toBe(H);
    expect(plusTage('2028-02-28', 1)).toBe('2028-02-29');
    expect(plusTage('2027-03-27', 2)).toBe('2027-03-29');
    expect(abstand('2027-03-01', '2027-04-01')).toBe(31);
  });
  it('Kalenderwochen nach ISO', () => {
    expect(isoWoche(H).schluessel).toBe('2026-W53');
    expect(isoWoche('2027-01-04').schluessel).toBe('2027-W01');
    expect(isoWoche('2027-12-31').schluessel).toBe('2027-W52');
    expect(isoWoche('2029-12-31').schluessel).toBe('2030-W01');
    expect(wochenTage(H)[0]).toBe('2026-12-28');
    expect(wochenTage(H)[6]).toBe('2027-01-03');
  });
  it('Jahresstand', () => {
    expect(jahresStand(H)).toEqual({ jahr: 2027, gesamt: 365, nummer: 1, rest: 364, prozent: 0 });
    expect(jahresStand('2027-12-31')).toMatchObject({ nummer: 365, rest: 0, prozent: 99 });
    expect(jahresStand('2028-01-01')).toMatchObject({ jahr: 2028, gesamt: 366, rest: 365 });
    expect(quartal('2027-04-01')).toBe('2027-Q2');
  });
});

describe('Tagesring', () => {
  it('nichts geplant ergibt keinen Wert statt 0 %', () => {
    const z = mit((z) => { z.einstellungen.wasserZiel = 0; });
    expect(r.tagesstand(z, H).prozent).toBeNull();
  });
  it('zählt erledigt durch geplant', () => {
    const z = mit((z) => {
      z.aufgaben = [aufgabe('a', H, true), aufgabe('b', H), aufgabe('c', H), aufgabe('x', '2026-12-31')];
      z.gewohnheiten = [{ id: 'g', name: 'g', tage: [1, 2, 3, 4, 5, 6, 7], seit: H }, { id: 'nurMo', name: 'm', tage: [1], seit: H }];
      z.einstellungen.bewegungsZiel = '20 min gehen';
      z.tage[H] = { wasser: 8, gewohnheiten: ['g'] };
    });
    // 1/3 Aufgaben + 1/1 Gewohnheit + 0/1 Bewegung + 1/1 Wasser = 3/6
    expect(r.tagesstand(z, H)).toMatchObject({ fertig: 3, geplant: 6, prozent: 50 });
  });
  it('rauher Tag verlangt nur eine Aufgabe und Wasser', () => {
    const z = mit((z) => { z.aufgaben = [aufgabe('a', H, true), aufgabe('b', H), aufgabe('c', H)]; z.tage[H] = { rau: true, wasser: 8 }; });
    expect(r.tagesstand(z, H)).toMatchObject({ fertig: 2, geplant: 2, prozent: 100 });
  });
  it('höchstens drei Aufgaben pro Tag, Verschieben schönt den alten Tag nicht', () => {
    const z = mit((z) => { z.aufgaben = [aufgabe('a', '2026-12-31'), aufgabe('b', H), aufgabe('c', H), aufgabe('d', null)]; z.einstellungen.wasserZiel = 0; });
    expect(r.liegengeblieben(z, H).map((a) => a.id)).toEqual(['a']);
    expect(r.planen(z, 'a', H)).toBe(true);
    expect(r.planen(z, 'd', H)).toBe(false);
    expect(r.tagesstand(z, '2026-12-31')).toMatchObject({ fertig: 0, geplant: 1, prozent: 0 });
    r.parken(z, 'b', H);
    expect(r.tagesstand(z, H).geplant).toBe(2);
  });
  it('leere Tage gelten als nicht eingetragen', () => {
    const z = mit((z) => { z.tage[H] = { gewohnheiten: [], notiz: '', rau: false }; });
    expect(r.hatEintraege(z, H)).toBe(false);
    z.tage[H].wasser = 0;
    expect(r.hatEintraege(z, H)).toBe(true);
  });
  it('Tagesform nur aus Eingaben', () => {
    expect(r.tagesform({})).toBeNull();
    expect(r.tagesform({ schlafStunden: 5 })).toBe('leicht');
    expect(r.tagesform({ schlafStunden: 7, schlafGuete: 4 })).toBe('normal');
  });
});

describe('Projekte', () => {
  it('Prozent nur mit Bauschritten', () => {
    const p = neuesProjekt('x');
    expect(r.projektProzent(p)).toBeNull();
    p.schritte = [1, 2, 3].map((n) => ({ id: `${n}`, text: `S${n}`, abschnitt: '', fertig: n === 1 }));
    expect(r.projektProzent(p)).toBe(33);
    expect(r.naechsterSchritt(p)).toBe('S2');
    r.schrittErledigt(p, H);
    expect(p.letzter).toEqual({ text: 'S2', datum: H });
    expect(r.projektProzent(p)).toBe(67);
    expect(r.naechsterSchritt(p)).toBe('S3');
  });
  it('Status und Stufe bleiben stimmig', () => {
    const p = neuesProjekt('x');
    r.setzeStufe(p, 5); expect(p.status).toBe('fertig'); expect(r.gruppe(p)).toBe('archiv');
    r.setzeStatus(p, 'aktiv'); expect(p.stufe).toBe(4); expect(r.gruppe(p)).toBe('angepackt');
    r.setzeStatus(p, 'verworfen'); expect(r.gruppe(p)).toBe('archiv');
    r.setzeStufe(p, 1); expect(p.status).toBe('aktiv'); expect(r.gruppe(p)).toBe('geplant');
  });
  it('erkennt doppelte Teile trotz Schreibweise', () => {
    const t = { id: '1', projektId: null, name: 'KY-040', menge: '1', status: 'bestellen' as const };
    expect(r.doppelteTeile([t], 'ky 040')).toHaveLength(1);
    expect(r.doppelteTeile([{ ...t, status: 'eingebaut' }], 'ky 040')).toHaveLength(0);
    expect(r.doppelteTeile([t], 'KY-040', '1')).toHaveLength(0);
  });
  it('Gewohnheit: geschafft von geplanten Tagen', () => {
    const z = mit((z) => { z.gewohnheiten = [{ id: 'g', name: 'g', tage: [1, 2, 3, 4, 5, 6, 7], seit: '2026-12-30' }]; z.tage[H] = { gewohnheiten: ['g'] }; });
    expect(r.gewohnheitWoche(z, 'g', wochenTage(H))).toEqual({ fertig: 1, geplant: 5 });
  });
  it('Durchschnitt ignoriert Lücken', () => {
    expect(r.durchschnitt([7, undefined, 8])).toBe(7.5);
    expect(r.durchschnitt([undefined])).toBeNull();
  });
});

describe('Import', () => {
  it('Sicherung geht verlustfrei hin und zurück', () => {
    const z = mit((z) => { z.projekte = [neuesProjekt('A')]; z.ideen = [neueIdee('B')]; z.tage[H] = { wasser: 3 }; });
    expect(pruefeZustand(JSON.parse(JSON.stringify(z)))).toEqual(z);
  });
  it('lehnt Falsches ab', () => {
    expect(() => pruefeZustand([])).toThrow();
    expect(() => pruefeZustand({ version: 2 })).toThrow(/Version/);
    expect(() => pruefeZustand({ version: 1, projekte: 'x' })).toThrow(/projekte/);
  });
  it('ergänzt Projekte ohne Doppelte und ohne „unbekannt“', () => {
    const z = mit((z) => { z.projekte = [neuesProjekt('MoeX')]; });
    const liste = leseJson('Hier:\n```json\n[{"name":"Moe X","art":"idee"},{"name":"Neu","art":"angepackt","naechster_schritt":"unbekannt"},{"name":"I","art":"idee"}]\n```');
    expect(ergaenzeProjekte(z, liste)).toEqual({ neu: 2, schonDa: 1 });
    expect(z.projekte[1]).toMatchObject({ titel: 'Neu', naechster: '', geschaetzt: true });
    expect(() => leseJson('nix')).toThrow();
  });
  it('lässt keine Skript-Links durch', () => {
    expect(saubereArtikel([{ titel: 'x', url: 'javascript:alert(1)' }])[0].url).toBe('');
  });
});

describe('Synthesizer', () => {
  it('liest mitgelieferte Klänge unverändert und repariert kaputte', () => {
    for (const k of WERKSKLAENGE) { expect(saubererKlang(JSON.parse(JSON.stringify(k)))).toEqual(k); expect(k.schritte).toHaveLength(16); }
    expect(new Set(WERKSKLAENGE.map((k) => k.id)).size).toBe(12);
    const k = saubererKlang({ name: 7, stimme: 99, arp: -3, werte: { filter: 5, echo: 'x', hall: NaN }, schritte: [{ an: 1, ton: 400 }, null] });
    expect([k.name, k.stimme, k.arp, k.werte.filter, k.schritte.length, k.schritte[0]]).toEqual(['Ohne Namen', 7, 0, 1, 16, { an: false, ton: 12 }]);
    expect(Object.values(k.werte).every((w) => w >= 0 && w <= 1)).toBe(true);
  });
  it('sichert eigene Klänge und lädt alte Sicherungen ohne Klänge', () => {
    const z = leer(); z.klaenge.push({ ...WERKSKLAENGE[3], id: 'a', name: 'Meiner' });
    expect(pruefeZustand(JSON.parse(JSON.stringify(z)))).toEqual(z);
    const alt: Record<string, unknown> = { ...leer() }; delete alt.klaenge;
    expect(pruefeZustand(alt).klaenge).toEqual([]);
  });
  it('ordnet Arpeggio, Noten und Swing richtig', () => {
    const lauf = (art: number, n = 6) => Array.from({ length: n }, (_, i) => arpTon([64, 60, 67], art, i, 0.99));
    expect(lauf(1)).toEqual([60, 64, 67, 60, 64, 67]); expect(lauf(2, 4)).toEqual([67, 64, 60, 67]); expect(lauf(3)).toEqual([60, 64, 67, 64, 60, 64]); expect(lauf(4, 1)).toEqual([67]); expect(arpTon([60], 3, 5)).toBe(60);
    expect([notenName(60), notenName(59), notenName(70)]).toEqual(['C4', 'H3', 'B4']); expect(hz(69)).toBe(440);
    expect(schrittDauer(120)).toBe(0.125); expect([swingVersatz(0, 1, 120), swingVersatz(1, 1, 120)]).toEqual([0, 0.0625]);
    expect(REGLER.tempo.zu(tempoZu(132))).toBe(132);
  });
});
