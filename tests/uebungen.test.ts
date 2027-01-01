import { describe, expect, it } from 'vitest';
import { pruefeZustand } from '../src/lib/importieren';
import { leer, MUSKEL, type Muskel } from '../src/lib/typen';
import { hauptMuskeln, muskelTage, VORLAGEN, vorlageZu } from '../src/lib/uebungen';

describe('Übungen', () => {
  it('jeder Muskel am Körper hat mindestens zwei Übungen, kein Name kommt doppelt vor', () => {
    for (const m of Object.keys(MUSKEL) as Muskel[]) expect(VORLAGEN.filter((v) => v.haupt.includes(m)).length, m).toBeGreaterThanOrEqual(2);
    expect(new Set(VORLAGEN.map((v) => v.name)).size).toBe(VORLAGEN.length);
  });
  it('findet die Vorlage zum Namen, Unbekanntes bleibt unbekannt', () => {
    expect(vorlageZu('Beinpresse')?.haupt).toContain('vorderseite');
    expect(vorlageZu('Kirschkernweitspucken')).toBeNull();
    expect(hauptMuskeln({ id: 'u', name: 'Kirschkernweitspucken', umfang: '' })).toEqual([]);
  });
  it('zählt nur abgehakte Übungen der letzten sieben Tage', () => {
    const z = pruefeZustand({ ...leer(), trainings: [{ id: 't', name: 'A', tage: [1], uebungen: [{ id: 'u', name: 'Beinpresse', umfang: '' }, { id: 'v', name: 'Latzug', umfang: '' }] }] });
    z.tage['2027-01-04'] = { ...z.tage['2027-01-04'], uebungen: { u: null } } as never;
    expect(Object.keys(muskelTage(z, '2027-01-05')).sort()).toEqual([...vorlageZu('Beinpresse')!.haupt].sort());
    expect(muskelTage(z, '2027-01-12')).toEqual({});
  });
  it('Einlesen verwirft unbekannte Muskeln und unbekanntes Aussehen', () => {
    const z = pruefeZustand({ ...leer(), trainings: [{ id: 't', name: 'A', tage: [1], uebungen: [{ id: 'u', name: 'X', umfang: '', muskeln: ['brust', 'flosse', 7] }] }], einstellungen: { ...leer().einstellungen, aussehen: 'lila' } });
    expect(z.trainings[0]!.uebungen[0]!.muskeln).toEqual(['brust']);
    expect(z.einstellungen.aussehen).toBe('glas');
  });
});
