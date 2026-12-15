# Les commissions

Depuis le 12 décembre 2026, HERACLES porte six **commissions**. Un même compte — donc une même
adresse — peut en ouvrir plusieurs.

| Commission | Code | État | Accueil |
| --- | --- | --- | --- |
| Emploi | `emploi` | en service | `/espace/accueil` |
| Santé | `sante` | en travaux | `/commission/sante` |
| Juridique | `juridique` | en travaux | `/commission/juridique` |
| Logement | `logement` | en travaux | `/commission/logement` |
| Aidants | `aidants` | en travaux | `/commission/aidants` |
| Accompagnants | `accompagnants` | ouverture prochaine | `/commission/accompagnants` |

Aidants et Accompagnants sont **deux commissions indépendantes**, chacune avec sa case et sa tuile.

> **Le mot.** Dans Emploi, « la commission » désigne aussi la réunion mensuelle (compte rendu,
> affiche, affichette). Ces libellés n'ont pas changé. Dans le code, `commission` — le type SQL,
> `lib/commissions.ts` — est toujours l'un des six domaines.

## Les décisions

Prises le 12 décembre 2026 :

1. **Des cases à cocher par compte, et le même rôle partout.** Un référent est référent dans
   toutes ses commissions, un administrateur aussi. Pas de rôle par commission : il aurait fallu
   reprendre toute la sécurité d'Emploi. La table est nommée de façon à recevoir un rôle plus
   tard, si le besoin vient.
2. **Un portail à tuiles** pour qui a plusieurs commissions, chacune avec son symbole
   (`SymboleDeCommission`) : mallette, cœur, balance, maison, main qui porte un cœur, deux
   personnes.
3. **Les commissions qu'on n'a pas sont masquées**, pas grisées.
4. **Accompagnants a un accueil « Ouverture prochaine »** ; Santé, Juridique, Logement et
   Aidants, le panneau de chantier et « En travaux » au milieu de l'écran.

## Qui arrive où

`destinationApresConnexion` (`apps/web/src/lib/commissions.ts`), appelée par toutes les portes
d'entrée — connexion, lien reçu par courriel, nouveau mot de passe, invitation acceptée, racine du
site :

| Compte | Destination |
| --- | --- |
| candidat, compte de base | sa page, comme avant (`/espace/chercheur`) |
| référent ou administrateur, **une** commission | l'accueil de cette commission |
| référent ou administrateur, **plusieurs** | le portail (`/portail`) |
| référent ou administrateur, aucune | le portail, qui le lui dit |

Une page demandée avant la connexion (`?suite=`) l'emporte toujours, comme avant.

Le portail porte en tête le **mascaron de l'OAF**, dès que son fichier est déposé dans
`apps/web/public/` sous le nom `mascaron-oaf.png` (ou `.svg`, `.webp`, `.jpg`). Sans fichier, le
portail s'affiche sans lui. Le fichier `mascaron-oaf.jpg` (180 × 180, fourni par Ludo) est déposé
depuis le 12 décembre 2026.

Avec plusieurs commissions, la marque « HERACLES » de la barre du haut ramène au portail : c'est
par là qu'on en change. Avec une seule, rien n'a bougé.

## Donner une commission à un compte

**Admin › Comptes**, colonne « Commissions » : une case par commission, appliquée aussitôt.

- Tout compte existant a reçu **Emploi** à la mise en place ; tout nouveau compte la reçoit à sa
  création. Personne n'a perdu d'accès.
- On ne se retire pas Emploi à soi-même : l'écran des comptes y vit.
- Un compte garde au moins une commission.
- Les comptes de base et ceux des candidats n'ont pas de cases.

## La sécurité

- Table `public.profil_commission` (migration 0132), RLS activée : chacun lit ses lignes, un
  administrateur celles de tous, **personne n'écrit depuis l'application**. Cocher passe par
  `definir_commission`, sous `service_role`, après contrôle de la session et du droit.
- `est_admin()` et `est_referent_ou_admin()` — les deux fonctions qui ouvrent les données
  d'Emploi dans les policies — exigent désormais la commission Emploi. Un compte ouvert pour Santé
  seulement ne lit donc aucune fiche de candidat, même en interrogeant la base directement.
- L'application lit « mes commissions » par `mes_commissions()`, jamais par la table : celle-ci
  rendrait à un administrateur les lignes de tous.
- L'espace `/espace` renvoie qui n'a pas Emploi ; `/commission/<code>` renvoie qui n'a pas la
  commission. Ce n'est que du rangement : la base protège.

## Ce qui reste à faire

- **Les fonctions qui contrôlent le rôle elles-mêmes.** Plusieurs fonctions `security definer`
  d'Emploi lisent `profil.role` sans passer par `est_admin()` ni `est_referent_ou_admin()`. Tant
  que tous les référents ont Emploi, cela ne change rien. **Avant de retirer Emploi à un compte en
  service**, elles sont à passer en revue une à une.
