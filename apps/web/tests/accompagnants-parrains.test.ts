import { describe, expect, it } from 'vitest';
import {
  compteDeCandidats,
  lireParrains,
  rangerLesParrains,
  type ParrainVisible,
} from '../src/lib/accompagnants-parrains';

const parrain = (surcharge: Partial<ParrainVisible>): ParrainVisible => ({
  id: 'p',
  nature: 'membre',
  prenom: 'Paul',
  nom: 'Martin',
  email: 'paul.martin@exemple.fr',
  telephone: null,
  departement: '33',
  depuis: '2026-12-01T10:00:00Z',
  candidats: [],
  ...surcharge,
});

describe('ce que rend la base pour l’onglet Parrains', () => {
  it('garde les lignes complètes, candidats compris', () => {
    const lus = lireParrains([
      {
        id: 'a',
        nature: 'membre',
        prenom: 'Paul',
        nom: 'Martin',
        email: 'paul@exemple.fr',
        telephone: '06 12 34 56 78',
        departement: '33',
        depuis: '2026-12-01T10:00:00Z',
        candidats: [
          { id: 'c1', prenom: 'Anne', nom: 'Alpha', dernier_echange: '2026-12-04T09:00:00Z', sans_echange: false },
          { id: 'c2', prenom: 'Bob', nom: 'Bravo', dernier_echange: null, sans_echange: true },
        ],
      },
    ]);
    expect(lus).toHaveLength(1);
    expect(lus[0].telephone).toBe('06 12 34 56 78');
    expect(lus[0].candidats.map((c) => [c.nom, c.sans_echange, c.dernier_echange])).toEqual([
      ['Alpha', false, '2026-12-04T09:00:00Z'],
      ['Bravo', true, null],
    ]);
  });

  it('écarte ce qui n’est pas une ligne, sans casser l’écran', () => {
    expect(lireParrains(null)).toEqual([]);
    expect(lireParrains('non')).toEqual([]);
    const lus = lireParrains([
      null,
      { id: 'sans-adresse', nature: 'membre' },
      { id: 'b', nature: 'membre', email: 'b@exemple.fr', candidats: 'pas une liste', telephone: '  ' },
      { id: 'c', nature: 'membre', email: 'c@exemple.fr', candidats: [null, { prenom: 'Sans id' }, { id: 'ok' }] },
    ]);
    expect(lus.map((l) => l.id)).toEqual(['b', 'c']);
    expect(lus[0].candidats).toEqual([]);
    expect(lus[0].telephone).toBeNull();
    expect(lus[1].candidats).toEqual([
      { id: 'ok', prenom: null, nom: null, dernier_echange: null, sans_echange: false },
    ]);
  });

  it('une invitation en attente n’a jamais de candidats', () => {
    const lus = lireParrains([
      { id: 'i', nature: 'invitee', email: 'i@exemple.fr', candidats: [{ id: 'c', sans_echange: true }] },
    ]);
    expect(lus[0].nature).toBe('invitee');
    expect(lus[0].candidats).toEqual([]);
  });
});

describe('l’ordre de l’onglet Parrains', () => {
  it('regroupe par département, dans l’ordre de la commission', () => {
    const ranges = rangerLesParrains([
      parrain({ id: 'bearn', departement: '64b' }),
      parrain({ id: 'landes', departement: '40' }),
      parrain({ id: 'basque', departement: '64pb' }),
      parrain({ id: 'gironde', departement: '33' }),
      parrain({ id: 'lot', departement: '47' }),
      parrain({ id: 'inconnu', departement: '75' }),
      parrain({ id: 'sans', departement: null }),
    ]);
    expect(ranges.map((p) => p.id)).toEqual(['gironde', 'landes', 'lot', 'basque', 'bearn', 'inconnu', 'sans']);
  });

  it('range par nom puis prénom, sans tenir compte des accents ni de la casse', () => {
    const ranges = rangerLesParrains([
      parrain({ id: 'z', nom: 'Zola', prenom: 'Émile' }),
      parrain({ id: 'e2', nom: 'étienne', prenom: 'Luc' }),
      parrain({ id: 'e1', nom: 'Etienne', prenom: 'Abel' }),
      parrain({ id: 'd', nom: 'Dupont', prenom: 'Jean' }),
    ]);
    expect(ranges.map((p) => p.id)).toEqual(['d', 'e1', 'e2', 'z']);
  });

  it('met les invitations en attente à la fin de leur département', () => {
    const ranges = rangerLesParrains([
      parrain({ id: 'inv33', nature: 'invitee', nom: 'Abel', departement: '33' }),
      parrain({ id: 'inv40', nature: 'invitee', nom: 'Abel', departement: '40' }),
      parrain({ id: 'm40', nom: 'Zola', departement: '40' }),
      parrain({ id: 'm33', nom: 'Zola', departement: '33' }),
    ]);
    expect(ranges.map((p) => p.id)).toEqual(['m33', 'inv33', 'm40', 'inv40']);
  });

  it('ne modifie pas la liste reçue', () => {
    const recus = [parrain({ id: 'b', departement: '40' }), parrain({ id: 'a', departement: '33' })];
    rangerLesParrains(recus);
    expect(recus.map((p) => p.id)).toEqual(['b', 'a']);
  });
});

describe('le compte des candidats d’un parrain', () => {
  it('accorde le mot', () => {
    expect(compteDeCandidats(0)).toBe('Aucun candidat');
    expect(compteDeCandidats(1)).toBe('1 candidat');
    expect(compteDeCandidats(3)).toBe('3 candidats');
  });
});
