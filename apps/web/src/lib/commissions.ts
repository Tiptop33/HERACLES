/**
 * Les six commissions d'HERACLES (12 décembre 2026).
 *
 * Un compte en ouvre une ou plusieurs — les cases se cochent dans
 * Admin › Comptes — et garde le même rôle dans toutes. Ces valeurs doivent
 * rester alignées sur le type SQL `commission` (migration 0132), dans le même
 * ordre : c'est celui des tuiles du portail.
 *
 * Attention au mot : dans EMPLOI, « commission » désigne aussi la réunion
 * mensuelle. Ici, c'est l'un des six domaines.
 */
export const COMMISSIONS = [
  'emploi',
  'sante',
  'juridique',
  'logement',
  'aidants',
  'accompagnants',
] as const;

export type Commission = (typeof COMMISSIONS)[number];

/**
 * Où en est une commission :
 *   * `service`  — elle fonctionne (EMPLOI) ;
 *   * `bientot`  — son ouverture est proche : un accueil l'annonce ;
 *   * `travaux`  — rien encore : le panneau de chantier.
 */
export type EtatDeCommission = 'service' | 'bientot' | 'travaux';

type Fiche = { libelle: string; etat: EtatDeCommission; phrase: string };

const FICHES: Record<Commission, Fiche> = {
  emploi: {
    libelle: 'Emploi',
    etat: 'service',
    phrase: 'Les candidats, leurs référents, les offres.',
  },
  sante: { libelle: 'Santé', etat: 'travaux', phrase: 'En travaux.' },
  juridique: { libelle: 'Juridique', etat: 'travaux', phrase: 'En travaux.' },
  logement: { libelle: 'Logement', etat: 'travaux', phrase: 'En travaux.' },
  // AIDANTS et ACCOMPAGNANTS sont deux commissions indépendantes.
  aidants: { libelle: 'Aidants', etat: 'travaux', phrase: 'En travaux.' },
  accompagnants: {
    libelle: 'Accompagnants',
    etat: 'bientot',
    phrase: 'Ouverture prochaine.',
  },
};

/** Vrai si la valeur reçue est le code d'une commission. */
export function estCommission(valeur: unknown): valeur is Commission {
  return typeof valeur === 'string' && (COMMISSIONS as readonly string[]).includes(valeur);
}

/** Ne garde que les codes reconnus, sans doublon, dans l'ordre des tuiles. */
export function lireCommissions(valeurs: unknown): Commission[] {
  if (!Array.isArray(valeurs)) return [];
  return COMMISSIONS.filter((c) => valeurs.includes(c));
}

export function libelleDeCommission(commission: Commission): string {
  return FICHES[commission].libelle;
}

export function etatDeCommission(commission: Commission): EtatDeCommission {
  return FICHES[commission].etat;
}

/** La ligne écrite sous le nom, sur la tuile du portail. */
export function phraseDeCommission(commission: Commission): string {
  return FICHES[commission].phrase;
}

/** L'accueil d'une commission. EMPLOI garde le sien, là où il a toujours été. */
export function cheminDeCommission(commission: Commission): string {
  return commission === 'emploi' ? '/espace/accueil' : `/commission/${commission}`;
}

/** La page aux tuiles, pour qui a plusieurs commissions. */
export const CHEMIN_DU_PORTAIL = '/portail';

/**
 * Où atterrit quelqu'un une fois connecté.
 *
 *   * un compte de base ou un candidat : sa page, comme avant — les
 *     commissions sont celles des accompagnants ; sauf le compte ouvert
 *     pour ACCOMPAGNANTS seulement, qui va à cette commission ;
 *   * une seule commission : on y entre directement ;
 *   * plusieurs : le portail, où l'on choisit ;
 *   * aucune : le portail aussi, qui le dit — plutôt qu'un écran d'EMPLOI
 *     vide, que la base refuserait de remplir.
 */
export function destinationApresConnexion(
  role: string | null | undefined,
  commissions: readonly Commission[],
): string {
  if (role !== 'referent' && role !== 'admin') {
    // Un frère invité dans ACCOMPAGNANTS seulement (migration 0133) n'a pas
    // EMPLOI : il ne doit jamais tomber sur la page d'un candidat d'EMPLOI.
    if (commissions.includes('accompagnants') && !commissions.includes('emploi')) {
      return cheminDeCommission('accompagnants');
    }
    return '/espace/chercheur';
  }
  if (commissions.length === 1) return cheminDeCommission(commissions[0]);
  return CHEMIN_DU_PORTAIL;
}
