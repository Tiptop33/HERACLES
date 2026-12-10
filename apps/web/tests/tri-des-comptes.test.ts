import { describe, expect, it } from 'vitest';
import { lireTriDesComptes, trierLesComptes, type CompteVisible } from '../src/lib/administration';

/** Un compte fabriqué : aucune personne réelle. */
const compte = (id: string, c: Partial<CompteVisible>): CompteVisible => ({
  id,
  nom: null,
  prenom: null,
  email: `${id}@example.org`,
  role: 'referent',
  a_une_fiche: false,
  loge_id: null,
  loge_nom: null,
  c_est_moi: false,
  ...c,
});

// L'ordre de la base : par nom, puis prénom.
const comptes = [
  compte('a', { nom: 'durand', prenom: 'Anne', role: 'admin', loge_nom: 'Lombez' }),
  compte('b', { nom: 'Élie', prenom: 'Zoé', role: 'referent', loge_nom: 'Auch' }),
  compte('c', { nom: 'Martin', prenom: 'Paul', role: 'referent' }),
  compte('d', { role: 'chercheur', loge_nom: 'Auch' }),
];
const ids = (l: CompteVisible[]) => l.map((c) => c.id).join('');

describe('lireTriDesComptes', () => {
  it('ne lit que Nom, Rôle ou Loge', () => {
    expect(lireTriDesComptes('role', undefined)).toEqual({ tri: 'role', sens: 'croissant' });
    expect(lireTriDesComptes('loge', 'decroissant')).toEqual({ tri: 'loge', sens: 'decroissant' });
    expect(lireTriDesComptes('email', 'decroissant')).toBeNull();
    expect(lireTriDesComptes(undefined, 'decroissant')).toBeNull();
  });

  it('rend l’ordre d’ouverture pour « par nom, de A à Z » — la base le donne déjà', () => {
    expect(lireTriDesComptes('nom', undefined)).toBeNull();
    expect(lireTriDesComptes('nom', 'decroissant')).toEqual({ tri: 'nom', sens: 'decroissant' });
  });
});

describe('trierLesComptes', () => {
  it('par nom, de Z à A, les comptes sans nom en dernier', () => {
    expect(ids(trierLesComptes(comptes, 'nom', 'decroissant'))).toBe('cbad');
    expect(ids(trierLesComptes(comptes, 'nom', 'croissant'))).toBe('abcd');
  });

  it('par rôle, selon le libellé affiché ; à rôle égal, par nom', () => {
    // Administrateur, Candidat, Référent (Élie, puis Martin).
    expect(ids(trierLesComptes(comptes, 'role', 'croissant'))).toBe('adbc');
    expect(ids(trierLesComptes(comptes, 'role', 'decroissant'))).toBe('bcda');
  });

  it('par loge, les comptes sans loge en dernier dans les deux sens', () => {
    expect(ids(trierLesComptes(comptes, 'loge', 'croissant'))).toBe('bdac');
    expect(ids(trierLesComptes(comptes, 'loge', 'decroissant'))).toBe('abdc');
  });

  it('ne modifie pas la liste reçue', () => {
    trierLesComptes(comptes, 'role', 'decroissant');
    expect(ids(comptes)).toBe('abcd');
  });
});
