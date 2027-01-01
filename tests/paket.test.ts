import { describe, expect, it } from 'vitest';
import { neueIdee, neuesProjekt } from '../src/lib/importieren';
import { entpacke, fingerabdruck, fingerabdruecke, fuehreZusammen, packe } from '../src/lib/paket';
import { leer, type Zustand } from '../src/lib/typen';

const pr = (id: string, kurz = '') => ({ ...neuesProjekt(id), id, kurz });
const mit = (...p: ReturnType<typeof pr>[]): Zustand => ({ ...leer(), projekte: p });

describe('Übernahme', () => {
  it('Fingerabdruck hängt nicht an der Reihenfolge der Felder, aber an jedem Wert', () => {
    expect(fingerabdruck({ a: 1, b: { c: 2, d: undefined } })).toBe(fingerabdruck({ b: { c: 2 }, a: 1 }));
    expect(fingerabdruck({ a: 1 })).not.toBe(fingerabdruck({ a: 2 }));
  });
  it('leere App bekommt alles, auch Name und Fokusprojekt', () => {
    const z = leer(), neu = mit(pr('a'), pr('b')); neu.einstellungen.name = 'Beispiel'; neu.einstellungen.fokusProjekt = 'a';
    expect(fuehreZusammen(z, { zustand: neu, alt: fingerabdruecke([mit(pr('a'))]) })).toEqual({ neu: 2, aktualisiert: 0, behalten: 0 });
    expect(z.einstellungen).toMatchObject({ name: 'Beispiel', fokusProjekt: 'a' });
  });
  it('aktualisiert Unverändertes, behält Eigenes, Geändertes und Gelöschtes', () => {
    const alt = mit(pr('a', 'alt'), pr('b', 'alt'), pr('weg', 'alt'), pr('zusammengelegt', 'alt'));
    const z = mit(pr('a', 'alt'), pr('b', 'von mir'), pr('zusammengelegt', 'alt'), pr('eigenes', 'meins'));
    z.ideen = [{ ...neueIdee('Meine Idee'), id: 'i' }]; z.aufgaben = [{ id: 't', text: 'x', prio: 2, dauer: null, projektId: null, tag: null, erledigt: true }]; z.einstellungen.name = 'Ich';
    const neu = mit(pr('a', 'neu'), pr('b', 'neu'), pr('weg', 'neu'), pr('c', 'neu'), pr('d', 'neu'));
    const paket = { zustand: neu, alt: fingerabdruecke([alt, neu]) };
    expect(fuehreZusammen(z, structuredClone(paket))).toEqual({ neu: 2, aktualisiert: 1, behalten: 1 });
    expect(z.projekte.map((p) => [p.id, p.kurz])).toEqual([['a', 'neu'], ['b', 'von mir'], ['eigenes', 'meins'], ['c', 'neu'], ['d', 'neu']]);
    expect([z.ideen.length, z.aufgaben.length, z.einstellungen.name]).toEqual([1, 1, 'Ich']);
    expect(fuehreZusammen(z, structuredClone(paket))).toMatchObject({ neu: 0, aktualisiert: 0 }); // zweimal tippen schadet nicht
    z.projekte = z.projekte.filter((p) => p.id !== 'c');
    expect(fuehreZusammen(z, structuredClone(paket))).toMatchObject({ neu: 0 }); // inzwischen selbst gelöscht
  });
  it('bringt den Jahresplan dazu, füllt aber nur leere Felder', () => {
    const z = mit(pr('a')), neu = mit(pr('a')); z.monate['2027-01'] = { fokus: 'Meins' }; z.rhythmus = { 1: 'Meins' };
    neu.monate = { '2027-01': { fokus: 'Neu', projektId: 'a' }, '2027-02': { fokus: 'Neu' } }; neu.rhythmus = { 1: 'Neu', 2: 'Neu' };
    neu.termine = [{ id: 't', titel: 'Beispiel', datum: '2027-02-01', bis: null, zeit: '', art: 'termin', jaehrlich: false, notiz: '' }];
    const paket = { zustand: neu, alt: fingerabdruecke([mit(pr('a')), neu]) };
    fuehreZusammen(z, structuredClone(paket)); expect([z.monate['2027-01'], z.monate['2027-02'], z.rhythmus, z.termine.length]).toEqual([{ fokus: 'Meins', projektId: 'a' }, { fokus: 'Neu' }, { 1: 'Meins', 2: 'Neu' }, 1]);
    z.rhythmus[2] = 'Anders'; fuehreZusammen(z, structuredClone(paket)); expect([z.termine.length, z.rhythmus[2]]).toEqual([1, 'Anders']);
  });
  it('packt und entpackt, auch aus dem ganzen Link, und meldet Abgeschnittenes', async () => {
    const p = { zustand: mit(pr('ä„ö“🔧')), alt: { a: { seit: 0, f: ['1'] } } }, code = await packe(p);
    expect(code).toMatch(/^[\w-]+$/);
    expect(await entpacke(`https://beispiel.de/#/uebernahme/${code}`)).toEqual(JSON.parse(JSON.stringify(p)));
    await expect(entpacke(code.slice(0, 40))).rejects.toThrow('unvollständig');
  });
});
