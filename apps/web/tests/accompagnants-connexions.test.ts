import { describe, expect, it } from 'vitest';
import { duree, regrouper, type ConnexionBrute } from '../src/lib/accompagnants-connexions';

const A = 'aaaaaaaa-0000-4000-8000-000000000001';
const B = 'aaaaaaaa-0000-4000-8000-000000000002';
const ligne = (profil_id: string, debut: string, minutes: number, prenom = 'Paul'): ConnexionBrute => ({
  profil_id,
  prenom,
  nom: 'Test',
  debut,
  fin: new Date(Date.parse(debut) + minutes * 60000).toISOString(),
});

describe('connexions des intervenants', () => {
  it('écrit les durées simplement', () => {
    expect(duree(0)).toBe('moins d’1 min');
    expect(duree(12)).toBe('12 min');
    expect(duree(65)).toBe('1 h 05');
    expect(duree(1600)).toBe('26 h 40');
  });

  it('regroupe par intervenant et par mois, heure de Paris, cumuls compris', () => {
    const r = regrouper([
      ligne(A, '2026-12-01T08:00:00Z', 30),
      ligne(A, '2026-12-10T22:30:00Z', 15),
      ligne(A, '2026-11-30T23:30:00Z', 10), // 1er décembre à Paris
      ligne(B, '2026-10-05T09:00:00Z', 5, 'Alain'),
    ]);
    expect(r.map((i) => i.nom)).toEqual(['Alain Test', 'Paul Test']);
    const paul = r[1];
    expect(paul.nombre).toBe(3);
    expect(paul.minutes).toBe(55);
    expect(paul.mois).toHaveLength(1);
    expect(paul.mois[0].libelle).toBe('décembre 2026');
    expect(paul.mois[0].connexions[0]).toEqual({ jour: '10/12/2026', heure: '23 h 30', minutes: 15 });
    expect(paul.annees).toBeNull();
  });

  it('ajoute le cumul par an au-delà de douze mois', () => {
    const r = regrouper([ligne(A, '2026-12-01T08:00:00Z', 30), ligne(A, '2025-11-15T08:00:00Z', 20)]);
    expect(r[0].annees?.map((a) => [a.annee, a.minutes])).toEqual([
      ['2026', 30],
      ['2025', 20],
    ]);
  });

  it('pas de cumul par an sur douze mois tout juste', () => {
    const r = regrouper([ligne(A, '2026-12-01T08:00:00Z', 30), ligne(A, '2026-01-15T08:00:00Z', 20)]);
    expect(r[0].annees).toBeNull();
  });
});
