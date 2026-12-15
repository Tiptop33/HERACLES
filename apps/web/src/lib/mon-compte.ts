import {
  DEPARTEMENTS_ACCOMPAGNANTS,
  LIBELLE_ROLE_ACCOMPAGNANTS,
  ROLES_ACCOMPAGNANTS,
  libelleDepartement,
  type MonRole,
  type RoleAccompagnants,
} from './accompagnants';
import type { Commission } from './commissions';
import { libelleDuRole } from './roles';

/**
 * Ce que « Mon compte » annonce en tête : ce que la personne est dans HERACLES
 * (décisions de Ludo, 15 décembre 2026).
 *
 * La page annonçait le seul rôle d'EMPLOI du compte. Un frère invité par la
 * commission ACCOMPAGNANTS n'en a pas — son compte naît « chercheur », la
 * valeur par défaut de la base — et lisait donc « Vous êtes inscrit comme
 * Chercheur » : un mot que le vocabulaire du projet interdit, pour un rôle
 * qu'il ne tient pas, suivi d'un « écrivez-nous » sans objet pour lui.
 */

/** Un rôle tenu dans la commission ACCOMPAGNANTS, et les départements où il l'est. */
export type RoleTenu = {
  role: RoleAccompagnants;
  /** « Parrain », « Responsable de la commission »… */
  libelle: string;
  /** « Gironde », « Landes »… Vide pour le responsable, qui n'en a pas. */
  departements: string[];
};

const CODES_DES_DEPARTEMENTS = Object.keys(DEPARTEMENTS_ACCOMPAGNANTS);

/** Le rang d'un département : celui de la liste, les codes inconnus à la fin. */
function rangDuDepartement(code: string): number {
  const rang = CODES_DES_DEPARTEMENTS.indexOf(code);
  return rang === -1 ? CODES_DES_DEPARTEMENTS.length : rang;
}

/**
 * Les rôles tenus dans la commission, rangés : un rôle n'y figure qu'une fois,
 * avec tous ses départements — un parrain de la Gironde et des Landes est
 * « Parrain (Gironde et Landes) », pas deux fois parrain. L'ordre est celui
 * des listes de la commission (`ROLES_ACCOMPAGNANTS`, `DEPARTEMENTS_ACCOMPAGNANTS`).
 *
 * La ligne sans rôle de `accompagnants_mes_roles` — l'administrateur qui
 * dirige la commission sans y tenir de rôle — ne donne rien ici : il n'est ni
 * parrain ni pilote, et sa page ne change pas.
 */
export function rolesTenus(mesRoles: readonly MonRole[]): RoleTenu[] {
  return ROLES_ACCOMPAGNANTS.flatMap((role) => {
    const lignes = mesRoles.filter((r) => r.role === role);
    if (lignes.length === 0) return [];
    const codes = [...new Set(lignes.flatMap((r) => (r.departement ? [r.departement] : [])))];
    codes.sort((a, b) => rangDuDepartement(a) - rangDuDepartement(b));
    return [
      {
        role,
        libelle: LIBELLE_ROLE_ACCOMPAGNANTS[role],
        departements: codes.map((code) => libelleDepartement(code)),
      },
    ];
  });
}

const ENUMERATION = new Intl.ListFormat('fr', { style: 'long', type: 'conjunction' });

/** « Gironde », « Gironde et Landes », « Gironde, Landes et Béarn ». */
export function enumerer(elements: readonly string[]): string {
  return ENUMERATION.format(elements);
}

export type AnnonceDuCompte = {
  /**
   * Le rôle d'EMPLOI à annoncer (« Référent », « Administrateur »,
   * « Candidat »), ou `null` pour un compte né dans la commission
   * ACCOMPAGNANTS : celui-là n'a jamais rien choisi à l'inscription.
   */
  inscritComme: string | null;
  /** Les rôles tenus dans la commission ACCOMPAGNANTS ; vide hors d'elle. */
  tenus: RoleTenu[];
  /** Ce que l'en-tête écrit à côté du mot « HERACLES ». */
  enTete: string;
};

/**
 * Trois cas :
 *
 *   * le compte né dans ACCOMPAGNANTS — ni référent ni administrateur, un
 *     rôle dans la commission, pas la commission EMPLOI : ses rôles dans la
 *     commission, et rien d'EMPLOI. L'en-tête les nomme, sans département ;
 *   * le compte d'EMPLOI qui tient aussi un rôle dans la commission — le
 *     référent devenu pilote, par exemple : son rôle d'EMPLOI, comme avant,
 *     et ses rôles dans la commission en plus. L'en-tête ne change pas ;
 *   * tout autre compte : son rôle d'EMPLOI, comme avant.
 *
 * « Pas la commission EMPLOI » est ce qui distingue le frère invité par la
 * commission (migration 0133 : son compte naît sans EMPLOI) du candidat
 * d'EMPLOI qui y serait entré ensuite : ce dernier garde « Candidat ».
 */
export function annonceDuCompte(
  role: string | null | undefined,
  commissions: readonly Commission[],
  mesRoles: readonly MonRole[],
): AnnonceDuCompte {
  const tenus = rolesTenus(mesRoles);
  const compteDEmploi = role === 'referent' || role === 'admin' || commissions.includes('emploi');

  if (!compteDEmploi && tenus.length > 0) {
    return { inscritComme: null, tenus, enTete: tenus.map((t) => t.libelle).join(', ') };
  }

  const libelle = libelleDuRole(role);
  return { inscritComme: libelle, tenus, enTete: libelle };
}
