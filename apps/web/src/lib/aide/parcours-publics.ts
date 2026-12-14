import type { Etape, Parcours } from './parcours';

/**
 * L'aide des formulaires publics : la fiche que remplit le candidat
 * (`/candidature/<jeton>`) et la présentation que fait le parrain
 * (`/parrainage/<jeton>`).
 *
 * Ces deux écrans sont ouverts sans compte, souvent sur un téléphone, par des
 * personnes qui les voient pour la première et la dernière fois. L'aide y est
 * donc plus simple qu'en espace de travail : chaque parcours tient en une
 * étape, sur la page même, et dit ce qu'on attend dans la partie désignée.
 *
 * Ce que l'aide ne fait **pas** ici : elle n'interroge pas Claude. La route
 * du renfort exige une session, et ces pages n'en ont pas — une question
 * tapée par un candidat ne quitte jamais son navigateur.
 *
 * Les textes ne répètent aucune donnée : ils parlent du formulaire, pas de la
 * personne qui le remplit.
 */

export const CATALOGUES = ['candidature', 'parrainage'] as const;

/**
 * Le catalogue de « Mon compte » : une page connectée, mais hors de la
 * coquille des espaces — l'aide n'y trouverait aucune de ses ancres. Elle y a
 * donc les siennes, sur le même modèle : une étape, sur la page.
 *
 * Celui de la page du candidat (`/espace/chercheur`, migration 0105) suit le
 * même modèle, pour les mêmes raisons : la page a sa propre barre, sans la
 * colonne des référents, et tout s'y fait sur un seul écran. Pas de Claude
 * non plus : une question tapée par un candidat ne quitte pas son navigateur.
 *
 * Celui de la commission Accompagnants (`/commission/accompagnants`) est le
 * premier de ces catalogues à marcher d'un écran à l'autre : la commission a
 * son propre menu, et ses onglets tiennent tous à la même adresse
 * (`?onglet=`). Il n'est monté que pour ceux qui ont l'onglet « Parrains » —
 * qui dirige la commission, et les pilotes : les mêmes qui ont l'onglet
 * « Guider un frère ». Pas de Claude non plus.
 */
export type Catalogue = (typeof CATALOGUES)[number] | 'compte' | 'candidat' | 'accompagnants';

/** Un parcours d'une seule étape, sans écran où aller : tout est sur la page. */
function surLaPage(
  id: string,
  titre: string,
  motsCles: readonly string[],
  ancre: string,
  texte: string,
  siAbsent?: string,
): Parcours {
  return {
    id,
    titre,
    motsCles,
    destination: null,
    etapes: [{ ancre, texte, court: COURTS[id], siAbsent }],
  };
}

/**
 * Les mêmes réponses en une phrase, pour un téléphone — la plupart des
 * candidats ouvrent leur lien depuis le leur. Elles gardent ce qui compte :
 * ce qui est obligatoire, ce qui est facultatif, et où vont les données.
 * Un test vérifie que chaque parcours public a la sienne, et qu'elle tient en
 * cent caractères.
 */
