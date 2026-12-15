import { z } from 'zod';

/**
 * Guider un frère en voyant son écran (migration 0150) : ce que les écrans et
 * les routes partagent, sans dépendance serveur — les types, la validation de
 * ce qu'on envoie, et les phrases que l'écran affiche.
 *
 * Le vocabulaire : le « guide » est celui qui regarde (qui dirige la
 * commission, ou un pilote) ; le « frère » est celui dont l'écran s'affiche.
 *
 * EMPLOI s'en sert aussi depuis la migration 0155 : rien ici ne dépend de la
 * commission. Ce qui change de l'une à l'autre est dans `guidage-espaces.ts`.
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

/** Un frère connecté que je peux guider, tel que `accompagnants_freres_a_guider()` — ou `emploi_freres_a_guider()` — le rend. */
export type FrereAGuider = {
  profil_id: string;
  prenom: string | null;
  nom: string | null;
  a_photo: boolean;
  /** Déjà pris dans un guidage avec quelqu'un d'autre. */
  occupe: boolean;
  /** Dans EMPLOI seulement : sa fiche de référent, où se lit sa photo. */
  referent_id?: string | null;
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

/**
 * POST /api/accompagnants/guidage/ecran : le frère envoie ce qui a changé
 * (rien : un signe de vie). `repere_vu` est le numéro du dernier repère qu'il
 * a affiché : la réponse ne lui en rend un que s'il est plus récent.
 */
export const EnvoiDEcran = z.object({
  id: identifiant,
  evenements: z.array(Evenement).max(ENVOI_MAX_EVENEMENTS, 'Envoi trop gros.'),
  repere_vu: z.number().int().min(0).optional(),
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

// ---------------------------------------------------------------------------
// Montrer où cliquer : le repère que le guide pose sur l'écran du frère
// ---------------------------------------------------------------------------

/**
 * Le guide désigne, il ne clique pas à la place du frère (demande de Ludo,
 * 14 décembre 2026). Un clic dans le miroir pose un repère chez le frère : un
 * anneau sur l'élément, et « … vous montre ici ». Rien d'autre ne traverse :
 * ni clic, ni saisie, ni défilement commandé.
 *
 * L'élément se nomme par le numéro que rrweb lui donne à l'enregistrement —
 * le même chez le frère, qui enregistre, et chez le guide, qui rejoue. Le
 * repère tombe donc sur le bon bouton même si la page a bougé entre-temps.
 */

/** Le plus grand numéro d'élément accepté : rrweb les compte à partir de 1. */
export const NOEUD_MAX = 10_000_000;

/**
 * Ce qui, dans la page, se clique : quand le guide touche un de ces éléments
 * (ou ce qu'il contient), l'anneau l'entoure en entier. Ailleurs, c'est un
 * rond posé à l'endroit touché.
 */
export const SE_CLIQUE =
  'a[href], button, input, select, textarea, summary, label, [role="button"], [role="tab"], [role="menuitem"], [role="link"]';

/** Où le guide a touché : l'élément, et la position dans cet élément (0 : bord gauche ou haut ; 1 : bord droit ou bas). */
export type LieuDeRepere = { noeud: number; fx: number; fy: number; entier: boolean };
/** Le repère tel que le relais le rend au frère : chaque pose a son numéro, qui ne recule jamais. */
export type Repere = LieuDeRepere & { numero: number };

/** POST /api/accompagnants/guidage/repere : le guide pose un repère sur l'écran qu'il regarde. */
export const PoseDeRepere = z.object({
  id: identifiant,
  noeud: z.number().int().min(1).max(NOEUD_MAX),
  fx: z.number().min(0).max(1),
  fy: z.number().min(0).max(1),
  entier: z.boolean(),
});

/** Lit le repère qu'une réponse porte. Tout ce qui est mal formé vaut « rien » : le frère n'affiche que du sûr. */
export function lireRepere(donnee: unknown): Repere | null {
  if (!donnee || typeof donnee !== 'object') return null;
  const r = donnee as Record<string, unknown>;
  const lu = PoseDeRepere.omit({ id: true }).safeParse(r);
  if (!lu.success || typeof r.numero !== 'number' || !Number.isSafeInteger(r.numero) || r.numero < 1) return null;
  return { ...lu.data, numero: r.numero };
}

type Boite = { left: number; top: number; width: number; height: number };

/**
 * Où tombe, dans l'écran du frère, un clic fait dans le miroir. Le cadre est
 * réduit pour tenir chez le guide : `cadre` est sa place à l'écran du guide,
 * `taille` celle de l'écran du frère. Hors du cadre : rien.
 */
export function pointDansLeCadre(
  clic: { x: number; y: number },
  cadre: Boite,
  taille: { width: number; height: number },
): { x: number; y: number } | null {
  if (cadre.width <= 0 || cadre.height <= 0 || taille.width <= 0 || taille.height <= 0) return null;
  const x = ((clic.x - cadre.left) / cadre.width) * taille.width;
  const y = ((clic.y - cadre.top) / cadre.height) * taille.height;
  if (x < 0 || y < 0 || x > taille.width || y > taille.height) return null;
  return { x, y };
}

const entre0et1 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5);

/** La position d'un point dans un élément, de 0 à 1 sur chaque axe. Un élément sans surface : son milieu. */
export function positionDans(point: { x: number; y: number }, boite: Boite): { fx: number; fy: number } {
  return {
    fx: boite.width > 0 ? entre0et1((point.x - boite.left) / boite.width) : 0.5,
    fy: boite.height > 0 ? entre0et1((point.y - boite.top) / boite.height) : 0.5,
  };
}

/**
 * Chez le guide, la marque de son clic attend l'anneau du frère. S'il ne
 * revient pas dans le miroir — repère perdu, frère absent —, elle s'efface
 * seule au bout de ce délai.
 */
export const MARQUE_MS = 4_000;

/**
 * L'anneau que le miroir affiche est-il celui du repère qu'on vient de poser ?
 * Chaque repère dessine chez le frère un anneau neuf, qui porte un numéro
 * neuf : un anneau déjà là au moment du clic est celui du repère précédent.
 * `avant` et `maintenant` : le numéro de l'anneau du miroir, 0 s'il n'y en a pas.
 */
export function anneauArrive(avant: number, maintenant: number): boolean {
  return maintenant > 0 && maintenant !== avant;
}

/** L'anneau déborde l'élément de cette marge, pour ne pas mordre sur son bord. */
export const MARGE_DU_REPERE = 6;
/** Le diamètre du rond posé là où rien ne se clique. */
export const DIAMETRE_DU_REPERE = 56;

/** La place de l'anneau chez le frère : autour de l'élément s'il se clique, sinon un rond à l'endroit touché. */
export function boiteDuRepere(boite: Boite, lieu: Pick<LieuDeRepere, 'fx' | 'fy' | 'entier'>): Boite {
  if (lieu.entier) {
    return {
      left: boite.left - MARGE_DU_REPERE,
      top: boite.top - MARGE_DU_REPERE,
      width: boite.width + 2 * MARGE_DU_REPERE,
      height: boite.height + 2 * MARGE_DU_REPERE,
    };
  }
  return {
    left: boite.left + boite.width * lieu.fx - DIAMETRE_DU_REPERE / 2,
    top: boite.top + boite.height * lieu.fy - DIAMETRE_DU_REPERE / 2,
    width: DIAMETRE_DU_REPERE,
    height: DIAMETRE_DU_REPERE,
  };
}

/**
 * Ce qui, de l'anneau, tient dans l'écran : un élément collé au bord (une
 * entrée du menu) garde ainsi son trait visible. Rien, si l'anneau est sorti
 * de l'écran — le frère a fait défiler la page.
 */
export function dansLEcran(anneau: Boite, ecran: { width: number; height: number }, bord = 2): Boite | null {
  const left = Math.max(bord, anneau.left);
  const top = Math.max(bord, anneau.top);
  const width = Math.min(ecran.width - bord, anneau.left + anneau.width) - left;
  const height = Math.min(ecran.height - bord, anneau.top + anneau.height) - top;
  // Moins que l'épaisseur de deux traits : il ne reste rien à entourer.
  return width >= 8 && height >= 8 ? { left, top, width, height } : null;
}

/**
 * La place de l'étiquette « … vous montre ici » : sous l'anneau, centrée ;
 * au-dessus s'il n'y a pas la place dessous ; jamais hors de l'écran.
 */
export function placeDeLEtiquette(
  anneau: Boite,
  etiquette: { width: number; height: number },
  ecran: { width: number; height: number },
  ecart = 8,
): { left: number; top: number } {
  const maxGauche = Math.max(ecart, ecran.width - etiquette.width - ecart);
  const left = Math.min(maxGauche, Math.max(ecart, anneau.left + anneau.width / 2 - etiquette.width / 2));
  const dessous = anneau.top + anneau.height + ecart;
  const dessus = anneau.top - etiquette.height - ecart;
  const top = dessous + etiquette.height + ecart <= ecran.height || dessus < ecart ? dessous : dessus;
  return { left, top: Math.min(Math.max(ecart, top), Math.max(ecart, ecran.height - etiquette.height - ecart)) };
}
