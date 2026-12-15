import type { FrereAGuider } from './accompagnants-guidage';

/**
 * « Guider un frère » existe dans deux commissions : ACCOMPAGNANTS
 * (migration 0150) et EMPLOI (migration 0155, demande de Ludo du
 * 15 décembre 2026). Les écrans, la validation et le relais sont les mêmes ;
 * ce qui change d'un espace à l'autre tient ici — où sont ses routes, comment
 * les phrases le nomment, où lire la photo d'un frère.
 *
 * Sans dépendance serveur : les composants du navigateur le lisent. Ils
 * reçoivent le CODE de l'espace, pas cet objet — une coquille rendue par le
 * serveur ne passe pas de fonction à un composant du navigateur.
 *
 * Qui guide qui n'est PAS ici : c'est la base qui le dit, par les fonctions de
 * chaque espace (`lib/guidage-serveur.ts`).
 */

export type CodeDEspace = 'accompagnants' | 'emploi';

export type EspaceDeGuidage = {
  code: CodeDEspace;
  /** Les routes de l'espace : l'état et les gestes ici ; `/freres`, `/ecran` et `/repere` dessous. */
  adresse: string;
  /** Son nom dans les phrases : « l'espace Emploi ». */
  nom: string;
  /** La classe de la ligne du titre, sur l'écran du guide : celle des écrans de cet espace. */
  entete: string;
  /** Où lire la photo d'un frère de la liste ; rien s'il n'en a pas. */
  photo: (frere: FrereAGuider) => string | null;
};

export const ESPACES_DE_GUIDAGE: Record<CodeDEspace, EspaceDeGuidage> = {
  accompagnants: {
    code: 'accompagnants',
    adresse: '/api/accompagnants/guidage',
    nom: 'Accompagnants',
    entete: 'accompagnants-entete',
    // La photo propre à la commission (0139), rangée par compte.
    photo: (frere) => (frere.a_photo ? `/api/accompagnants/photo/${frere.profil_id}` : null),
  },
  emploi: {
    code: 'emploi',
    adresse: '/api/guidage',
    nom: 'Emploi',
    entete: 'entete-liste',
    // La photo de la fiche de référent (0015), rangée par fiche : un
    // administrateur sans fiche n'en a pas.
    photo: (frere) =>
      frere.a_photo && frere.referent_id ? `/espace/referents/${frere.referent_id}/photo` : null,
  },
};

/** L'écran « Guider un frère » d'EMPLOI, dans la famille Pilotage de la colonne. */
export const ADRESSE_GUIDER_DANS_EMPLOI = '/espace/guider';
