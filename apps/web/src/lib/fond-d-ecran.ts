/**
 * Le fond d'écran : clair, sombre, ou celui de l'appareil.
 *
 * Un réglage de **ce navigateur**, pas de la loge : il vit dans un cookie, et
 * non en base (choix du 9 décembre 2026). Il ne dit rien de la personne, ne
 * part sur aucun serveur tiers, et ne suit pas le compte d'un appareil à
 * l'autre — un iPad dans une salle sombre et un Mac en plein jour n'ont pas
 * besoin du même fond.
 *
 * « Automatique » est la valeur par défaut : c'est le comportement d'avant la
 * rubrique, et celui qui ne touche à rien ne voit aucun changement.
 *
 * Le choix se pose sur `<html data-fond="clair|sombre">` ; sans attribut,
 * la feuille de style suit `prefers-color-scheme`.
 */

export const FONDS = ['auto', 'clair', 'sombre'] as const;
export type Fond = (typeof FONDS)[number];

export const LIBELLES_DES_FONDS: Record<Fond, string> = {
  auto: 'Automatique — comme l’appareil',
  clair: 'Clair',
  sombre: 'Sombre',
};

/** Le nom du cookie. Lu aussi par le script de `layout.tsx`, écrit en dur là-bas. */
export const COOKIE_DU_FOND = 'heracles-fond';

/** Un an : un réglage d'affichage n'a pas à se perdre d'un mois sur l'autre. */
export const DUREE_DU_COOKIE_S = 60 * 60 * 24 * 365;

/** Toute valeur inconnue, absente ou trafiquée revient à « Automatique ». */
export function lireLeFond(valeur: string | null | undefined): Fond {
  return (FONDS as readonly string[]).includes(valeur ?? '') ? (valeur as Fond) : 'auto';
}

/** La valeur de l'attribut `data-fond`, ou `null` pour le retirer. */
export function attributDuFond(fond: Fond): 'clair' | 'sombre' | null {
  return fond === 'auto' ? null : fond;
}

/** Le cookie à écrire. `SameSite=Lax`, tout le site, pas de `Secure` imposé en local. */
export function cookieDuFond(fond: Fond, https: boolean): string {
  const base = `${COOKIE_DU_FOND}=${fond}; Path=/; Max-Age=${DUREE_DU_COOKIE_S}; SameSite=Lax`;
  return https ? `${base}; Secure` : base;
}

/**
 * Le script posé en tête de page, avant tout affichage : il lit le cookie et
 * pose l'attribut, pour qu'une page en thème sombre ne s'ouvre pas en blanc
 * le temps que React s'éveille. Volontairement minuscule et sans dépendance ;
 * une valeur inattendue ne pose rien.
 */
export const SCRIPT_DU_FOND =
  `(function(){try{var m=document.cookie.match(/(?:^|; )${COOKIE_DU_FOND}=(clair|sombre)(?:;|$)/);` +
  `if(m)document.documentElement.setAttribute('data-fond',m[1]);}catch(e){}})();`;

/**
 * Le geste du navigateur : écrire le cookie, poser ou retirer l'attribut.
 * À n'appeler que côté client (Paramètres › Fond d'écran).
 */
export function appliquerLeFond(fond: Fond): void {
  document.cookie = cookieDuFond(fond, window.location.protocol === 'https:');
  const attribut = attributDuFond(fond);
  if (attribut) document.documentElement.setAttribute('data-fond', attribut);
  else document.documentElement.removeAttribute('data-fond');
}