const COURTS: Record<string, string> = {
  'candidature-cv': 'Choisissez votre CV : PDF, Word ou photo, 10 Mo au plus.',
  'candidature-lecture':
    'Facultatif : ce bouton fait lire votre CV par un service extérieur pour remplir le formulaire.',
  'candidature-vous': 'Obligatoires : prénom, nom, e-mail et téléphone. Le reste est facultatif.',
  'candidature-recherche': 'Emploi, alternance ou stage ; le métier visé ; votre mobilité.',
  'candidature-permis': 'Pour chaque ligne, choisissez Oui ou Non.',
  'candidature-parcours': 'Formation, expériences, compétences : quelques lignes par case.',
  'candidature-lettre': 'Une lettre de motivation, si vous en avez une. Facultatif.',
  'candidature-donnees':
    'Lu par la commission seule, jamais publié, supprimable. Cochez pour donner votre accord.',
  'candidature-envoyer': 'Ce bouton envoie votre fiche. Un champ à corriger s’affiche en rouge.',
  'parrainage-vous': 'Vos coordonnées de parrain. Seul votre nom est obligatoire.',
  'parrainage-candidat': 'Son nom, son prénom, son e-mail, sa recherche. Il recevra son propre lien.',
  'parrainage-commission': 'Comment l’approcher, et l’urgence : 0, rien ne presse ; 5, très urgent.',
  'parrainage-donnees': 'Lu par la commission de la loge seule, jamais publié.',
  'parrainage-envoyer': 'Ce bouton envoie votre présentation. Le candidat reçoit ensuite son lien.',
  'compte-profil': 'Corrigez vos informations ici, puis enregistrez.',
  'compte-photo': 'Glissez une image sur le portrait, ou touchez-le deux fois. Elle remplace l’ancienne.',
  'compte-retirer-photo': '« Retirer » efface la photo après confirmation. Rien ne défait ce geste.',
  'compte-fond': 'Clair, sombre, ou comme l’appareil : appliqué au toucher, sur cet appareil seulement.',
  'candidat-offres': 'Les offres de vos secteurs. Touchez-en une pour la lire en entier.',
  'candidat-departements': 'Touchez un département pour l’ajouter ou le retirer. Votre choix est gardé.',
  'candidat-secteurs': 'Vos secteurs décident de vos offres. Votre référent confirme ceux que vous ajoutez.',
  'candidat-jauge': 'La jauge dit ce qui manque : touchez un mot pour aller au champ.',
  'candidat-fiche': 'Un champ corrigé s’enregistre dès que vous le quittez. L’e-mail se change par le référent.',
  'candidat-photo': 'JPEG, PNG ou WebP, 2 Mo au plus. « Retirer ma photo » l’efface aussitôt.',
  'candidat-messages': 'Lu par votre référent et votre parrain seuls. Corrigeable 24 heures, puis gardé.',
  'candidat-documents': 'Glissez ou choisissez le fichier : 10 Mo au plus, cinq CV et cinq lettres.',
  'candidat-supprimer-document': '« Supprimer » demande confirmation, puis efface pour de bon.',
  'candidat-referent': 'Votre référent est nommé ici. Pour lui écrire : « Où j’en suis ».',
  'candidat-donnees': 'Lu par la commission seule, jamais publié. Seul votre CV anonyme, sans nom, circule.',
  'candidat-deconnexion': 'Pour revenir : « Recevoir un lien de connexion », par courriel. Pas de mot de passe.',
};

const CANDIDATURE: readonly Parcours[] = [
  surLaPage(
    'candidature-cv',
    'Joindre mon CV',
    ['cv', 'joindre', 'ajouter', 'envoyer mon cv', 'fichier', 'pdf', 'word', 'photo du cv', 'format'],
    'candidature-cv',
    'Choisissez ici votre CV : un PDF, un fichier Word, ou même une photo de votre CV papier, 10 Mo au plus.',
  ),
  surLaPage(
    'candidature-lecture',
    'Remplir le formulaire à partir de mon CV',
    ['remplir', 'automatique', 'pré-remplir', 'à ma place', 'gagner du temps', 'claude', 'intelligence artificielle', 'lire mon cv'],
    'candidature-lecture',
    'Une fois votre CV choisi, ce bouton remplit le formulaire à votre place. Votre CV est alors lu par un service extérieur, comme c’est écrit juste en dessous. Vous relisez ensuite. Rien ne vous y oblige : vous pouvez tout remplir vous-même.',
    'Ce bouton n’est pas proposé pour le moment : remplissez le formulaire vous-même, votre CV sera bien joint à votre fiche.',
  ),
  surLaPage(
    'candidature-vous',
    'Remplir mes coordonnées',
    ['coordonnées', 'nom', 'prénom', 'civilité', 'madame', 'monsieur', 'téléphone', 'adresse', 'e-mail', 'email', 'âge', 'situation familiale', 'ville', 'obligatoire', 'astérisque'],
    'candidature-vous',
    'Vos coordonnées, et votre civilité si vous le souhaitez. Seuls les champs marqués d’un astérisque sont obligatoires : prénom, nom, e-mail et téléphone.',
  ),
  surLaPage(
    'candidature-recherche',
    'Décrire ce que je cherche',
    ['recherche', 'emploi', 'alternance', 'stage', 'métier', 'poste', 'mobilité', 'type de recherche', 'dates du stage', 'ce que je cherche'],
    'candidature-recherche',
    'Dites ce que vous cherchez : emploi, alternance ou stage, le métier visé, et jusqu’où vous pouvez vous déplacer. Plus c’est précis, mieux la commission peut vous aider.',
  ),
  surLaPage(
    'candidature-permis',
    'Dire si j’ai le permis et un véhicule',
    ['permis', 'voiture', 'véhicule', 'moto', 'conduire', 'transport'],
    'candidature-permis',
    'Pour chaque ligne — permis voiture, moto, poids lourd, véhicule — choisissez Oui ou Non dans le menu.',
  ),
  surLaPage(
    'candidature-parcours',
    'Décrire ma formation et mon expérience',
    ['parcours', 'formation', 'diplôme', 'études', 'expérience', 'compétences', 'informatique', 'savoir-être', 'centres d’intérêt', 'ancien emploi'],
    'candidature-parcours',
    'Votre formation, vos expériences, vos compétences, et ce qui vous décrit : savoir-être, centres d’intérêt. Quelques lignes par case suffisent ; votre CV complète le reste.',
  ),
  surLaPage(
    'candidature-lettre',
    'Joindre une lettre de motivation',
    ['lettre', 'lettre de motivation', 'motivation', 'autre document', 'documents'],
    'candidature-documents',
    'Vous pouvez joindre ici une lettre de motivation. Elle n’est pas obligatoire.',
  ),
  surLaPage(
    'candidature-donnees',
    'Savoir qui verra mes informations',
    ['qui verra', 'confidentiel', 'confidentialité', 'données', 'vie privée', 'supprimer', 'suppression', 'accord', 'consentement', 'case à cocher', 'rgpd'],
    'candidature-consentement',
    'Vos informations ne sont lues que par les membres de la commission, ne sont jamais publiées, et vous pouvez demander leur suppression. Cochez cette case pour donner votre accord : sans elle, la fiche ne part pas.',
  ),
  surLaPage(
    'candidature-envoyer',
    'Envoyer ma fiche',
    ['envoyer', 'valider', 'terminer', 'finir', 'soumettre', 'enregistrer', 'ça ne part pas', 'erreur'],
    'candidature-envoyer',
    'Quand tout est rempli et la case d’accord cochée, ce bouton envoie votre fiche. Si un champ pose problème, il est signalé en rouge.',
  ),
];

