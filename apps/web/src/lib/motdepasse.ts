/**
 * La politique de mot de passe, telle que la maquette l'affiche à l'écran 3.
 *
 * Elle vit ici, en fonctions pures, pour deux raisons : la page peut cocher les
 * règles au fil de la frappe sans aller-retour avec le serveur, et la route qui
 * enregistre applique **exactement** les mêmes — un contrôle fait dans le
 * navigateur ne protège rien, il renseigne.
 */

export type Regle = {
  intitule: string;
  /** Null quand la règle ne peut se vérifier que côté serveur. */
  respectee: ((motDePasse: string) => boolean) | null;
};

export const REGLES: Regle[] = [
  {
    intitule: '12 caractères minimum',
    respectee: (m) => m.length >= 12,
  },
  {
    intitule: '1 majuscule et 1 chiffre',
    // `\p{Lu}` et non `[A-Z]` : « É » est une majuscule, et des gens s'appellent
    // Étienne.
    respectee: (m) => /\p{Lu}/u.test(m) && /\d/.test(m),
  },
  {
    intitule: 'Différent des 3 derniers',
    // La base seule connaît les anciens mots de passe (migration 0008).
    respectee: null,
  },
];

/** Les règles vérifiables ici sont-elles toutes tenues ? */
export function reglesTenues(motDePasse: string): boolean {
  return REGLES.every((regle) => regle.respectee === null || regle.respectee(motDePasse));
}

/** La première règle enfreinte, pour la dire à l'usager. */
export function premiereFaute(motDePasse: string): string | null {
  const fautive = REGLES.find((regle) => regle.respectee !== null && !regle.respectee(motDePasse));
  return fautive ? fautive.intitule : null;
}

/**
 * La force, de 0 à 4 — les quatre segments de la jauge dessinée.
 *
 * Ce n'est pas la même chose que « le mot de passe est acceptable » : un mot de
 * passe peut tenir les règles et rester faible. La jauge encourage, les règles
 * tranchent.
 */
export function force(motDePasse: string): number {
  if (motDePasse === '') return 0;

  let points = 0;
  if (motDePasse.length >= 12) points += 1;
  if (motDePasse.length >= 16) points += 1;
  if (/\p{Lu}/u.test(motDePasse) && /\p{Ll}/u.test(motDePasse) && /\d/.test(motDePasse)) points += 1;
  if (/[^\p{L}\d]/u.test(motDePasse)) points += 1;

  // Un mot de passe trop court reste au premier segment, quoi qu'il contienne.
  if (motDePasse.length < 12) return Math.min(points, 1);

  return Math.max(1, Math.min(points, 4));
}

// ————————————————————————————————————————————————————————————————————————————
// Le lien « Mot de passe oublié »
// ————————————————————————————————————————————————————————————————————————————
//
// Le lien n'est plus celui que GoTrue envoyait lui-même. Celui-là passait par
// `/auth/callback` et un échange PKCE : il ne s'ouvrait que dans le navigateur
// qui l'avait demandé, celui qui gardait le « vérificateur » en cookie. Demandé
// sur l'ordinateur, ouvert sur le téléphone qui lit le courriel, il échouait
// toujours — et l'on retombait sur la connexion sans pouvoir rien changer.
//
// HERACLES fabrique désormais le jeton (`generateLink`), l'envoie lui-même, et
// le lien mène droit au formulaire. Le jeton n'est consommé qu'à
// l'enregistrement : les messageries qui ouvrent les liens pour les vérifier
// ne remplissent pas de formulaire.

/**
 * Un jeton qui a la forme de ceux que fabrique GoTrue. Ce contrôle ne dit pas
 * qu'il vaut — seul GoTrue le sait, en le consommant —, il écarte un lien
 * tronqué au copier-coller avant d'afficher un formulaire qui ne mènerait à
 * rien.
 */
export function jetonPlausible(jeton: unknown): jeton is string {
  return typeof jeton === 'string' && /^[A-Za-z0-9_-]{20,200}$/.test(jeton);
}

/** L'adresse du lien envoyé : l'écran « Choisissez un mot de passe », jeton compris. */
export function lienDeReinitialisation(racine: string, jeton: string): string {
  return `${racine.replace(/\/+$/, '')}/nouveau-mot-de-passe?jeton=${encodeURIComponent(jeton)}`;
}

/** Le courriel qui porte le lien. */
export function courrielDeReinitialisation(lien: string): {
  sujet: string;
  texte: string;
  lienNomme: { url: string; libelle: string };
} {
  return {
    sujet: 'Choisir un nouveau mot de passe',
    texte: [
      'Bonjour,',
      `Vous avez demandé à changer le mot de passe de votre compte HERACLES. Pour en choisir un nouveau :\n${lien}`,
      'Ce lien ne sert qu’une fois, et pendant 30 minutes : passé ce délai, demandez-en un autre depuis l’écran de connexion, « Mot de passe oublié ? ».',
      'Vous n’avez rien demandé ? Ignorez ce message : votre mot de passe ne change pas.',
    ].join('\n\n'),
    lienNomme: { url: lien, libelle: 'Choisir mon nouveau mot de passe' },
  };
}

/**
 * Le refus de GoTrue à l'enregistrement, ramené à l'un des codes de l'écran.
 *
 * GoTrue refuse de reposer le mot de passe actuel (`same_password`) : la
 * personne qui a « oublié » le sien retape souvent le même. Ce refus disait
 * « L'enregistrement a échoué. Réessayez. », et réessayer échouait toujours.
 */
export function refusDeGoTrue(code: string | undefined): 'reutilise' | 'regles' | 'echec' {
  if (code === 'same_password') return 'reutilise';
  if (code === 'weak_password') return 'regles';
  return 'echec';
}
