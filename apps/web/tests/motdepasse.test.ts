import { describe, expect, it } from 'vitest';
import {
  REGLES,
  courrielDeReinitialisation,
  force,
  jetonPlausible,
  lienDeReinitialisation,
  premiereFaute,
  refusDeGoTrue,
  reglesTenues,
} from '../src/lib/motdepasse';

describe('les règles affichées', () => {
  it('sont les trois de la maquette, dans l’ordre', () => {
    expect(REGLES.map((r) => r.intitule)).toEqual([
      '12 caractères minimum',
      '1 majuscule et 1 chiffre',
      'Différent des 3 derniers',
    ]);
  });

  it('laisse à la base celle qu’elle seule peut vérifier', () => {
    expect(REGLES[2].respectee).toBeNull();
  });
});

describe('reglesTenues', () => {
  it('refuse un mot de passe trop court', () => {
    expect(reglesTenues('Court1')).toBe(false);
    expect(premiereFaute('Court1')).toBe('12 caractères minimum');
  });

  it('refuse un mot de passe sans majuscule ni chiffre', () => {
    expect(reglesTenues('bonjourbonjour')).toBe(false);
    expect(premiereFaute('bonjourbonjour')).toBe('1 majuscule et 1 chiffre');
  });

  it('refuse un mot de passe sans chiffre', () => {
    expect(reglesTenues('Bonjourbonjour')).toBe(false);
  });

  it('accepte une majuscule accentuée — des gens s’appellent Étienne', () => {
    expect(reglesTenues('Étienne12345')).toBe(true);
  });

  it('accepte quand les deux règles vérifiables sont tenues', () => {
    expect(reglesTenues('Bordeaux2026!')).toBe(true);
    expect(premiereFaute('Bordeaux2026!')).toBeNull();
  });
});

describe('force', () => {
  it('vaut zéro sur un champ vide', () => {
    expect(force('')).toBe(0);
  });

  it('reste au premier segment tant que la longueur n’y est pas', () => {
    expect(force('Aa1!')).toBe(1);
    expect(force('Aa1!Aa1!Aa')).toBe(1);
  });

  it('monte avec la longueur et la variété', () => {
    expect(force('bordeauxbordeaux')).toBeGreaterThanOrEqual(1);
    expect(force('Bordeaux2026')).toBeGreaterThan(force('bordeauxbord'));
    expect(force('Bordeaux2026!!!!')).toBe(4);
  });

  it('ne dépasse jamais quatre segments', () => {
    expect(force('Bordeaux2026!!!!!!!!!!!!!!!!!!!!')).toBe(4);
  });
});

// Le jeton de GoTrue : une empreinte hexadécimale de 56 caractères.
const JETON = 'a3f1c2d4e5b6978812ab34cd56ef7890a1b2c3d4e5f60718293a4b5c';

describe('le lien « Mot de passe oublié »', () => {
  it('reconnaît un jeton de GoTrue', () => {
    expect(jetonPlausible(JETON)).toBe(true);
  });

  it('écarte un jeton tronqué, vide, absent ou trafiqué', () => {
    expect(jetonPlausible(JETON.slice(0, 10))).toBe(false);
    expect(jetonPlausible('')).toBe(false);
    expect(jetonPlausible(undefined)).toBe(false);
    expect(jetonPlausible(['a'.repeat(30)])).toBe(false);
    expect(jetonPlausible(`${JETON}&suite=//ailleurs.example`)).toBe(false);
    expect(jetonPlausible('a'.repeat(201))).toBe(false);
  });

  it('mène droit à l’écran « Choisissez un mot de passe », jeton compris', () => {
    expect(lienDeReinitialisation('https://oaf-heracles.fr', JETON)).toBe(
      `https://oaf-heracles.fr/nouveau-mot-de-passe?jeton=${JETON}`,
    );
  });

  it('ne double pas la barre quand la racine en porte une', () => {
    expect(lienDeReinitialisation('https://oaf-heracles.fr/', JETON)).toBe(
      `https://oaf-heracles.fr/nouveau-mot-de-passe?jeton=${JETON}`,
    );
  });

  it('ne passe plus par /auth/callback, lié au navigateur qui a demandé le lien', () => {
    expect(lienDeReinitialisation('https://oaf-heracles.fr', JETON)).not.toContain('/auth/callback');
  });

  it('écrit un courriel en français, qui porte le lien en entier et sous un libellé', () => {
    const lien = lienDeReinitialisation('https://oaf-heracles.fr', JETON);
    const courriel = courrielDeReinitialisation(lien);
    expect(courriel.sujet).toBe('Choisir un nouveau mot de passe');
    expect(courriel.texte).toContain(lien);
    expect(courriel.texte).toMatch(/ne sert qu’une fois, et pendant 30 minutes/);
    expect(courriel.texte).toMatch(/Mot de passe oublié/);
    expect(courriel.lienNomme).toEqual({ url: lien, libelle: 'Choisir mon nouveau mot de passe' });
  });
});

describe('refusDeGoTrue', () => {
  it('dit « déjà utilisé » quand on retape le mot de passe actuel', () => {
    expect(refusDeGoTrue('same_password')).toBe('reutilise');
  });

  it('renvoie aux règles quand GoTrue juge le mot de passe trop faible', () => {
    expect(refusDeGoTrue('weak_password')).toBe('regles');
  });

  it('garde « échec » pour tout le reste', () => {
    expect(refusDeGoTrue(undefined)).toBe('echec');
    expect(refusDeGoTrue('session_not_found')).toBe('echec');
  });
});
