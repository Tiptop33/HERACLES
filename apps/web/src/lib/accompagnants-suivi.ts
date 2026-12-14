import { z } from 'zod';
import type { Parcours } from './accompagnants-dossier';

/**
 * La Team du candidat et son livret de suivi (migration 0140) : les types que
 * la base rend, les libellés de l'écran et la validation des gestes. Sans
 * dépendance serveur : utilisable dans le navigateur.
 */

export const ROLES_TEAM = ['parrain', 'coach'] as const;
export type RoleTeam = (typeof ROLES_TEAM)[number];
export const LIBELLE_ROLE_TEAM: Record<RoleTeam, string> = { parrain: 'Parrain', coach: 'Coach' };

export const RUBRIQUES_LIVRET = [
  { nom: 'problematique', libelle: 'Problématique', aide: 'La situation telle que la Team la comprend.' },
  { nom: 'resume_attentes', libelle: 'Résumé des attentes du candidat', aide: 'Le candidat peut l’écrire lui-même.' },
  { nom: 'objectif', libelle: 'Objectif', aide: 'Ce que l’accompagnement doit permettre d’atteindre.' },
  { nom: 'orientation_strategique', libelle: 'Orientation stratégique', aide: 'Le chemin retenu pour y parvenir.' },
] as const;
export type RubriqueLivret = (typeof RUBRIQUES_LIVRET)[number]['nom'];

export const QUI_ACTION = ['candidat', 'parrain', 'coach'] as const;
export type QuiAction = (typeof QUI_ACTION)[number];
export const LIBELLE_QUI: Record<QuiAction, string> = {
  candidat: 'Le candidat',
  parrain: 'Le parrain',
  coach: 'Le coach',
};

export const ETATS_ACTION = ['a_faire', 'en_cours', 'faite', 'abandonnee'] as const;
export type EtatAction = (typeof ETATS_ACTION)[number];
export const LIBELLE_ETAT_ACTION: Record<EtatAction, string> = {
  a_faire: 'À faire',
  en_cours: 'En cours',
  faite: 'Faite',
  abandonnee: 'Abandonnée',
};

export const GENRES_RDV = ['parrain', 'coach', 'team'] as const;
export type GenreRdv = (typeof GENRES_RDV)[number];
export const LIBELLE_GENRE_RDV: Record<GenreRdv, string> = {
  parrain: 'Échange avec le parrain',
  coach: 'Séance avec le coach',
  team: 'Point de la Team',
};

export const ETATS_INTERVENTION = ['proposee', 'acceptee', 'refusee', 'faite'] as const;
export type EtatIntervention = (typeof ETATS_INTERVENTION)[number];
export const LIBELLE_ETAT_INTERVENTION: Record<EtatIntervention, string> = {
  proposee: 'En attente de réponse',
  acceptee: 'Acceptée',
  refusee: 'Refusée',
  faite: 'Faite',
};

export const ETATS_FINANCEMENT = ['a_etudier', 'demande', 'accorde', 'refuse'] as const;
export type EtatFinancement = (typeof ETATS_FINANCEMENT)[number];
export const LIBELLE_ETAT_FINANCEMENT: Record<EtatFinancement, string> = {
  a_etudier: 'À étudier',
  demande: 'Demandé',
  accorde: 'Accordé',
  refuse: 'Refusé',
};

export type Financement = {
  id: string;
  organisme: string;
  objet: string | null;
  montant_demande: number | null;
  montant_obtenu: number | null;
  etat: EtatFinancement;
  demande_le: string | null;
  reponse_le: string | null;
};

export type Droits = { lire: boolean; ecrire: boolean; former: boolean; candidat: boolean; expert: boolean };

export type Intervention = {
  id: string;
  expert_id: string;
  expert: string;
  objectif: string;
  etat: EtatIntervention;
  conseils: string | null;
  rdv_le: string | null;
  cree_le: string;
};

export type Suivi = {
  id: string;
  candidat: {
    prenom: string | null;
    nom: string | null;
    departement: string;
    parcours: Parcours[];
    valide_le: string;
    /**
     * Le téléphone du candidat (migrations 0152 et 0153). La clé n'arrive que
     * pour qui dirige la commission, le pilote du département et la Team :
     * `null` dit « pas de numéro », la clé absente dit « pas pour vous ».
     */
    telephone?: string | null;
  };
  droits: Droits;
  team?: { role: RoleTeam; profil_id: string; prenom: string | null; nom: string | null }[];
  livret?: Partial<Record<RubriqueLivret, string | null>>;
  actions?: { id: string; libelle: string; qui: QuiAction; echeance: string | null; etat: EtatAction }[];
  rendez_vous?: { id: string; genre: GenreRdv; prevu_le: string; lieu: string | null; compte_rendu: string | null }[];
  interventions: Intervention[];
  financements?: Financement[];
};

