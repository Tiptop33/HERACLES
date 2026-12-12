/**
 * Le pilotage de la commission ACCOMPAGNANTS (migration 0142) : tableau de
 * bord, relances, exclusion, journal. Types et libellés, sans dépendance
 * serveur.
 */

export type LigneDeBord = {
  id: string;
  prenom: string | null;
  nom: string | null;
  departement: string;
  etat: 'dossier' | 'a_valider' | 'team' | 'exclu';
  parrain: string | null;
  coach: string | null;
  soumis_le: string | null;
  valide_le: string | null;
  dernier_echange_parrain: string | null;
  dernier_point_team: string | null;
  prochain_rendez_vous: string | null;
  actions_ouvertes: number;
  actions_en_retard: number;
  experts_sans_reponse: number;
  exclusion_motif: string | null;
  exclusion_propose_le: string | null;
  alertes: Alerte[];
};

export const ALERTES = [
  'exclusion_proposee',
  'dossier_en_attente',
  'team_incomplete',
  'echange_parrain',
  'point_team',
  'actions_en_retard',
  'expert_sans_reponse',
] as const;
export type Alerte = (typeof ALERTES)[number];

export const LIBELLE_ALERTE: Record<Alerte, string> = {
  exclusion_proposee: 'Exclusion proposée',
  dossier_en_attente: 'Dossier à valider depuis plus de 7 jours',
  team_incomplete: 'Team incomplète',
  echange_parrain: 'Pas d’échange avec le parrain depuis un mois',
  point_team: 'Pas de point de la Team depuis trois mois',
  actions_en_retard: 'Actions en retard',
  expert_sans_reponse: 'Expert sans réponse depuis 14 jours',
};

export const LIBELLE_ETAT_BORD: Record<LigneDeBord['etat'], string> = {
  dossier: 'Dossier en cours',
  a_valider: 'Dossier à valider',
  team: 'En suivi',
  exclu: 'Exclu',
};

export const RELANCES = ['parrain', 'coach', 'candidat'] as const;
export type Relance = (typeof RELANCES)[number];
export const LIBELLE_RELANCE: Record<Relance, string> = {
  parrain: 'le parrain',
  coach: 'le coach',
  candidat: 'le candidat',
};

/** Le courriel de relance : il rappelle l'engagement, sans rien dire de la situation du candidat. */
export function courrielDeRelance(qui: Relance, prenom: string | null, lien: string): { sujet: string; texte: string } {
  const bonjour = `Bonjour${prenom ? ` ${prenom}` : ''},`;
  const corps =
    qui === 'candidat'
      ? 'Le pilote de votre département vous rappelle vos engagements : un échange avec votre parrain chaque mois, un point avec votre Team tous les trois mois, et le plan d’actions à suivre.'
      : `Le pilote de votre département vous rappelle le suivi de votre candidat : ${
          qui === 'parrain' ? 'un échange avec lui chaque mois' : 'les séances prévues avec lui'
        }, le plan d’actions et le point de la Team tous les trois mois.`;
  return {
    sujet: 'Rappel — commission Accompagnants',
    texte: `${bonjour}\n\n${corps}\n\nRetrouvez le suivi dans votre espace : ${lien}`,
  };
}

export type LigneDeJournal = {
  quand: string;
  qui: string | null;
  geste: string;
  candidat: string | null;
  detail: Record<string, unknown>;
};
