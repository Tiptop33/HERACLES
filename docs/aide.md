# L'aide intégrée

Un bouton « Aide », en bas à droite des espaces de travail. Le référent ou
l'administrateur y pose sa question — « comment avoir la liste de mes
candidats ? » — et l'aide lui montre où cela se passe : un personnage en volume
vient se placer à côté de l'élément, le bras tendu vers lui, et dit quoi faire.

Deux façons de répondre, pour chaque parcours :

- **Montre-moi** — pas à pas depuis le début, sur l'écran réel. La personne
  clique elle-même ; chaque clic sur l'élément désigné fait passer à l'étape
  suivante.
- **Emmène-moi** — l'écran s'ouvre directement, et le personnage désigne
  l'arrivée.

L'aide **ne modifie jamais rien** : elle navigue, comme le ferait un lien, et
elle désigne. Clôturer, archiver, supprimer restent des gestes de la personne.

## Ce qui est livré (version courte, avant la mise en ligne)

| Pièce | Fichier |
| --- | --- |
| Le catalogue des parcours | `apps/web/src/lib/aide/parcours.ts` |
| La compréhension de la question | `apps/web/src/lib/aide/recherche.ts` |
| La place du personnage | `apps/web/src/lib/aide/placement.ts` |
| Le bouton, la fenêtre, le guide | `apps/web/src/components/aide/Aide.tsx` |
| Le personnage en volume | `apps/web/src/components/aide/Personnage.tsx` |
| La visite qui survit au rechargement | `apps/web/src/lib/aide/visite.ts` |
| Les tests | `apps/web/tests/aide.test.ts` |

Elle est montée une fois, dans la coquille des espaces
(`apps/web/src/app/espace/layout.tsx`), et ne propose que les parcours que le
rôle a le droit d'ouvrir.

## Le compte rendu, l'affiche et l'affichette

La question qui revient le plus, d'où quatre parcours qui partent tous de
**Réunion** et finissent sur **Documents**, là où l'exemplaire est rangé.
Depuis le 27 novembre 2026, « Réunion » est dans la famille **Admin** : ces
quatre parcours, comme tous ceux qui passent par la réunion, sont réservés à
l'administration (voir plus bas, « Réunion passe dans Admin ») :

| Parcours | Les étapes, dans l'ordre |
| --- | --- |
| **Créer le compte rendu, l'affiche et l'affichette d'une réunion** (`documents-de-la-reunion`) | Réunion › « Ouvrir l'appel » › l'appel › dossier de l'affichette › prochaine réunion › les trois boutons › Documents |
| **Créer le compte rendu** (`creer-le-compte-rendu`) | Réunion › « Ouvrir l'appel » › l'appel › prochaine réunion › « Compte rendu » › Documents |
| **Créer l'affiche** (`creer-l-affiche`) | Réunion › « Ouvrir l'appel » › « Affiche » › Documents |
| **Créer l'affichette** (`creer-l-affichette`) | Réunion › « Ouvrir l'appel » › dossier de l'affichette › « Affichette » › Documents |

Ce que disent les bulles, et que les tests vérifient :

- le **compte rendu** porte des noms et des coordonnées : il reste à la
  commission ; l'**affiche** et l'**affichette** ne portent aucun nom, ce sont
  elles qui se diffusent ;
- le bouton « Affichette » est **grisé** tant que le dossier n'est pas choisi
  — l'ancre est posée sur les deux états du bouton ;
- un document **redemandé** remplace le précédent du même nom ; le nom d'une
  affichette porte le jour où on la tire, elle ne se remplace donc que le
  même jour. Celle qu'on tire depuis la fiche du candidat n'est pas rangée ;
- chaque étape posée sur la feuille d'appel dit, si la feuille n'est pas
  ouverte, comment l'ouvrir — ou rouvrir une réunion passée par le registre.

« Emmène-moi » ouvre l'écran Réunion et reprend sur « Ouvrir l'appel » : à
l'arrivée, aucune feuille n'est encore ouverte.

Les ancres de l'écran (`apps/web/src/app/espace/reunion/page.tsx`) :
`bouton-ouvrir-appel`, `compte-de-l-appel`, `choix-affichette`,
`prochaine-reunion`, `documents-reunion`, `bouton-affiche`,
`bouton-compte-rendu`, `bouton-affichette`, `fermer-la-feuille`.

## La visite reprend après un rechargement

« Ouvrir l'appel », le choix du dossier de l'affichette, la date de la
prochaine réunion, les présences : sur l'écran Réunion, ces gestes envoient
un formulaire et le navigateur **recharge la page**. L'aide, remontée de zéro,
oubliait la visite — « Montre-moi » s'arrêtait à la deuxième étape.

La visite en cours est donc retenue dans le `sessionStorage` de l'onglet
(`visite.ts`) : l'identifiant du parcours, l'étape, le catalogue et le moment.
Ni la question tapée, ni rien de ce qui est à l'écran. Au clic sur l'élément
désigné, l'étape suivante est écrite **avant** que le formulaire parte ; à la
page suivante, l'aide la relit et reprend.

Elle ne reprend pas : dans un autre catalogue (une visite de l'espace de
travail ne reprend pas sur « Mon compte ») ; un parcours que le rôle n'a pas ;
une étape qui n'existe plus ; après trente minutes. Un navigateur qui refuse le
stockage garde l'aide d'avant, sans reprise.

## Sur un téléphone

Sous 46 rem de large, le bouton flottant disparaît des espaces de travail : il
recouvrait la fiche du candidat. L'aide devient une entrée « Aide », en bas du
menu que déploie l'onglet « Plus » de la barre du bas (Référents, Candidats,
Documents, Plus — Documents pour l'administration seulement depuis le
27 novembre 2026). Le guide se place au-dessus de cette barre, jamais dessus. Candidats et Référents ne sont que dans la barre, pas dans le panneau « Plus » : leurs onglets portent la même ancre que l'entrée de la colonne (`ANCRES_DES_ONGLETS`), et c'est là que l'aide vient les désigner, sans ouvrir le panneau. Les formulaires publics, qui n'ont pas de menu, gardent leur
bouton.