- **L'invitation ne choisit pas encore les commissions** : un compte invité naît avec Emploi, et
  l'on coche le reste dans Admin › Comptes une fois le compte ouvert.
- **L'écran des comptes vit dans Emploi.** Un administrateur sans Emploi ne règle donc aucun
  compte. À revoir si l'administration doit un jour être commune aux commissions.
- **Accompagnants** : seule l'invitation existe (ci-dessous). Le dossier d'engagement, la charte,
  la Team et le livret restent à reporter.
- **Registre des traitements** : Santé et Juridique porteront des données sensibles ; leur
  traitement est à décrire avant leur ouverture.

## Accompagnants : une commission à part, et l'invitation d'un frère

Décision de Ludo, 12 décembre 2026 : les données des Accompagnants ne se mélangent jamais avec
celles d'Emploi. Migration 0133 :

- **Un schéma à part**, `accompagnants`, fermé au navigateur. On n'y passe que par les fonctions
  `public.accompagnants_*`, qui portent chacune leur contrôle. Le seul point commun avec Emploi est
  le compte (`profil`) et sa case de commission (`profil_commission`).
- **Des rôles propres à la commission** (`accompagnants.membre`) : responsable, pilote,
  parrain, coach, expert, candidat, avec un département. Ils ne changent rien à `profil.role`.
- **Qui invite** : le responsable, et un administrateur qui a coché Accompagnants (pour nommer le
  premier responsable) : tout rôle, tout département. Un pilote : parrain, coach, expert,
  candidat, dans son département. Parrain et coach sont deux rôles distincts (Ludo, même jour) ;
  le parrain de cette commission n'a rien à voir avec celui d'Emploi. Validé par Ludo le 12 décembre 2026.
- **Un frère sans compte** reçoit un lien (`/invitation-accompagnants/<jeton>`, 7 jours, une
  fois). Son compte naît **sans Emploi** : un garde devant `profil_commission` l'écarte, sans
  toucher aux fonctions de 0132. Il arrive dans `/commission/accompagnants`, jamais sur la page
  d'un candidat d'Emploi (`destinationApresConnexion`, et `/espace` le renvoie).
- **Un frère qui a déjà un compte** reçoit la commission tout de suite et un courriel le prévient.
- **« Mon compte » dit ce que le frère est dans la commission** (décisions de Ludo, 15 décembre
  2026). La page annonçait le seul rôle d'Emploi du compte ; un frère invité par la commission
  n'en a pas — son compte naît `chercheur`, la valeur par défaut de la base — et lisait « Vous
  êtes inscrit comme Chercheur ». Trois cas désormais (`annonceDuCompte()`, `lib/mon-compte.ts`) :
  - **le compte né dans la commission** (ni référent ni administrateur, un rôle dans la
    commission, pas la commission Emploi) : « Dans la commission Accompagnants, vous êtes
    **Parrain** (Gironde). Ce rôle vous a été donné par la commission : il ne se modifie pas
    depuis cette page. » Plusieurs rôles se suivent — « **Parrain** (Gironde) et **Coach**
    (Landes) » —, un rôle tenu dans deux départements n'est dit qu'une fois, et le responsable
    n'a pas de département. À côté du mot « HERACLES », les rôles sans département :
    « HERACLES · Parrain, Coach » ;
  - **le compte d'Emploi qui tient aussi un rôle dans la commission** (le référent devenu
    pilote, le candidat d'Emploi entré ensuite) : sa phrase d'Emploi, inchangée, puis « Dans la
    commission Accompagnants, vous êtes **Pilote** (Gironde). » L'en-tête ne change pas ;
  - **tout autre compte** : comme avant — y compris l'administrateur qui dirige la commission
    sans y tenir de rôle.

  Partout, la valeur `chercheur` se lit **« Candidat »** : c'est le seul mot du projet pour la
  personne accompagnée, et un test (`tests/roles.test.ts`) casse si « Chercheur » revient dans un
  écran. La page lit les commissions et les rôles sous la session
  (`mes_commissions`, `accompagnants_mes_roles`) ; si l'une des deux lectures échoue, elle
  retombe sur le rôle d'Emploi du compte. Un frère retiré de la commission n'y tient plus de
  rôle : il lit « Candidat », ce qu'il n'est pas — cas laissé tel quel, à trancher.
- **L'accueil** `/commission/accompagnants`, pour qui peut inviter : un menu à gauche (onglet
  « Inviter un Frère »), le titre ACCOMPAGNANTS avec le bouton « Inviter » sur la même ligne, et le
  cadre « Membres de la commission ». « Inviter » ouvre une fenêtre flottante et déplaçable ;
  « Envoyer l'invitation », en bas à droite, ne part que si tous les champs obligatoires sont
  remplis, et la fenêtre se ferme alors. Aux autres, l'annonce « Ouverture prochaine ». Tout
  l'espace tient sur téléphone, tablette et ordinateur (règle de Ludo, 12 décembre 2026) : le menu
  passe en bandeau sur un téléphone, les tableaux en fiches jusqu'à la tablette.
