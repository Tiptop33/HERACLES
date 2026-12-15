import type { Role } from '../roles';

/**
 * Le catalogue de l'aide : ce que l'application sait expliquer.
 *
 * Un **parcours** répond à une question (« comment avoir la liste de mes
 * candidats ? ») par une suite d'**étapes**. Chaque étape désigne un élément
 * de l'écran par son **ancre** — l'attribut `data-aide` posé sur cet élément —
 * et dit une phrase. Le personnage vient se placer à côté.
 *
 * Trois formes d'ancre :
 * - `menu:<adresse>` — une entrée de la colonne de gauche ;
 * - `vue:<valeur>` / `onglet:<valeur>` — une pastille du volet des candidats,
 *   un onglet de la fiche ;
 * - `rubrique:<adresse>` — une rubrique du menu des paramètres ;
 * - `eteint:<libellé>` / `onglet-eteint:<valeur>` / `rubrique-eteinte:<libellé>`
 *   — une entrée du menu, un onglet ou une rubrique des paramètres encore
 *   grisés : l'écran n'existe pas, et l'aide le dit ;
 * - un nom libre (`recherche-candidats`) — un élément marqué à la main.
 *
 * Tout ce fichier est du texte et des adresses : aucune donnée de personne n'y
 * entre, et rien n'en sort — la recherche se fait dans le navigateur.
 *
 * `tests/aide.test.ts` vérifie que chaque ancre citée ici existe dans le code.
 * Un écran refondu sans son ancre ferait pointer le personnage dans le vide :
 * le test casse avant.
 */

export type Etape = {
  /** L'élément désigné, ou `null` pour une phrase sans cible. */
  ancre: string | null;
  /** Ce que dit le personnage. */
  texte: string;
  /**
   * La même chose en une phrase, pour un téléphone : la bulle y prend vite
   * tout l'écran, et recouvre ce qu'elle explique. Absent : `texte` sert.
   *
   * Elle sert aussi quand le téléphone ne montre pas la même chose : la
   * colonne y est un panneau sous l'onglet « Plus », et la fiche s'ouvre en
   * plein écran. Une étape qui dit « colonne de gauche » ou « à droite » a
   * donc la sienne.
   */
  court?: string;
  /**
   * L'adresse de l'écran qui porte l'élément. Quand l'élément n'est pas à
   * l'écran, l'aide propose d'y aller.
   */
  ecran?: string;
  /** Ce qu'il faut dire quand l'élément manque alors qu'on est au bon endroit. */
  siAbsent?: string;
};

export type Parcours = {
  id: string;
  /** La réponse en une ligne, telle que la fenêtre d'aide la propose. */
  titre: string;
  /** Les mots par lesquels on le demande, en plus de ceux du titre. */
  motsCles: readonly string[];
  /** Les rôles concernés. Absent : référents et administrateurs. */
  roles?: readonly Role[];
  /** Où mène « Emmène-moi ». `null` : il n'y a pas d'écran où aller. */
  destination: string | null;
  /** L'étape sur laquelle on reprend une fois arrivé (la dernière par défaut). */
  arrivee?: number;
  etapes: readonly Etape[];
};

const CANDIDATS = '/espace/candidats';
const REUNION = '/espace/reunion';
const ACCUEIL = '/espace/accueil';
const PARAMETRES = '/espace/parametres';
const DOCUMENTS = '/espace/documents';
const ADMIN = '/espace/admin';
const COMPTES = '/espace/admin/comptes';
const CONNEXIONS = '/espace/admin/connexions';
const REFERENTS = '/espace/referents';
const FRANCE_TRAVAIL = '/espace/france-travail';
const OFFRES_INTERNES = '/espace/offres-internes';
const PARRAINS = '/espace/parrains';
/** « Admin › Guider un frère » (migration 0155, `docs/guidage.md`, « Dans EMPLOI »). */
const GUIDER = '/espace/guider';

// « Guider un frère » est dans la famille Admin, réservée à l'administration
// comme le guidage lui-même (migration 0155) : ses parcours le sont aussi.
const MENU_GUIDER: Etape = {
  ancre: `menu:${GUIDER}`,
  texte: 'Tout part d’ici : dans la colonne de gauche, famille « Admin », cliquez sur « Guider un frère ».',
  court: 'Sous « Plus », famille « Admin », touchez « Guider un frère ».',
};

const SANS_FRERE_A_GUIDER =
  'Aucun bouton « Voir son écran » ici : soit aucun frère à guider n’est connecté pour l’instant — la liste se met à jour toute seule —, soit un partage est déjà en cours, et la liste revient quand vous l’arrêtez.';
const SANS_PARTAGE =
  'Aucun écran n’est partagé en ce moment : il n’y a rien à arrêter. Tant que le frère n’a pas répondu, « Retirer la demande » annule votre demande.';

/** La première étape de presque tous les parcours du suivi. */
const MENU_CANDIDATS: Etape = {
  ancre: `menu:${CANDIDATS}`,
  texte: 'Tout part d’ici : dans la colonne de gauche, cliquez sur « Candidats ».',
  court: 'Tout part d’ici : dans la barre du bas, touchez « Candidats ».',
};

const CHOISIR_UN_CANDIDAT: Etape = {
  ancre: 'liste-candidats',
  ecran: CANDIDATS,
  texte: 'Cliquez sur un candidat : sa fiche s’ouvre à droite, et la liste reste en place.',
  court: 'Touchez un candidat : sa fiche s’ouvre en plein écran. « ← Candidats » ramène à la liste.',
  siAbsent: 'La liste est vide dans cette vue. Essayez « En cours », ou effacez la recherche.',
};

const FICHE_DABORD = 'Choisissez d’abord un candidat dans la liste.';

const MENU_ACCUEIL: Etape = {
  ancre: `menu:${ACCUEIL}`,
  texte: 'En haut de la colonne de gauche, cliquez sur « Accueil ».',
  court: 'Touchez « Plus », en bas à droite, puis « Accueil ».',
};

const ROUE_DES_PARAMETRES: Etape = {
  ancre: `menu:${PARAMETRES}`,
  texte: 'La roue crantée, tout en bas de la colonne, ouvre les paramètres.',
  court: 'Sous « Plus », la roue crantée ouvre les paramètres.',
};

/** Un parcours vers une rubrique des paramètres : la roue, puis la rubrique. */
function versUneRubrique(
  id: string,
  titre: string,
  motsCles: readonly string[],
  rubrique: string,
  texte: string,
): Parcours {
  const adresse = `${PARAMETRES}/${rubrique}`;
  return {
    id,
    titre,
    motsCles,
    roles: ['admin'],
    destination: adresse,
    etapes: [ROUE_DES_PARAMETRES, { ancre: `rubrique:${adresse}`, ecran: PARAMETRES, texte }],
  };
}

// « Réunion » est dans la famille Admin depuis le 27 novembre 2026 (migration
// 0117) : tout parcours qui passe par elle est réservé à l'administration.
const MENU_REUNION: Etape = {
  ancre: `menu:${REUNION}`,
  texte: 'Dans la colonne de gauche, famille « Admin », cliquez sur « Réunion ».',
  court: 'Sous « Plus », famille « Admin », touchez « Réunion ».',
};

// « Documents » est dans la famille Admin depuis le 27 novembre 2026, et son
// onglet du téléphone n'est montré qu'à l'administration : tout parcours qui
// passe par elle lui est réservé.
const MENU_DOCUMENTS: Etape = {
  ancre: `menu:${DOCUMENTS}`,
  texte: 'Dans la colonne de gauche, famille « Admin », cliquez sur « Documents ».',
  court: 'Dans la barre du bas, touchez « Documents ».',
};

const MENU_REFERENTS: Etape = {
  ancre: `menu:${REFERENTS}`,
  texte: 'Dans la colonne de gauche, famille « Membres Héraclés », cliquez sur « Référents ».',
  court: 'Dans la barre du bas, touchez « Référents ».',
};

const MENU_INVITATIONS: Etape = {
  ancre: `menu:${ADMIN}`,
  texte: 'Dans la colonne de gauche, famille « Admin », cliquez sur « Invitations ».',
  court: 'Sous « Plus », famille « Admin », touchez « Invitations ».',
};

// « Parrains » est dans la famille Suivi, juste sous « Candidats », depuis le
// 9 décembre 2026 : tout le monde la voit, un référent n'y lit que sa loge.
const MENU_PARRAINS: Etape = {
  ancre: `menu:${PARRAINS}`,
  texte: 'Dans la colonne de gauche, famille « Suivi », cliquez sur « Parrains ».',
  court: 'Sous « Plus », famille « Suivi », touchez « Parrains ».',
};

const MENU_COMPTES: Etape = {
  ancre: `menu:${COMPTES}`,
  texte: 'Dans la colonne de gauche, famille « Admin », cliquez sur « Comptes ».',
  court: 'Sous « Plus », famille « Admin », touchez « Comptes ».',
};

// ——— La réunion et ses trois documents ———
// Le compte rendu, l'affiche et l'affichette sortent tous de la feuille
// d'appel. Ces étapes se partagent entre le parcours d'ensemble et ceux de
// chaque document. La feuille n'est à l'écran qu'une fois l'appel ouvert :
// chaque étape qui la désigne dit comment l'ouvrir quand elle manque.
//
// Plusieurs gestes de la feuille rechargent la page (ouvrir l'appel, choisir
// le dossier, dire la prochaine réunion) : la visite reprend à l'étape
// suivante (`visite.ts`).

const FEUILLE_DABORD =
  'Cet élément est sur la feuille d’appel : ouvrez d’abord l’appel de la réunion, ou cliquez sa date dans le registre, plus bas.';

const OUVRIR_LA_FEUILLE: Etape = {
  ancre: 'bouton-ouvrir-appel',
  ecran: REUNION,
  texte:
    'Vérifiez le jour de la réunion — aujourd’hui par défaut — et le lieu si vous le souhaitez, puis cliquez « Ouvrir l’appel ». Si elle est déjà ouverte, vous retombez sur sa feuille.',
  court: 'Vérifiez le jour de la réunion, puis touchez « Ouvrir l’appel ».',
  siAbsent:
    'La feuille d’appel est déjà ouverte sur cet écran : cliquez « Suivant ». Pour une réunion passée, cliquez sa date dans le registre, plus bas.',
};

const FAIRE_L_APPEL: Etape = {
  ancre: 'compte-de-l-appel',
  ecran: REUNION,
  texte:
    'Faites l’appel sur la feuille : « Présent », « Excusé » ou « Absent » pour chaque référent. Chaque clic s’enregistre, et ces compteurs suivent. « Présents : les … en ligne » coche d’un coup ceux qui sont connectés. L’appel fini, cliquez « Suivant ».',
  court: 'Faites l’appel : un clic par référent, enregistré aussitôt. Puis « Suivant ».',
  siAbsent: FEUILLE_DABORD,
};

const CHOISIR_LE_DOSSIER: Etape = {
  ancre: 'choix-affichette',
  ecran: REUNION,
  texte:
    'Dans « Dossier de l’affichette », choisissez le dossier retenu en séance, parmi les dossiers en cours de la loge : le choix s’enregistre aussitôt, et le bouton « Affichette » s’allume.',
  court: 'Choisissez le dossier de l’affichette : il s’enregistre aussitôt.',
  siAbsent: FEUILLE_DABORD,
};

const DIRE_LA_PROCHAINE_REUNION: Etape = {
  ancre: 'prochaine-reunion',
  ecran: REUNION,
  texte:
    'Vérifiez la date de la prochaine réunion : le compte rendu l’imprime. Elle arrive remplie du 2e ou 4e mercredi suivant, reporté si c’est un jour férié ; corrigée, elle s’enregistre aussitôt.',
  court: 'Vérifiez la date de la prochaine réunion : le compte rendu l’imprime.',
  siAbsent: FEUILLE_DABORD,
};