Le menu étant replié par défaut, ses entrées ne sont pas à l'écran. Quand une
étape désigne l'une d'elles (ancre `menu:…` ou `eteint:…`), l'aide demande à la
colonne de se déployer, et de se replier quand l'étape est passée. Les deux
composants se parlent par deux événements du navigateur, nommés dans
`apps/web/src/lib/aide/signaux.ts`.

Sur tous les écrans, chaque famille de la colonne se replie d'un clic sur son
nom, et le navigateur retient ce choix (cookie `heracles-familles-repliees`).
Quand l'aide désigne une entrée d'une famille repliée, cette famille se déplie
le temps de l'étape, puis se replie : le choix retenu n'est pas touché
(`familleDeLAncre`, dans `apps/web/src/lib/navigation.ts`).

Sur « Mon compte », qui n'a pas de menu, le bouton quitte le bas de l'écran,
où il flottait sur les champs du formulaire : il se range en haut à droite, sur
la ligne du lien « ← Retour ».

Les bulles ne disent pas la même chose non plus. Une étape dont le texte décrit
l'écran large — « dans la colonne de gauche », « la fiche s'ouvre à droite » — porte
une version `court` qui parle du menu et du plein écran. Elle se dit sous
`LARGEUR_DE_TELEPHONE` (736 px, les mêmes 46 rem que la feuille de style). Un
test refuse toute bulle de téléphone qui parlerait encore de « colonne ».

## Claude en renfort

Quand la recherche locale ne trouve rien, la fenêtre propose un bouton
**« Demander à Claude »**. Sur ce clic — et jamais en tapant — la question part
à `POST /api/aide/renfort`, qui la transmet à Claude avec le catalogue du rôle.
Claude rend des identifiants de parcours ; il ne rédige rien.

| Pièce | Fichier |
| --- | --- |
| La consigne, le schéma, le filtre, la limite | `apps/web/src/lib/aide/renfort.ts` |
| L'appel à Anthropic | `apps/web/src/lib/aide/renfort-serveur.ts` |
| La route | `apps/web/src/app/api/aide/renfort/route.ts` |

- **Garde-fous** : session exigée ; dix questions par personne et par quart
  d'heure ; 300 caractères au plus ; le serveur écarte tout identifiant hors du
  catalogue du rôle (un référent ne reçoit jamais un parcours d'administration).
- **Clé** : `ANTHROPIC_API_KEY`, la même que pour la lecture du CV
  (`docs/lecture-du-cv.md`). Sans elle, le bouton n'apparaît pas.
- **Coût** : une question pèse environ 1 500 jetons en entrée et quelques
  dizaines en sortie, soit de l'ordre d'un centime, pris sur la limite de 10 $
  par mois de l'espace de travail « HERACLES ». Cette limite est partagée avec
  la lecture du CV : si elle est atteinte, les deux s'arrêtent jusqu'au mois
  suivant.
- **Le compteur est en base** (migration 0082, table `aide_question`,
  fonction `compter_une_question_d_aide()`) : il tient d'un déploiement à
  l'autre. La table garde qui a demandé et quand, jamais la question ; ses
  lignes de plus d'un jour sont effacées au passage suivant. Si la base ne
  répond pas, la route refuse sans appeler Claude.

## Données personnelles

Tant que la recherche locale trouve, la question est comprise **dans le
navigateur** : elle n'est envoyée ni au serveur de HERACLES ni à un
prestataire. Le catalogue ne contient que des libellés et des adresses d'écran.

Avec « Demander à Claude », la question part chez Anthropic (États-Unis). Elle
n'est accompagnée d'aucune donnée de la base, et HERACLES ne la conserve pas ;
mais un nom tapé dans la question partirait avec elle. D'où l'avertissement
sous le bouton, et le § 5 ter du registre des traitements
(`docs/rgpd/registre-des-traitements.md`).

## Sur les formulaires publics

Le même bouton « Aide » est présent sur la fiche que remplit le candidat
(`/candidature/<jeton>`) et sur la présentation que fait le parrain
(`/parrainage/<jeton>`). Chaque formulaire a son propre catalogue, dans
`apps/web/src/lib/aide/parcours-publics.ts` : neuf parcours pour le candidat,
cinq pour le parrain.

Ce qui diffère de l'espace de travail :

- **Une étape par parcours, sur la page.** Le personnage désigne la partie du
  formulaire et dit ce qu'on y attend. Pas de « Emmène-moi » : il n'y a nulle
  part où aller.
- **Pas de Claude.** La route du renfort exige une session, et ces pages n'en
  ont pas : une question tapée par un candidat ne quitte jamais son navigateur.
- **Aucune donnée.** Les textes parlent du formulaire, pas de la personne ; ils
  ne reprennent ni nom, ni loge, ni rien de ce qui est saisi.

Sur un téléphone (moins de 600 px de large), la bulle dit une **version
courte** de chaque réponse : une phrase de cent caractères au plus, écrite à
côté du texte long dans `parcours-publics.ts`. Elle garde ce qui compte — ce
qui est obligatoire, ce qui est facultatif, où vont les données — et un test
le vérifie. Un parcours sans version courte dit son texte entier.

## Les gestes qui retirent ou effacent

L'aide sait aussi montrer où supprimer un dossier, retirer un référent, retirer
une réunion, la rendre au registre ou l'effacer pour de bon. Elle les
**montre**, elle ne les fait pas : chaque bouton désigné ouvre la fenêtre de
confirmation de l'écran, et c'est la personne qui confirme.

Chaque texte dit, avant qu'on aille chercher le bouton : si le geste se défait
ou non, à qui il est réservé, et le geste plus doux quand il existe (clôturer
plutôt que supprimer, la corbeille plutôt que la croix). Un test le vérifie, et
vérifie qu'aucun « Emmène-moi » n'ouvre directement une fenêtre de
confirmation.

Les retraits plus fins y sont aussi : retirer une note du suivi et la rendre,
effacer un PDF archivé, retirer un titre du collège. La note retirée n'est pas
effacée : elle se rend depuis « notes retirées ».

## Sur « Mon compte »

`/mon-compte` est une page connectée, mais hors de la coquille des espaces :
l'aide y a son propre catalogue (`compte`, dans `parcours-publics.ts`), sur le
modèle des formulaires publics — une étape par réponse, sur la page, sans
Claude. Quatre parcours : changer ses informations, mettre ou changer sa photo,
retirer sa photo, et — depuis le 9 décembre 2026 — passer en fond clair ou
sombre (ancre `fond-d-ecran`, posée par `components/ChoixDuFond.tsx`).

Depuis l'espace de travail, « retirer ma photo » mène à la pastille « Mon
compte » ; l'aide de la page prend le relais. Pour la photo d'un autre
référent — administration seulement — le parcours passe par le stylo de sa
ligne dans l'annuaire.

Le mot de passe ne se change pas dans « Mon compte » : la page n'a pas de champ
pour cela. Le parcours « Changer mon mot de passe » renvoie vers « Mot de passe
oublié ? », sur l'écran de connexion.

## Sur la page du candidat

Demandée le 27 novembre 2026. `/espace/chercheur` a sa propre barre, sans la
colonne des référents : l'aide y a son catalogue (`candidat`, dans
`parcours-publics.ts`), sur le modèle de « Mon compte » — une étape par
réponse, sur la page, sans « Emmène-moi » et **sans Claude** : la question
tapée par un candidat ne quitte pas son navigateur. Le bouton est monté dans
`EspaceCandidat.tsx`, en bas à droite comme sur la fiche de candidature, avec
une marge en bas de page pour que le dernier bloc remonte au-dessus de lui.