- **Retirer un frère** (migration 0134) : la corbeille d'une ligne du cadre « Membres de la
  commission » ouvre une fenêtre de confirmation. Mêmes droits que pour inviter ; personne ne se
  retire soi-même. Le rôle part ; s'il n'en reste aucun, la case Accompagnants part, **et elle
  seule** : le compte et ses autres commissions restent. Un compte qui n'avait que les
  Accompagnants est gardé, sans accès (décision de Ludo, 12 décembre 2026) ; une nouvelle
  invitation le fait revenir. La même corbeille annule une invitation en attente.
- **Les frères retirés** (migration 0135) : sous les membres, dans le même cadre ; les candidats
  retirés ont leur propre partie, « Candidats retirés », en dessous (mêmes boutons). Les candidats
  actifs ne sont plus dans la liste des membres du haut : ils ont leur partie « Candidats », entre
  « Frères retirés » et « Candidats retirés ». Chaque retrait
  garde la trace du rôle (`accompagnants.membre_retire`). **Réactiver** rend le rôle, le
  département et la date d'entrée. **Effacer**, après une fenêtre de confirmation, supprime la
  trace ; si le compte n'a plus aucune commission ni rôle d'EMPLOI (référent, administrateur), il
  est supprimé lui aussi (décision de Ludo, 12 décembre 2026). Un compte qui a EMPLOI ou une
  autre commission n'est jamais touché. Mêmes droits que pour retirer.
- **Les invitations annulées** (migration 0136) : la corbeille d'une ligne « Invité le … » fait
  passer l'invitation dans la même liste (« Invitation annulée le … »). **Réactiver** renvoie un
  nouveau lien de 7 jours, même rôle et même département ; **Effacer** la supprime, avec le compte
  que Supabase avait créé en envoyant le lien s'il ne sert à rien d'autre. Un compte jamais ouvert
  (lien non utilisé) n'est plus pris pour un compte existant : réinviter lui renvoie un lien au
  lieu de le faire entrer sans mot de passe.

### Le dossier d'engagement du candidat (migration 0137)

- **Le menu de gauche** montre à chacun ses onglets : « Mon dossier » au candidat ; « Inviter un
  Frère » et « Dossiers des candidats » à qui peut inviter (responsable, pilote, administrateur qui a
  la commission). Qui n'a aucun onglet voit l'annonce « Ouverture prochaine ».
- **Le candidat** remplit son dossier en ligne, enregistré au fil de la saisie (pas de bouton
  « Enregistrer ») : un ou plusieurs parcours, une question par parcours, puis sa situation et son
  projet. Il signe la charte (version 1, texte du document V7), et l'envoie au pilote quand plus
  rien ne manque — c'est la base qui dit ce qui manque.
- **Le pilote** de son département (ou qui dirige) ouvre le dossier dans « Dossiers des candidats »,
  le valide (état « Validé », la Team peut se former) ou le renvoie avec un motif obligatoire, que le
  candidat lit en tête de son dossier redevenu modifiable.
- Tout vit dans le schéma `accompagnants` (`accompagnement`, `dossier_engagement`, `charte_version`,
  `signature_charte`), fermé : seules les fonctions `public.accompagnants_*` y entrent.


## Les paramètres de la commission Accompagnants

Tout en bas du menu de gauche (au bout du bandeau sur un téléphone),
« Paramètres » ouvre une fenêtre flottante et déplaçable, coupée en deux :
les rubriques à gauche (« Fond d'écran »), le réglage à droite (« Clair » ou
« Sombre »). Le choix s'applique au clic. C'est le même réglage que
Paramètres › Fond d'écran d'HERACLES : un cookie de ce navigateur
(`lib/fond-d-ecran.ts`), aucune donnée en base. En thème sombre, le logo du
menu est rogné en cercle et le filigrane inversé, pour que le fond blanc du
JPEG ne dessine pas de carré.

## Le CV et la lettre du candidat Accompagnants (migration 0138)

Dans « Mon dossier », colonne de droite, le candidat joint son **CV**
(obligatoire : sans lui, le dossier ne part pas) et sa **lettre de
motivation** (facultative) : PDF, Word, OpenDocument, RTF ou image, 10 Mo au
plus. Le dépôt part au choix du fichier ; un nouveau fichier remplace
l'ancien ; « Retirer » l'enlève, tant que le dossier n'est pas envoyé. Le
pilote les ouvre depuis « Dossiers des candidats ».

Les fichiers vont dans le seau privé `accompagnants` (créé par la migration),
jamais dans `documents` d'EMPLOI. Table `accompagnants.piece_jointe`, fermée ;
routes `api/accompagnants/dossier/pieces` (dépôt) et `…/pieces/[id]`
(ouvrir, retirer).

## Les frères connectés et leur photo (migration 0139)

Sous le logo du menu Accompagnants, au-dessus du premier onglet, les frères
connectés apparaissent en pastilles rondes : leur photo, ou leurs initiales.
Au survol (au toucher sur téléphone et tablette), une bulle donne le prénom
et le nom. Au-delà de douze, un « +N » résume le reste.

