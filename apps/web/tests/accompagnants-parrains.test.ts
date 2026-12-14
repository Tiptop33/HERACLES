import { describe, expect, it } from 'vitest';
import {
  alerteDesCandidats,
  compteDeCandidats,
  cookieDeLaVueDesParrains,
  COOKIE_DE_LA_VUE_DES_PARRAINS,
  initialesDuParrain,
  LIBELLES_DES_VUES,
  lireLaVueDesParrains,
  lireParrains,
  rangerLesParrains,
  VUES_DES_PARRAINS,
  type CandidatDuParrain,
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
  profil_id: null,
  a_photo: false,
  ...surcharge,
});

const COMPTE = 'cccccccc-0151-0000-0000-00000000000d';

const candidat = (surcharge: Partial<CandidatDuParrain>): CandidatDuParrain => ({
  id: 'c',
  prenom: 'Anne',
  nom: 'Alpha',
  dernier_echange: null,
  sans_echange: false,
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

  it('garde le compte du parrain et sa photo (0151)', () => {
    const lus = lireParrains([
      { id: 'a', nature: 'membre', email: 'a@exemple.fr', profil_id: COMPTE, a_photo: true },
      { id: 'b', nature: 'membre', email: 'b@exemple.fr', profil_id: COMPTE, a_photo: false },
    ]);
    expect(lus.map((l) => [l.profil_id, l.a_photo])).toEqual([
      [COMPTE, true],
      [COMPTE, false],
    ]);
  });

  it('n’annonce une photo que pour un compte reconnu', () => {
    const lus = lireParrains([
      // L'ancienne fonction de la base (0144) ne rend ni compte ni photo.
      { id: 'a', nature: 'membre', email: 'a@exemple.fr' },
      // Une photo sans compte, ou un compte qui n'en est pas un : pas d'adresse à former.
      { id: 'b', nature: 'membre', email: 'b@exemple.fr', a_photo: true },
      { id: 'c', nature: 'membre', email: 'c@exemple.fr', profil_id: '../../secret', a_photo: true },
      { id: 'd', nature: 'membre', email: 'd@exemple.fr', profil_id: 42, a_photo: true },
      // `a_photo` n'est vrai que s'il l'est vraiment.
      { id: 'e', nature: 'membre', email: 'e@exemple.fr', profil_id: COMPTE, a_photo: 'oui' },
      // Une invitation n'a pas de compte, quoi que rende la base.
      { id: 'f', nature: 'invitee', email: 'f@exemple.fr', profil_id: COMPTE, a_photo: true },
    ]);
    expect(lus.map((l) => [l.id, l.profil_id, l.a_photo])).toEqual([
      ['a', null, false],
      ['b', null, false],
      ['c', null, false],
      ['d', null, false],
      ['e', COMPTE, false],
      ['f', null, false],
    ]);
  });
});

describe('le rond du parrain, quand il n’a pas de photo', () => {
  it('pose les initiales du prénom et du nom', () => {
    expect(initialesDuParrain(parrain({ prenom: 'paul', nom: 'martin' }))).toBe('PM');
    expect(initialesDuParrain(parrain({ prenom: ' Élise ', nom: 'de la Tour' }))).toBe('ÉD');
    expect(initialesDuParrain(parrain({ prenom: 'Paul', nom: null }))).toBe('P');
    expect(initialesDuParrain(parrain({ prenom: null, nom: 'Martin' }))).toBe('M');
  });

  it('prend la première lettre de l’adresse quand le nom manque', () => {
    // Une invitation en attente : le frère n'a pas encore donné son nom.
    expect(initialesDuParrain(parrain({ prenom: null, nom: null, email: 'jean.dupont@exemple.fr' }))).toBe('J');
    expect(initialesDuParrain(parrain({ prenom: '  ', nom: '', email: 'zoe@exemple.fr' }))).toBe('Z');
    expect(initialesDuParrain(parrain({ prenom: null, nom: null, email: '' }))).toBe('?');
  });
});

describe('ce que la petite carte dit des suivis à relancer', () => {
  it('compte les candidats sans échange depuis un mois', () => {
    expect(alerteDesCandidats([])).toBeNull();
    expect(alerteDesCandidats([candidat({}), candidat({ id: 'd' })])).toBeNull();
    expect(alerteDesCandidats([candidat({ sans_echange: true }), candidat({ id: 'd' })])).toBe(
      '1 sans échange depuis un mois',
    );
    expect(
      alerteDesCandidats([candidat({ sans_echange: true }), candidat({ id: 'd', sans_echange: true })]),
    ).toBe('2 sans échange depuis un mois');
  });
});

describe('liste ou petites cartes', () => {
  it('offre les deux vues, la liste d’abord', () => {
    expect([...VUES_DES_PARRAINS]).toEqual(['liste', 'cartes']);
    expect(LIBELLES_DES_VUES).toEqual({ liste: 'Liste', cartes: 'Cartes' });
  });

  it('revient à la liste pour toute valeur inconnue', () => {
    expect(lireLaVueDesParrains('cartes')).toBe('cartes');
    expect(lireLaVueDesParrains('liste')).toBe('liste');
    for (const valeur of [undefined, null, '', 'Cartes', 'grille', 'cartes; Path=/', '<script>']) {
      expect(lireLaVueDesParrains(valeur), String(valeur)).toBe('liste');
    }
  });

  it('écrit un cookie d’un an, pour tout le site, sûr en HTTPS', () => {
    expect(cookieDeLaVueDesParrains('cartes', true)).toBe(
      `${COOKIE_DE_LA_VUE_DES_PARRAINS}=cartes; Path=/; Max-Age=31536000; SameSite=Lax; Secure`,
    );
    // Le poste de développement, en HTTP, se passerait sinon du cookie.
    expect(cookieDeLaVueDesParrains('liste', false)).toBe(
      `${COOKIE_DE_LA_VUE_DES_PARRAINS}=liste; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
    expect(COOKIE_DE_LA_VUE_DES_PARRAINS).toBe('heracles-vue-des-parrains');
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
