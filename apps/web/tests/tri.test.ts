import { describe, expect, it } from 'vitest';
import { comparerPourLeTri, lireTri, parametresDuTri, sensDuClic, type OptionDeTri } from '../src/lib/tri';

const OPTIONS: readonly OptionDeTri<'nom' | 'date'>[] = [
  { valeur: 'nom', libelle: 'Nom', titre: 'Trier par nom', premierSens: 'croissant' },
  { valeur: 'date', libelle: 'Date', titre: 'Trier par date', premierSens: 'decroissant' },
];

describe('lireTri', () => {
  it('ne lit qu’un tri proposé, croissant sauf « decroissant »', () => {
    expect(lireTri(OPTIONS, 'nom', undefined)).toEqual({ tri: 'nom', sens: 'croissant' });
    expect(lireTri(OPTIONS, ['date', 'nom'], 'decroissant')).toEqual({ tri: 'date', sens: 'decroissant' });
    expect(lireTri(OPTIONS, 'nom', 'n’importe quoi')).toEqual({ tri: 'nom', sens: 'croissant' });
    expect(lireTri(OPTIONS, 'salaire', 'decroissant')).toBeNull();
    expect(lireTri(OPTIONS, undefined, 'decroissant')).toBeNull();
  });
});

describe('sensDuClic', () => {
  it('prend le premier sens du critère, puis renverse le tri en cours', () => {
    const [nom, date] = OPTIONS;
    expect(sensDuClic(nom, null)).toBe('croissant');
    expect(sensDuClic(date, null)).toBe('decroissant');
    expect(sensDuClic(nom, { tri: 'nom', sens: 'croissant' })).toBe('decroissant');
    expect(sensDuClic(nom, { tri: 'nom', sens: 'decroissant' })).toBe('croissant');
    expect(sensDuClic(date, { tri: 'nom', sens: 'croissant' })).toBe('decroissant');
  });
});

describe('parametresDuTri', () => {
  it('n’écrit le sens que s’il est décroissant', () => {
    expect(parametresDuTri(null)).toEqual({ tri: null, sens: null });
    expect(parametresDuTri({ tri: 'nom', sens: 'croissant' })).toEqual({ tri: 'nom', sens: null });
    expect(parametresDuTri({ tri: 'nom', sens: 'decroissant' })).toEqual({ tri: 'nom', sens: 'decroissant' });
  });
});

describe('comparerPourLeTri', () => {
  it('compare sans accents ni casse, et les nombres comme des nombres', () => {
    expect(comparerPourLeTri('élie', 'Durand', 'croissant')).toBeGreaterThan(0);
    expect(comparerPourLeTri('ÉLIE', 'elie', 'croissant')).toBe(0);
    expect(comparerPourLeTri(9, 10, 'croissant')).toBeLessThan(0);
    expect(comparerPourLeTri(9, 10, 'decroissant')).toBeGreaterThan(0);
  });

  it('laisse une valeur absente après les autres, dans les deux sens', () => {
    expect(comparerPourLeTri(null, 'a', 'croissant')).toBeGreaterThan(0);
    expect(comparerPourLeTri(null, 'a', 'decroissant')).toBeGreaterThan(0);
    expect(comparerPourLeTri(null, null, 'croissant')).toBe(0);
  });
});