- **Connecté** : a ouvert l'espace de la commission dans les deux dernières
  minutes. L'écran envoie un signe de vie par minute, seulement quand il est
  visible (`accompagnants.presence`, route `api/accompagnants/connectes`).
- **Qui** : les frères (responsable, pilote, parrain, coach, expert, et
  l'administrateur qui a la case). Un candidat n'y figure pas et ne voit pas
  la liste.
- **La photo** : Paramètres › Ma photo (JPEG, PNG ou WebP, 2 Mo). Elle est
  propre à la commission (`accompagnants.photo`, seau `accompagnants`,
  `photos/<compte>.<format>`) : la photo de référent d'EMPLOI n'est pas reprise.

## La Team et le livret de suivi (lot 3, migration 0140)

Une fois le dossier validé, le candidat entre en suivi.

- **Former la Team** : le pilote du département (ou qui dirige la commission)
  désigne le parrain et le coach dans le suivi du candidat (onglet
  « Accompagnements », ou le lien depuis le dossier validé), parmi les frères
  de ce rôle dans le département. Le choix s'applique tout de suite.
- **Le livret** : problématique, résumé des attentes, objectif, orientation
  stratégique, enregistrés au fil de la saisie. La Team écrit tout ; le
  candidat, seulement le résumé de ses attentes.
- **Le plan d'actions** et **les rendez-vous** (échange parrain, séance coach,
  point de la Team) : tenus par la Team, lus par le candidat et le pilote.
- **Les experts** : la Team sollicite un expert de la commission sur un
  objectif ; l'expert le retrouve dans « Accompagnements », accepte ou refuse,
  puis clôt avec ses conseils. Il ne voit que ses interventions, jamais le
  livret.

Onglets : « Ma Team » pour le candidat ; « Accompagnements » pour tout frère
(parrain, coach, expert, pilote, responsable), qui n'y voit que les candidats
où il a une place. Parrains, coachs et experts ont désormais accès à l'espace
(ils voyaient « Ouverture prochaine »).

**Courriels (0141)** : le frère désigné parrain ou coach, et l'expert
sollicité, reçoivent un courriel qui les renvoie vers le suivi, sans rien dire
du candidat. La base ne donne l'adresse qu'à qui vient de faire le geste.

**Financements (0141)** : la Team suit les subventions de formation et aides
(organisme, objet, montant demandé, obtenu, état, dates) ; le candidat et le
pilote les lisent.

## Le pilotage de la commission Accompagnants (lot 4, migration 0142)

Deux onglets de plus dans le menu :

- **« Tableau de bord »**, pour le pilote (son département) et pour qui dirige
  la commission (tous) : compteurs, puis une ligne par candidat avec son état,
  sa Team, ses engagements (dernier échange avec le parrain, dernier point de
  la Team, actions ouvertes et en retard, prochain rendez-vous) et ses
  alertes : dossier à valider depuis plus de 7 jours, Team incomplète, pas
  d'échange avec le parrain depuis 30 jours, pas de point de la Team depuis
  90 jours, actions en retard, expert sans réponse depuis 14 jours, exclusion
  proposée. Gestes : **Ouvrir** (le dossier ou le suivi), **Relancer** le
  parrain, le coach ou le candidat (un courriel de rappel des engagements, qui
  ne dit rien de la situation du candidat), **Proposer l'exclusion** (avec un
  motif) et, pour qui dirige, **Enregistrer la décision** de la commission
  (exclu ou maintenu, date de la réunion).
- **« Journal »**, pour qui dirige seulement : les dossiers envoyés, validés,
  renvoyés ; les parrains et coachs désignés ou retirés ; les relances ; les
  propositions et décisions d'exclusion — qui, quand, pour quel candidat.

Un candidat exclu sort du suivi : sa Team et ses experts n'y ont plus accès ;
le pilote et qui dirige le voient toujours au tableau de bord.

## L'onglet « Parrains » et le téléphone de l'invitation (migration 0144)

Demande de Ludo, 14 décembre 2026. **Saisir un parrain, c'est l'inviter** : il n'y a pas d'autre
saisie. L'onglet en donne la liste.

- **L'onglet « Parrains »**, juste sous « Inviter un Frère », pour ceux qui voient déjà la liste
  des membres : le responsable et l'administrateur qui a la case (tous les départements), le
  pilote (le sien). Un parrain y voit sa propre ligne, et elle seule (0148, plus bas). Les
  autres n'ont ni l'onglet ni la liste — c'est la base qui en décide
  (`accompagnants_parrains_avec_photo()` depuis la migration 0151, `accompagnants_parrains()`
  avant elle), pas l'écran. **Qui change cette règle redéfinit
  `accompagnants_parrains_avec_photo()`** : c'est elle que l'écran lit, et
  `accompagnants_parrains()` ne fait plus que s'appuyer dessus.