const PARRAINAGE: readonly Parcours[] = [
  surLaPage(
    'parrainage-vous',
    'Remplir mes coordonnées de parrain',
    ['mes coordonnées', 'mon nom', 'mon téléphone', 'ma loge', 'parrain', 'qui je suis', 'obligatoire', 'astérisque'],
    'parrainage-vous',
    'Vos coordonnées de parrain, pour que la commission puisse vous joindre. Seul votre nom est obligatoire.',
  ),
  surLaPage(
    'parrainage-candidat',
    'Présenter le candidat',
    ['candidat', 'son nom', 'son e-mail', 'son email', 'lien', 'lien de parenté', 'type de recherche', 'emploi', 'alternance', 'stage', 'la personne'],
    'parrainage-candidat',
    'Le candidat que vous présentez : son nom, son prénom, son e-mail et ce qu’il cherche. Il recevra ensuite, à cette adresse, son propre lien pour compléter sa fiche.',
  ),
  surLaPage(
    'parrainage-commission',
    'Répondre aux questions pour la commission',
    ['commission', 'appartenance', 'se dévoiler', 'dévoiler', 'urgence', 'degré d’urgence', 'urgent', 'questions', 'pourquoi'],
    'parrainage-commission',
    'Trois questions aident la commission à savoir comment approcher le candidat, et à quel point sa recherche presse : 0, rien ne presse ; 5, c’est très urgent. Dites en quelques mots pourquoi.',
  ),
  surLaPage(
    'parrainage-donnees',
    'Savoir qui verra ces informations',
    ['qui verra', 'confidentiel', 'confidentialité', 'données', 'vie privée', 'publié', 'rgpd'],
    'parrainage-confidentialite',
    'Ces informations ne sont lues que par les membres de la commission de la loge, et ne sont jamais publiées.',
  ),
  surLaPage(
    'parrainage-envoyer',
    'Envoyer la présentation',
    ['envoyer', 'valider', 'terminer', 'finir', 'présenter', 'soumettre', 'ça ne part pas', 'erreur', 'et après'],
    'parrainage-envoyer',
    'Ce bouton envoie votre présentation à la commission. Le candidat reçoit alors son lien pour compléter sa fiche.',
  ),
];

