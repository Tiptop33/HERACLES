import type { PresentEnVisio, SalleDeVisio } from './accompagnants-visio';

/**
 * Ce que l'onglet « Visio » et la fenêtre de la réunion se disent.
 *
 * Ce sont deux composants montés à deux endroits de l'espace Accompagnants,
 * sans parent commun qui porterait leur état : l'onglet vit dans le corps de
 * page et disparaît quand on en change, la fenêtre flotte au-dessus et reste.
 * Ils ont pourtant besoin l'un de l'autre :
 *
 *   · « Rejoindre », dans l'onglet, fait entrer la fenêtre dans la salle ;
 *   · l'onglet, quand on y revient, doit savoir dans quelle salle on est déjà
 *     — un événement du navigateur ne le lui dirait pas, il était absent quand
 *     il est passé. D'où un état qu'on LIT, et non deux signaux.
 *
 * Ce module ne vit que dans le navigateur : rien ne s'y écrit côté serveur.
 */

/**
 * La réunion du frère : la salle, et s'il y est déjà ou s'il est en train d'y
 * entrer. Une fois entré, `moi` est sa ligne telle que le laissez-passer la
 * porte : l'onglet l'ajoute aux présents de la salle sans attendre que le
 * serveur vidéo le lui dise.
 */
export type ReunionEnCours = { salle: SalleDeVisio; etat: 'entree' | 'reunion'; moi?: PresentEnVisio } | null;

let enCours: ReunionEnCours = null;
let porte: ((salle: SalleDeVisio) => void) | null = null;
const abonnes = new Set<() => void>();

/** La réunion en cours. Le même objet tant que rien ne change : React peut s'y abonner. */
export const reunionEnCours = (): ReunionEnCours => enCours;

/** Être prévenu quand la réunion change ; rend de quoi se désabonner. */
export function suivreLaReunion(prevenir: () => void): () => void {
  abonnes.add(prevenir);
  return () => {
    abonnes.delete(prevenir);
  };
}

/** La fenêtre annonce où elle en est. */
export function annoncerLaReunion(nouvelle: ReunionEnCours): void {
  if (enCours?.salle === nouvelle?.salle && enCours?.etat === nouvelle?.etat) return;
  enCours = nouvelle;
  for (const prevenir of [...abonnes]) prevenir();
}

/** La fenêtre dit comment entrer dans une salle ; rend de quoi retirer sa porte. */
export function tenirLaPorte(entrer: (salle: SalleDeVisio) => void): () => void {
  porte = entrer;
  return () => {
    if (porte === entrer) porte = null;
  };
}

/** L'onglet demande à entrer. Faux si aucune fenêtre n'est là pour ouvrir. */
export function demanderAEntrer(salle: SalleDeVisio): boolean {
  if (!porte) return false;
  porte(salle);
  return true;
}