- **Deux affichages** (demande de Ludo, 14 décembre 2026, migration 0151) : la **liste**, celle
  d'avant et celle qu'on voit sans avoir rien choisi, et les **petites cartes**. Le choix
  « Liste | Cartes », à droite du titre « Les parrains », s'applique tout de suite. Il est
  retenu **par navigateur**, comme le fond d'écran : un cookie (`heracles-vue-des-parrains`, un
  an), pas une colonne en base — des cartes sur la tablette et la liste sur l'ordinateur, si
  l'on veut. Le serveur le lit et rend d'emblée la bonne vue ; une valeur inconnue revient à la
  liste. Rien à choisir tant que la liste est vide.
- **La photo du parrain, dans les deux** (0151) : dans un rond, devant le nom dans la liste, en
  tête de la carte. `accompagnants_parrains_avec_photo()` rend en plus le compte du parrain
  (`profil_id`) et `a_photo`, qui n'est vrai que si la route des photos
  (`/api/accompagnants/photo/[id]`) la servirait à celui qui regarde — la règle de
  `accompagnants_chemin_de_photo()`, d'un frère à un frère (0139). Aucun droit nouveau : ceux
  qui ont l'onglet voient déjà ces photos parmi les frères connectés. Sans photo — ou pour une
  invitation en attente, qui n'a pas encore de compte —, les initiales, comme pour les frères
  connectés ; une photo qui ne se charge pas s'efface et laisse les initiales
  (`PhotoDuParrain`). Les photos ne se chargent qu'à l'approche de l'écran. Sur sa propre ligne,
  le rond suit ce que le frère fait de sa photo dans « Ma fiche », ouverte par-dessus l'onglet :
  déposée, changée ou retirée, il le montre aussitôt (le signal `EVENEMENT_PHOTO`, celui des
  frères connectés du menu).
  `accompagnants_parrains()` garde ses neuf colonnes et s'appuie sur la nouvelle fonction : les
  migrations sont rejouées à chaque mise en ligne, et l'on ne change pas le type de retour d'une
  fonction existante.
- **Chaque carte**, l'essentiel (décision de Ludo, 14 décembre 2026) : la photo, le nom —
  l'adresse pour une invitation en attente — et le département ; le téléphone, l'adresse,
  « Membre depuis le … » ou « Invité le … » (le mois abrégé, pour tenir sur une ligne) ; au
  pied, le nombre de candidats, « N sans échange depuis un mois » quand il y en a
  (`alerteDesCandidats`), et les gestes dans le coin : le stylo sur sa propre carte, la
  corbeille pour qui gère. Le détail, candidat par candidat, reste dans la liste. Quatre cartes par rangée sur un ordinateur, deux sur une tablette, une sur un
  téléphone ; dans une rangée, elles ont la même hauteur et leurs pieds s'alignent.
- **Chaque ligne** : nom, adresse, téléphone, département, « Membre depuis le … » ou « Invité
  le … » pour une invitation de parrain en attente ; puis les candidats dont il est le parrain
  dans une Team en suivi (le candidat exclu n'y est plus), avec la date du dernier échange et
  l'étiquette « Pas d'échange depuis un mois ». La règle est celle du tableau de bord (0142) :
  dossier validé depuis plus de trente jours, et aucun échange passé depuis trente jours.
- **L'ordre** : par département (Gironde, Landes, Lot-et-Garonne, Pays Basque, Béarn), puis par
  nom ; les invitations en attente à la fin de leur département (`rangerLesParrains`).
- **« Inviter un parrain »**, en haut de l'onglet, ouvre la fenêtre d'invitation avec le rôle
  « Parrain » déjà choisi.
- **La corbeille** (14 décembre 2026, migration 0145), à droite de chaque ligne — ou au pied de
  chaque carte —, ouvre une fenêtre de confirmation flottante et déplaçable. Supprimer un parrain, c'est le même retrait
  que dans « Inviter un Frère » : il passe dans la liste des frères retirés, d'où il se
  réactive ; son compte et ses autres rôles restent. Pour une invitation en attente, elle est
  annulée. **Un parrain qui suit encore un candidat en suivi ne se supprime pas** (décision de
  Ludo) : la fenêtre nomme les candidats, chacun menant à son accompagnement, et la base
  refuse aussi le retrait depuis « Inviter un Frère » (`object_not_in_prerequisite_state`). On
  désigne d'abord un autre parrain dans chaque Team. Le coach n'est pas concerné.
- **Le téléphone, facultatif, dans la fenêtre d'invitation** (pour tous les rôles) : numérotation
  française, comme au parrainage d'Emploi. Il est gardé sur l'invitation, puis recopié sur la
  fiche du frère (`profil.telephone`) quand il entre dans la commission — **jamais par-dessus un
  numéro qu'il a déjà donné**. Il le corrige ensuite dans « Mon compte ». Une invitation annulée
  puis réactivée le garde.
- **Ni prénom, ni nom, ni téléphone dans la fenêtre d'invitation** (demande de Ludo, 14 décembre
  2026, remplace le point précédent) : l'adresse, le rôle et le département suffisent. Le frère
  les donne lui-même en ouvrant son compte, sur l'écran du lien : prénom, nom, **téléphone
  (obligatoire, numérotation française)**, mot de passe ; puis, pour tout rôle sauf candidat,
  une dernière étape « Votre photo » (le composant `MaPhoto` de Paramètres › Ma photo,
  facultative, « Continuer » pour entrer). Le téléphone tapé prime sur celui d'une ancienne
  invitation. Un frère qui avait déjà un compte entre tout de suite, sans cet écran : il
  corrige sa fiche dans « Mon compte » et sa photo dans Paramètres. Une invitation en attente n'a donc plus de nom : les listes
  affichent « — » dans la colonne Nom, l'adresse à côté ; les messages et la fenêtre de la
  corbeille le désignent par son adresse. La base ne change pas : elle reçoit des valeurs vides.
  Une invitation ancienne, annulée puis réactivée, garde son prénom, son nom et son téléphone.
