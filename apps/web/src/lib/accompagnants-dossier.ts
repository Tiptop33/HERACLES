import { z } from 'zod';

/**
 * Le dossier d'engagement du candidat ACCOMPAGNANTS (migration 0137), repris
 * du dossier papier « Les Accompagnants V7 ». Ce fichier est partagé entre le
 * navigateur et le serveur : rien de secret, rien qui interroge la base.
 *
 * Le « candidat » d'ici n'est pas celui d'EMPLOI.
 */

/** Les quatre parcours (type accompagnants.parcours). */
export const PARCOURS = ['rebondir', 'diversifier', 'creer', 'optimiser'] as const;
export type Parcours = (typeof PARCOURS)[number];

export const LIBELLE_PARCOURS: Record<Parcours, string> = {
  rebondir: 'Rebondir (même métier)',
  diversifier: 'Se diversifier (nouveau métier)',
  creer: 'Créer une entreprise',
  optimiser: 'Optimiser, résoudre (entreprise en difficulté)',
};

export type EtatDossier = 'dossier' | 'a_valider' | 'team';

export const LIBELLE_ETAT: Record<EtatDossier, string> = {
  dossier: 'En cours de saisie',
  a_valider: 'À valider par le pilote',
  team: 'Validé',
};

export type ChampDossier = {
  nom: string;
  libelle: string;
  /** court : une ligne ; long : zone de texte ; date : sélecteur de date. */
  type: 'court' | 'long' | 'date';
  facultatif?: boolean;
  aide?: string;
};

/** La question propre à chaque parcours. */
export const QUESTION_PARCOURS: Record<Parcours, ChampDossier> = {
  rebondir: { nom: 'metier_rebondir', libelle: 'Rebondir : quel métier est concerné ?', type: 'court' },
  diversifier: { nom: 'metier_recherche', libelle: 'Se diversifier : quel métier recherchez-vous ?', type: 'court' },
  creer: { nom: 'activite_a_creer', libelle: 'Créer : quelle activité d’entreprise voulez-vous créer ?', type: 'long' },
  optimiser: { nom: 'difficulte_rencontree', libelle: 'Optimiser : quelle difficulté rencontrez-vous ?', type: 'long' },
};

/** Le reste du dossier, regroupé comme sur le formulaire papier. */
export const SECTIONS_DOSSIER: { titre: string; aide?: string; champs: ChampDossier[] }[] = [
  {
    titre: 'Vous',
    aide: 'Seul le lieu de résidence est obligatoire. Le reste vous appartient : ne le donnez que si vous le jugez utile.',
    champs: [
      { nom: 'lieu_residence', libelle: 'Lieu de résidence', type: 'court' },
      { nom: 'date_naissance', libelle: 'Date de naissance', type: 'date', facultatif: true },
      { nom: 'situation_familiale', libelle: 'Situation familiale', type: 'court', facultatif: true },
      { nom: 'enfants', libelle: 'Enfants', type: 'court', facultatif: true },
    ],
  },
  {
    titre: 'Situation actuelle',
    champs: [
      { nom: 'employeur_actuel', libelle: 'Dernière entreprise (salarié)', type: 'court', facultatif: true },
      { nom: 'anciennete', libelle: 'Ancienneté', type: 'court', facultatif: true },
      { nom: 'france_travail_depuis', libelle: 'Inscrit à France Travail depuis le', type: 'date', facultatif: true },
      { nom: 'fin_droits_le', libelle: 'Fin de vos droits le', type: 'date', facultatif: true },
      { nom: 'revenus_actuels', libelle: 'Vos revenus actuels', type: 'court', facultatif: true },
    ],
  },
  {
    titre: 'Votre projet',
    champs: [
      { nom: 'projet_resume', libelle: 'Votre futur projet professionnel en quelques mots', type: 'long' },
      { nom: 'talents', libelle: 'Vos principaux talents', type: 'long', facultatif: true },
      {
        nom: 'aime_derniere_experience',
        libelle: 'Ce que vous avez aimé dans votre dernière expérience professionnelle',
        type: 'long',
        facultatif: true,
      },
      {
        nom: 'besoins_immediats',
        libelle: 'Vos besoins professionnels immédiats',
        type: 'long',
        facultatif: true,
        aide: 'Confiance en vous, formation, etc.',
      },
      { nom: 'attentes', libelle: 'Vos principales attentes envers Les Accompagnants', type: 'long' },
    ],
  },
];

export const TOUS_LES_CHAMPS: ChampDossier[] = [
  ...Object.values(QUESTION_PARCOURS),
  ...SECTIONS_DOSSIER.flatMap((s) => s.champs),
];

export const LONGUEUR_MAX = { court: 200, long: 2000 } as const;

