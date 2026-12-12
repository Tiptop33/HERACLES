import { z } from "zod";

/**
 * La commission ACCOMPAGNANTS (migration 0133).
 *
 * Ses rôles et ses départements lui sont propres : ils ne se confondent ni
 * avec `profil.role` (celui d'EMPLOI), ni avec les loges. Module sans
 * dépendance serveur : les formulaires (composants client) s'en servent.
 */

export const ROLES_ACCOMPAGNANTS = [
  "responsable",
  "pilote",
  "accompagnant",
  "expert",
  "candidat",
] as const;
export type RoleAccompagnants = (typeof ROLES_ACCOMPAGNANTS)[number];

export const LIBELLE_ROLE_ACCOMPAGNANTS: Record<RoleAccompagnants, string> = {
  responsable: "Responsable de la commission",
  pilote: "Pilote",
  accompagnant: "Accompagnant (parrain ou coach)",
  expert: "Expert",
  candidat: "Candidat",
};

export const DEPARTEMENTS_ACCOMPAGNANTS = {
  "33": "Gironde",
  "40": "Landes",
  "47": "Lot-et-Garonne",
  "64pb": "Pays Basque",
  "64b": "Béarn",
} as const;
export type DepartementAccompagnants = keyof typeof DEPARTEMENTS_ACCOMPAGNANTS;

export function libelleDepartement(code: string | null | undefined): string {
  if (!code) return "Toute la province";
  return DEPARTEMENTS_ACCOMPAGNANTS[code as DepartementAccompagnants] ?? code;
}

/** Ce que la personne connectée est dans la commission (`accompagnants_mes_roles`). */
export type MonRole = {
  role: RoleAccompagnants | null;
  departement: string | null;
  dirige: boolean;
};

/**
 * Les rôles qu'elle peut donner, et dans quels départements. Même règle que
 * `accompagnants.peut_inviter` en base, qui reste seule juge :
 *   * qui dirige (responsable, ou administrateur qui a la commission) : tout ;
 *   * un pilote : accompagnant, expert, candidat, dans son département.
 */
export function ceQueJePeuxInviter(mesRoles: MonRole[]): {
  roles: RoleAccompagnants[];
  departements: DepartementAccompagnants[];
} {
  if (mesRoles.some((r) => r.dirige)) {
    return {
      roles: [...ROLES_ACCOMPAGNANTS],
      departements: Object.keys(
        DEPARTEMENTS_ACCOMPAGNANTS,
      ) as DepartementAccompagnants[],
    };
  }
  const departements = mesRoles
    .filter(
      (r) =>
        r.role === "pilote" &&
        r.departement &&
        r.departement in DEPARTEMENTS_ACCOMPAGNANTS,
    )
    .map((r) => r.departement as DepartementAccompagnants);
  if (departements.length === 0) return { roles: [], departements: [] };
  return { roles: ["accompagnant", "expert", "candidat"], departements };
}

const nomPropre = (champ: string) =>
  z
    .string({ error: `Le ${champ} est requis.` })
    .trim()
    .min(1, `Le ${champ} est requis.`)
    .max(80, `Le ${champ} ne doit pas dépasser 80 caractères.`);

export const InvitationAccompagnants = z
  .object({
    prenom: nomPropre("prénom"),
    nom: nomPropre("nom"),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("L'adresse e-mail n'est pas valide.")),
    role: z.enum(ROLES_ACCOMPAGNANTS, { error: "Choisissez un rôle." }),
    departement: z
      .enum(
        Object.keys(DEPARTEMENTS_ACCOMPAGNANTS) as [
          DepartementAccompagnants,
          ...DepartementAccompagnants[],
        ],
        {
          error: "Choisissez un département.",
        },
      )
      .nullable()
      .optional(),
  })
  .refine((v) => v.role === "responsable" || Boolean(v.departement), {
    message: "Choisissez un département.",
    path: ["departement"],
  });