- **L'écran dit pourquoi le téléphone est demandé** (demande de Ludo, 14 décembre 2026) : sous
  le champ, avant la saisie, « Pour que la commission puisse vous joindre. »
  (`POURQUOI_LE_TELEPHONE`, `lib/accompagnants.ts`). La phrase est liée au champ
  (`aria-describedby`) ; l'erreur du champ se range dessous, collée à lui. Le registre des
  traitements (§ 5 quater) donne la même raison, mot pour mot : un test le vérifie.
  L'invitation d'EMPLOI, qui ne demande pas le téléphone, ne change pas.
- **L'écran dit aussi qui voit le téléphone** (demande de Ludo, 14 décembre 2026), sur la ligne
  suivante, selon le rôle de l'invitation (`quiVoitLeTelephone()`, `lib/accompagnants.ts`) : à un
  parrain, un coach ou un expert, « Seuls le voient ceux qui dirigent la commission et le pilote
  de votre département. » — ce que rendent les onglets « Parrains », « Coachs » et « Experts » ;
  à un candidat, « Seuls le voient ceux qui dirigent la commission, le pilote de votre
  département, votre parrain et votre coach. » (migrations 0152 et 0153) ; à un pilote ou un
  responsable, « Personne d’autre ne le voit dans l’application. » — aucune fonction ne rend
  leur numéro. **La phrase suit ce que la base
  rend** : un test liste les écrans et les migrations de la commission qui lisent un téléphone,
  et casse dès qu'il s'en ajoute un ; il faut alors revoir `ROLES_AU_TELEPHONE_LISTE`, la phrase
  et le registre.
- **« Mon compte » le dit aussi** (demande de Ludo, 15 décembre 2026) : sous le champ
  « Téléphone », la même phrase, choisie d'après les rôles que la personne tient dans la
  commission (`quiVoitMonTelephone()`, `lib/accompagnants.ts`) — candidat : celle du candidat,
  qui prime sur les autres ; parrain, coach ou expert : celle des listes ; pilote ou responsable
  seulement : « Personne d’autre ne le voit dans l’application. » Elle sert d'abord au frère qui
  avait déjà un compte HERACLES : il entre dans la commission sans l'écran d'ouverture du compte.
  **Rien pour un compte qui ne tient aucun rôle dans la commission** — tout compte d'EMPLOI, et
  l'administrateur qui la dirige sans y tenir de rôle : leur page ne change pas. La page lit les
  rôles sous la session (`accompagnants_mes_roles`). « Mon compte » ne dit pas pourquoi le numéro
  est demandé ; la fenêtre du stylo ne dit ni pourquoi ni qui.
- **Le téléphone du candidat, pour qui dirige la commission, son pilote et sa Team** (demandes
  de Ludo, 14 décembre 2026, migrations 0152 et 0153). Le numéro exigé du candidat « pour que la
  commission puisse le joindre » n'était montré à personne. Il l'est maintenant à ceux qui ont à
  l'appeler, et à eux seuls :
  - **le pilote de son département**, sur le dossier d'engagement qu'il ouvre (« Dossiers des
    candidats », une ligne « Téléphone » après le département) — dès avant la validation — et en
    tête du suivi ;
  - **sa Team**, son parrain et son coach, en tête du suivi (« Accompagnements », sous le nom du
    candidat) ;
  - **ceux qui dirigent la commission** — le responsable et les administrateurs qui ont coché
    Accompagnants —, sur les deux mêmes écrans, pour tous les départements (migration 0153) :
    ils y font ce qu'un pilote fait dans le sien.

  Ni l'expert seulement sollicité, ni un pilote d'un autre département, ni un administrateur qui
  n'a pas coché Accompagnants, ni le candidat lui-même par ces écrans. Aucune liste ne porte le
  numéro : il faut ouvrir la fiche. **La base décide**
  (`accompagnants.voit_le_telephone_du_candidat()`, dont la migration 0153 porte la définition
  qui vaut) : la clé `candidat.telephone` arrive avec le
  numéro, ou `null` s'il n'est pas renseigné (« non renseigné » à l'écran) ; pour les autres, la
  clé n'arrive pas et la ligne ne s'affiche pas. Le numéro se compose d'un geste (lien `tel:`).
  Il cesse d'être montré à tous à l'exclusion du candidat, et au parrain ou au coach remplacé.
  Il ne part pas dans l'écran partagé du guidage, quel que soit le guide (`rr-block`,
  `docs/guidage.md`).