const COMPTE: readonly Parcours[] = [
  surLaPage(
    'compte-profil',
    'Changer mon nom, mon téléphone ou ma présentation',
    ['nom', 'prénom', 'téléphone', 'ville', 'code postal', 'présentation', 'coordonnées', 'mes informations', 'modifier mon profil'],
    'compte-profil',
    'Corrigez ici votre prénom, votre nom, votre téléphone, votre ville ou votre présentation, puis enregistrez.',
  ),
  surLaPage(
    'compte-photo',
    'Mettre ou changer ma photo',
    ['photo', 'portrait', 'visage', 'image', 'changer ma photo', 'ajouter une photo', 'déposer'],
    'portrait',
    'Glissez une image sur votre portrait, ou double-cliquez dedans pour la choisir. Une nouvelle photo remplace l’ancienne : inutile de retirer d’abord.',
    'Votre compte n’est rattaché à aucune fiche de référent : il n’y a pas de portrait où déposer une photo.',
  ),
  surLaPage(
    'compte-retirer-photo',
    'Retirer ma photo',
    ['retirer ma photo', 'supprimer ma photo', 'enlever ma photo', 'effacer ma photo', 'plus de photo', 'sans photo'],
    'retirer-photo',
    '« Retirer », sous votre portrait, ouvre une fenêtre de confirmation. Le fichier est alors effacé et votre fiche n’a plus de visage : rien ne défait ce geste. Pour changer de photo sans la perdre, déposez-en simplement une autre.',
    'Pas de bouton « Retirer » : votre fiche n’a pas de photo en ce moment.',
  ),
  surLaPage(
    'compte-fond',
    'Passer en fond clair ou sombre',
    ['fond d’écran', 'fond', 'thème', 'sombre', 'clair', 'mode sombre', 'mode nuit', 'mode clair', 'noir', 'blanc', 'couleur de l’écran'],
    'fond-d-ecran',
    'Choisissez ici le fond de l’application : clair, sombre, ou « Automatique », qui suit le réglage de votre appareil. Le changement se voit aussitôt, sans rien enregistrer. Il ne vaut que pour ce navigateur : sur un autre appareil, refaites le choix.',
  ),
];

/**
 * La page du candidat. Les textes parlent de la page, jamais de la personne :
 * ni son nom, ni celui de son référent — le personnage désigne la ligne qui le
 * porte. Chaque réponse qui touche à ses données dit qui les lit.
 */
