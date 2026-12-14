import { z } from 'zod';

/**
 * Guider un frère en voyant son écran (migration 0150) : ce que les écrans et
 * les routes partagent, sans dépendance serveur — les types, la validation de
 * ce qu'on envoie, et les phrases que l'écran affiche.
 *
 * Le vocabulaire : le « guide » est celui qui regarde (qui dirige la
 * commission, ou un pilote) ; le « frère » est celui dont l'écran s'affiche.
 */

/** Où en est un guidage, tel que la base le tient. */
export type EtatDeGuidage = 'demande' | 'accepte' | 'refuse' | 'annule' | 'termine' | 'expire';

/** Mon guidage, tel que `accompagnants_guidage()` le rend. */
export type Guidage = {
  id: string;
  /** De quel côté je suis. */
  cote: 'guide' | 'frere';
  etat: EtatDeGuidage;
  /** C'est moi qui l'ai clos. */
  clos_par_moi: boolean;
  /** L'autre personne : le frère si je guide, le guide si je suis le frère. */
  autre: string;
  prenom: string | null;
  nom: string | null;
  a_photo: boolean;
};

/** Un frère connecté que je peux guider, tel que `accompagnants_freres_a_guider()` le rend. */
export type FrereAGuider = {
  profil_id: string;
  prenom: string | null;
  nom: string | null;
  a_photo: boolean;
  /** Déjà pris dans un guidage avec quelqu'un d'autre. */
  occupe: boolean;
};

export const estVivant = (g: Pick<Guidage, 'etat'> | null | undefined): boolean =>
  g?.etat === 'demande' || g?.etat === 'accepte';

export const nomDe = (p: { prenom: string | null; nom: string | null }): string =>
  [p.prenom, p.nom].filter(Boolean).join(' ') || 'Un frère';

export const initialesDe = (p: { prenom: string | null; nom: string | null }): string =>
  (
    [p.prenom, p.nom]
      .filter(Boolean)
      .map((m) => m!.trim().charAt(0).toUpperCase())
      .join('') || '?'
  ).slice(0, 2);

/** Lit ce que la base rend : une ligne, ou rien. Tout ce qui est mal formé vaut « rien ». */
export function lireGuidage(donnee: unknown): Guidage | null {
  const ligne = Array.isArray(donnee) ? donnee[0] : donnee;
  if (!ligne || typeof ligne !== 'object') return null;
  const g = ligne as Record<string, unknown>;
  if (typeof g.id !== 'string' || typeof g.autre !== 'string') return null;
  if (g.cote !== 'guide' && g.cote !== 'frere') return null;
  if (!['demande', 'accepte', 'refuse', 'annule', 'termine', 'expire'].includes(g.etat as string)) return null;
  return {
    id: g.id,
    cote: g.cote,
    etat: g.etat as EtatDeGuidage,
    clos_par_moi: g.clos_par_moi === true,
    autre: g.autre,
    prenom: typeof g.prenom === 'string' ? g.prenom : null,
    nom: typeof g.nom === 'string' ? g.nom : null,
    a_photo: g.a_photo === true,
  };
}

/**
 * Ce que le guide lit quand un guidage vient de se clore. Rien quand c'est
 * lui qui l'a clos : il le sait.
 */
export function phraseDeFinPourLeGuide(g: Guidage): string | null {
  if (g.cote !== 'guide' || estVivant(g) || g.clos_par_moi) return null;
  const qui = nomDe(g);
  switch (g.etat) {
    case 'refuse':
      return `${qui} n’a pas souhaité partager son écran.`;
    case 'termine':
      return `${qui} a arrêté le partage de son écran.`;
    case 'expire':
      return `Le partage avec ${qui} s’est arrêté : pas de réponse, ou plus de signe de vie.`;
    default:
      return null;
  }
}

/** Ce que le frère lit quand le partage de son écran vient de s'arrêter. */
export function phraseDeFinPourLeFrere(g: Guidage, etaitPartage: boolean): string | null {
  if (g.cote !== 'frere' || estVivant(g)) return null;
  // Une demande retirée, refusée ou restée sans réponse : rien n'a été partagé.
  if (!etaitPartage) return null;
  if (g.etat === 'termine' && !g.clos_par_moi) return `${nomDe(g)} ne voit plus votre écran.`;
  return 'Le partage de votre écran est arrêté.';
}

// ---------------------------------------------------------------------------
// Ce qu'on envoie aux routes
// ---------------------------------------------------------------------------

const identifiant = z.uuid('Identifiant invalide.');

/** POST /api/accompagnants/guidage : demander, répondre, arrêter. */
export const GesteDeGuidage = z.discriminatedUnion(
  'geste',
  [
    z.object({ geste: z.literal('demander'), frere: identifiant }),
    z.object({ geste: z.literal('repondre'), id: identifiant, accepte: z.boolean('Réponse invalide.') }),
    z.object({ geste: z.literal('terminer') }),
  ],
  'Demande invalide.',
);

/** Le plus gros envoi d'écran accepté, en octets : une page entière, styles compris, tient largement. */
export const ENVOI_MAX_OCTETS = 8 * 1024 * 1024;
/** Le nombre d'événements d'un envoi : au-delà, l'écran du frère a un souci. */
export const ENVOI_MAX_EVENEMENTS = 5000;

/**
 * Un événement de l'écran du frère, tel que rrweb le produit. Seuls le type
 * et l'instant sont contrôlés : le reste est relayé tel quel, et rejoué chez
 * le guide dans un cadre isolé, sans script.
 */
export const Evenement = z.looseObject({
  type: z.number().int().min(0).max(10),
  timestamp: z.number().finite(),
});
export type Evenement = z.infer<typeof Evenement>;

/** POST /api/accompagnants/guidage/ecran : le frère envoie ce qui a changé (rien : un signe de vie). */
export const EnvoiDEcran = z.object({
  id: identifiant,
  evenements: z.array(Evenement).max(ENVOI_MAX_EVENEMENTS, 'Envoi trop gros.'),
});

/** GET /api/accompagnants/guidage/ecran : le guide lit la suite. */
export function lireLaSuite(parametres: URLSearchParams): { id: string; apres: number; incarnation: string } | null {
  const id = identifiant.safeParse(parametres.get('id'));
  const apres = parametres.get('apres') ?? '0';
  const incarnation = parametres.get('incarnation') ?? '';
  if (!id.success || !/^\d{1,12}$/.test(apres) || !/^[a-z0-9-]{0,40}$/i.test(incarnation)) return null;
  return { id: id.data, apres: Number(apres), incarnation };
}

/** Les types d'événements de rrweb dont le relais a besoin. */
export const TYPE_INSTANTANE = 2;
export const TYPE_META = 4;