- **Le stylo de sa propre ligne** (décision de Ludo, 14 décembre 2026, migration 0148) : un
  frère connecté modifie SA fiche, jamais celle d'un autre. Le stylo est juste avant la
  corbeille, sur sa ligne dans « Parrains » et dans « Inviter un Frère ». Un parrain a désormais
  l'onglet « Parrains », où il ne voit que sa propre ligne (`accompagnants_parrains()`). La
  fenêtre « Ma fiche » (`?modifier=moi`, aucun identifiant dans l'adresse) : prénom, nom,
  téléphone (obligatoire) et adresse, enregistrés par « Enregistrer » ; la photo (`MaPhoto`),
  dès qu'elle est choisie. **L'adresse** est l'identifiant de connexion : elle change par
  `auth.updateUser`, avec un lien de confirmation, et seulement pour un compte qui n'a que la
  commission Accompagnants ; un compte qui sert aussi à EMPLOI voit le champ verrouillé et
  s'adresse à l'administrateur. Coachs et experts n'ont pas encore de liste où poser le stylo.
- **Les onglets « Coachs » et « Experts »** (décisions de Ludo, 14 décembre 2026, migration
  0149), sous « Parrains », sur son modèle : `accompagnants_freres_du_role('coach' | 'expert')`.
  Qui dirige voit tout, le pilote son département, un coach ou un expert sa seule ligne (pour son
  stylo). Candidats en cours : Team en suivi pour un coach (dernier rendez-vous de coaching),
  intervention proposée ou acceptée pour un expert. **La corbeille refuse** un coach encore dans
  une Team en suivi et un expert dont une intervention est proposée ou acceptée, comme pour un
  parrain : `accompagnants_retirer` les retient aussi depuis « Inviter un Frère ».
- **La fenêtre d'invitation passe au bout de la page** (`createPortal`) : sur un téléphone, son
  titre et sa croix disparaissaient sous le bandeau du menu.
- **L'aide** (SAM, 14 décembre 2026) : un bouton « Aide » sur tous les écrans de la commission,
  pour ceux qui ont l'onglet « Parrains », avec cinq parcours vers cet onglet — voir la liste,
  saisir un parrain, trouver un téléphone, voir les candidats d'un parrain, supprimer un parrain
  (la corbeille). Sans Claude. Détail dans `docs/aide.md`, « Dans la commission Accompagnants ».

Côté base, `accompagnants_inviter()` gagne un huitième argument ; l'ancienne signature reste et
appelle la nouvelle, pour que l'application en service pendant une mise à jour continue
d'inviter. `accompagnants_invitation_annulee()` garde son type de retour — 0136 la redéfinit à
chaque déploiement — et c'est `accompagnants_invitation_a_reprendre()` qui rend le téléphone.

## L'historique des connexions des intervenants (migration 0143)

Dans **Paramètres › Connexions**, pour le responsable et les administrateurs
qui ont la case seulement (décision de Ludo, 12 décembre 2026) : chaque
intervenant (frère : responsable, pilote, parrain, coach, expert), replié,
avec son nombre de connexions, son temps total et sa dernière connexion ;
déplié, ses mois — et ses années dès que l'historique dépasse douze mois —,
chacun repliable, avec le jour, l'heure et la durée de chaque connexion.

Une connexion naît du signe de vie que l'écran envoie chaque minute (celui
des frères connectés, 0139) ; elle se prolonge tant qu'un signe arrive moins
de trois minutes après le précédent. La durée est donc le temps passé
l'espace ouvert et visible, à la minute près. Les candidats ne sont pas
comptés.

## Guider un frère (migration 0150)

Demande du 14 décembre 2026. Qui dirige la commission et les pilotes ont un
onglet « Guider un frère » : la liste des frères connectés, « Voir son
écran », et — après l'accord du frère — son écran en direct. Un clic dans cet
écran montre l'endroit au frère (un anneau, « … vous montre ici ») : le guide
désigne, il ne clique jamais à sa place. Tout est décrit dans
`docs/guidage.md`.

Depuis le 15 décembre 2026 (migration 0155), EMPLOI a la même fonction :
« Pilotage › Guider un frère », réservée aux administrateurs, pour guider un
référent ou un administrateur connecté. Les deux espaces sont cloisonnés : un
guidage d'ACCOMPAGNANTS ne montre jamais EMPLOI, et l'inverse
(`docs/guidage.md`, « Dans EMPLOI »).

## La visio des frères (migration 0154)