const CANDIDAT: readonly Parcours[] = [
  surLaPage(
    'candidat-offres',
    'Voir les offres pour moi',
    ['offre', 'offres', 'offres pour moi', 'emploi', 'annonce', 'annonces', 'nouvelle offre', 'nouvelles offres', 'france travail', 'chercher une offre', 'lire une offre', 'postuler'],
    'candidat-offres',
    '« Offres pour moi » : les offres en cours dans vos secteurs d’activité — celles de France Travail, mises à jour toutes les trois heures, et celles que les référents saisissent, marquées Emploi, Stage ou Alternance. « Nouvelle » marque celles parues depuis votre dernière visite. Touchez une offre pour la lire en entier, ou cherchez un mot dans le champ de recherche.',
  ),
  surLaPage(
    'candidat-departements',
    'Choisir les départements de mes offres',
    ['département', 'départements', 'changer de département', 'autre département', 'près de chez moi', 'plus loin', 'lieu des offres', 'région'],
    'candidat-departements',
    'Touchez un département pour l’ajouter ou le retirer : la liste des offres suit, et votre choix est gardé pour la prochaine fois. Aucun département choisi : vous les voyez tous.',
    'La liste des offres n’a pas pu être lue. Réessayez dans un instant.',
  ),
  surLaPage(
    'candidat-secteurs',
    'Choisir mes secteurs d’activité',
    ['secteur', 'secteurs', 'secteur d’activité', 'secteurs d’activité', 'domaine', 'modifier mes secteurs', 'aucune offre', 'pas d’offres', 'pas assez d’offres'],
    'candidat-secteurs',
    'Vos secteurs d’activité décident des offres que vous voyez. Un secteur ajouté sert tout de suite à vos offres ; votre référent le confirme ensuite.',
    'Dépliez « Ma recherche », dans « Ma fiche ».',
  ),
  surLaPage(
    'candidat-jauge',
    'Compléter ma fiche : ce qui manque',
    ['jauge', 'pourcentage', 'remplie', 'à compléter', 'compléter ma fiche', 'ce qui manque à ma fiche', 'ma fiche est incomplète', 'fiche incomplète'],
    'candidat-jauge',
    'Cette jauge dit combien votre fiche est remplie. Sous « À compléter », chaque mot vous mène au champ qui manque.',
  ),
  surLaPage(
    'candidat-fiche',
    'Corriger ma fiche',
    ['ma fiche', 'modifier', 'corriger', 'changer', 'mettre à jour', 'téléphone', 'adresse', 'adresse e-mail', 'mes informations', 'enregistrer', 'sauvegarder', 'valider', 'civilité', 'madame', 'monsieur', 'métier', 'métier visé', 'changer de métier'],
    'candidat-fiche',
    'Dans « Ma fiche », dépliez une partie et corrigez un champ — votre civilité, votre métier visé, vos coordonnées : il est enregistré dès que vous le quittez, sans bouton. Votre référent et votre parrain voient votre fiche à jour, métier compris. Votre adresse e-mail sert à vous connecter : pour en changer, demandez à votre référent.',
  ),
  surLaPage(
    'candidat-photo',
    'Mettre, changer ou retirer ma photo',
    ['photo', 'ma photo', 'portrait', 'image', 'changer de photo', 'changer ma photo', 'retirer ma photo', 'supprimer ma photo'],
    'candidat-photo',
    '« Choisir une photo », ou « Changer de photo » : JPEG, PNG ou WebP, 2 Mo au plus. Votre référent et votre parrain la voient sur votre fiche. « Retirer ma photo » l’efface tout de suite, sans fenêtre de confirmation.',
  ),
  surLaPage(
    'candidat-messages',
    'Dire à mon référent où j’en suis',
    ['message', 'messages', 'écrire', 'écrire à mon référent', 'écrire à mon parrain', 'donner des nouvelles', 'entretien', 'prévenir', 'contacter', 'corriger un message', 'modifier un message'],
    'candidat-messages',
    '« Où j’en suis » : écrivez où en est votre recherche — une candidature, un entretien, une réponse —, puis « Envoyer ». Votre référent et votre parrain le lisent, eux seuls ; votre référent est prévenu par courriel, sans le texte. Un message se corrige pendant 24 heures, puis il est gardé tel quel.',
  ),
  surLaPage(
    'candidat-documents',
    'Ajouter un CV ou une lettre de motivation',
    ['cv', 'mon cv', 'lettre', 'lettre de motivation', 'document', 'documents', 'déposer', 'ajouter', 'joindre', 'fichier', 'principal', 'document principal', 'renommer'],
    'candidat-documents',
    'Choisissez votre fichier, ou glissez-le sur « Ajouter un CV » ou « Ajouter une lettre » : PDF, Word, OpenDocument, RTF ou image, 10 Mo au plus, cinq de chaque. Le principal est celui que votre référent ouvre en premier ; il voit aussi tous les autres.',
  ),
  surLaPage(
    'candidat-supprimer-document',
    'Supprimer un document',
    ['supprimer', 'supprimer un document', 'supprimer un cv', 'supprimer une lettre', 'effacer', 'retirer un document', 'ancien cv'],
    'candidat-supprimer-document',
    '« Supprimer », sur la ligne du document, demande confirmation. Le document est alors effacé pour de bon : il ne pourra pas être récupéré. Si c’était le principal, le plus récent prend sa place.',
    'Vous n’avez encore déposé aucun document.',
  ),
  surLaPage(
    'candidat-referent',
    'Savoir qui suit ma recherche',
    // « qui est mon référent » se réduit à « mon référent » : une seule clé,
    // sans quoi elle compterait deux fois face à « écrire à mon référent ».
    ['mon référent', 'qui me suit', 'accompagnement', 'pas de référent', 'mon parrain'],
    'candidat-referent',
    'Votre référent est nommé ici : c’est lui qui suit votre recherche. Pour lui écrire, utilisez « Où j’en suis ». Pas encore de nom : un référent va prendre votre dossier en charge.',
  ),
  surLaPage(
    'candidat-donnees',
    'Savoir qui voit mes informations',
    ['qui voit', 'qui voit mes informations', 'qui verra', 'confidentiel', 'confidentialité', 'données', 'vie privée', 'rgpd', 'publié', 'cv anonyme', 'anonyme', 'suppression de mes données'],
    'candidat-fiche',
    'Votre fiche et vos documents ne sont lus que par la commission de votre loge, et ne sont jamais publiés ; vos messages, par votre référent et votre parrain seuls. Ce qui circule, c’est votre CV anonyme : ni nom, ni photo, ni coordonnées. Vous pouvez demander la suppression de vos informations.',
  ),
  surLaPage(
    'candidat-deconnexion',
    'Me déconnecter, me reconnecter',
    ['déconnecter', 'déconnexion', 'quitter', 'me reconnecter', 'revenir', 'se connecter', 'connexion', 'mot de passe', 'lien de connexion'],
    'candidat-deconnexion',
    '« Se déconnecter » ferme votre session. Pour revenir, choisissez « Recevoir un lien de connexion » sur l’écran de connexion : le lien arrive par courriel. Il n’y a pas de mot de passe.',
  ),
];

const ACCOMPAGNANTS = '/commission/accompagnants';
/** L'onglet « Parrains » de la commission (migration 0144). */
const ONGLET_PARRAINS = `${ACCOMPAGNANTS}?onglet=parrains`;

/**
 * La première étape de tous les parcours de l'onglet « Parrains » : l'entrée
 * du menu, présente sur tous les écrans de la commission. Le menu est à
 * gauche sur une tablette et un ordinateur, en bandeau en haut d'un téléphone.
 */