Douze réponses : les offres pour moi, les départements, les secteurs
d'activité, la jauge et ce qui manque, corriger sa fiche, la photo, « Où j'en
suis », ajouter un CV ou une lettre, supprimer un document, qui suit ma
recherche, qui voit mes informations, se déconnecter et revenir.

Ce que les tests tiennent :

- chaque ancre citée est posée sur un composant de la page
  (`candidat-offres`, `candidat-departements`, `candidat-secteurs`,
  `candidat-jauge`, `candidat-fiche`, `candidat-photo`, `candidat-messages`,
  `candidat-documents`, `candidat-supprimer-document`, `candidat-referent`,
  `candidat-deconnexion`) ;
- chaque réponse a sa version courte de cent caractères au plus ;
- les textes ne nomment personne et parlent de « candidat », jamais de
  « chercheur » — le nom de rôle du code ;
- ce qui protège la personne reste dit, version courte comprise : les messages
  sont lus par le référent et le parrain **seuls**, le référent est prévenu
  sans le texte, rien n'est publié, seul le CV anonyme circule, un document
  supprimé l'est **pour de bon** ; et la photo se retire **sans** fenêtre de
  confirmation — l'aide ne promet pas une confirmation qui n'existe pas.

Vu dans Chromium, ordinateur et téléphone, sur une page d'essai aux données
inventées (sans base) : les onze ancres trouvées, le guide placé, la version
courte sur téléphone, et la visite reprise après un rechargement de la page.

## Dans la commission Accompagnants

Demandée le 14 décembre 2026, avec l'onglet « Parrains » (migration 0144). La
commission a son propre menu, hors de la coquille des espaces : l'aide y a son
catalogue (`accompagnants`, dans `parcours-publics.ts`), **sans Claude** — la
question tapée ne quitte pas le navigateur.

**Qui la voit.** Le bouton « Aide » est monté dans `AccueilAccompagnants.tsx`,
sur tous les écrans de la commission, pour ceux qui ont l'onglet « Parrains »
seulement (`peutInviter` : qui dirige la commission, et les pilotes) — les
mêmes, exactement, qui ont l'onglet « Guider un frère ». Les parrains, coachs,
experts et candidats ne l'ont pas : aucun parcours ne les concerne encore. Il flotte en bas à droite à toutes les largeurs, comme sur la
page du candidat — **juste à gauche du bouton du chat des frères**, qui garde
le coin (décision du 14 décembre 2026, `docs/commissions.md`). Sa fenêtre
s'ouvre au même endroit que celle du chat : ouvrir l'une referme l'autre. Le
personnage qui attend dans le coin, quand l'étape est sur un autre écran, se
pose au-dessus du rond du chat.

**Neuf parcours** : cinq vers l'onglet « Parrains », quatre vers l'onglet
« Guider un frère » (plus bas). Ceux de « Parrains » :

| Parcours | Étapes |
| --- | --- |
| Voir la liste des parrains | l'entrée « Parrains » du menu, puis la liste |
| Saisir un parrain : l'inviter | le menu, le bouton « Inviter un parrain », puis la fenêtre d'invitation |
| Trouver le téléphone d'un parrain | le menu, puis le téléphone d'un parrain qui en a un |
| Voir les candidats d'un parrain, et ceux sans échange depuis un mois | le menu, puis les candidats d'un parrain — celui qui a une alerte d'abord |
| Supprimer un parrain, ou annuler son invitation | le menu, puis la corbeille d'une ligne ou d'une carte |

C'est le premier catalogue hors de l'espace de travail à marcher d'un écran à
l'autre, avec « Emmène-moi ». Trois choses le permettent :

- **L'entrée du menu a son ancre** : `menu-accompagnants:<onglet>`, posée sur
  chaque entrée. Le préfixe n'est pas `menu:` — celui-là parle à la colonne de
  l'espace de travail, qui se déploie à son signal.
- **L'onglet se reconnaît à l'adresse entière.** Tous les onglets de la
  commission tiennent au même chemin (`?onglet=`) : la page donne son adresse
  à l'aide (`adresse`), et `surLEcran()` (`parcours.ts`) la compare à l'écran
  de l'étape. Sans cela, « Cet élément est sur un autre écran — M'y emmener »
  ne s'afficherait jamais d'un onglet à l'autre. Partout ailleurs, rien ne
  change : un écran reste un chemin.