const BOUTON_COMPTE_RENDU: Etape = {
  ancre: 'bouton-compte-rendu',
  ecran: REUNION,
  texte:
    'Cliquez « Compte rendu » : le PDF s’ouvre dans un nouvel onglet — les présences du jour, la prochaine réunion, puis les candidats en cours avec la dernière note de leur suivi. Il porte des noms et des coordonnées : il reste à la commission.',
  court: 'Touchez « Compte rendu » : le PDF s’ouvre dans un nouvel onglet.',
  siAbsent: FEUILLE_DABORD,
};

const BOUTON_AFFICHE: Etape = {
  ancre: 'bouton-affiche',
  ecran: REUNION,
  texte:
    'Cliquez « Affiche » : le PDF s’ouvre dans un nouvel onglet — les dossiers en cours de la loge, sans aucun nom : le numéro, la date d’entrée, ce que la personne cherche et le lien de son CV anonyme. C’est le document qui se diffuse.',
  court: 'Touchez « Affiche » : le PDF s’ouvre dans un nouvel onglet.',
  siAbsent: FEUILLE_DABORD,
};

const BOUTON_AFFICHETTE: Etape = {
  ancre: 'bouton-affichette',
  ecran: REUNION,
  texte:
    'Cliquez « Affichette » : une page pour le dossier choisi, sans nom — son numéro, sa recherche, son rayon d’action et le QR code de son CV anonyme. Grisé, le bouton attend le choix du dossier, juste au-dessus.',
  court: 'Touchez « Affichette ». Grisé, il attend le choix du dossier.',
  siAbsent: FEUILLE_DABORD,
};

/**
 * La dernière étape : où retrouver l'exemplaire rangé (migration 0069).
 * `ou` dit la colonne et le nom, `suite` ce que fait un document redemandé —
 * il remplace celui du même nom, et le nom d'une affichette porte le jour.
 */
function rangeDansDocuments(ou: string, suite: string): Etape {
  return {
    ...MENU_DOCUMENTS,
    texte: `Chaque clic range un exemplaire dans « Documents » (famille « Admin »), ${ou} ; l’accueil le montre aussi. ${suite}`,
    court: 'Un exemplaire est rangé sous l’onglet « Documents », en bas de l’écran.',
  };
}

const REDEMANDE = 'Une correction sur la feuille ? Redemandez le document : le nouveau remplace l’ancien.';

