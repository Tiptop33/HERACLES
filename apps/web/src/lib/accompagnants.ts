import { z } from 'zod';
import { libelleDuRole } from './roles';

/**
 * La commission ACCOMPAGNANTS (migration 0133).
 *
 * Ses rôles et ses départements lui sont propres : ils ne se confondent ni
 * avec `profil.role` (celui d'EMPLOI), ni avec les loges. Module sans
 * dépendance serveur : les formulaires (composants client) s'en servent.
 *
 * Le « parrain » d'ici n'est pas celui d'EMPLOI : même mot, choisi par la
 * commission (parrain et coach séparés, 12 décembre 2026), autre table.
 */

export const ROLES_ACCOMPAGNANTS = ['responsable', 'pilote', 'parrain', 'coach', 'expert', 'candidat'] as const;
export type RoleAccompagnants = (typeof ROLES_ACCOMPAGNANTS)[number];

export const LIBELLE_ROLE_ACCOMPAGNANTS: Record<RoleAccompagnants, string> = {
  responsable: 'Responsable de la commission',
  pilote: 'Pilote',
  parrain: 'Parrain',
  coach: 'Coach',
  expert: 'Expert',
  candidat: 'Candidat',
};

/**
 * Pourquoi le téléphone est demandé au frère qui ouvre son compte : la phrase
 * se lit sous le champ, avant qu'il ne tape son numéro (demande de Ludo,
 * 14 décembre 2026). Le registre des traitements (§ 5 quater) donne la même
 * raison ; changer l'une, c'est changer l'autre.
 */
export const POURQUOI_LE_TELEPHONE = 'Pour que la commission puisse vous joindre.';

/**
 * Les rôles dont le téléphone figure dans une liste de la commission : les
 * onglets « Parrains » (migrations 0144, 0148, et 0151 qui rend la même liste
 * avec la photo), « Coachs » et « Experts » (0149). Celui d'un candidat n'est
 * dans aucune liste : qui dirige la commission, son pilote et sa Team le
 * lisent sur sa fiche (migrations 0152 et 0153). Celui d'un pilote ou d'un
 * responsable n'est rendu par aucune fonction : seule sa propre fiche le porte.
 */
export const ROLES_AU_TELEPHONE_LISTE: readonly RoleAccompagnants[] = ['parrain', 'coach', 'expert'];

/**
 * Qui voit le téléphone d'un frère, dit sous le champ quand il ouvre son
 * compte (demande de Ludo, 14 décembre 2026). La phrase suit ce que la base
 * rend vraiment : un écran de plus qui montrerait un téléphone, et elle
 * devient fausse — le test de `accompagnants.test.ts` le rappelle, et le
 * registre des traitements (§ 5 quater) porte les trois phrases.
 *
 * Le candidat : qui dirige la commission, le pilote de son département et sa
 * Team, c'est-à-dire son parrain et son coach (migrations 0152 et 0153,
 * demandes de Ludo du 14 décembre 2026). La phrase nomme le parrain et le
 * coach plutôt que « la Team » : le candidat qui ouvre son compte ne connaît
 * pas encore ce mot. Elle suit `accompagnants.voit_le_telephone_du_candidat()`.
 */
export function quiVoitLeTelephone(role: RoleAccompagnants): string {
  if (ROLES_AU_TELEPHONE_LISTE.includes(role)) {
    return 'Seuls le voient ceux qui dirigent la commission et le pilote de votre département.';
  }
  if (role === 'candidat') {
    return 'Seuls le voient ceux qui dirigent la commission, le pilote de votre département, votre parrain et votre coach.';
  }
  return 'Personne d’autre ne le voit dans l’application.';
}

export const DEPARTEMENTS_ACCOMPAGNANTS = {
  '33': 'Gironde',
  '40': 'Landes',
  '47': 'Lot-et-Garonne',
  '64pb': 'Pays Basque',
  '64b': 'Béarn',
} as const;
export type DepartementAccompagnants = keyof typeof DEPARTEMENTS_ACCOMPAGNANTS;

export function libelleDepartement(code: string | null | undefined): string {
  if (!code) return 'Toute la province';
  return DEPARTEMENTS_ACCOMPAGNANTS[code as DepartementAccompagnants] ?? code;
}

/** Ce que la personne connectée est dans la commission (`accompagnants_mes_roles`). */
export type MonRole = {
  role: RoleAccompagnants | null;
  departement: string | null;
  dirige: boolean;
};

