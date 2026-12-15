import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MonRole } from '../src/lib/accompagnants';
import { annonceDuCompte, enumerer, rolesTenus } from '../src/lib/mon-compte';

const tenir = (role: MonRole['role'], departement: string | null = null, dirige = false): MonRole => ({
  role,
  departement,
  dirige,
});

describe('les rôles tenus dans la commission Accompagnants', () => {
  it('nomme le rôle et son département', () => {
    expect(rolesTenus([tenir('parrain', '33')])).toEqual([
      { role: 'parrain', libelle: 'Parrain', departements: ['Gironde'] },
    ]);
  });

  it('ne donne pas de département au responsable, qui n’en a pas', () => {
    expect(rolesTenus([tenir('responsable', null, true)])).toEqual([
      { role: 'responsable', libelle: 'Responsable de la commission', departements: [] },
    ]);
  });

  it('range les rôles et les départements dans l’ordre des listes de la commission', () => {
    const tenus = rolesTenus([tenir('coach', '40'), tenir('parrain', '64b'), tenir('pilote', '33')]);
    expect(tenus.map((t) => t.libelle)).toEqual(['Pilote', 'Parrain', 'Coach']);
    expect(rolesTenus([tenir('parrain', '64b'), tenir('parrain', '33')])[0].departements).toEqual([
      'Gironde',
      'Béarn',
    ]);
  });

  it('ne répète pas un rôle tenu dans deux départements', () => {
    expect(rolesTenus([tenir('parrain', '33'), tenir('parrain', '40'), tenir('parrain', '33')])).toEqual([
      { role: 'parrain', libelle: 'Parrain', departements: ['Gironde', 'Landes'] },
    ]);
  });

  it('ne compte pas pour un rôle le fait de diriger la commission', () => {
    // L'administrateur qui dirige sans rôle : `accompagnants_mes_roles` rend
    // une ligne sans rôle. Il n'est ni parrain ni pilote.
    expect(rolesTenus([tenir(null, null, true)])).toEqual([]);
    expect(rolesTenus([])).toEqual([]);
  });
});

describe('l’énumération', () => {
  it('lie le dernier élément par « et »', () => {
    expect(enumerer(['Gironde'])).toBe('Gironde');
    expect(enumerer(['Gironde', 'Landes'])).toBe('Gironde et Landes');
    expect(enumerer(['Gironde', 'Landes', 'Béarn'])).toBe('Gironde, Landes et Béarn');
  });
});

describe('ce que « Mon compte » annonce en tête', () => {
  it('annonce ses rôles au frère invité par la commission, et rien d’EMPLOI', () => {
    // Son compte naît « chercheur », sans la commission EMPLOI (migration 0133).
    const annonce = annonceDuCompte('chercheur', ['accompagnants'], [tenir('parrain', '33')]);
    expect(annonce.inscritComme).toBeNull();
    expect(annonce.tenus).toEqual([{ role: 'parrain', libelle: 'Parrain', departements: ['Gironde'] }]);
    expect(annonce.enTete).toBe('Parrain');
  });

  it('nomme tous les rôles dans l’en-tête, sans département', () => {
    const annonce = annonceDuCompte(
      'chercheur',
      ['accompagnants'],
      [tenir('coach', '40'), tenir('parrain', '33'), tenir('parrain', '40')],
    );
    expect(annonce.inscritComme).toBeNull();
    expect(annonce.enTete).toBe('Parrain, Coach');
  });

  it('vaut pour chacun des six rôles de la commission', () => {
    for (const role of ['responsable', 'pilote', 'parrain', 'coach', 'expert', 'candidat'] as const) {
      const annonce = annonceDuCompte('chercheur', ['accompagnants'], [tenir(role, role === 'responsable' ? null : '47')]);
      expect(annonce.inscritComme, role).toBeNull();
      expect(annonce.tenus, role).toHaveLength(1);
    }
  });

  it('garde son rôle d’EMPLOI au référent, et y ajoute ceux de la commission', () => {
    const annonce = annonceDuCompte('referent', ['emploi', 'accompagnants'], [tenir('pilote', '33')]);
    expect(annonce.inscritComme).toBe('Référent');
    expect(annonce.tenus.map((t) => t.libelle)).toEqual(['Pilote']);
    // L'en-tête, lui, ne change pas pour un compte d'EMPLOI.
    expect(annonce.enTete).toBe('Référent');
  });

  it('garde son rôle au référent à qui l’on a retiré EMPLOI', () => {
    // Le rôle du compte ne dépend pas des cases d'Admin › Comptes.
    const annonce = annonceDuCompte('referent', ['accompagnants'], [tenir('coach', '40')]);
    expect(annonce.inscritComme).toBe('Référent');
    expect(annonce.enTete).toBe('Référent');
  });

  it('ne change rien pour l’administrateur qui dirige la commission sans y tenir de rôle', () => {
    const annonce = annonceDuCompte('admin', ['emploi', 'accompagnants'], [tenir(null, null, true)]);
    expect(annonce).toEqual({ inscritComme: 'Administrateur', tenus: [], enTete: 'Administrateur' });
  });

  it('ne change rien pour un compte hors de la commission', () => {
    expect(annonceDuCompte('referent', ['emploi'], [])).toEqual({
      inscritComme: 'Référent',
      tenus: [],
      enTete: 'Référent',
    });
  });

  it('dit « Candidat », jamais « Chercheur », au candidat d’EMPLOI', () => {
    expect(annonceDuCompte('chercheur', ['emploi'], [])).toEqual({
      inscritComme: 'Candidat',
      tenus: [],
      enTete: 'Candidat',
    });
    // Sans rôle lisible dans la commission, la page retombe sur le rôle du compte.
    expect(annonceDuCompte('chercheur', [], []).inscritComme).toBe('Candidat');
    expect(annonceDuCompte(null, [], []).inscritComme).toBe('Candidat');
  });

  it('garde « Candidat » au candidat d’EMPLOI entré ensuite dans la commission', () => {
    // Il avait déjà un compte, donc la commission EMPLOI : il est les deux.
    const annonce = annonceDuCompte('chercheur', ['emploi', 'accompagnants'], [tenir('candidat', '33')]);
    expect(annonce.inscritComme).toBe('Candidat');
    expect(annonce.tenus.map((t) => t.libelle)).toEqual(['Candidat']);
    expect(annonce.enTete).toBe('Candidat');
  });
});

describe('le mot « chercheur » à l’écran', () => {
  // Le vocabulaire du projet n'a qu'un mot pour la personne accompagnée :
  // « candidat ». La valeur `chercheur` de la base, elle, ne change pas.
  const lire = (chemin: string) => readFileSync(join(__dirname, '..', 'src', chemin), 'utf8');

  it('n’est écrit ni par « Mon compte » ni par son en-tête', () => {
    for (const fichier of [
      'app/mon-compte/page.tsx',
      'app/mon-compte/AnnonceDuRole.tsx',
      'components/EnTete.tsx',
    ]) {
      expect(lire(fichier), fichier).not.toMatch(/chercheur/i);
    }
  });

  it('n’est le libellé d’aucun rôle', () => {
    // Un libellé, pas une adresse : `/espace/chercheur` reste le chemin de la page.
    const libelle = /return '[^'/]*[Cc]hercheur[^'/]*'/;
    expect(lire('lib/roles.ts')).not.toMatch(libelle);
    expect(lire('lib/libelle-role.ts')).not.toMatch(libelle);
  });
});