- **L'aide est montée hors de `.accompagnants-corps`**, dont l'empilement est
  clos (`isolation: isolate`) : dedans, le halo passerait sous le menu qu'il
  doit désigner.

Dans la liste, l'ancre du téléphone et celle des candidats ne sont posées que
sur **une** ligne, choisie par `OngletParrains.tsx` : le premier parrain qui a
un numéro ; un parrain dont un suivi est en alerte, sinon le premier qui a des
candidats. À défaut, la première ligne. Liste vide : l'aide dit qu'il n'y a
aucun parrain et renvoie à « Inviter un parrain ».

**Liste ou petites cartes** (14 décembre 2026, migration 0151,
`docs/commissions.md`) : les deux affichages de l'onglet portent les mêmes
ancres, et le personnage désigne la même chose dans l'un et dans l'autre. En
cartes, l'ancre des candidats est sur le pied de la carte — le compte et
l'étiquette « N sans échange depuis un mois » : le détail, candidat par
candidat, n'y est pas, et le texte de l'étape renvoie à la liste. Celui de la
corbeille dit « au bout de sa ligne, ou dans le coin de sa carte ». Le choix
de l'affichage n'a pas de parcours.

**La corbeille** (parcours ajouté le 14 décembre 2026, après la migration
0145) suit la règle des gestes qui retirent : l'aide s'arrête au bouton, et
n'ouvre jamais la fenêtre de confirmation — ni par ses étapes, ni par
« Emmène-moi ». Son texte dit tout avant le clic : la confirmation, que le
parrain passe dans les frères retirés d'où il se réactive (cela se défait),
que son compte et ses autres rôles restent, qu'un parrain qui suit encore un
candidat ne part pas, et que sur une invitation en attente la corbeille
l'annule. L'ancre est posée sur **chaque** corbeille : le personnage désigne
la première, et cliquer celle qu'on veut clôt la visite.

La dernière étape de l'invitation désigne la fenêtre entière : fenêtre fermée,
l'aide dit de cliquer d'abord sur « Inviter un parrain ». Depuis que la fenêtre
ne demande plus que l'adresse, le rôle et le département (14 décembre 2026),
l'aide dit que cela suffit et que le frère donne lui-même son prénom, son nom
et son téléphone en ouvrant son compte. **Un test compare ce texte aux champs
de la fenêtre** (`InviterUnFrere.tsx`) : un champ ajouté ou retiré le casse —
c'est le signal pour reprendre le texte.

Sur un téléphone le menu est un bandeau, en haut : la version courte de la
première étape dit « dans le bandeau du haut, touchez « Parrains » », et les
tests refusent qu'elle parle de « menu de gauche ».