const MENU_PARRAINS: Etape = {
  ancre: 'menu-accompagnants:parrains',
  texte: 'Tout part d’ici : dans le menu de gauche, cliquez sur « Parrains ».',
  court: 'Tout part d’ici : dans le bandeau du haut, touchez « Parrains ».',
};

/** L'onglet « Guider un frère » de la commission (migration 0150, `docs/guidage.md`). */
const ONGLET_GUIDER = `${ACCOMPAGNANTS}?onglet=guider`;

/** La première étape de tous les parcours de l'onglet « Guider un frère ». */
const MENU_GUIDER: Etape = {
  ancre: 'menu-accompagnants:guider',
  texte: 'Tout part d’ici : dans le menu de gauche, cliquez sur « Guider un frère ».',
  court: 'Tout part d’ici : dans le bandeau du haut, touchez « Guider un frère ».',
};

const SANS_FRERE_A_GUIDER =
  'Aucun bouton « Voir son écran » ici : soit aucun frère à guider n’est connecté pour l’instant — la liste se met à jour toute seule —, soit un partage est déjà en cours, et la liste revient quand vous l’arrêtez.';
const SANS_PARTAGE =
  'Aucun écran n’est partagé en ce moment : il n’y a rien à arrêter. Tant que le frère n’a pas répondu, « Retirer la demande » annule votre demande.';

const LISTE_VIDE =
  'La liste est vide : aucun parrain pour l’instant. « Inviter un parrain », en haut de l’onglet, en ajoute un.';
const FENETRE_FERMEE =
  'La fenêtre d’invitation n’est pas ouverte : cliquez d’abord sur « Inviter un parrain », en haut de l’onglet.';

/**
 * La commission Accompagnants : l'onglet « Parrains », puis l'onglet « Guider
 * un frère » (demande du 14 décembre 2026). Chaque parcours part du menu, puis
 * désigne ce qu'on cherche dans l'onglet. Les textes parlent de l'écran,
 * jamais d'une personne : le personnage désigne la ligne qui la porte.
 */
