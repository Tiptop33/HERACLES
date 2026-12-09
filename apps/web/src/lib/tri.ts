/**
 * Les tris des listes (demande du 9 décembre 2026) : candidats, offres de
 * France Travail, offres internes. Une ligne « Trier : … » sous l'en-tête de
 * la liste ; un clic trie, un second renverse le sens ; « Ordre par défaut »
 * rend l'ordre d'ouverture.
 *
 * Le tri vit dans l'adresse (`?tri=nom&sens=decroissant`) : il se garde en
 * ouvrant une fiche ou une offre, et une adresse triée se partage. Ce module
 * est pur — il ne fait que lire et nommer.
 */

export type SensDuTri = 'croissant' | 'decroissant';

/** Un critère de tri proposé à l'écran. */
export type OptionDeTri<T extends string> = {
  valeur: T;
  /** Ce que la ligne affiche : « Nom », « N° ». */
  libelle: string;
  /** Ce que dit l'infobulle : « Trier par numéro ». */
  titre: string;
  /**
   * Le sens du premier clic : de A à Z pour un texte ; pour une date, la plus
   * récente d'abord — ce que l'on cherche en triant sur une date.
   */
  premierSens: SensDuTri;
};

type Parametre = string | string[] | undefined;

function premier(valeur: Parametre): string {
  return (Array.isArray(valeur) ? valeur[0] : valeur)?.trim() ?? '';
}

/**
 * Le tri écrit dans l'adresse, s'il est l'un de ceux que l'écran propose ;
 * sinon `null` — l'ordre d'ouverture. Une adresse recopiée de travers ouvre
 * la liste, pas une erreur.
 */
export function lireTri<T extends string>(
  options: readonly OptionDeTri<T>[],
  tri: Parametre,
  sens: Parametre,
): { tri: T; sens: SensDuTri } | null {
  const valeur = premier(tri);
  const option = options.find((o) => o.valeur === valeur);
  if (!option) return null;
  return { tri: option.valeur, sens: premier(sens) === 'decroissant' ? 'decroissant' : 'croissant' };
}

/** Le sens qu'un clic sur ce critère choisira : renverse le tri en cours, sinon le premier sens. */
export function sensDuClic<T extends string>(
  option: OptionDeTri<T>,
  actuel: { tri: T; sens: SensDuTri } | null,
): SensDuTri {
  if (actuel?.tri === option.valeur) return actuel.sens === 'croissant' ? 'decroissant' : 'croissant';
  return option.premierSens;
}

/**
 * Les deux paramètres d'adresse d'un tri : `sens` seulement quand il est
 * décroissant, pour que l'adresse reste courte.
 */
export function parametresDuTri(
  choisi: { tri: string; sens: SensDuTri } | null,
): { tri: string | null; sens: string | null } {
  if (!choisi) return { tri: null, sens: null };
  return { tri: choisi.tri, sens: choisi.sens === 'decroissant' ? 'decroissant' : null };
}

const COLLATION = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

/** Un texte vide ne compte pas comme une valeur. */
export function texteOuRien(valeur: string | null | undefined): string | null {
  const t = valeur?.trim();
  return t ? t : null;
}

/**
 * Compare deux valeurs d'un tri. Une valeur absente va en fin de liste dans
 * les deux sens : renverser le tri ne doit pas faire remonter les cases vides
 * en tête. Rend 0 à égalité — au tri d'appeler la clé suivante.
 */
export function comparerPourLeTri(
  a: string | number | null,
  b: string | number | null,
  sens: SensDuTri,
): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  const ecart =
    typeof a === 'number' && typeof b === 'number' ? a - b : COLLATION.compare(String(a), String(b));
  return sens === 'croissant' ? ecart : -ecart;
}