export const PARCOURS: readonly Parcours[] = [
  {
    id: 'mes-candidats',
    titre: 'Voir la liste de mes candidats',
    motsCles: ['mes candidats', 'liste', 'candidats que je suis', 'que j’accompagne', 'mes dossiers'],
    destination: `${CANDIDATS}?vue=mes`,
    etapes: [
      MENU_CANDIDATS,
      {
        ancre: 'vue:mes',
        ecran: CANDIDATS,
        texte: 'La pastille « Mes candidats » ne garde que ceux que vous accompagnez vous-même.',
      },
      {
        ancre: 'liste-candidats',
        ecran: CANDIDATS,
        texte: 'Voici votre liste. Un clic sur un nom ouvre la fiche à droite.',
        court: 'Voici votre liste. Touchez un nom : sa fiche s’ouvre en plein écran.',
        siAbsent:
          'Vous n’accompagnez encore personne. La pastille « En cours » montre les candidats de vos collègues.',
      },
    ],
  },
  {
    id: 'candidats-de-la-loge',
    titre: 'Voir tous les candidats en cours de la loge',
    motsCles: ['en cours', 'tous les candidats', 'loge', 'collègues', 'autres candidats'],
    destination: `${CANDIDATS}?vue=loge`,
    etapes: [
      MENU_CANDIDATS,
      {
        ancre: 'vue:loge',
        ecran: CANDIDATS,
        texte:
          '« En cours » montre tous les dossiers ouverts de votre loge, les vôtres et ceux de vos collègues, et ceux que vous suivez dans une autre loge.',
      },
    ],
  },
  {
    id: 'chercher-un-candidat',
    titre: 'Retrouver un candidat par son nom',
    motsCles: ['chercher', 'rechercher', 'retrouver', 'trouver', 'nom', 'recherche'],
    destination: CANDIDATS,
    etapes: [
      MENU_CANDIDATS,
      {
        ancre: 'recherche-candidats',
        ecran: CANDIDATS,
        texte: 'Tapez un nom ici, puis Entrée. La recherche porte sur la vue choisie juste en dessous.',
      },
    ],
  },
  // Livré le 9 décembre 2026 : la ligne « Trier : » du volet (#232, #233).
  {
    id: 'trier-les-candidats',
    titre: 'Trier la liste des candidats par numéro, nom, ville ou référent',
    motsCles: ['trier', 'tri', 'trier les candidats', 'trier la liste', 'classer', 'ordre alphabétique', 'trier par nom', 'trier par ville', 'trier par numéro', 'trier par référent', 'ordre par défaut', 'annuler le tri'],
    destination: CANDIDATS,
    etapes: [
      MENU_CANDIDATS,
      {
        ancre: 'ligne-de-tri',
        ecran: CANDIDATS,
        texte:
          'Sous les pastilles, « Trier : » N°, Nom, Ville ou Référent. Un clic trie toute la liste, un second renverse le sens : la flèche le dit. Le tri reste quand vous changez de vue, cherchez un nom ou ouvrez une fiche. « Ordre par défaut » rend le rangement d’origine, par famille de recherche puis par numéro.',
        court: 'Touchez N°, Nom, Ville ou Référent ; un second toucher renverse. « Ordre par défaut » annule.',
      },
    ],
  },
  {
    id: 'ouvrir-une-fiche',
    titre: 'Ouvrir la fiche d’un candidat',
    motsCles: ['fiche', 'profil', 'coordonnées', 'téléphone', 'adresse', 'consulter', 'dossier'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'onglets-fiche',
        ecran: CANDIDATS,
        texte: 'La fiche se lit en trois parties : le profil, les documents et le suivi.',
        siAbsent: 'Choisissez d’abord un candidat dans la liste.',
      },
    ],
  },
  {
    id: 'nouveau-candidat',
    titre: 'Ouvrir le dossier d’un nouveau candidat',
    motsCles: ['nouveau', 'ajouter', 'créer', 'inscrire', 'parrain', 'inviter', 'invitation', 'candidature'],
    roles: ['referent'],
    destination: CANDIDATS,
    etapes: [
      MENU_CANDIDATS,
      {
        ancre: 'nouveau-candidat',
        ecran: CANDIDATS,
        texte:
          '« Nouveau candidat » ouvre une petite fenêtre : vous y invitez le parrain, qui présente le candidat.',
      },
    ],
  },
  {
    id: 'nouveau-candidat-admin',
    titre: 'Ouvrir le dossier d’un nouveau candidat',
    motsCles: ['nouveau', 'ajouter', 'créer', 'inscrire', 'parrain', 'inviter', 'candidature'],
    roles: ['admin'],
    destination: null,
    etapes: [
      {
        ancre: `menu:${CANDIDATS}/nouveau`,
        texte:
          'Dans la famille « Admin », « Nouveau candidat » ouvre une petite fenêtre : vous y invitez le parrain, qui présente le candidat.',
      },
    ],
  },
  {
    id: 'documents-du-candidat',
    titre: 'Trouver le CV et les documents d’un candidat',
    motsCles: ['cv', 'cv anonyme', 'lettre de motivation', 'documents', 'fichier', 'télécharger', 'pièce'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'onglet:documents',
        ecran: CANDIDATS,
        texte:
          'L’onglet « Documents » réunit le CV original, la lettre de motivation et le CV anonyme.',
        siAbsent: 'Choisissez d’abord un candidat dans la liste : les onglets apparaissent avec sa fiche.',
      },
    ],
  },
  {
    id: 'suivi-du-candidat',
    titre: 'Noter ou lire le suivi d’un candidat',
    motsCles: ['suivi', 'note', 'noter', 'action', 'tâche', 'journal', 'historique', 'rendez-vous', 'entretien'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'onglet:suivi',
        ecran: CANDIDATS,
        texte: 'L’onglet « Suivi » tient le journal du dossier : ce qui a été fait, et ce qui reste à faire.',
        siAbsent: 'Choisissez d’abord un candidat dans la liste : les onglets apparaissent avec sa fiche.',
      },
      {
        ancre: 'noter-suivi',
        ecran: CANDIDATS,
        texte:
          'Écrivez ici ce qui s’est passé, choisissez la nature et le jour, puis enregistrez — ou gardez-le comme tâche à faire.',
        siAbsent: 'Seuls les référents écrivent dans le suivi ; il faut aussi être sur l’onglet « Suivi ».',
      },
    ],
  },
  {
    id: 'dossiers-clotures',
    titre: 'Retrouver les dossiers clôturés',
    motsCles: ['clôturé', 'clôturés', 'dossiers fermés', 'dossiers terminés', 'refermés'],
    destination: `${CANDIDATS}?vue=clotures`,
    etapes: [
      MENU_CANDIDATS,
      {
        ancre: 'vue:clotures',
        ecran: CANDIDATS,
        texte: '« Clôturés » liste les dossiers refermés. Ils restent consultables.',
      },
    ],
  },
  {
    id: 'dossiers-archives',
    titre: 'Retrouver les dossiers archivés',
    motsCles: ['archivé', 'archivés', 'archive', 'archives', 'ancien', 'anciens dossiers'],
    destination: `${CANDIDATS}?vue=archives`,
    etapes: [
      MENU_CANDIDATS,
      {
        ancre: 'vue:archives',
        ecran: CANDIDATS,
        texte: '« Archivés » liste les dossiers rangés après leur clôture.',
      },
    ],
  },
  {
    id: 'faire-l-appel',
    titre: 'Faire l’appel d’une réunion',
    motsCles: ['appel', 'réunion', 'présence', 'présents', 'absents', 'excusés', 'feuille', 'feuille d’appel', 'commission', 'tenue'],
    roles: ['admin'],
    destination: REUNION,
    arrivee: 1,
    etapes: [
      MENU_REUNION,
      OUVRIR_LA_FEUILLE,
      FAIRE_L_APPEL,
      {
        ancre: 'fermer-la-feuille',
        ecran: REUNION,
        texte:
          '« Fermer la feuille » termine l’appel : les référents qu’on n’a pas nommés sont notés absents. Pour corriger ensuite, rouvrez la réunion depuis le registre.',
        court: '« Fermer la feuille » termine l’appel : les non-nommés sont notés absents.',
        siAbsent: FEUILLE_DABORD,
      },
    ],
  },
  {
    id: 'creer-le-compte-rendu',
    titre: 'Créer le compte rendu d’une réunion',
    motsCles: [
      // « compte-rendu » se normalise en « compte rendu » : une seule clé.
      'compte rendu',
      'cr',
      'compte rendu de la réunion',
      'créer le compte rendu',
      'imprimer le compte rendu',
      'tirer le compte rendu',
      'rédiger',
      'procès-verbal',
      'pv',
      'présences',
    ],
    roles: ['admin'],
    destination: REUNION,
    arrivee: 1,
    etapes: [
      MENU_REUNION,
      OUVRIR_LA_FEUILLE,
      FAIRE_L_APPEL,
      DIRE_LA_PROCHAINE_REUNION,
      BOUTON_COMPTE_RENDU,
      rangeDansDocuments(
        'colonne « Compte-rendu », sous le nom « Compte-Rendu du » et la date de la réunion',
        REDEMANDE,
      ),
    ],
  },
  {
    id: 'creer-l-affiche',
    titre: 'Créer l’affiche d’une réunion',
    motsCles: [
      'affiche',
      'affiche de la réunion',
      'créer l’affiche',
      'imprimer l’affiche',
      'tirer l’affiche',
      'liste des dossiers',
      'diffuser',
      'afficher',
    ],
    roles: ['admin'],
    destination: REUNION,
    arrivee: 1,
    etapes: [
      MENU_REUNION,
      OUVRIR_LA_FEUILLE,
      BOUTON_AFFICHE,
      rangeDansDocuments('colonne « Affiche », sous le nom « Affiche du » et la date de la réunion', REDEMANDE),
    ],
  },
  {
    id: 'creer-l-affichette',
    titre: 'Créer l’affichette du dossier choisi en réunion',
    motsCles: [
      'affichette',
      'créer l’affichette',
      'imprimer l’affichette',
      'sortir l’affichette',
      'tirer l’affichette',
      'affichette de la réunion',
      'dossier du mois',
      'qr code',
    ],
    roles: ['admin'],
    destination: REUNION,
    arrivee: 1,
    etapes: [
      MENU_REUNION,
      OUVRIR_LA_FEUILLE,
      CHOISIR_LE_DOSSIER,
      BOUTON_AFFICHETTE,
      rangeDansDocuments(
        'colonne « Affichette », sous le numéro du dossier et le jour où vous la tirez',
        'Redemandée le même jour, elle remplace la précédente. Elle se tire aussi depuis la fiche du candidat ; celle-là n’est pas rangée.',
      ),
    ],
  },
  // Le pas à pas complet, dans l'ordre d'une séance. Chaque document a aussi
  // son parcours, plus court, juste avant : à égalité dans la recherche, le
  // plus précis passe en tête (« compte rendu » seul mène au sien).
  {
    id: 'documents-de-la-reunion',
    titre: 'Créer le compte rendu, l’affiche et l’affichette d’une réunion',
    motsCles: [
      'affiche',
      'affichette',
      'compte rendu',
      'documents de la réunion',
      'compte rendu, affiche et affichette',
      'affiche et affichette',
      'affiche et compte rendu',
      'trois documents',
      'les trois',
      'tous les documents',
      'créer',
      'produire',
      'tirer',
      'sortir',
      'imprimer',
      'générer',
      'pdf',
      'commission',
      'réunion',
    ],
    roles: ['admin'],
    destination: REUNION,
    arrivee: 1,
    etapes: [
      MENU_REUNION,
      OUVRIR_LA_FEUILLE,
      FAIRE_L_APPEL,
      CHOISIR_LE_DOSSIER,
      DIRE_LA_PROCHAINE_REUNION,
      {
        ancre: 'documents-reunion',
        ecran: REUNION,
        texte:
          'Les trois boutons : « Affiche » (les dossiers en cours, sans nom, à diffuser), « Compte rendu » (les présences et les candidats, pour la commission seule), « Affichette » (le dossier choisi). Chacun ouvre son PDF dans un nouvel onglet.',
        court: '« Affiche », « Compte rendu », « Affichette » : chacun ouvre son PDF.',
        siAbsent: FEUILLE_DABORD,
      },
      rangeDansDocuments(
        'chacun dans sa colonne : Compte-rendu, Affiche, Affichette',
        'Une correction sur la feuille ? Redemandez le document : il remplace l’ancien — l’affichette, si c’est le même jour.',
      ),
    ],
  },
  {
    id: 'annuaire-des-referents',
    titre: 'Trouver un référent dans l’annuaire',
    motsCles: ['référent', 'référents', 'annuaire', 'collègue', 'contact', 'coordonnées d’un référent'],
    destination: '/espace/referents',
    etapes: [
      {
        ancre: 'menu:/espace/referents',
        texte: 'Dans la colonne de gauche, famille « Membres Héraclés », cliquez sur « Référents ».',
        court: 'Dans la barre du bas, touchez « Référents ».',
      },
      {
        ancre: 'recherche-referents',
        ecran: '/espace/referents',
        texte: 'Tapez un nom ou une loge ici, puis Entrée.',
      },
    ],
  },
  {
    id: 'provinces',
    titre: 'Voir les provinces',
    motsCles: ['province', 'provinces', 'carte', 'région'],
    destination: '/espace/provinces',
    etapes: [
      {
        ancre: 'menu:/espace/provinces',
        texte: 'Dans la colonne de gauche, famille « Membres Héraclés », cliquez sur « Province ».',
        court: 'Sous « Plus », famille « Membres Héraclés », touchez « Province ».',
      },
    ],
  },
  {
    id: 'gerer-les-provinces',
    titre: 'Ajouter, renommer ou retirer une province',
    motsCles: ['ajouter une province', 'renommer une province', 'retirer une province', 'écusson d’une province', 'gérer les provinces', 'nouvelle province'],
    roles: ['admin'],
    destination: '/espace/provinces',
    etapes: [
      {
        ancre: 'menu:/espace/provinces',
        texte:
          'Dans la colonne de gauche, famille « Membres Héraclés », « Province ». L’administration y ajoute une province par le formulaire du haut, écusson facultatif. Sur chaque carte, la flèche ▾ ouvre de quoi la renommer, déposer son écusson ou la retirer.',
        court: 'Sous « Plus », famille « Membres Héraclés », touchez « Province » : ajout en haut, ▾ sur chaque carte.',
      },
    ],
  },
  {
    id: 'urgences',
    titre: 'Voir les nouvelles demandes à traiter',
    motsCles: ['urgence', 'urgences', 'urgent', 'nouvelle demande', 'nouvelles demandes', 'à traiter', 'en attente', 'accueil'],
    destination: ACCUEIL,
    etapes: [
      MENU_ACCUEIL,
      {
        ancre: 'urgences',
        ecran: ACCUEIL,
        texte: 'Les nouvelles demandes arrivent ici, rangées par type de recherche. Un clic ouvre le dossier.',
      },
    ],
  },
  {
    id: 'documents-de-la-commission',
    titre: 'Retrouver un compte rendu, une affiche ou une affichette déjà produits',
    motsCles: [
      'déjà produit',
      'retrouver',
      'ancien compte rendu',
      'ancienne affiche',
      'dernier compte rendu',
      'dernière affiche',
      'compte rendu de la dernière réunion',
      'documents de la commission',
      'télécharger',
      'exemplaire',
      'documents',
      'onglet documents',
    ],
    roles: ['admin'],
    destination: DOCUMENTS,
    etapes: [
      MENU_DOCUMENTS,
      {
        ancre: 'documents-commission',
        ecran: DOCUMENTS,
        texte:
          'Chaque compte rendu, affiche ou affichette tiré de la feuille d’appel est rangé ici, en trois colonnes, du plus récent au plus ancien, pour l’exercice en cours. Un clic l’ouvre. L’accueil montre le même tableau.',
        court: 'Chaque compte rendu, affiche ou affichette de l’exercice est rangé ici. Touchez pour l’ouvrir.',
      },
    ],
  },
  {
    id: 'cloturer-un-dossier',
    titre: 'Clôturer le dossier d’un candidat',
    motsCles: ['clôturer', 'clore', 'fermer', 'refermer', 'terminer', 'a trouvé un emploi', 'fin de suivi', 'abandon'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'cloturer-dossier',
        ecran: CANDIDATS,
        texte: '« Clôturer le dossier » ouvre une fenêtre : vous y dites qui a refermé le dossier, puis vous confirmez.',
        siAbsent:
          'Ce bouton n’apparaît que sur un dossier en cours, et pour l’administration, le Vénérable Maître et le Secrétaire.',
      },
    ],
  },
  {
    id: 'rouvrir-un-dossier',
    titre: 'Rouvrir un dossier clôturé',
    motsCles: ['rouvrir', 'réouvrir', 'réouverture', 'reprendre', 'annuler la clôture', 'remettre en cours'],
    destination: `${CANDIDATS}?vue=clotures`,
    arrivee: 2,
    etapes: [
      MENU_CANDIDATS,
      {
        ancre: 'vue:clotures',
        ecran: CANDIDATS,
        texte: 'La pastille « Clôturés » montre les dossiers refermés.',
      },
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'rouvrir-dossier',
        ecran: CANDIDATS,
        texte: '« Rouvrir le dossier » le remet dans les dossiers en cours, après confirmation.',
        siAbsent:
          'Ce bouton n’apparaît que sur un dossier clôturé et pas encore archivé, pour l’administration, le Vénérable Maître et le Secrétaire.',
      },
    ],
  },
  {
    id: 'corriger-une-fiche',
    titre: 'Corriger la fiche d’un candidat',
    motsCles: ['corriger', 'modifier', 'changer', 'mettre à jour', 'éditer', 'téléphone', 'adresse', 'erreur', 'stylo'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'corriger-fiche',
        ecran: CANDIDATS,
        texte:
          'Le stylo ouvre la fiche en modification : civilité et coordonnées, recherche, parcours. Le métier se corrige aussi sur place, dans l’onglet « Profil ».',
        siAbsent:
          'Le stylo n’apparaît que pour le référent qui accompagne ce candidat, pour son parrain, et pour l’administration.',
      },
    ],
  },
  // Livré le 9 décembre 2026 (migration 0122) : le métier modifiable sur
  // place, dans le bloc « Sa recherche ».
  {
    id: 'corriger-le-metier',
    titre: 'Corriger le métier d’un candidat',
    motsCles: ['métier', 'corriger le métier', 'changer le métier', 'modifier le métier', 'métier visé', 'métier recherché', 'emploi recherché', 'poste recherché'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'metier-de-la-fiche',
        ecran: CANDIDATS,
        texte:
          'Dans « Sa recherche », la ligne « Métier » est un champ : tapez le métier, puis quittez le champ ou appuyez sur Entrée — c’est enregistré, sans bouton. Échap rend l’ancienne valeur. Le nouveau métier se lit aussitôt en tête de la fiche, dans la liste et sur les documents. Le candidat peut aussi le changer sur sa page.',
        court: 'Sous « Sa recherche », tapez le métier puis quittez le champ : c’est enregistré. Échap annule.',
        siAbsent:
          'Le métier ne se corrige que par le référent du candidat, son parrain ou l’administration : pour les autres, il se lit seulement. Il est dans l’onglet « Profil » de la fiche.',
      },
    ],
  },
  // Livré le 8 décembre 2026 (migration 0120) : « Inscrit le … » sous le nom.
  {
    id: 'date-d-inscription',
    titre: 'Savoir depuis quand un candidat est inscrit',
    motsCles: ['depuis quand', 'date d’inscription', 'inscrit', 'inscrite', 'inscription', 'ancienneté', 'date d’entrée', 'ouvert depuis'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'entete-fiche',
        ecran: CANDIDATS,
        texte:
          'Sous le nom, après le métier et le numéro : « Inscrit le … » ou « Inscrite le … », le jour où le dossier a été ouvert — celui de Bubble pour les fiches reprises. Tant que la civilité n’est pas renseignée, la fiche écrit « Inscrit·e » ; elle se corrige avec le stylo.',
        court: 'Sous le nom : « Inscrit le … », le jour où le dossier a été ouvert.',
        siAbsent: FICHE_DABORD,
      },
    ],
  },
  {
    id: 'referent-du-candidat',
    titre: 'Prendre en charge un candidat ou changer son référent',
    motsCles: ['prendre en charge', 'attribuer', 'affecter', 'désigner', 'changer de référent', 'confier', 'qui suit', 'accompagnement'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'referent-du-candidat',
        ecran: CANDIDATS,
        texte:
          'Sous « Accompagnement », la ligne « Référent » dit qui suit le candidat. Quand vous y avez droit, c’est un menu : choisir un nom l’enregistre aussitôt.',
        siAbsent: `${FICHE_DABORD} Cette partie est dans l’onglet « Profil ».`,
      },
    ],
  },
  // Les fiches reprises de Bubble montrent leur parrain depuis le
  // 9 décembre 2026 (migration 0123).
  {
    id: 'parrain-du-candidat',
    titre: 'Savoir quel parrain a présenté un candidat',
    motsCles: ['parrain du candidat', 'son parrain', 'qui l’a présenté', 'présenté par', 'présentation', 'joindre le parrain', 'téléphone du parrain', 'appeler le parrain'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'referent-du-candidat',
        ecran: CANDIDATS,
        texte:
          'Sous « Accompagnement », la ligne « Parrain » nomme celui qui a présenté le candidat, fiches reprises de Bubble comprises. Plus bas, « Présentation » donne son téléphone et son adresse quand ils sont connus. Tous les candidats d’un parrain sont sur l’écran « Parrains », famille « Suivi ».',
        court: 'Sous « Accompagnement », la ligne « Parrain » ; plus bas, « Présentation » donne son contact.',
        siAbsent: `${FICHE_DABORD} Cette partie est dans l’onglet « Profil ».`,
      },
    ],
  },
  {
    id: 'valider-le-cv-anonyme',
    titre: 'Voir ou valider le CV anonyme d’un candidat',
    motsCles: ['cv anonyme', 'valider', 'validation', 'anonyme', 'anonymisé', 'diffuser le cv'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'onglet:documents',
        ecran: CANDIDATS,
        texte: 'Le CV anonyme est dans l’onglet « Documents ».',
        siAbsent: FICHE_DABORD,
      },
      {
        ancre: 'cv-anonyme',
        ecran: CANDIDATS,
        texte: '« Voir le CV anonyme » l’ouvre en PDF. « Valider » dit qu’il a été relu et peut circuler.',
        siAbsent: 'Ce candidat n’a pas encore de CV anonyme : il se fait dès qu’un CV original est déposé.',
      },
    ],
  },
  {
    id: 'imprimer-la-fiche',
    titre: 'Imprimer la fiche ou produire l’affichette d’un candidat',
    motsCles: ['imprimer', 'impression', 'affichette d’un candidat', 'papier', 'pdf de la fiche', 'sortir la fiche'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'actions-fiche',
        ecran: CANDIDATS,
        texte:
          'En haut de la fiche : « Imprimer » pour la fiche entière, « Affichette » pour le document à faire circuler. Celle-ci n’est pas rangée dans « Documents » ; celle tirée de la feuille d’appel l’est.',
        siAbsent: FICHE_DABORD,
      },
    ],
  },
  {
    id: 'affichette-de-la-reunion',
    titre: 'Choisir le dossier de l’affichette d’une réunion',
    motsCles: ['choisir le dossier', 'dossier de l’affichette', 'affichette grisée', 'affichette éteinte', 'retenir un dossier'],
    roles: ['admin'],
    destination: REUNION,
    etapes: [
      MENU_REUNION,
      {
        ancre: 'choix-affichette',
        ecran: REUNION,
        texte: 'Choisissez ici le dossier mis en avant : le bouton « Affichette » s’allume aussitôt.',
        siAbsent: 'Ce menu apparaît sur une feuille d’appel ouverte. Ouvrez d’abord l’appel de la réunion.',
      },
    ],
  },
  {
    id: 'prochaine-reunion',
    titre: 'Indiquer la date de la prochaine réunion',
    motsCles: [
      'prochaine réunion',
      'date de la prochaine réunion',
      'réunion suivante',
      'modifier la prochaine réunion',
      'jour férié',
      'reporter la réunion',
      'date du compte rendu',
    ],
    roles: ['admin'],
    destination: REUNION,
    etapes: [
      MENU_REUNION,
      {
        ancre: 'prochaine-reunion',
        ecran: REUNION,
        texte:
          'La date proposée est le 2e ou le 4e mercredi suivant, reportée au jeudi si le mercredi est férié. Corrigez-la si besoin, avant « Compte rendu » : elle s’enregistre aussitôt et s’imprime sur le compte rendu.',
        siAbsent: 'Ce champ apparaît sur une feuille d’appel ouverte. Ouvrez d’abord l’appel de la réunion.',
      },
    ],
  },
  {
    id: 'registre-des-reunions',
    titre: 'Retrouver une réunion passée',
    motsCles: ['registre', 'réunion passée', 'réunions passées', 'ancienne réunion', 'reprendre un appel', 'historique des réunions', 'présences passées'],
    roles: ['admin'],
    destination: REUNION,
    etapes: [
      MENU_REUNION,
      {
        ancre: 'registre-reunions',
        ecran: REUNION,
        texte:
          'Le registre liste les réunions de l’exercice. Un clic sur une date rouvre sa feuille d’appel — pour corriger l’appel ou refaire son compte rendu, son affiche ou son affichette.',
        siAbsent: 'Aucune réunion n’a encore été tenue sur cet exercice.',
      },
    ],
  },
  {
    id: 'referents-d-une-loge',
    titre: 'Voir les référents d’une autre loge',
    motsCles: ['autre loge', 'toutes les loges', 'filtrer par loge', 'choisir une loge', 'référents d’une loge'],
    destination: '/espace/referents',
    etapes: [
      {
        ancre: 'menu:/espace/referents',
        texte: 'Dans la colonne de gauche, famille « Membres Héraclés », cliquez sur « Référents ».',
        court: 'Dans la barre du bas, touchez « Référents ».',
      },
      {
        ancre: 'filtre-loge',
        ecran: '/espace/referents',
        texte: 'Choisissez une loge dans ce menu, puis « Afficher ».',
        siAbsent: 'Votre compte ne voit que les référents de sa propre loge.',
      },
    ],
  },
  {
    id: 'qui-est-connecte',
    titre: 'Voir qui est connecté en ce moment',
    motsCles: ['connecté', 'connectés', 'en ligne', 'présent', 'qui est là', 'collègues en ligne'],
    destination: null,
    etapes: [
      {
        ancre: 'connectes',
        texte: 'Sous votre nom, « Aussi en ligne » montre les collègues connectés en ce moment.',
        siAbsent: 'Personne d’autre n’est connecté pour l’instant.',
      },
    ],
  },
  // ——— Les offres et les entreprises : ce qui se lit déjà, et ce qui attend ———
  // Les écrans des offres ne sont pas encore livrés. Plutôt que de laisser la
  // question sans réponse, l'aide montre ce qui existe (la liste de l'accueil)
  // et désigne les entrées grisées en disant qu'elles ne sont pas en service.
  // Le jour où un de ces écrans arrive, le test du catalogue casse sur son
  // ancre `eteint:` — c'est le signal pour écrire le vrai parcours.
  {
    id: 'offres-en-cours',
    titre: 'Voir les offres d’emploi en cours',
    motsCles: ['offre', 'offres', 'offres en cours', 'offres d’emploi', 'emploi', 'poste', 'annonce', 'voir les offres'],
    destination: ACCUEIL,
    etapes: [
      MENU_ACCUEIL,
      {
        ancre: 'offres-en-cours',
        ecran: ACCUEIL,
        texte:
          'L’accueil liste les offres d’emploi en cours : intitulé, entreprise, lieu, type de contrat. Dans la famille « Emploi », l’écran « France Travail » donne toutes les offres de France Travail, à filtrer par département et par secteur d’activité, ou en y cherchant un mot ; « Offres internes », celles que les référents saisissent.',
      },
    ],
  },
  // Livré le 27 novembre 2026 (migrations 0114, 0115) : la saisie d'une
  // offre, sur l'écran « Offres internes ».
  {
    id: 'saisir-une-offre',
    titre: 'Saisir une offre d’emploi, de stage ou d’alternance',
    motsCles: ['saisir une offre', 'ajouter une offre', 'créer une offre', 'publier une offre', 'nouvelle offre', 'offres internes', 'offre de stage', 'offre d’alternance', 'prolonger une offre', 'retirer une offre', 'modifier une offre'],
    destination: OFFRES_INTERNES,
    etapes: [
      {
        ancre: `menu:${OFFRES_INTERNES}`,
        texte: 'Dans la colonne de gauche, famille « Emploi », cliquez sur « Offres internes ».',
        court: 'Sous « Plus », famille « Emploi », touchez « Offres internes ».',
      },
      {
        ancre: 'saisir-une-offre',
        ecran: OFFRES_INTERNES,
        texte:
          'Cliquez sur « + Saisir une offre » : choisissez le type, remplissez l’intitulé, l’entreprise, le lieu et le secteur, puis « Publier l’offre ». Elle reste en ligne trente jours ; son détail permet de la modifier, de la prolonger ou de la retirer.',
        court:
          'Touchez « + Saisir une offre » : le type, l’intitulé, l’entreprise, le lieu, le secteur, puis « Publier l’offre ».',
      },
    ],
  },
  {
    id: 'france-travail',
    titre: 'Chercher une offre sur l’écran « France Travail »',
    motsCles: [
      'france travail',
      'pôle emploi',
      'chercher une offre',
      'rechercher une offre',
      'filtrer les offres',
      'offres par département',
      'offres par secteur',
      'département',
      'offres externes',
    ],
    destination: FRANCE_TRAVAIL,
    etapes: [
      {
        ancre: `menu:${FRANCE_TRAVAIL}`,
        texte: 'Dans la colonne de gauche, famille « Emploi », cliquez sur « France Travail ».',
        court: 'Sous « Plus », famille « Emploi », touchez « France Travail ».',
      },
      {
        ancre: 'filtres-des-offres',
        ecran: FRANCE_TRAVAIL,
        texte:
          'Toutes les offres en cours : cherchez un métier, une entreprise ou un lieu, et filtrez par département et par secteur d’activité. Un clic sur une offre en ouvre le détail.',
        court: 'Cherchez un mot, filtrez par département et secteur. Touchez une offre pour son détail.',
      },
    ],
  },
  // Livré le 9 décembre 2026 (migration 0131) : la même ligne « Trier : »
  // sur France Travail et sur Offres internes.
  {
    id: 'trier-les-offres',
    titre: 'Trier les offres par date de parution, intitulé, entreprise ou lieu',
    motsCles: ['trier les offres', 'tri des offres', 'classer les offres', 'ordre des offres', 'offres les plus récentes', 'dernières offres', 'date de parution', 'ordre par défaut'],
    destination: FRANCE_TRAVAIL,
    etapes: [
      {
        ancre: `menu:${FRANCE_TRAVAIL}`,
        texte: 'Dans la colonne de gauche, famille « Emploi », cliquez sur « France Travail ».',
        court: 'Sous « Plus », famille « Emploi », touchez « France Travail ».',
      },
      {
        ancre: 'ligne-de-tri',
        ecran: FRANCE_TRAVAIL,
        texte:
          'Au-dessus de la liste, « Trier : » Date de parution, Intitulé, Entreprise ou Lieu. Un clic trie, un second renverse le sens : la flèche le dit. « Ordre par défaut » rend la plus récemment actualisée d’abord. La même ligne trie l’écran « Offres internes ».',
        court: 'Touchez Date de parution, Intitulé, Entreprise ou Lieu ; « Ordre par défaut » annule.',
      },
    ],
  },
  {
    id: 'ecrans-des-offres',
    titre: 'Les offres web',
    motsCles: ['offres web', 'offres du web', 'gérer les offres'],
    destination: null,
    etapes: [
      {
        ancre: 'eteint:Offres web',
        texte:
          'L’écran des offres web n’est pas encore en service : son entrée est grisée dans la famille « Emploi ». En attendant, l’accueil liste les offres en cours ; « France Travail » donne toutes les offres de France Travail, « Offres internes » celles que les référents saisissent.',
      },
    ],
  },
  {
    id: 'entreprises',
    titre: 'Consulter les entreprises',
    motsCles: ['entreprise', 'entreprises', 'employeur', 'employeurs', 'société', 'recruteur', 'annuaire des entreprises', 'liste des entreprises'],
    destination: null,
    etapes: [
      {
        ancre: 'eteint:Entreprises',
        texte:
          'L’écran « Entreprises » n’est pas encore en service : son entrée est grisée dans la famille « Emploi ». En attendant, la fiche d’un candidat montre les entreprises qui recrutent dans ses secteurs, et chaque offre porte le nom de son entreprise.',
      },
    ],
  },
  {
    id: 'relation',
    titre: 'Ouvrir « Relation »',
    motsCles: ['relation', 'relations', 'mise en relation', 'mettre en relation'],
    destination: null,
    etapes: [
      {
        ancre: 'eteint:Relation',
        texte: '« Relation » n’est pas encore en service : son entrée est grisée dans la famille « Suivi ».',
      },
    ],
  },
  {
    id: 'proposer-une-offre',
    titre: 'Proposer une offre à un candidat',
    motsCles: ['proposer une offre', 'envoyer une offre', 'transmettre une offre', 'suggérer une offre', 'offre pour un candidat', 'associer une offre'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'proposer-offre',
        ecran: CANDIDATS,
        texte:
          '« Proposer une offre » est à sa place, en haut de la fiche, mais grisé : ce geste n’est pas encore en service. D’ici là, notez l’offre transmise dans l’onglet « Suivi ».',
        siAbsent: FICHE_DABORD,
      },
    ],
  },
  {
    id: 'offres-proposees',
    titre: 'Voir les offres déjà proposées à un candidat',
    motsCles: ['offres proposées', 'offres déjà proposées', 'offres envoyées', 'historique des offres', 'quelles offres'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'onglet-eteint:offres',
        ecran: CANDIDATS,
        texte:
          'L’onglet « Offres proposées » est à sa place, mais grisé : il n’est pas encore en service. Ce qui a été transmis au candidat se lit pour l’instant dans l’onglet « Suivi », si quelqu’un l’y a noté.',
        siAbsent: FICHE_DABORD,
      },
    ],
  },
  // ——— La loge et le pilotage : ce qui se lit déjà, et ce qui attend ———
  // Même principe que pour les offres : l'aide montre ce qui existe (les
  // compteurs de l'accueil, le filtre par loge de l'annuaire) et dit
  // franchement ce qui n'est pas en service.
  {
    id: 'chiffres-de-l-accueil',
    titre: 'Voir les chiffres du moment',
    motsCles: ['chiffres', 'compteurs', 'combien de candidats', 'combien', 'nombre', 'statistiques', 'en attente', 'indicateurs'],
    destination: ACCUEIL,
    etapes: [
      MENU_ACCUEIL,
      {
        ancre: 'compteurs',
        ecran: ACCUEIL,
        texte:
          'En tête de l’accueil, quatre chiffres disent où l’on en est : les candidats suivis de la loge, ceux en attente de référent, les offres en cours, les référents de la loge.',
      },
    ],
  },
  {
    id: 'tableau-de-bord',
    titre: 'Ouvrir le tableau de bord',
    motsCles: ['tableau de bord', 'pilotage', 'suivi global', 'vue d’ensemble', 'graphiques', 'indicateurs de la loge'],
    destination: null,
    etapes: [
      {
        ancre: 'eteint:Tableau de bord',
        texte:
          'Le « Tableau de bord » n’est pas encore en service : son entrée est grisée dans la famille « Pilotage ». En attendant, les chiffres du moment sont en tête de l’accueil.',
      },
    ],
  },
  {
    id: 'bilan',
    titre: 'Produire le bilan',
    motsCles: ['bilan', 'bilan annuel', 'bilan de l’exercice', 'rapport', 'rapport d’activité', 'synthèse'],
    destination: null,
    etapes: [
      {
        ancre: 'eteint:Bilan',
        texte:
          'Le « Bilan » n’est pas encore en service : son entrée est grisée dans la famille « Pilotage ». Le registre des réunions, lui, compte déjà les présences de l’exercice.',
      },
    ],
  },
  // « Guider un frère », livré le 15 décembre 2026 (migration 0155). Les mêmes
  // quatre questions que dans ACCOMPAGNANTS, avec les règles d'EMPLOI : seule
  // l'administration guide, la trace d'un partage reste douze mois. L'aide
  // s'arrête au bouton : la demande, c'est la personne qui l'envoie.
  {
    id: 'guider-un-frere',
    titre: 'Guider un frère : voir son écran',
    motsCles: ['guider un frère', 'guider un référent', 'guider', 'voir son écran', 'voir l’écran', 'écran d’un frère', 'écran d’un référent', 'partage d’écran', 'partager l’écran', 'aider un frère', 'aider un référent', 'à distance', 'prendre la main', 'montrer où cliquer', 'repère', 'désigner', 'pointer'],
    roles: ['admin'],
    destination: GUIDER,
    etapes: [
      MENU_GUIDER,
      {
        ancre: 'accompagnants-guidage-voir',
        ecran: GUIDER,
        texte:
          'Cliquez sur « Voir son écran », sur la ligne du frère à guider : il reçoit votre demande, et choisit d’accepter ou de refuser. Dès qu’il accepte, son écran de l’espace Emploi s’affiche ici, en direct. Vous regardez sans pouvoir cliquer à sa place : un clic dans son écran y pose un repère, « … vous montre ici », pour lui montrer où cliquer. Sans réponse, la demande s’annule au bout de deux minutes.',
        court: 'Touchez « Voir son écran » : le frère accepte, puis son écran s’affiche ici.',
        siAbsent: SANS_FRERE_A_GUIDER,
      },
    ],
  },
  {
    id: 'frere-absent-de-la-liste',
    titre: 'Un frère n’est pas dans la liste des frères à guider',
    motsCles: ['frère absent', 'référent absent', 'n’apparaît pas', 'pas dans la liste', 'frères connectés', 'frères à guider', 'qui puis-je guider', 'introuvable', 'déjà en partage'],
    roles: ['admin'],
    destination: GUIDER,
    etapes: [
      MENU_GUIDER,
      {
        ancre: 'accompagnants-guidage',
        ecran: GUIDER,
        texte:
          'La liste ne montre que les référents et les administrateurs de la commission Emploi connectés en ce moment : elle se met à jour toute seule, et un frère y entre dans la minute qui suit son arrivée. Un candidat n’y figure jamais, ni un compte qui n’a pas la commission Emploi. « Déjà en partage d’écran » : ce frère est guidé par quelqu’un d’autre.',
        court: 'Seuls les référents et administrateurs d’Emploi connectés y figurent.',
      },
    ],
  },
  {
    id: 'accord-du-frere-guide',
    titre: 'Ce que le frère voit et accepte quand je le guide',
    motsCles: ['accord du frère', 'consentement', 'le frère sait', 'est-il prévenu', 'que voit le frère', 'bandeau', 'confidentialité', 'surveiller', 'il refuse', 'refus', 'trace du partage'],
    roles: ['admin'],
    destination: GUIDER,
    etapes: [
      MENU_GUIDER,
      {
        ancre: 'accompagnants-guidage',
        ecran: GUIDER,
        texte:
          'Rien ne s’affiche sans son accord, demandé à chaque fois : une fenêtre lui dit qui veut voir son écran, avec « Accepter » et « Refuser ». Tant que le partage dure, un bandeau « … voit votre écran » reste chez lui, avec « Arrêter ». Un repère peut lui montrer où cliquer : personne ne clique à sa place. Vous ne voyez que son espace Emploi — ni ses autres onglets, ni ses mots de passe. Chaque partage accepté laisse une trace, gardée douze mois : qui a regardé l’écran de qui, et quand. L’écran, lui, n’est enregistré nulle part.',
        court: 'Il accepte à chaque fois, garde un bandeau « … voit votre écran », et arrête quand il veut.',
      },
    ],
  },
  {
    id: 'arreter-le-guidage',
    titre: 'Arrêter de voir l’écran d’un frère',
    motsCles: ['arrêter le partage', 'arrêter le guidage', 'fin du partage', 'terminer le partage', 'ne plus voir son écran', 'retirer la demande', 'annuler la demande de partage'],
    roles: ['admin'],
    destination: GUIDER,
    etapes: [
      MENU_GUIDER,
      {
        ancre: 'accompagnants-guidage-arreter',
        ecran: GUIDER,
        texte:
          '« Arrêter » met fin au partage tout de suite : l’écran disparaît d’ici et le bandeau s’efface chez le frère, qui peut lui aussi arrêter à tout moment. Si vous quittez cette page sans arrêter, le partage s’éteint de lui-même au bout de 90 secondes.',
        court: '« Arrêter » met fin au partage tout de suite, ici et chez le frère.',
        siAbsent: SANS_PARTAGE,
      },
    ],
  },
  {
    id: 'messagerie',
    titre: 'Écrire à un candidat ou à un collègue',
    motsCles: ['messagerie', 'message', 'messages', 'écrire', 'envoyer un message', 'contacter', 'discussion', 'courriel à un candidat'],
    destination: null,
    etapes: [
      {
        ancre: 'eteint:Messagerie',
        texte:
          'La « Messagerie » n’est pas encore en service : son entrée est grisée dans la famille « Suivi ». En attendant, les coordonnées d’un candidat sont sur sa fiche, celles d’un référent dans l’annuaire.',
      },
    ],
  },
  {
    id: 'correspondants',
    titre: 'Consulter les correspondants',
    motsCles: ['correspondant', 'correspondants', 'contact extérieur', 'contacts extérieurs', 'réseau extérieur', 'partenaires'],
    destination: null,
    etapes: [
      {
        ancre: 'eteint:Correspondants',
        texte:
          'L’écran « Correspondants » n’est pas encore en service : son entrée est grisée dans la famille « Membres Héraclés ».',
      },
    ],
  },
  {
    id: 'gerer-les-loges',
    titre: 'Gérer les loges',
    motsCles: ['loges', 'gérer les loges', 'ajouter une loge', 'créer une loge', 'nom d’une loge', 'emblème', 'liste des loges'],
    roles: ['admin'],
    destination: null,
    etapes: [
      {
        ancre: 'eteint:Loges',
        texte:
          'L’écran « Loges » n’est pas encore en service : son entrée est grisée dans la famille « Admin ». En attendant, l’annuaire des référents se filtre par loge.',
      },
    ],
  },
  versUneRubrique(
    'secteurs-d-activite',
    'Gérer les secteurs d’activité',
    [
      'secteur',
      'secteurs',
      'secteur d’activité',
      'secteurs d’activité',
      'domaine',
      'branche',
      'ajouter un secteur',
      'secteurs bubble',
      'correspondance des secteurs',
    ],
    'secteurs-d-activite',
    'Dans le menu des paramètres, « Secteurs d’activité » : chaque secteur saisi dans Bubble, et celui ' +
      'de la nomenclature qui lui correspond. « Valider » retient la proposition, « Changer » en choisit ' +
      'un autre ; les fiches suivent aussitôt.',
  ),
  {
    id: 'types-de-document',
    titre: 'Gérer les types de document',
    motsCles: ['types de document', 'type de document', 'catégories de document', 'catégorie', 'classer les documents'],
    roles: ['admin'],
    destination: PARAMETRES,
    etapes: [
      ROUE_DES_PARAMETRES,
      {
        ancre: 'rubrique-eteinte:Types de document',
        ecran: PARAMETRES,
        texte:
          'La rubrique « Types de document » n’est pas encore en service : elle est grisée dans le menu des paramètres, comme « Loges ».',
      },
    ],
  },
  // ——— Les gestes qui retirent ou effacent ———
  // L'aide les montre, elle ne les fait pas : chaque bouton ouvre une fenêtre
  // de confirmation, et c'est la personne qui confirme. Chaque texte dit si
  // le geste se défait, et qui y a droit — avant qu'on aille le chercher.
  {
    id: 'supprimer-un-dossier',
    titre: 'Supprimer le dossier d’un candidat',
    motsCles: ['supprimer', 'suppression', 'effacer un dossier', 'corbeille', 'dossier créé par erreur', 'doublon', 'enlever un candidat'],
    destination: CANDIDATS,
    etapes: [
      MENU_CANDIDATS,
      {
        ancre: 'supprimer-dossier',
        ecran: CANDIDATS,
        texte:
          'La corbeille, au bout de la ligne, ouvre une fenêtre de confirmation. Le dossier disparaît alors avec son suivi, son CV, sa lettre et sa photo : cela ne se défait pas. Pour un dossier simplement terminé, préférez « Clôturer ».',
        siAbsent:
          'Aucune corbeille dans cette liste. Elle n’apparaît que pour l’administration, le Vénérable Maître et le Secrétaire, et jamais sur un dossier repris de Bubble ou dont le candidat a un compte.',
      },
    ],
  },
  {
    id: 'retirer-un-referent',
    titre: 'Retirer un référent de l’annuaire',
    motsCles: ['retirer un référent', 'supprimer un référent', 'enlever un référent', 'référent parti', 'quitte la loge', 'corbeille'],
    roles: ['admin'],
    destination: '/espace/referents',
    etapes: [
      {
        ancre: 'menu:/espace/referents',
        texte: 'Dans la colonne de gauche, famille « Membres Héraclés », cliquez sur « Référents ».',
        court: 'Dans la barre du bas, touchez « Référents ».',
      },
      {
        ancre: 'retirer-referent',
        ecran: '/espace/referents',
        texte:
          'La corbeille, sur la ligne du référent, ouvre une fenêtre de confirmation. La fiche quitte l’annuaire, et cela ne se défait pas. C’est refusé tant qu’il accompagne des candidats : confiez-les d’abord à quelqu’un d’autre.',
        siAbsent: 'Aucun référent dans cette liste : changez de loge ou effacez la recherche.',
      },
    ],
  },
  {
    id: 'retirer-une-reunion',
    titre: 'Retirer une réunion du registre',
    motsCles: ['retirer une réunion', 'supprimer une réunion', 'enlever une réunion', 'réunion en trop', 'annuler une réunion', 'corbeille'],
    roles: ['admin'],
    destination: REUNION,
    etapes: [
      MENU_REUNION,
      {
        ancre: 'retirer-reunion',
        ecran: REUNION,
        texte:
          'La corbeille, sur la ligne de la réunion, ouvre une fenêtre de confirmation. La réunion et ses présences quittent le registre et les compteurs — mais rien n’est perdu : elle se retrouve dans « Les réunions retirées », d’où on peut la rendre.',
        siAbsent: 'Aucune réunion au registre de cet exercice.',
      },
    ],
  },
  {
    id: 'rendre-une-reunion',
    titre: 'Remettre au registre une réunion retirée',
    motsCles: ['rendre', 'remettre', 'récupérer', 'restaurer', 'réunion retirée', 'réunions retirées', 'retirée par erreur', 'retiré une réunion par erreur', 'annuler le retrait'],
    roles: ['admin'],
    destination: REUNION,
    arrivee: 1,
    etapes: [
      MENU_REUNION,
      {
        ancre: 'reunions-retirees',
        ecran: REUNION,
        texte: 'Cliquez sur « Les réunions retirées » pour déplier la liste.',
      },
      {
        ancre: 'rendre-reunion',
        ecran: REUNION,
        texte: 'La flèche, sur la ligne de la réunion, la rend au registre après confirmation : ses présences comptent de nouveau.',
        siAbsent: 'La liste est repliée ou vide : dépliez « Les réunions retirées ».',
      },
    ],
  },
  {
    id: 'effacer-une-reunion',
    titre: 'Effacer définitivement une réunion',
    motsCles: ['effacer', 'définitivement', 'pour de bon', 'effacer une réunion', 'détruire', 'croix'],
    roles: ['admin'],
    destination: REUNION,
    etapes: [
      MENU_REUNION,
      {
        ancre: 'effacer-reunion',
        ecran: REUNION,
        texte:
          'La croix, à côté de la corbeille, efface la réunion et ses présences pour de bon, après confirmation : rien ne les ramènera. Dans le doute, préférez la corbeille, qui se défait.',
        siAbsent:
          'Aucune croix ici : elle n’apparaît que si vous avez le droit d’effacer, et jamais sur une réunion reprise de Bubble. La corbeille, elle, retire sans effacer.',
      },
    ],
  },
  // ——— Les retraits plus fins : une note, un PDF, un titre ———
  {
    id: 'retirer-une-note',
    titre: 'Retirer une note du suivi',
    motsCles: ['retirer une note', 'supprimer une note', 'enlever une note', 'effacer une note', 'note écrite à tort', 'note en trop', 'corbeille'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'onglet:suivi',
        ecran: CANDIDATS,
        texte: 'Les notes sont dans l’onglet « Suivi ».',
        siAbsent: FICHE_DABORD,
      },
      {
        ancre: 'retirer-note',
        ecran: CANDIDATS,
        texte:
          'La corbeille, sur la ligne de la note, ouvre une fenêtre de confirmation. La note quitte alors le journal sans être effacée : elle se retrouve plus bas, sous « notes retirées », d’où on peut la rendre.',
        siAbsent:
          'Aucune corbeille ici : soit le journal est vide, soit ces notes ne sont pas les vôtres à retirer. Seuls les référents de la loge agissent sur le suivi.',
      },
    ],
  },
  {
    id: 'rendre-une-note',
    titre: 'Remettre dans le suivi une note retirée',
    motsCles: ['rendre une note', 'remettre une note', 'récupérer une note', 'restaurer', 'note retirée', 'notes retirées', 'retiré une note par erreur', 'annuler le retrait'],
    destination: CANDIDATS,
    arrivee: 1,
    etapes: [
      MENU_CANDIDATS,
      CHOISIR_UN_CANDIDAT,
      {
        ancre: 'onglet:suivi',
        ecran: CANDIDATS,
        texte: 'Les notes retirées sont dans l’onglet « Suivi », tout en bas.',
        siAbsent: FICHE_DABORD,
      },
      {
        ancre: 'notes-retirees',
        ecran: CANDIDATS,
        texte: 'Dépliez « notes retirées » : chaque note y a son « Rendre », qui ouvre une fenêtre de confirmation avant de la remettre dans le journal.',
        siAbsent: 'Aucune note n’a été retirée de ce dossier.',
      },
    ],
  },
  {
    id: 'effacer-un-pdf',
    titre: 'Effacer un compte rendu, une affiche ou une affichette archivés',
    motsCles: ['effacer un pdf', 'supprimer un pdf', 'effacer un compte rendu', 'supprimer une affiche', 'supprimer une affichette', 'document en trop', 'mauvais document', 'corbeille'],
    roles: ['admin'],
    destination: DOCUMENTS,
    etapes: [
      MENU_DOCUMENTS,
      {
        ancre: 'effacer-pdf',
        ecran: DOCUMENTS,
        texte:
          'La corbeille, sur la ligne du PDF, ouvre une fenêtre de confirmation. Le PDF disparaît alors pour toute la loge, et cela ne se défait pas. Un document se reproduit toutefois depuis sa réunion ou sa fiche. Pour corriger un compte rendu ou une affiche, inutile d’effacer : redemandé depuis sa feuille d’appel, il remplace l’ancien. Ceux des exercices passés s’effacent de même dans Paramètres › Archives.',
        // Réservé à l'administration depuis le 27 novembre 2026 (migration
        // 0119), comme le parcours : pour elle, une corbeille absente ne veut
        // dire qu'une chose.
        siAbsent: 'Aucune corbeille ici : aucun PDF n’est rangé pour l’exercice en cours.',
      },
    ],
  },
  {
    ...versUneRubrique(
      'retirer-un-titre',
      'Retirer un titre du collège',
      ['retirer un titre', 'supprimer un titre', 'enlever un titre', 'titre en trop', 'fonction supprimée', 'corbeille'],
      'college',
      '« Collège » liste les titres proposés sur les fiches des référents.',
    ),
    etapes: [
      ROUE_DES_PARAMETRES,
      {
        ancre: `rubrique:${PARAMETRES}/college`,
        ecran: PARAMETRES,
        texte: '« Collège » liste les titres proposés sur les fiches des référents.',
      },
      {
        ancre: 'retirer-titre',
        ecran: `${PARAMETRES}/college`,
        texte:
          'La corbeille, sur la ligne du titre, ouvre une fenêtre de confirmation. Le titre n’est plus proposé, mais les fiches qui le portent le gardent : rien n’est effacé sur une fiche.',
        siAbsent: 'La liste des titres est vide.',
      },
    ],
  },
  {
    id: 'retirer-la-photo-d-un-referent',
    titre: 'Retirer la photo d’un référent',
    motsCles: ['retirer la photo', 'supprimer la photo', 'enlever la photo', 'photo d’un référent', 'portrait d’un référent', 'mauvaise photo'],
    roles: ['admin'],
    destination: '/espace/referents',
    arrivee: 1,
    etapes: [
      {
        ancre: 'menu:/espace/referents',
        texte: 'Dans la colonne de gauche, famille « Membres Héraclés », cliquez sur « Référents ».',
        court: 'Dans la barre du bas, touchez « Référents ».',
      },
      {
        ancre: 'corriger-referent',
        ecran: '/espace/referents',
        texte: 'Le stylo, sur la ligne du référent, ouvre sa fiche en modification.',
        siAbsent: 'Aucun référent dans cette liste : changez de loge ou effacez la recherche.',
      },
      {
        ancre: 'retirer-photo',
        texte:
          '« Retirer », sous le portrait, ouvre une fenêtre de confirmation. Le fichier est alors effacé et la fiche n’a plus de visage, dans l’annuaire comme sur la feuille d’appel : rien ne défait ce geste. Pour changer de photo sans la perdre, déposez-en simplement une autre sur le portrait.',
        siAbsent:
          'Ouvrez d’abord la fiche d’un référent avec le stylo. « Retirer » n’apparaît que si la fiche porte une photo.',
      },
    ],
  },
  {
    id: 'retirer-ma-photo',
    titre: 'Retirer ma propre photo',
    motsCles: ['retirer ma photo', 'supprimer ma photo', 'enlever ma photo', 'effacer ma photo', 'ma photo', 'mon portrait'],
    destination: '/mon-compte',
    etapes: [
      {
        ancre: 'mon-compte',
        texte:
          'Votre photo se gère dans « Mon compte » : cliquez la pastille à vos initiales. Là, le bouton « Retirer » est sous votre portrait — et l’aide de cette page vous le montre.',
      },
    ],
  },
  {
    id: 'mon-compte',
    titre: 'Changer mon nom, mon téléphone ou ma photo',
    motsCles: ['compte', 'profil', 'mon nom', 'mon téléphone', 'ma ville', 'ma présentation', 'changer ma photo', 'mes informations'],
    destination: '/mon-compte',
    etapes: [
      {
        ancre: 'mon-compte',
        texte: 'La pastille à vos initiales, en haut à droite, ouvre « Mon compte ».',
      },
    ],
  },
  {
    id: 'mot-de-passe',
    titre: 'Changer mon mot de passe',
    motsCles: ['mot de passe', 'changer de mot de passe', 'mot de passe oublié', 'mot de passe perdu', 'réinitialiser'],
    destination: null,
    etapes: [
      {
        ancre: 'deconnexion',
        texte:
          'Le mot de passe ne se change pas depuis l’application. Déconnectez-vous, puis sur l’écran de connexion cliquez « Mot de passe oublié ? » : un lien vous est envoyé par courriel.',
      },
    ],
  },
  {
    id: 'se-deconnecter',
    titre: 'Me déconnecter',
    motsCles: ['déconnecter', 'déconnexion', 'quitter', 'sortir', 'fermer ma session'],
    destination: null,
    etapes: [
      {
        ancre: 'deconnexion',
        texte: '« Se déconnecter » est en haut à droite, à côté de vos initiales.',
      },
    ],
  },
  {
    id: 'parametres',
    titre: 'Régler les listes et les documents de la loge',
    motsCles: ['paramètres', 'réglages', 'collège', 'exercice', 'mise en page', 'configurer', 'options'],
    roles: ['admin'],
    destination: '/espace/parametres',
    etapes: [
      ROUE_DES_PARAMETRES,
    ],
  },
  {
    id: 'invitations',
    titre: 'Inviter un référent ou un administrateur',
    motsCles: ['invitation', 'invitations', 'inviter', 'nouveau référent', 'accès', 'donner un compte'],
    roles: ['admin'],
    destination: ADMIN,
    etapes: [
      {
        ...MENU_INVITATIONS,
        texte: 'Dans la famille « Admin », « Invitations » permet d’envoyer une invitation et de suivre celles déjà parties.',
      },
      {
        ancre: 'inviter',
        ecran: ADMIN,
        texte:
          'Saisissez l’adresse de la personne, son rôle et sa loge : elle reçoit un lien valable sept jours, qui ne sert qu’une fois, pour créer son compte.',
        court: 'Adresse, rôle et loge : elle reçoit un lien valable sept jours.',
      },
    ],
  },
  {
    id: 'inviter-depuis-l-annuaire',
    titre: 'Inviter un référent déjà dans l’annuaire',
    motsCles: ['enveloppe', 'inviter un référent', 'inviter depuis l’annuaire', 'inviter depuis sa fiche', 'envoyer une invitation à un référent', 'référent sans compte'],
    roles: ['admin'],
    destination: REFERENTS,
    etapes: [
      MENU_REFERENTS,
      {
        ancre: 'inviter-referent',
        ecran: REFERENTS,
        texte:
          'L’enveloppe, sur la carte du référent, ouvre le formulaire d’invitation avec son adresse et sa loge déjà remplies. Vérifiez le rôle, puis envoyez.',
        court: 'L’enveloppe de sa carte ouvre l’invitation, adresse et loge remplies.',
        siAbsent: 'Aucun référent dans cette liste : changez de loge ou effacez la recherche.',
      },
    ],
  },
  {
    id: 'corriger-une-invitation',
    titre: 'Corriger l’adresse, le rôle ou la loge d’une invitation',
    motsCles: ['corriger une invitation', 'modifier une invitation', 'mauvaise adresse', 'erreur d’adresse', 'changer le rôle d’une invitation', 'changer la loge d’une invitation', 'suivre les invitations'],
    roles: ['admin'],
    destination: ADMIN,
    etapes: [
      MENU_INVITATIONS,
      {
        ancre: 'liste-des-invitations',
        ecran: ADMIN,
        texte:
          'Une ligne par invitation. L’adresse, le rôle et la loge s’y corrigent sur place, et s’enregistrent aussitôt. Une invitation en attente repart alors avec un nouveau lien ; une invitation acceptée corrige le compte lui-même.',
        court: 'Adresse, rôle et loge se corrigent sur la ligne, enregistrés aussitôt.',
        siAbsent: 'Aucune invitation n’est encore partie.',
      },
    ],
  },
  {
    id: 'renvoyer-une-invitation',
    titre: 'Renvoyer le lien d’une invitation',
    motsCles: ['renvoyer', 'renvoyer le lien', 'renvoyer l’invitation', 'lien expiré', 'lien périmé', 'n’a pas reçu', 'pas reçu le courriel', 'relancer'],
    roles: ['admin'],
    destination: ADMIN,
    etapes: [
      MENU_INVITATIONS,
      {
        ancre: 'renvoyer-invitation',
        ecran: ADMIN,
        texte:
          'La flèche en rond, sur la ligne d’une invitation pas encore acceptée, renvoie un lien neuf à la même adresse, valable sept jours ; l’ancien ne vaut plus. Pas de fenêtre de confirmation : la réponse s’écrit sous l’adresse.',
        court: 'La flèche en rond de la ligne renvoie un lien neuf, valable sept jours.',
        siAbsent: 'Aucune invitation en attente : une invitation acceptée n’a plus de lien à renvoyer.',
      },
    ],
  },
  {
    id: 'supprimer-une-invitation',
    titre: 'Supprimer une invitation',
    motsCles: ['supprimer une invitation', 'annuler une invitation', 'retirer une invitation', 'invitation en trop', 'corbeille'],
    roles: ['admin'],
    destination: ADMIN,
    etapes: [
      MENU_INVITATIONS,
      {
        ancre: 'supprimer-invitation',
        ecran: ADMIN,
        texte:
          'La corbeille, sur la ligne de l’invitation, ouvre une fenêtre de confirmation. La ligne quitte le tableau, et cela ne se défait pas : un lien en attente ne mène plus à rien. Une invitation acceptée, elle, laisse le compte intact.',
        court: 'La corbeille ouvre une confirmation. Ne se défait pas ; un compte ouvert reste.',
        siAbsent: 'Aucune invitation dans le tableau.',
      },
    ],
  },
  {
    id: 'comptes',
    titre: 'Changer le rôle ou la loge d’un compte',
    motsCles: ['comptes', 'compte d’un référent', 'rôle', 'changer de rôle', 'rendre administrateur', 'nommer administrateur', 'changer de loge', 'droits', 'accès d’un référent'],
    roles: ['admin'],
    destination: COMPTES,
    etapes: [
      MENU_COMPTES,
      {
        ancre: 'liste-des-comptes',
        ecran: COMPTES,
        texte:
          'Chaque compte ouvert, avec son rôle et sa loge : changer un menu l’enregistre aussitôt. Votre propre rôle ne se change pas ici. Les comptes des candidats n’y figurent pas.',
        court: 'Rôle et loge de chaque compte : un menu changé s’enregistre aussitôt.',
        siAbsent: 'Aucun compte ne correspond à la recherche : effacez-la.',
      },
    ],
  },
  {
    id: 'effacer-un-compte',
    titre: 'Effacer le compte d’une personne',
    motsCles: ['effacer un compte', 'supprimer un compte', 'fermer un compte', 'retirer l’accès', 'couper l’accès', 'ne doit plus se connecter', 'corbeille'],
    roles: ['admin'],
    destination: COMPTES,
    etapes: [
      MENU_COMPTES,
      {
        ancre: 'effacer-compte',
        ecran: COMPTES,
        texte:
          'La corbeille, sur la ligne du compte, ouvre une fenêtre de confirmation. La personne ne pourra plus se connecter, et cela ne se défait pas : pour revenir, il lui faudra une nouvelle invitation. Sa fiche de référent reste dans l’annuaire. C’est refusé tant qu’elle accompagne des candidats.',
        court: 'La corbeille ouvre une confirmation. Ne se défait pas ; la fiche de référent reste.',
        siAbsent:
          'Aucune corbeille dans cette liste : votre propre compte n’en a pas, on ne s’efface pas soi-même. Effacez la recherche.',
      },
    ],
  },
  // Livré le 10 décembre 2026 (#237) : les intitulés du tableau trient.
  {
    id: 'trier-les-comptes',
    titre: 'Trier les comptes par nom, rôle ou loge',
    motsCles: ['trier les comptes', 'tri des comptes', 'classer les comptes', 'comptes par loge', 'comptes par rôle', 'ordre par défaut'],
    roles: ['admin'],
    destination: COMPTES,
    etapes: [
      MENU_COMPTES,
      {
        ancre: 'liste-des-comptes',
        ecran: COMPTES,
        texte:
          'Les intitulés « Nom », « Rôle » et « Loge » trient le tableau : un clic range, un second renverse le sens, la flèche le dit. Chercher un nom ne défait pas le tri. « Ordre par défaut », à côté de la recherche, rend le rangement par nom, de A à Z.',
        court: 'Touchez « Nom », « Rôle » ou « Loge » pour trier ; « Ordre par défaut » annule.',
        siAbsent: 'Aucun compte ne correspond à la recherche : effacez-la.',
      },
    ],
  },
  {
    id: 'parrains',
    titre: 'Voir les parrains et les candidats qu’ils ont présentés',
    motsCles: ['parrains', 'parrain', 'marraine', 'chercher un parrain', 'retrouver un parrain', 'parrainage', 'qui a présenté', 'candidats présentés', 'ouvertures', 'page du parrain', 'a-t-il ouvert le lien'],
    destination: PARRAINS,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'tableau-des-parrains',
        ecran: PARRAINS,
        texte:
          'Une ligne par parrain, le plus récemment modifié en tête : son adresse, sa loge, la date de sa première invitation, combien de fois il a ouvert sa page. À droite, chacun des candidats qu’il a présentés, avec les dates du dossier, son référent et où il en est. Le nom du candidat ouvre sa fiche. Seul l’exercice en cours y figure, celui de Paramètres › Exercice ; un référent n’y voit que sa loge.',
        court: 'Un parrain par ligne, l’exercice en cours ; à droite, ses candidats. Le nom ouvre la fiche.',
        siAbsent:
          'Aucun parrain pour cet exercice : le premier apparaîtra à la première invitation envoyée depuis « Nouveau candidat ».',
      },
      {
        ancre: 'recherche-des-parrains',
        ecran: PARRAINS,
        texte:
          'Pour retrouver quelqu’un, tapez dans le champ au-dessus du tableau : nom, adresse ou téléphone du parrain, sa loge, ou le nom ou le numéro d’un candidat qu’il a présenté. Le tableau se resserre à chaque lettre.',
        court: 'Tapez un nom, une adresse ou un numéro : le tableau se resserre.',
        siAbsent: 'Aucun parrain pour l’instant : il n’y a rien à chercher.',
      },
    ],
  },
  // Livrés le 9 et le 10 décembre 2026 (#230, #231, #234, #238) : le tri par
  // les intitulés, les pastilles d'état, « À relancer », les menus
  // « Référent » et « Loge », la corbeille de l'administration.
  {
    id: 'trier-les-parrains',
    titre: 'Trier le tableau des parrains',
    motsCles: ['trier les parrains', 'tri des parrains', 'classer les parrains', 'ordre des parrains', 'trier par ouvertures', 'trier par loge', 'ordre par défaut'],
    destination: PARRAINS,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'tableau-des-parrains',
        ecran: PARRAINS,
        texte:
          'Les intitulés de la partie du parrain trient le tableau : Parrain, Loge du parrain, Invité le, Modifié le, Ouvertures de sa page, Compte HERACLES, Candidat — et Connexions pour l’administration. Un clic range, un second renverse le sens : la flèche le dit. « Ordre par défaut », à côté de la recherche, rend le plus récemment modifié en tête.',
        court: 'Touchez un intitulé pour trier, une seconde fois pour renverser. « Ordre par défaut » annule.',
        siAbsent: 'Le tableau est vide : effacez la recherche, ou revenez à la pastille « Tous ».',
      },
    ],
  },
  {
    id: 'filtrer-les-parrains',
    titre: 'Filtrer les parrains par état, par référent ou par loge',
    motsCles: ['filtrer les parrains', 'état du parrain', 'attend le parrain', 'attend le candidat', 'fiche complète', 'lien expiré', 'remplacé', 'repris de bubble', 'mes parrains', 'parrains d’un référent', 'parrains d’une loge'],
    destination: PARRAINS,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'filtres-des-parrains',
        ecran: PARRAINS,
        texte:
          'Sous la recherche, une pastille par état : Attend le parrain, Attend le candidat, Fiche complète, Repris de Bubble, Lien expiré, Remplacé. Une seule à la fois, « Tous » par défaut ; chaque chiffre compte les lignes de cet état. Sous chaque parrain ne restent que ses lignes de l’état choisi.',
        court: 'Touchez un état pour ne garder que ses lignes ; « Tous » les remontre.',
        siAbsent: 'Aucun parrain pour cet exercice : il n’y a rien à filtrer.',
      },
      {
        ancre: 'referent-des-parrains',
        ecran: PARRAINS,
        texte:
          'À côté de la recherche, le menu des référents : « Moi », ou l’un des référents du tableau. Il garde les lignes que ce référent a envoyées et celles dont il suit le candidat ; les chiffres des pastilles le suivent. Quand le tableau couvre plusieurs loges, l’administration a aussi un menu des loges, pour les dossiers d’une seule.',
        court: 'Le menu des référents : « Moi » ou un collègue. L’administration a aussi un menu des loges.',
        siAbsent: 'Aucun parrain pour cet exercice : il n’y a rien à filtrer.',
      },
    ],
  },
  {
    id: 'parrains-a-relancer',
    titre: 'Voir les parrains et les candidats à relancer',
    motsCles: ['relancer', 'à relancer', 'relance', 'qui relancer', 'sans réponse', 'pas de réponse', 'attend depuis', 'depuis combien de jours', 'lien expiré'],
    destination: PARRAINS,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'parrains-a-relancer',
        ecran: PARRAINS,
        texte:
          'La dernière pastille, « À relancer », garde les lignes qui attendent depuis plus de sept jours — le parrain depuis son invitation ou sa dernière relance, le candidat depuis sa présentation — et les liens expirés sans nouvelle invitation. Sous l’état d’une ligne en attente, « depuis N jours ». L’adresse et le téléphone du parrain sont sous son nom.',
        court: '« À relancer » : en attente depuis plus de sept jours, ou lien expiré sans suite.',
        siAbsent: 'Aucun parrain pour cet exercice : personne à relancer.',
      },
    ],
  },
  {
    id: 'effacer-un-parrain',
    titre: 'Effacer un parrain',
    motsCles: ['effacer un parrain', 'supprimer un parrain', 'retirer un parrain', 'parrain en trop', 'oublier un parrain', 'droit à l’effacement', 'corbeille'],
    roles: ['admin'],
    destination: PARRAINS,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'effacer-parrain',
        ecran: PARRAINS,
        texte:
          'La corbeille, juste devant le nom du parrain, ouvre une fenêtre de confirmation, qui se déplace par sa barre de titre. Son nom, son adresse, son téléphone et sa loge quittent HERACLES, dans toutes les loges, et ses invitations restées sans candidat cessent de valoir. Les candidats qu’il a présentés restent. Cela ne se défait pas, et une reprise de Bubble ne le ramène pas. S’il a un compte HERACLES, celui-ci s’efface à part, dans « Comptes ».',
        court: 'La corbeille, devant le nom, ouvre une confirmation. Ne se défait pas ; ses candidats restent.',
        siAbsent: 'Aucune corbeille : le tableau est vide. Effacez la recherche, ou revenez à la pastille « Tous ».',
      },
    ],
  },
  {
    id: 'connexions',
    titre: 'Voir les connexions des référents',
    motsCles: ['connexions', 'journal des connexions', 'historique des connexions', 'quand s’est-il connecté', 'dernière connexion', 'durée de connexion', 'durée cumulée', 'temps passé', 'activité des référents'],
    roles: ['admin'],
    destination: CONNEXIONS,
    etapes: [
      {
        ancre: `menu:${CONNEXIONS}`,
        texte: 'Dans la colonne de gauche, famille « Admin », cliquez sur « Connexions ».',
        court: 'Sous « Plus », famille « Admin », touchez « Connexions ».',
      },
      {
        ancre: 'duree-cumulee-des-connexions',
        ecran: CONNEXIONS,
        texte:
          'En haut, une ligne par référent : le temps passé sur l’application, toutes ses connexions additionnées, la plus longue durée en tête. Ce tableau reste complet quel que soit le référent choisi plus bas.',
        court: 'Le temps total de chaque référent, le plus long en tête.',
        siAbsent: 'Aucune connexion n’est encore enregistrée.',
      },
      {
        ancre: 'filtre-connexions',
        ecran: CONNEXIONS,
        texte: 'Choisissez un référent pour ne voir que ses connexions ; « Tous les référents » les remontre toutes.',
        siAbsent: 'Aucune connexion n’est encore enregistrée.',
      },
      {
        ancre: 'journal-des-connexions',
        ecran: CONNEXIONS,
        texte:
          'Une ligne par connexion, la plus récente en tête : la date, l’heure et la durée, « en cours » pour qui est là. L’historique est gardé douze mois.',
        court: 'Date, heure et durée de chaque connexion, la plus récente en tête.',
        siAbsent: 'Aucune connexion enregistrée pour ce choix.',
      },
    ],
  },
  versUneRubrique(
    'parametres-college',
    'Modifier les titres du collège',
    ['collège', 'titre', 'titres', 'fonction', 'vénérable', 'secrétaire', 'officier'],
    'college',
    '« Collège » liste les titres proposés sur les fiches des référents : on en ajoute, on en retire, on les ordonne.',
  ),
  versUneRubrique(
    'parametres-exercice',
    'Régler les dates de l’exercice',
    ['exercice', 'année', 'période', 'dates', 'début', 'fin', 'saison'],
    'exercice',
    '« Exercice » fixe la période de l’année en cours : le registre des réunions et l’accueil s’y tiennent.',
  ),
  versUneRubrique(
    'parametres-mise-en-page',
    'Régler la mise en page des documents',
    ['mise en page', 'logo', 'emblème', 'en-tête', 'modèle', 'gabarit', 'affiche', 'compte rendu'],
    'mise-en-page',
    '« Mise en page » règle le compte rendu, l’affiche, l’affichette et le CV anonyme : textes, images, couleurs, avec l’aperçu. Chaque changement s’enregistre aussitôt.',
  ),
  versUneRubrique(
    'parametres-archives',
    'Consulter les archives de la loge',
    ['archives', 'archive', 'anciens documents', 'exercices passés', 'historique'],
    'archives',
    '« Archives » garde les comptes rendus, affiches et affichettes des exercices précédents — ceux de l’exercice en cours sont dans « Documents ». Son menu « Période » n’en montre qu’un exercice. Ses boutons « Candidat Clôturé » et « Candidat Archivé » listent les candidats refermés.',
  ),
  // Livré le 9 décembre 2026 (#225, #227) : le menu « Période », que la
  // corbeille garde.
  {
    id: 'archives-d-un-exercice',
    titre: 'Ne voir les archives que d’un exercice',
    motsCles: ['période', 'archives d’un exercice', 'exercice passé', 'exercice précédent', 'année précédente', 'an dernier', 'filtrer les archives'],
    roles: ['admin'],
    destination: `${PARAMETRES}/archives`,
    etapes: [
      ROUE_DES_PARAMETRES,
      {
        ancre: `rubrique:${PARAMETRES}/archives`,
        ecran: PARAMETRES,
        texte: '« Archives » garde les comptes rendus, affiches et affichettes des exercices précédents.',
      },
      {
        ancre: 'periode-des-archives',
        ecran: `${PARAMETRES}/archives`,
        texte:
          'Le menu « Période » ne propose que les exercices qui ont des PDF : en choisir un ne laisse que ses comptes rendus, affiches et affichettes, aussitôt, sans bouton. « Tous les exercices » les remontre tous. Après un effacement à la corbeille, vous restez sur l’exercice choisi.',
        court: '« Période » : choisissez un exercice, la liste se resserre aussitôt.',
        siAbsent: 'Aucun PDF archivé pour l’instant : le menu « Période » paraît avec le premier.',
      },
    ],
  },
  versUneRubrique(
    'loges-de-guyenne-et-gascogne',
    'Gérer les loges de Guyenne et Gascogne',
    [
      'guyenne',
      'gascogne',
      'guyenne et gascogne',
      'loges du réseau',
      'secrétaire d’une loge',
      'secrétaires',
      'courriel aux secrétaires',
      'lien du secrétaire',
      'secteurs d’une loge',
    ],
    'loges-du-reseau',
    'Dans le menu des paramètres, « Loges de Guyenne et Gascogne » : les 73 loges, leur Secrétaire, et le lien qui lui permet de cocher les secteurs d’activité de sa loge. Chaque changement s’enregistre aussitôt.',
  ),
  versUneRubrique(
    'parametres-fond-d-ecran',
    'Passer en fond clair ou sombre',
    ['fond d’écran', 'fond', 'thème', 'sombre', 'clair', 'mode sombre', 'mode nuit', 'noir', 'blanc'],
    'fond-d-ecran',
    '« Fond d’écran » : clair, sombre, ou comme l’appareil. Le choix vaut pour ce navigateur et s’applique aussitôt.',
  ),
];