const DES_ACCOMPAGNANTS: readonly Parcours[] = [
  {
    id: 'accompagnants-liste-des-parrains',
    titre: 'Voir la liste des parrains',
    motsCles: ['parrains', 'liste des parrains', 'qui sont les parrains', 'tous les parrains', 'annuaire', 'invitation en attente', 'département'],
    destination: ONGLET_PARRAINS,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'accompagnants-parrains',
        ecran: ONGLET_PARRAINS,
        texte:
          'Voici les parrains de la commission, rangés par département puis par nom : adresse, téléphone, date d’entrée et candidats suivis. Une invitation pas encore acceptée s’affiche « Invité le … », à la fin de son département, sans nom tant que le frère n’a pas ouvert son compte. Qui dirige la commission les voit tous ; un pilote, ceux de son département.',
        court: 'Les parrains, par département puis par nom. « Invité le … » : invitation pas encore acceptée.',
        siAbsent: LISTE_VIDE,
      },
    ],
  },
  {
    id: 'accompagnants-inviter-un-parrain',
    titre: 'Saisir un parrain : l’inviter',
    motsCles: ['saisir un parrain', 'inviter un parrain', 'ajouter un parrain', 'nouveau parrain', 'créer un parrain', 'enregistrer un parrain', 'entrer un parrain', 'invitation', 'lien'],
    destination: ONGLET_PARRAINS,
    // « Emmène-moi » s'arrête au bouton : la suite est dans la fenêtre qu'il ouvre.
    arrivee: 1,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'accompagnants-inviter-un-parrain',
        ecran: ONGLET_PARRAINS,
        texte:
          'Saisir un parrain, c’est l’inviter. Cliquez sur « Inviter un parrain » : la fenêtre d’invitation s’ouvre, le rôle « Parrain » déjà choisi.',
        court: 'Saisir un parrain, c’est l’inviter : touchez « Inviter un parrain ».',
      },
      {
        // La fenêtre entière : le premier clic dans un de ses champs clôt la
        // visite, et laisse la place à la saisie.
        ancre: 'accompagnants-invitation',
        ecran: ONGLET_PARRAINS,
        // La fenêtre ne demande que l'adresse, le rôle et le département
        // (14 décembre 2026) : un test tient ce texte accordé à ses champs.
        texte:
          'Saisissez son adresse e-mail et choisissez son département : cela suffit. « Envoyer l’invitation » lui envoie un lien valable 7 jours. En ouvrant son compte, il donne lui-même son prénom, son nom et son téléphone ; d’ici là, il figure dans la liste sous son adresse, avec « Invité le … ».',
        court: 'Son adresse e-mail et son département suffisent. Puis « Envoyer l’invitation ».',
        siAbsent: FENETRE_FERMEE,
      },
    ],
  },
  {
    id: 'accompagnants-telephone-d-un-parrain',
    titre: 'Trouver le téléphone d’un parrain',
    motsCles: ['téléphone', 'numéro', 'portable', 'appeler un parrain', 'joindre un parrain', 'contacter un parrain', 'coordonnées', 'adresse e-mail', 'courriel'],
    destination: ONGLET_PARRAINS,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'accompagnants-telephone-du-parrain',
        ecran: ONGLET_PARRAINS,
        texte:
          'Le téléphone de chaque parrain est ici, à côté de son adresse. Sur un téléphone, touchez le numéro pour l’appeler. Un tiret : pas encore de numéro — le parrain le donne en ouvrant son compte, et le corrige dans « Mon compte ».',
        court: 'Touchez le numéro pour appeler. Un tiret : pas de numéro — il l’ajoute dans « Mon compte ».',
        siAbsent: LISTE_VIDE,
      },
    ],
  },
  {
    id: 'accompagnants-candidats-d-un-parrain',
    titre: 'Voir les candidats d’un parrain, et ceux sans échange depuis un mois',
    motsCles: ['candidats d’un parrain', 'ses candidats', 'qui parraine qui', 'team', 'suivi', 'dernier échange', 'pas d’échange', 'sans échange', 'relancer', 'alerte'],
    destination: ONGLET_PARRAINS,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'accompagnants-candidats-du-parrain',
        ecran: ONGLET_PARRAINS,
        // L'onglet a deux affichages (14 décembre 2026) : la liste détaille
        // chaque candidat, la petite carte ne donne que les comptes.
        texte:
          'Pour chaque parrain : le nombre de candidats qu’il parraine dans une Team. En liste, chacun suit avec la date de son dernier échange, et l’étiquette « Pas d’échange depuis un mois » signale un suivi à relancer — la même règle qu’au tableau de bord. En cartes, l’étiquette compte ces suivis ; le détail est dans la liste. Une invitation en attente n’a pas encore de candidats.',
        court: 'Ses candidats. Sans échange depuis un mois : suivi à relancer. Le détail est dans la liste.',
        siAbsent: LISTE_VIDE,
      },
    ],
  },
  {
    // Comme tous les gestes qui retirent (`docs/aide.md`) : l'aide s'arrête à
    // la corbeille. La fenêtre de confirmation, c'est la personne qui l'ouvre.
    id: 'accompagnants-supprimer-un-parrain',
    titre: 'Supprimer un parrain, ou annuler son invitation',
    motsCles: ['supprimer un parrain', 'retirer un parrain', 'enlever un parrain', 'effacer un parrain', 'corbeille', 'parrain parti', 'annuler une invitation', 'annuler l’invitation', 'frères retirés'],
    destination: ONGLET_PARRAINS,
    etapes: [
      MENU_PARRAINS,
      {
        ancre: 'accompagnants-corbeille-du-parrain',
        ecran: ONGLET_PARRAINS,
        texte:
          'La corbeille de chaque parrain — au bout de sa ligne, ou dans le coin de sa carte — ouvre une fenêtre de confirmation : rien ne part avant. Supprimer un parrain lui retire ce rôle : il passe dans les frères retirés, onglet « Inviter un Frère », d’où il se réactive — cela se défait. Son compte et ses autres rôles restent. S’il suit encore un candidat, il ne part pas : la fenêtre nomme ses candidats, désignez-leur d’abord un autre parrain. Sur une invitation en attente, la corbeille l’annule.',
        court: 'La corbeille ouvre une confirmation. Il passe dans les frères retirés, d’où il se réactive.',
        siAbsent: 'Aucune corbeille : la liste est vide, il n’y a aucun parrain pour l’instant.',
      },
    ],
  },
  {
    // L'aide s'arrête au bouton : la demande, c'est la personne qui l'envoie.
    id: 'accompagnants-guider-un-frere',
    titre: 'Guider un frère : voir son écran',
    motsCles: ['guider un frère', 'guider', 'voir son écran', 'voir l’écran', 'écran d’un frère', 'partage d’écran', 'partager l’écran', 'aider un frère', 'à distance', 'prendre la main', 'montrer comment faire', 'montrer où cliquer', 'repère', 'désigner', 'pointer'],
    destination: ONGLET_GUIDER,
    etapes: [
      MENU_GUIDER,
      {
        ancre: 'accompagnants-guidage-voir',
        ecran: ONGLET_GUIDER,
        texte:
          'Cliquez sur « Voir son écran », sur la ligne du frère à guider : il reçoit votre demande, et choisit d’accepter ou de refuser. Dès qu’il accepte, son écran de l’espace Accompagnants s’affiche ici, en direct. Vous regardez sans pouvoir cliquer à sa place : un clic dans son écran y pose un repère, « … vous montre ici », pour lui montrer où cliquer. Sans réponse, la demande s’annule au bout de deux minutes.',
        court: 'Touchez « Voir son écran » : le frère accepte, puis son écran s’affiche ici.',
        siAbsent: SANS_FRERE_A_GUIDER,
      },
    ],
  },
  {
    id: 'accompagnants-frere-absent-de-la-liste',
    titre: 'Un frère n’est pas dans la liste des frères à guider',
    motsCles: ['frère absent', 'n’apparaît pas', 'pas dans la liste', 'liste vide', 'frères connectés', 'qui est connecté', 'qui puis-je guider', 'introuvable', 'déjà en partage', 'mon département'],
    destination: ONGLET_GUIDER,
    etapes: [
      MENU_GUIDER,
      {
        ancre: 'accompagnants-guidage',
        ecran: ONGLET_GUIDER,
        texte:
          'La liste ne montre que les frères connectés en ce moment à l’espace Accompagnants : elle se met à jour toute seule, et un frère y entre dans la minute qui suit son arrivée. Qui dirige la commission les voit tous ; un pilote, ceux de son département. Un candidat n’y figure jamais. « Déjà en partage d’écran » : ce frère est guidé par quelqu’un d’autre.',
        court: 'Seuls les frères connectés à l’espace y figurent ; un pilote voit ceux de son département.',
      },
    ],
  },
  {
    id: 'accompagnants-accord-du-frere-guide',
    titre: 'Ce que le frère voit et accepte quand je le guide',
    motsCles: ['accord du frère', 'consentement', 'le frère sait', 'est-il prévenu', 'que voit le frère', 'bandeau', 'confidentialité', 'mot de passe', 'journal', 'surveiller', 'il refuse', 'refus'],
    destination: ONGLET_GUIDER,
    etapes: [
      MENU_GUIDER,
      {
        ancre: 'accompagnants-guidage',
        ecran: ONGLET_GUIDER,
        texte:
          'Rien ne s’affiche sans son accord, demandé à chaque fois : une fenêtre lui dit qui veut voir son écran, avec « Accepter » et « Refuser ». Tant que le partage dure, un bandeau « … voit votre écran » reste chez lui, avec « Arrêter ». Un repère peut lui montrer où cliquer : personne ne clique à sa place. Vous ne voyez que son espace Accompagnants — ni ses autres onglets, ni ses mots de passe. Chaque partage accepté est inscrit au journal de la commission ; l’écran, lui, n’est enregistré nulle part.',
        court: 'Il accepte à chaque fois, garde un bandeau « … voit votre écran », et arrête quand il veut.',
      },
    ],
  },
  {
    id: 'accompagnants-arreter-le-guidage',
    titre: 'Arrêter de voir l’écran d’un frère',
    motsCles: ['arrêter le partage', 'arrêter', 'fin du partage', 'terminer le partage', 'stop', 'ne plus voir', 'retirer la demande', 'quitter l’onglet'],
    destination: ONGLET_GUIDER,
    etapes: [
      MENU_GUIDER,
      {
        ancre: 'accompagnants-guidage-arreter',
        ecran: ONGLET_GUIDER,
        texte:
          '« Arrêter » met fin au partage tout de suite : l’écran disparaît d’ici et le bandeau s’efface chez le frère, qui peut lui aussi arrêter à tout moment. Si vous quittez cet onglet sans arrêter, le partage s’éteint de lui-même au bout de 90 secondes.',
        court: '« Arrêter » met fin au partage tout de suite, ici et chez le frère.',
        siAbsent: SANS_PARTAGE,
      },
    ],
  },
];

const PAR_CATALOGUE: Record<Catalogue, readonly Parcours[]> = {
  candidature: CANDIDATURE,
  parrainage: PARRAINAGE,
  compte: COMPTE,
  candidat: CANDIDAT,
  accompagnants: DES_ACCOMPAGNANTS,
};

/** L'exemple montré dans le champ de question, pour dire quoi demander. */
export const EXEMPLES: Record<Catalogue, string> = {
  candidature: 'comment joindre mon CV',
  parrainage: 'que veut dire le degré d’urgence',
  compte: 'comment changer ma photo',
  candidat: 'comment écrire à mon référent',
  accompagnants: 'comment saisir un parrain',
};

export function parcoursDuCatalogue(catalogue: Catalogue): readonly Parcours[] {
  return PAR_CATALOGUE[catalogue];
}