Demande du 14 décembre 2026. Les frères ont un onglet « Visio » : la salle de
la commission et celle de leur département — toutes, pour qui dirige —, avec
les frères qui s'y trouvent. « Rejoindre » ouvre la réunion dans une fenêtre
flottante, qui reste ouverte d'un onglet à l'autre. Rien n'est planifié ni
enregistré ; un candidat n'a aucune salle.

**L'onglet n'apparaît qu'une fois le serveur vidéo installé sur le serveur**
(`infra/essai/installer-visio.sh`, et deux ports à ouvrir). Tout est décrit
dans `docs/visio.md`.

## Le chat des frères (migration 0146)

Demande du 14 décembre 2026. En bas à droite de l'espace Accompagnants, un
bouton rond ouvre au-dessus de lui la fenêtre « Chat des frères » : flottante
et non modale, l'écran dessous reste lisible et cliquable.

- **Qui** : les frères seulement (responsable, pilote, parrain, coach, expert,
  administrateur qui a la case) — la même règle que pour les frères connectés
  (`accompagnants.est_frere`). Un candidat ne voit pas le bouton, et la base
  ne lui rend rien. Un frère retiré perd l'accès ; ses messages restent sous
  son nom.
- **Un seul fil**, commun à tous les départements. Pas de message privé.
- **Écrire** : 2 000 caractères au plus. Entrée envoie, Maj + Entrée passe à
  la ligne, Échap ferme. Un envoi refusé laisse le texte dans la zone.
- **Lire** : les cent derniers messages à l'ouverture, puis seulement la
  suite, toutes les cinq secondes tant que le chat est ouvert et l'onglet
  visible. Fermé, le chat ne lit aucun message : il demande seulement le
  compte des non lus (ci-dessous).
- **Conservation** : douze mois. Un message plus ancien est supprimé au
  message suivant (dans `accompagnants_ecrire_au_chat`, sans tâche planifiée).
  Les messages d'un compte supprimé partent avec lui.
- **Sur tous les écrans** : à 20 px du coin sur ordinateur et tablette ; sur
  téléphone, à 12 px, et la fenêtre prend la largeur de l'écran. La zone de
  saisie est à 16 px, pour que Safari ne zoome pas dessus.
- **À côté du bouton « Aide »** (décision du 14 décembre 2026) : le chat garde
  le coin, à la même place pour tous les frères. Qui dirige la commission et
  les pilotes ont aussi le bouton « Aide » (`docs/aide.md`) : il se tient juste
  à gauche du rond, à 12 px, dans cette commission seulement. Les deux
  fenêtres s'ouvrent au même endroit, au-dessus des deux boutons : **ouvrir
  l'une referme l'autre** (`SIGNAL_FENETRE_FLOTTANTE`, dans
  `lib/aide/signaux.ts`). Pendant une visite de l'aide, le personnage qui
  attend dans le coin se pose au-dessus du rond ; Échap, le curseur dans le
  chat, ne ferme que le chat et laisse la visite continuer.

Table `accompagnants.message_du_chat`, fermée ; fonctions `accompagnants_chat`
et `accompagnants_ecrire_au_chat` ; route `api/accompagnants/chat` ; écran
`ChatDesFreres.tsx` ; ce que l'écran et la route partagent dans
`lib/accompagnants-chat.ts`.

### La pastille des messages non lus (migration 0147)

Demande du 14 décembre 2026. Sur le coin haut droit du bouton, une pastille
rouge donne le nombre de messages que le frère n'a pas encore lus.

- **Ce qui compte** : les messages des **autres** frères écrits après le
  dernier qu'il a eu sous les yeux. Ses propres messages ne comptent jamais.
- **« 99+ »** au-delà de 99 : la base arrête de compter à 100. Un frère qui
  n'a jamais ouvert le chat voit donc tout le fil comme non lu, plafonné.
- **Lu** : dès que le chat est ouvert et l'onglet visible, tout ce qui
  s'affiche est signalé lu — y compris ce qui précède les cent messages
  montrés. La pastille disparaît à l'ouverture.
- **Sur tous ses appareils** : le repère est tenu en base
  (`accompagnants.lecture_du_chat`, une ligne par frère, le numéro du dernier
  message lu et rien d'autre). Un message lu sur l'ordinateur n'est plus « non
  lu » sur la tablette.
- **Fraîcheur** : chat fermé, l'écran redemande le compte toutes les trente
  secondes tant que l'onglet est visible, et au retour sur l'onglet. La
  pastille peut donc avoir trente secondes de retard.
- Le libellé du bouton dit le compte en toutes lettres (« 3 messages non
  lus ») pour les lecteurs d'écran. Toucher la pastille ouvre le chat.

Fonctions `accompagnants_chat_non_lus` et `accompagnants_chat_lu` ; route
`api/accompagnants/chat/lecture`.

**Ce qui n'existe pas** (rien n'a été ajouté sans demande) : pas de
notification hors de l'espace Accompagnants (ni courriel, ni titre de
l'onglet, ni son), pas de suppression ni de modification d'un message, pas de
modération, pas de remontée au-delà des cent derniers messages.