Vu dans Chromium à 375, 820 et 1280 px, sur une base locale aux données
inventées : le bouton sur tous les onglets, les cinq parcours, « Montre-moi »
depuis l'arrivée, « Emmène-moi » depuis un autre onglet, « M'y emmener », la
fenêtre fermée, la corbeille (« Emmène-moi » n'ouvre pas la confirmation ; le
clic sur une autre corbeille que celle désignée clôt la visite et l'ouvre), la
reprise après un rechargement ; le bouton présent pour un pilote, absent pour
un parrain.

### L'onglet « Guider un frère »

Demandés le 14 décembre 2026, après la migration 0150 (`docs/guidage.md`).
Quatre parcours, tous vers `?onglet=guider` :

| Parcours | Étapes |
| --- | --- |
| Guider un frère : voir son écran | l'entrée « Guider un frère » du menu, puis le bouton « Voir son écran » d'un frère |
| Un frère n'est pas dans la liste des frères à guider | le menu, puis la carte « Frères connectés » |
| Ce que le frère voit et accepte quand je le guide | le menu, puis la carte |
| Arrêter de voir l'écran d'un frère | le menu, puis le bouton « Arrêter » du partage |

Trois ancres, posées dans `OngletGuider.tsx` :

- `accompagnants-guidage` — la carte de l'onglet, **dans ses deux états** : la
  liste des frères connectés, et l'écran partagé. Les deux parcours qui
  expliquent (la liste, l'accord) la désignent : leur texte se lit aussi bien
  pendant un partage.
- `accompagnants-guidage-voir` — le bouton « Voir son écran » d'**une** seule
  ligne : le premier frère libre ; à défaut, la première ligne. Liste vide ou
  partage en cours, l'ancre n'existe pas : l'aide dit pourquoi (`siAbsent`).
- `accompagnants-guidage-arreter` — le bouton « Arrêter », qui n'existe que
  pendant un partage. Sans partage, l'aide dit qu'il n'y a rien à arrêter, et
  que « Retirer la demande » annule une demande restée sans réponse.

**L'aide s'arrête au bouton.** Demander l'écran d'un frère lui fait apparaître
une fenêtre : c'est la personne qui clique, jamais l'aide. « Emmène-moi » ouvre
l'onglet et s'arrête là ; aucune étape ne clique « Voir son écran » ni
« Arrêter ».

**Les textes disent ce que l'écran fait, et un test le vérifie.** L'accord
demandé à chaque fois, « Accepter » et « Refuser », le bandeau « … voit votre
écran », les mots de passe masqués, le journal : `aide.test.ts` relit
`EcranPartage.tsx` et `OngletGuider.tsx`. Les deux délais cités — la demande
qui s'annule au bout de deux minutes, le partage qui s'éteint 90 secondes
après que le guide a quitté l'onglet — sont comparés à la migration 0150 :
changer un délai en base casse le test, c'est le signal pour reprendre le
texte.

**Montrer où cliquer** (14 décembre 2026, `docs/guidage.md`) n'a pas de
parcours à lui : le texte de « Guider un frère : voir son écran » dit qu'un
clic dans l'écran du frère y pose un repère, « … vous montre ici », et celui
de l'accord, que personne ne clique à sa place. Les questions « montrer à un
frère où cliquer », « poser un repère » et « prendre la main » mènent au
premier. Le test compare ces mots à ceux de `EcranPartage.tsx`.

« Qui puis-je guider ? » se réduit au seul mot « guider » : la recherche
propose alors le geste d'abord, la règle de la liste ensuite — un test le
tient.

Vu dans Chromium à 375, 820 et 1280 px, sur une page d'essai aux données
inventées (sans base) : la question « comment guider un frère » donne ce
parcours en premier ; « Montre-moi » depuis l'onglet « Parrains » désigne
l'entrée du menu (« bandeau du haut » sur téléphone), puis **un seul** bouton
« Voir son écran » ; liste vide, l'aide dit pourquoi ; pendant un partage,
« Arrêter » est désigné sans être cliqué, et le partage continue. **Pas vu en
navigateur** : « Emmène-moi » vers cet onglet (la page d'essai n'était pas à
l'adresse de la commission), et les deux parcours qui désignent la carte —
ils sont tenus par les tests seulement. Le personnage de l'aide n'apparaît
pas dans le miroir du guide (`docs/guidage.md`) : un frère qui suit une visite
pendant un partage voit son personnage, pas son guide.

**Pour ajouter un parcours à la commission** : une ancre sur l'élément, le
parcours dans `DES_ACCOMPAGNANTS` avec sa version courte, et `ecran` sur toute
étape qui n'est que dans un onglet. Un parcours destiné à d'autres rôles que
ceux des onglets « Parrains » et « Guider un frère » demandera d'élargir la
condition de montage, et de filtrer le catalogue par rôle.

## Ajouter un parcours

1. Poser une **ancre** sur l'élément à désigner : `data-aide="mon-element"`.
   L'attribut est invisible ; il ne change rien à l'écran.
2. Décrire le parcours dans `parcours.ts` : un titre, les mots par lesquels on
   le demande, les étapes (ancre + phrase), et l'adresse d'« Emmène-moi ».
3. Lancer `npm test` : le test refuse une ancre citée qui n'existe pas dans le
   code, et une entrée de menu que le rôle ne voit pas. Une ancre posée sur une
   seule ligne d'une liste (`data-aide={i === designe ? 'mon-element' : undefined}`)
   compte aussi comme posée.

Un écran refondu sans son ancre casse le test — c'est voulu : sans lui, le
personnage pointerait dans le vide sans que personne ne s'en aperçoive.

## Le personnage

C'est Héraclès, le héros de l'emblème : la peau du lion sur la tête, la barbe,
la tunique claire, la massue dans le dos (choisi le 11 novembre 2026, parmi
cinq propositions). Construit en code avec `three` (formes simples, facettes
apparentes). Aucun fichier de modèle, aucune licence à suivre. La
bibliothèque ne se charge qu'à la première visite guidée. Sans WebGL, une
flèche prend sa place ; avec « réduire les animations », il ne bouge plus.

D'une étape à l'autre, il **marche** : il reste à sa place le temps que le
nouvel élément soit trouvé, puis s'y rend à pied, de profil, bras et jambes en
mouvement (`apps/web/src/lib/aide/marche.ts` pour le trajet, de 0,35 à
1,3 seconde selon la distance). Au premier pas d'une visite, il part du coin où
se trouve le bouton « Aide ». Sa bulle, elle, est déjà à l'arrivée.

## Ce qui vient après la bascule

- Les vrais parcours des offres internes, des offres web, des entreprises et
  de « Relation », quand leurs écrans existeront. D'ici là, l'aide répond déjà
  à ces questions : elle montre les offres en cours sur l'accueil et l'écran
  « France Travail », dit que la fiche d'un candidat montre les entreprises qui
  recrutent dans ses secteurs, et désigne les entrées grisées en disant
  qu'elles ne sont pas encore en service. Ses ancres `eteint:` font
  casser le test du catalogue le jour où l'écran arrive — c'est le signal pour
  écrire le vrai parcours.
- De même pour la messagerie, les correspondants, le tableau de bord, le
  bilan, les loges et les types de document : l'aide
  dit aujourd'hui qu'ils ne sont pas encore en service, et montre ce qui
  existe déjà (les chiffres de l'accueil). Les rubriques grisées des
  paramètres ont le même garde-fou, avec des ancres `rubrique-eteinte:`.

## Mise à jour du 27 novembre 2026

L'aide a rattrapé ce qui a été livré depuis le 11 novembre. **74 parcours**
dans l'espace de travail : 52 pour un référent, 73 pour l'administration. Et
**12 sur la page du candidat**, qui n'avait pas d'aide (section ci-dessus).

- **Les documents de la réunion** : les quatre parcours ci-dessus, et
  « Faire l'appel » va désormais jusqu'à « Fermer la feuille ».
- **Documents** : « Retrouver un compte rendu… » et « Effacer un compte
  rendu… » mènent à l'écran Documents (onglet du téléphone, famille
  « Membres Héraclés »), et non plus à l'accueil.
- **France Travail** : un parcours pour chercher et filtrer les offres.
- **Administration** : Comptes (rôle et loge, effacer un compte), Connexions,
  invitations (inviter depuis l'enveloppe de l'annuaire, corriger, renvoyer le
  lien, supprimer), provinces, Loges de Guyenne et Gascogne.
- **Textes remis à jour** : l'administration corrige toute fiche de candidat ;
  la mise en page règle aussi le CV anonyme ; les archives listent aussi les
  candidats clôturés et archivés ; le registre rouvre une réunion pour refaire
  ses documents.
- **La visite reprend après un rechargement de page** (section ci-dessus).

Comme le 11 novembre, rien de cela n'a été joué avec une vraie session : les
tests vérifient les ancres, les textes, la recherche et la reprise, pas
l'écran. Premier essai utile sur l'instance d'essai : en référent, « Aide ›
comment créer le compte rendu », « Montre-moi », et suivre jusqu'au bout — la
visite doit survivre à « Ouvrir l'appel ».

## Réunion passe dans Admin — 27 novembre 2026

À la demande, l'entrée « Réunion » a quitté la famille « Réseau » pour la
tête de la famille « Admin », que les référents ne voient pas. L'écran, ses routes
et les fonctions de la base sont fermés aux référents (migration 0117).

Pour l'aide, cela fait trois changements :

- l'étape du menu dit « famille « Admin » » (`MENU_REUNION`) ;
- les **onze parcours** qui passent par l'écran Réunion — l'appel, les trois
  documents et leur pas à pas, le dossier de l'affichette, la prochaine
  réunion, le registre, retirer, rendre et effacer une réunion — portent
  `roles: ['admin']`. Le test « ne guide un rôle que vers des entrées de menu
  qu'il voit » l'exige : un référent ne peut pas être conduit vers une entrée
  qu'il n'a pas ;
- une visite de la réunion retenue dans l'onglet ne se reprend pas chez un
  référent.

**75 parcours** dans l'espace de travail : **42 pour un référent**, 74 pour
l'administration. Un référent qui demande « créer le compte rendu » ne se voit
plus proposer la réunion ; « où retrouver un ancien compte rendu » le mène
toujours à **Documents**, et l'affichette se tire toujours depuis la fiche du
candidat.

Le premier essai utile de la section précédente se fait donc **en
administrateur** : « Aide › comment créer le compte rendu », « Montre-moi », et
suivre jusqu'au bout.

## Documents passe dans Admin — 27 novembre 2026

À la demande, l'entrée « Documents » a quitté la fin de la famille « Membres
Héraclés » pour la famille « Admin », juste après « Nouveau candidat ». Comme
la famille, l'onglet « Documents » de la barre du téléphone n'est plus montré
qu'à l'administration : un référent n'a plus que Référents, Candidats et
Plus. L'écran `/espace/documents` lui-même n'est pas fermé — il est toujours lu
sous RLS, et l'accueil garde son tableau des PDF.

Pour l'aide :

- l'étape du menu dit « famille « Admin » » (`MENU_DOCUMENTS`), et la
  dernière étape des quatre parcours du compte rendu aussi ;
- « Retrouver un compte rendu… » et « Effacer un compte rendu… » portent
  `roles: ['admin']`, pour la même raison que la Réunion : un référent ne peut
  pas être conduit vers une entrée qu'il n'a pas.

**75 parcours** dans l'espace de travail : **40 pour un référent**, 74 pour
l'administration. Un référent qui demande « où retrouver un ancien compte
rendu » ne se voit plus proposer Documents.

Le même jour, **effacer un PDF** est réservé à l'administration, dans la base
(migration 0119). L'étape « Effacer un compte rendu… » ne dit donc plus, quand
la corbeille manque, que le geste appartient aussi au Vénérable Maître et au
Secrétaire : pour l'administration, une corbeille absente veut dire qu'aucun
PDF n'est rangé.

## Mise à jour du 11 décembre 2026

L'aide a rattrapé ce qui a été livré du 8 au 10 décembre. **88 parcours** dans
l'espace de travail : **49 pour un référent**, 87 pour l'administration (77,
41 et 76 avant).

| Parcours | Ce qu'il montre | Pour |
| --- | --- | --- |
| **Trier la liste des candidats…** (`trier-les-candidats`) | la ligne « Trier : » du volet — N°, Nom, Ville, Référent —, le second clic qui renverse, « Ordre par défaut » | tous |
| **Trier les offres…** (`trier-les-offres`) | la même ligne sur « France Travail », et la mention d'« Offres internes » | tous |
| **Trier le tableau des parrains** (`trier-les-parrains`) | les intitulés qui trient, « Ordre par défaut » | tous |
| **Filtrer les parrains par état, par référent ou par loge** (`filtrer-les-parrains`) | les pastilles d'état, puis le menu des référents ; le menu des loges de l'administration | tous |
| **Voir les parrains et les candidats à relancer** (`parrains-a-relancer`) | la pastille « À relancer » : plus de sept jours d'attente, ou lien expiré sans suite | tous |
| **Effacer un parrain** (`effacer-un-parrain`) | la corbeille devant le nom, la fenêtre de confirmation déplaçable, ce qui part et ce qui reste | administration |
| **Corriger le métier d'un candidat** (`corriger-le-metier`) | le champ « Métier » de « Sa recherche », enregistré en quittant le champ | tous |
| **Savoir depuis quand un candidat est inscrit** (`date-d-inscription`) | « Inscrit le … » sous le nom, sur la fiche | tous |
| **Savoir quel parrain a présenté un candidat** (`parrain-du-candidat`) | la ligne « Parrain » d'« Accompagnement », et « Présentation » | tous |
| **Trier les comptes par nom, rôle ou loge** (`trier-les-comptes`) | les intitulés du tableau des comptes | administration |
| **Ne voir les archives que d'un exercice** (`archives-d-un-exercice`) | le menu « Période » de Paramètres › Archives, que la corbeille garde | administration |

Textes remis à jour :

- **Parrains** : le tableau ne montre que l'exercice de Paramètres › Exercice,
  et un référent n'y voit que sa loge.
- **« En cours »** : depuis la migration 0126, la vue montre les dossiers de sa
  loge, plus ceux qu'on suit dans une autre.
- **Corriger la fiche** : le stylo ouvre aussi la civilité ; il paraît pour le
  référent, le parrain et l'administration — le parrain était oublié.
- **Archives** et **effacer un PDF** : le menu « Période », et la corbeille
  des exercices passés, dans Paramètres › Archives.
- **Page du candidat** (« Corriger ma fiche ») et **fiche de candidature**
  (« Remplir mes coordonnées ») : la civilité, et sur la page le métier visé.

Ancres posées pour l'occasion — des attributs `data-aide`, invisibles :
`ligne-de-tri` (dans `components/LigneDeTri.tsx`, donc sur les trois listes
qui trient), `filtres-des-parrains`, `referent-des-parrains`,
`parrains-a-relancer`, `effacer-parrain`, `metier-de-la-fiche`,
`entete-fiche`, `periode-des-archives`. Rien d'autre ne change à l'écran.

La recherche de l'aide comprend « trier les candidats par ville », « quels
parrains relancer », « effacer un parrain », « depuis quand ce candidat est
inscrit »… : les tests le vérifient, avec le reste.

Comme les fois précédentes, **rien n'a été joué avec une vraie session** : les
tests vérifient les ancres, les textes, les rôles et la recherche, pas l'écran.
Premier essai utile : en référent, « Aide › trier les candidats par ville »,
« Montre-moi » ; en administrateur, « Aide › effacer un parrain », jusqu'à la
corbeille — sans confirmer.

## Mise à jour du 15 décembre 2026 : « Guider un frère » dans EMPLOI

Demandée le 15 décembre 2026, avec la fonction elle-même (migration 0155,
`docs/guidage.md`, « Dans EMPLOI »). **92 parcours** dans l'espace de
travail : **49 pour un référent**, inchangé, et **91 pour l'administration**
(87 avant).

Les quatre questions de l'onglet d'ACCOMPAGNANTS, reprises pour EMPLOI, toutes
réservées à l'administration — la seule à avoir l'entrée :

| Parcours | Étapes |
| --- | --- |
| **Guider un frère : voir son écran** (`guider-un-frere`) | Admin › « Guider un frère », puis le bouton « Voir son écran » d'un frère |
| **Un frère n'est pas dans la liste des frères à guider** (`frere-absent-de-la-liste`) | l'entrée, puis la carte « Frères connectés » |
| **Ce que le frère voit et accepte quand je le guide** (`accord-du-frere-guide`) | l'entrée, puis la carte |
| **Arrêter de voir l'écran d'un frère** (`arreter-le-guidage`) | l'entrée, puis le bouton « Arrêter » du partage |

Ce qui diffère d'ACCOMPAGNANTS :

- **la première étape** désigne l'entrée de la colonne, famille « Admin » ;
  sur un téléphone, « Sous « Plus », famille « Admin », touchez « Guider un
  frère » » ;
- **la liste** : les référents et les administrateurs de la commission Emploi
  connectés, jamais un candidat ni un compte sans Emploi — pas de pilote ni de
  département ;
- **la trace** : EMPLOI n'a pas de journal ; le texte de l'accord dit qu'un
  partage accepté laisse une trace, gardée douze mois. Le mot « journal »
  n'apparaît dans aucun de ces quatre textes ;
- **l'arrêt** : « si vous quittez cette page » (une page d'EMPLOI, et non un
  onglet de la commission).

Les ancres sont celles d'ACCOMPAGNANTS — `accompagnants-guidage`,
`accompagnants-guidage-voir`, `accompagnants-guidage-arreter` : l'écran
est le même composant (`OngletGuider.tsx`). Aucune ancre n'a été ajoutée,
rien ne change à l'écran. Le test des ancres de l'espace de travail accepte
désormais une ancre posée sur une seule ligne d'une liste, comme celui de la
commission le faisait déjà.

`aide.test.ts` compare les textes à la migration 0155 (deux minutes,
90 secondes, douze mois, qui figure dans la liste), aux mots de la fenêtre
du frère (`EcranPartage.tsx`) et au nom de l'espace (`guidage-espaces.ts`) ;
il vérifie aussi que l'entrée, dans la famille Admin, reste réservée à
l'administration — si elle s'ouvrait aux référents, les textes seraient à
reprendre.

**La recherche.** « comment guider un frère », « voir l'écran d'un
référent », « partage d'écran », « aider un référent à distance »,
« arrêter le partage », « retirer la demande »… mènent à ces parcours. Aucune
des 163 questions déjà tenues par les tests ne change de réponse pour
l'administration, hors celles du guidage — qui, posées à EMPLOI, tombaient
avant sur des réponses sans rapport (« partage d'écran » menait à France
Travail). « Qui est connecté » et « changer mon mot de passe » gardent les
leurs ; un référent ne se voit proposer aucun de ces parcours.

**Vu dans Chromium**, sur une base locale aux données inventées, avec une
vraie session : à 1440 px, « guider un frère » donne les quatre parcours, le
premier en tête ; « Montre-moi » désigne l'entrée de Pilotage, puis, sur la
page, le seul bouton « Voir son écran » — et aucune demande n'est envoyée ;
« Emmène-moi » vers « Arrêter », sans partage, dit qu'il n'y a rien à arrêter.
À 375 px, depuis l'entrée « Aide » du panneau « Plus », le panneau s'ouvre sur
l'entrée désignée et la bulle courte parle de « Plus » ; à 820 px, la bulle
tient dans l'écran et le bouton est désigné. En référente, la question ne
propose aucun de ces parcours.

**Le même jour, l'entrée passe dans « Admin »**, à la demande : elle ferme
désormais la famille Admin, après « Connexions », et Pilotage retrouve ses
deux entrées. Les parcours n'ont changé que de famille : la première étape
dit « famille « Admin » », et, sur un téléphone, « Sous « Plus », famille
« Admin », touchez « Guider un frère » ». La famille Admin ne se montrant
qu'à l'administration, les parcours restent les siens, sans autre réglage.
Revu dans Chromium aux trois largeurs : le personnage désigne l'entrée en
fin de famille Admin, puis le bouton « Voir son écran » ; une référente n'a
ni la famille ni ces parcours.

## Récapitulatif — état au 11 novembre 2026

Ce qui a été livré sur l'aide, en quinze pull requests de code (115, 116, 118 à
129, 131), toutes fusionnées et déployées sur l'instance d'essai. Cette section est une
photographie datée : le reste du document décrit le fonctionnement, celle-ci
dit où l'on en est et ce qui reste à éprouver.

### Ce que fait l'aide

- **Question libre** : la personne tape sa question, une recherche locale
  propose les parcours qui y répondent. La question ne quitte pas le
  navigateur.
- **Deux gestes par réponse** : « Montre-moi » guide pas à pas sur l'écran
  réel ; « Emmène-moi » ouvre directement l'écran.
- **Personnage en volume** : construit en code, il marche d'une étape à
  l'autre, se place à côté de l'élément et tend le bras vers lui.
- **Claude en renfort** : dans l'espace de travail seulement, quand la
  recherche locale ne trouve rien, un bouton « Demander à Claude » envoie la
  question, sur ce clic et avec un avertissement.
- **L'aide ne fait rien à la place de la personne** : elle navigue et désigne,
  jamais elle ne clique un bouton qui modifie une donnée.

### Où elle est présente

| Écran | Parcours | Particularités |
| --- | --- | --- |
| Espace de travail (référents, administration) | 60 | Filtrés par rôle ; Claude en renfort |
| Fiche du candidat (formulaire public) | 9 | Une étape par réponse, sans Claude, bulles courtes sur téléphone |
| Présentation du parrain (formulaire public) | 5 | Idem |
| Mon compte | 4 | Idem |
| Page du candidat (ajoutée le 27 novembre) | 12 | Idem |
| Commission Accompagnants (ajoutée le 14 décembre) | 9 | Pour qui a les onglets « Parrains » et « Guider un frère » ; d'un écran à l'autre, sans Claude, bulles courtes sur téléphone |

### Ce que couvrent les 60 parcours de l'espace de travail

- **Candidats** : listes, recherche, fiche, nouveau candidat, documents, suivi,
  clôturer, rouvrir, corriger, changer de référent, CV anonyme, impression.
- **Réunion** : appel, affiche, compte rendu, affichette, registre.
- **Réseau et compte** : annuaire des référents, provinces, connectés, mon
  compte, mot de passe, déconnexion.
- **Administration** : paramètres (collège, exercice, mise en page, archives,
  secteurs d'activité — la correspondance des secteurs repris de Bubble),
  invitations.
- **Gestes de retrait** : supprimer un dossier, retirer ou effacer une réunion,
  retirer un référent, une note, un PDF, un titre, une photo. Chaque texte dit
  si le geste se défait et à qui il est réservé.
- **Écrans pas encore livrés** : offres, entreprises, « Relation », messagerie,
  correspondants, tableau de bord, bilan, loges, types de document. L'entrée
  « Secteur d'activité » de la famille « Admin » reste grisée : le parcours
  « Gérer les secteurs d'activité » mène à la rubrique des paramètres.
  L'aide dit qu'ils ne sont pas en service et montre ce qui existe déjà.

### La limite des questions à Claude

- **La règle** : dix questions par personne et par quart d'heure.
- **Tenue en base** (migration 0082) : elle survit aux déploiements. Avant, le
  compteur vivait en mémoire du serveur et repartait de zéro à chaque
  redémarrage.
- **Ce que la base garde** : qui a demandé et quand, jamais le texte de la
  question. Les lignes de plus d'un jour sont effacées au passage suivant.
- **Accès** : la table est fermée à tous ; seule une fonction y touche, pour la
  personne connectée, et ne rend qu'un oui ou un non.
- **En cas de panne du compteur** : l'aide refuse sans appeler Claude.

C'est la seule modification de la base de toute la série.

### Changements hors de l'aide, faits en chemin

- Retirer une note du suivi passe par une fenêtre de confirmation, et la
  rendre au journal aussi : les deux gestes se font de la même manière.
- Le pied de l'écran Paramètres ne promet plus de changer son adresse ni son
  mot de passe dans « Mon compte ».
- Les deux formulaires publics ont une marge en bas, pour que le bouton
  « Aide » ne chevauche pas le bouton d'envoi.
- Le registre des traitements a un § 5 ter pour la question posée à Claude.

### Ce qui n'a pas été vérifié

Le lint, les tests de l'application (563 à cette date) et le build passaient à
chaque pull request, ainsi que la suite SQL, migrations rejouées comprises.
Chaque déploiement a réussi. En revanche :

- **Aucun parcours n'a été joué avec une vraie session.** Le personnage, la
  marche, la fenêtre d'aide et la fiche du candidat ont été vus dans un
  navigateur, sur des pages d'essai sans base.
- **L'appel réel à Claude n'a jamais été fait**, faute de clé dans
  l'environnement de développement ; seule une réponse simulée a été essayée.
  La chaîne complète — route, compteur en base, Claude — n'a donc jamais tourné
  d'un bout à l'autre.
- **La migration 0082 sur le serveur d'essai** : le déploiement a réussi, mais
  la présence de la table n'a pas été constatée dans la base elle-même.
- **Jamais vus à l'écran** : la présentation du parrain, « Mon compte », les
  deux fenêtres de confirmation du suivi (retirer une note, la rendre), les
  parcours des gestes de retrait.
- **Aucun vrai téléphone ni iPad** : seulement une émulation d'iPhone 13.

Le premier essai utile, sur l'instance d'essai et avec `ANTHROPIC_API_KEY`
définie : en référent, poser à l'aide une question hors catalogue et cliquer
« Demander à Claude ». Une réponse prouve d'un coup la table, le compteur et
l'appel.

### Points ouverts

- **Lots 4 et 5** : leurs écrans ne sont pas dans le dépôt. Le lot 4 était
  attendu fin octobre, le lot 5 le 14 novembre ; la bascule est le 5 décembre.
- **Clé Anthropic** : sans `ANTHROPIC_API_KEY` sur le serveur, le bouton
  « Demander à Claude » n'apparaît pas. Son coût, de l'ordre d'un centime par
  question (estimation, non mesurée), est pris sur le plafond de 10 $ par mois
  partagé avec la lecture du CV.
- **Recherche locale** : elle fonctionne par mots-clés ; une formulation
  inattendue peut ne rien trouver, et la liste entière s'affiche alors.