export type Designable = { profil_id: string; prenom: string | null; nom: string | null; role: string };

export type AccompagnementALaListe = {
  id: string;
  prenom: string | null;
  nom: string | null;
  departement: string;
  parcours: Parcours[];
  relation: 'parrain' | 'coach' | 'pilote' | 'expert';
  parrain: string | null;
  coach: string | null;
  valide_le: string | null;
};

export const LIBELLE_RELATION: Record<AccompagnementALaListe['relation'], string> = {
  parrain: 'Vous êtes son parrain',
  coach: 'Vous êtes son coach',
  pilote: 'Vous suivez son département',
  expert: 'Vous êtes sollicité comme expert',
};

export const nomDe = (p: { prenom: string | null; nom: string | null }) =>
  [p.prenom, p.nom].filter(Boolean).join(' ') || '—';

const id = z.uuid();
const texte = (max: number) => z.string().trim().max(max, `${max} caractères au plus.`);
/** Une date « AAAA-MM-JJ », ou vide. */
const jour = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide.')
  .nullable()
  .optional()
  .or(z.literal('').transform(() => null));

/** Un montant en euros, positif, ou vide. */
const montant = z.number().min(0, 'Montant invalide.').max(99999999, 'Montant invalide.').nullable();

/** Les gestes sur le suivi : un seul point d'entrée, la base vérifie chaque droit. */
export const GesteSuivi = z.discriminatedUnion('geste', [
  z.object({ geste: z.literal('designer'), acc: id, role: z.enum(ROLES_TEAM), frere: id.nullable() }),
  z.object({
    geste: z.literal('livret'),
    acc: id,
    champs: z.partialRecord(
      z.enum(RUBRIQUES_LIVRET.map((r) => r.nom) as [RubriqueLivret, ...RubriqueLivret[]]),
      texte(4000),
    ),
  }),
  z.object({
    geste: z.literal('action'),
    acc: id,
    id: id.nullable(),
    libelle: texte(300).min(1, 'Le libellé de l’action est obligatoire.'),
    qui: z.enum(QUI_ACTION),
    echeance: jour,
    etat: z.enum(ETATS_ACTION).nullable(),
  }),
  z.object({ geste: z.literal('supprimer_action'), acc: id, id }),
  z.object({
    geste: z.literal('rdv'),
    acc: id,
    id: id.nullable(),
    genre: z.enum(GENRES_RDV),
    // « AAAA-MM-JJTHH:MM », heure de Paris, comme le donne le champ de l'écran.
    moment: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Date et heure obligatoires.'),
    lieu: texte(300).nullable(),
    compte_rendu: texte(4000).nullable(),
  }),
  z.object({ geste: z.literal('supprimer_rdv'), acc: id, id }),
  z.object({
    geste: z.literal('solliciter'),
    acc: id,
    expert: id,
    objectif: texte(1000).min(1, 'L’objectif de l’intervention est obligatoire.'),
  }),
  z.object({
    geste: z.literal('repondre'),
    acc: id,
    id,
    etat: z.enum(['acceptee', 'refusee', 'faite']),
    conseils: texte(4000).nullable(),
    rdv_le: jour,
  }),
  z.object({ geste: z.literal('retirer_intervention'), acc: id, id }),
  z.object({
    geste: z.literal('financement'),
    acc: id,
    id: id.nullable(),
    organisme: texte(200).min(1, 'L’organisme est obligatoire.'),
    objet: texte(1000).nullable(),
    montant_demande: montant,
    montant_obtenu: montant,
    etat: z.enum(ETATS_FINANCEMENT),
    demande_le: jour,
    reponse_le: jour,
  }),
  z.object({ geste: z.literal('supprimer_financement'), acc: id, id }),
]);
export type GesteSuivi = z.infer<typeof GesteSuivi>;

/** Les parties d'un instant, vues de Paris. */
function partiesDeParis(d: Date): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
}

/** Le moment saisi (« AAAA-MM-JJTHH:MM », heure de Paris) en horodatage avec son décalage. */
export function momentDeParis(saisi: string): string {
  const [date, heure] = saisi.split('T');
  const [a, m, j] = date.split('-').map(Number);
  const [h, mi] = heure.split(':').map(Number);
  // Le décalage de Paris autour de cet instant : +01:00 l'hiver, +02:00 l'été.
  const supposeUtc = Date.UTC(a, m - 1, j, h, mi);
  const p = partiesDeParis(new Date(supposeUtc));
  const vuDeParis = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  const decalageMin = Math.round((vuDeParis - supposeUtc) / 60000);
  const signe = decalageMin >= 0 ? '+' : '-';
  const abs = Math.abs(decalageMin);
  return `${saisi}:00${signe}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

/** L'inverse : un horodatage rendu par la base, en valeur pour le champ « datetime-local » (heure de Paris). */
export function versChampMoment(iso: string): string {
  const p = partiesDeParis(new Date(iso));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