/**
 * Qui voit MON téléphone, dit sous le champ de « Mon compte » (demande de Ludo,
 * 15 décembre 2026) : la phrase de `quiVoitLeTelephone()`, choisie d'après les
 * rôles que la personne connectée tient dans la commission.
 *
 * Elle sert d'abord au frère qui avait déjà un compte HERACLES : il entre dans
 * la commission sans l'écran d'ouverture du compte, et ne lisait donc nulle
 * part qui voit son numéro.
 *
 *   * candidat : la phrase du candidat. Elle nomme tous ceux que nomme celle
 *     des listes, plus le parrain et le coach : elle prime si la personne
 *     tient aussi un autre rôle ;
 *   * parrain, coach ou expert : la phrase des listes ;
 *   * pilote ou responsable seulement : « Personne d’autre… » ;
 *   * aucun rôle dans la commission : `null`, et « Mon compte » ne dit rien.
 *     C'est le cas de tout compte hors de la commission, et de
 *     l'administrateur qui la dirige sans y tenir de rôle. Leur page ne change
 *     pas : ces phrases ne parlent que de la commission.
 */
export function quiVoitMonTelephone(mesRoles: MonRole[]): string | null {
  const roles = mesRoles.map((r) => r.role).filter((r): r is RoleAccompagnants => r !== null);
  if (roles.length === 0) return null;
  if (roles.includes('candidat')) return quiVoitLeTelephone('candidat');
  const auxListes = roles.find((r) => ROLES_AU_TELEPHONE_LISTE.includes(r));
  return quiVoitLeTelephone(auxListes ?? roles[0]);
}

/**
 * Le rôle que « Mon compte » annonce — en tête (« HERACLES · … ») et dans la
 * phrase « Vous êtes inscrit comme … » (choix de Ludo, 15 décembre 2026).
 *
 * Ces deux endroits ne connaissaient que `profil.role`, le rôle d'EMPLOI. Or
 * un compte né d'une invitation de la commission n'en reçoit pas (0133) : il
 * garde la valeur par défaut, `chercheur`, et un parrain ou un pilote lisait
 * donc « Chercheur ».
 *
 *   * référent ou administrateur : le rôle d'EMPLOI, comme avant, même s'il
 *     tient aussi un rôle dans la commission ;
 *   * tout autre compte qui tient un ou plusieurs rôles dans la commission :
 *     ces rôles, dans l'ordre de `ROLES_ACCOMPAGNANTS`, chacun une seule fois
 *     (un parrain de deux départements est « Parrain »), sans le département ;
 *   * tout autre compte : « Candidat ».
 *
 * Les rôles viennent de `accompagnants_mes_roles` : la base ne rend que ceux
 * de la personne connectée, et rien si la commission ne lui est pas ouverte.
 */
export function roleDeMonCompte(roleEmploi: string | null | undefined, mesRoles: MonRole[]): string {
  if (roleEmploi === 'referent' || roleEmploi === 'admin') return libelleDuRole(roleEmploi);
  const tenus = ROLES_ACCOMPAGNANTS.filter((role) => mesRoles.some((m) => m.role === role)).map(
    (role) => LIBELLE_ROLE_ACCOMPAGNANTS[role],
  );
  if (tenus.length === 0) return libelleDuRole(roleEmploi);
  if (tenus.length === 1) return tenus[0];
  return `${tenus.slice(0, -1).join(', ')} et ${tenus[tenus.length - 1]}`;
}

/**
 * Les rôles qu'elle peut donner, et dans quels départements. Même règle que
 * `accompagnants.peut_inviter` en base, qui reste seule juge :
 *   * qui dirige (responsable, ou administrateur qui a la commission) : tout ;
 *   * un pilote : parrain, coach, expert, candidat, dans son département.
 */
export function ceQueJePeuxInviter(mesRoles: MonRole[]): {
  roles: RoleAccompagnants[];
  departements: DepartementAccompagnants[];
} {
  if (mesRoles.some((r) => r.dirige)) {
    return {
      roles: [...ROLES_ACCOMPAGNANTS],
      departements: Object.keys(DEPARTEMENTS_ACCOMPAGNANTS) as DepartementAccompagnants[],
    };
  }
  const departements = mesRoles
    .filter((r) => r.role === 'pilote' && r.departement && r.departement in DEPARTEMENTS_ACCOMPAGNANTS)
    .map((r) => r.departement as DepartementAccompagnants);
  if (departements.length === 0) return { roles: [], departements: [] };
  return { roles: ['parrain', 'coach', 'expert', 'candidat'], departements };
}

export const InvitationAccompagnants = z
  .object({
    // Plus de prénom, de nom ni de téléphone (demande de Ludo, 14 décembre
    // 2026) : le frère donne son prénom et son nom en acceptant l'invitation,
    // et son téléphone dans « Mon compte ».
    email: z.string().trim().toLowerCase().pipe(z.email("L'adresse e-mail n'est pas valide.")),
    role: z.enum(ROLES_ACCOMPAGNANTS, { error: 'Choisissez un rôle.' }),
    departement: z
      .enum(Object.keys(DEPARTEMENTS_ACCOMPAGNANTS) as [DepartementAccompagnants, ...DepartementAccompagnants[]], {
        error: 'Choisissez un département.',
      })
      .nullable()
      .optional(),
  })
  .refine((v) => v.role === 'responsable' || Boolean(v.departement), {
    message: 'Choisissez un département.',
    path: ['departement'],
  });