/** Les parcours qu'un rôle peut suivre — on ne guide pas vers une porte fermée. */
export function parcoursDuRole(role: Role): Parcours[] {
  if (role === 'chercheur') return [];
  return PARCOURS.filter((p) => !p.roles || p.roles.includes(role));
}

/** L'étape sur laquelle « Emmène-moi » reprend, une fois l'écran ouvert. */
export function etapeDArrivee(parcours: Parcours): number {
  const derniere = parcours.etapes.length - 1;
  const voulue = parcours.arrivee ?? derniere;
  return Math.min(Math.max(voulue, 0), derniere);
}

/**
 * En deçà de cette largeur, en pixels, l'écran est tenu pour un téléphone.
 *
 * 736, soit les 46 rem sous lesquels la feuille de style replie la colonne en
 * menu et montre la liste OU la fiche : les versions courtes parlent de ce
 * menu et de ce plein écran, elles doivent se dire exactement là où ils
 * existent. À 600, une bulle parlait encore de « colonne de gauche » sur un
 * écran de 700 px qui n'en avait plus.
 */
export const LARGEUR_DE_TELEPHONE = 736;

/** Ce que dit le personnage sur un écran de cette largeur. */
export function texteDeLEtape(etape: Etape, largeur: number): string {
  return largeur < LARGEUR_DE_TELEPHONE && etape.court ? etape.court : etape.texte;
}

/** Le chemin d'une adresse, sans ses paramètres. */
export function cheminDe(adresse: string): string {
  return adresse.split(/[?#]/)[0];
}

/**
 * Vrai si l'on est sur l'écran `voulu`.
 *
 * Presque partout, un écran est un chemin : on compare les chemins, sans les
 * paramètres. La commission Accompagnants, elle, tient tous ses onglets à la
 * même adresse (`?onglet=parrains`) : son écran ne se reconnaît qu'à
 * l'adresse entière, que la page donne à l'aide (`adresse`). Sans elle, on
 * s'en tient au chemin, comme avant.
 */
export function surLEcran(voulu: string, chemin: string, adresse?: string): boolean {
  if (adresse && voulu.includes('?')) return adresse === voulu;
  return chemin === cheminDe(voulu);
}