// Un champ vide vaut chaîne vide : la base l'efface.
const texte = (max: number) => z.string().trim().max(max, `${max} caractères au plus.`);

const date = z
  .string()
  .trim()
  .refine((v) => v === '' || z.iso.date().safeParse(v).success, 'Date invalide.')
  .refine((v) => v === '' || (v >= '1900-01-01' && v <= '2100-12-31'), 'Date hors limites.');

/**
 * Le dossier tel qu'il part du formulaire. Tout est facultatif ici : le
 * brouillon s'enregistre même incomplet. Ce qui est exigé pour l'envoi, c'est
 * la base qui le dit, pour un seul juge.
 */
export const EnregistrementDossier = z.object({
  parcours: z.array(z.enum(PARCOURS, { error: 'Parcours inconnu.' })).max(4),
  champs: z.object(
    Object.fromEntries(
      TOUS_LES_CHAMPS.map((c) => [c.nom, (c.type === 'date' ? date : texte(LONGUEUR_MAX[c.type])).optional()]),
    ),
  ),
});

export type EnregistrementDossier = z.infer<typeof EnregistrementDossier>;

/** Erreurs par nom de champ (« champs.xxx » ramené à « xxx »). */
export function erreursDossier(erreur: z.ZodError): Record<string, string> {
  const sortie: Record<string, string> = {};
  for (const p of erreur.issues) {
    const champ = String(p.path[0] === 'champs' ? p.path[1] : p.path[0]);
    if (!sortie[champ]) sortie[champ] = p.message;
  }
  return sortie;
}

/** Le dossier complet, tel que la base le rend (accompagnants.dossier_complet). */
export type DossierComplet = {
  id: string;
  etat: EtatDossier;
  departement: string;
  parcours: Parcours[];
  soumis_le: string | null;
  valide_le: string | null;
  motif_renvoi: string | null;
  /**
   * `telephone` : la clé n'arrive qu'à qui dirige la commission et au pilote
   * du département, à la lecture du dossier d'un candidat (migrations 0152 et
   * 0153) — jamais au candidat qui relit le sien. `null` : pas de numéro
   * renseigné.
   */
  candidat: { prenom: string | null; nom: string | null; email: string; telephone?: string | null };
  champs: Record<string, string | null>;
  charte: { numero: number; texte: string };
  charte_signee: boolean;
  manques: string[];
  /** Le CV et la lettre joints (migration 0138). Le chemin du fichier ne sort jamais de la base. */
  pieces: PieceJointe[];
};

/* ---------------------------------------------------------------------------
 * Le CV et la lettre de motivation (migration 0138)
 * ------------------------------------------------------------------------- */

export const GENRES_DE_PIECE = ['cv', 'lettre'] as const;
export type GenreDePiece = (typeof GENRES_DE_PIECE)[number];

export const LIBELLE_PIECE: Record<GenreDePiece, string> = {
  cv: 'CV',
  lettre: 'Lettre de motivation',
};

export type PieceJointe = {
  id: string;
  genre: GenreDePiece;
  nom: string;
  format: string;
  taille: number;
  depose_le: string;
};

/** Dix mégaoctets : la limite du seau `accompagnants`, et celle d'EMPLOI. */
export const TAILLE_MAX_PIECE = 10 * 1024 * 1024;

/** Ce que le sélecteur de fichier propose. Le format réel est relu dans les octets. */
export const ACCEPTE_PIECE = '.pdf,.doc,.docx,.odt,.rtf,.jpg,.jpeg,.png,.webp';

export function estGenreDePiece(valeur: unknown): valeur is GenreDePiece {
  return typeof valeur === 'string' && (GENRES_DE_PIECE as readonly string[]).includes(valeur);
}

/** Le nom affiché : celui du fichier, sans extension ni caractères de contrôle, 120 au plus. */
export function nomDeLaPiece(nomDeFichier: string, genre: GenreDePiece): string {
  const sans = nomDeFichier
    .replace(/\.[A-Za-z0-9]{1,5}$/, '')
    .replace(/[\u0000-\u001f\u007f/\\]+/g, ' ')
    .replace(/_+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (sans || LIBELLE_PIECE[genre]).slice(0, 120);
}

/** La taille lisible : « 240 ko », « 1,2 Mo ». */
export function tailleLisible(octets: number): string {
  if (octets < 1024 * 1024) return `${Math.max(1, Math.round(octets / 1024))} ko`;
  return `${(octets / (1024 * 1024)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
}

export const DecisionSurDossier = z.discriminatedUnion('decision', [
  z.object({ id: z.uuid(), decision: z.literal('valider') }),
  z.object({
    id: z.uuid(),
    decision: z.literal('renvoyer'),
    motif: z.string().trim().min(1, 'Le motif du renvoi est obligatoire.').max(1000, '1 000 caractères au plus.'),
  }),
]);
