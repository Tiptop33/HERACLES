# Guider un frère en voyant son écran

Demande de Ludo, 14 décembre 2026 (migration 0150). Dans la commission
ACCOMPAGNANTS, qui dirige la commission ou un pilote choisit un frère connecté
dans une liste ; le frère accepte, et son écran de l'espace Accompagnants
s'affiche chez celui qui le guide, jusqu'à ce que l'un des deux arrête.

Le vocabulaire : le **guide** est celui qui regarde ; le **frère** est celui
dont l'écran s'affiche.

Depuis le 15 décembre 2026 (migration 0155), la même fonction existe dans
**EMPLOI**, à l'entrée « Guider un frère » de la famille « Admin ». Les
écrans, les délais et les garde-fous sont les mêmes ; ce qui change — qui
guide qui, la présence, la trace — est dit dans « Dans EMPLOI », plus bas.
Tout ce qui précède cette section décrit ACCOMPAGNANTS.

## Ce que chacun voit

**Le guide** — onglet « Guider un frère » du menu :

1. la liste des frères connectés qu'il peut guider, avec « Voir son écran » ;
2. « En attente de l'accord de … », et « Retirer la demande » ;
3. l'écran du frère, en direct (une à deux secondes de retard), avec
   « Arrêter ». Le cadre est inerte : on regarde, on ne clique pas à la place
   du frère. Si le frère quitte l'espace, masque son onglet ou perd sa
   connexion, une ligne le dit ; l'écran reprend à son retour ;
4. un clic (ou un toucher) dans cet écran **montre l'endroit au frère** : voir
   « Montrer où cliquer », plus bas. Une ligne le dit sous le titre :
   « Cliquez dans son écran pour lui montrer où cliquer. »

**Le frère** — sur tous les écrans de l'espace :

1. une fenêtre flottante, non modale : « … souhaite voir votre écran »,
   « Accepter » ou « Refuser ». Sans réponse, la demande expire en deux
   minutes ;
2. tant que le partage dure, un bandeau « … voit votre écran », avec
   « Arrêter » ;
3. quand le guide désigne un endroit : un anneau dessus, et « … vous montre
   ici ».

## Montrer où cliquer

Demande de Ludo, 14 décembre 2026 : « il faudrait que le frère accepte de me
laisser la main afin que je lui montre où il faut cliquer ». Décision du même
jour : **le guide désigne, il ne prend pas la main.** Il clique dans le
miroir ; chez le frère, un repère se pose à cet endroit ; c'est le frère qui
clique.

- **L'accord** est celui du partage. La fenêtre de demande le dit avant
  « Accepter » : « Un repère pourra vous montrer où cliquer : personne ne
  clique à votre place. » Pas de seconde fenêtre.
- **Chez le frère** : un anneau rouge — la couleur du bandeau, c'est la même
  personne qui montre — et l'étiquette « [prénom du guide] vous montre ici ».
  Sur un bouton, un lien ou un champ, l'anneau entoure l'élément entier ;
  ailleurs, c'est un rond posé à l'endroit touché. Il ne prend aucun clic : le
  clic du frère passe au travers. Il s'efface au bout de six secondes, au
  premier clic du frère, ou si l'élément quitte la page. Si l'élément est sorti
  de la vue quand le repère arrive, l'écran défile jusqu'à lui.
- **Chez le guide** : l'anneau fait partie de la page du frère, il revient donc
  dans le miroir — c'est la preuve qu'il est arrivé. Un nouveau clic remplace
  le repère précédent. En attendant ce retour, **une marque** se pose tout de
  suite à l'endroit du clic (demande de Ludo, 14 décembre 2026) : un petit
  rond rouge, plus léger que l'anneau. Elle dit « envoyé » ; l'anneau dira
  « arrivé ». Elle s'efface dès que l'anneau de ce repère paraît dans le
  miroir. Si le repère n'est pas parti (connexion coupée), elle s'en va
  aussitôt ; s'il est parti mais qu'aucun anneau ne revient (frère absent,
  élément disparu), elle s'efface seule au bout de quatre secondes. La marque
  vit dans la page du guide : elle n'envoie rien de plus, et le frère ne la
  voit pas.

Pourquoi pas la prise en main : les clics du guide s'exécuteraient **avec les
droits du frère** — tout ce qu'il peut modifier ou supprimer, y compris ce que
le rôle du guide ne lui ouvre pas — et le journal les attribuerait au frère.
Désigner ne fait passer aucun droit et ne fausse aucune trace. Une prise en
main limitée à la navigation (menu, onglets, défilement) serait la suite
raisonnable si la désignation ne suffit pas à l'usage.

**Comment.** rrweb numérote chaque élément de la page à l'enregistrement, et
le miroir garde ces numéros : le même bouton porte le même numéro des deux
côtés. Le guide envoie le numéro de l'élément touché et la position dans cet
élément (`POST /api/accompagnants/guidage/repere`). Le repère attend dans le
relais, en mémoire ; le navigateur du frère le reçoit dans la réponse de son
prochain envoi d'écran, retrouve l'élément par son numéro et dessine l'anneau.
Rien de ce qui arrive n'est exécuté : ni clic, ni saisie, ni focus. Un repère
que le frère n'est pas venu chercher en dix secondes est abandonné — l'écran a
pu changer.

Pour que le repère n'attende pas sur un écran immobile — celui d'un frère qui
attend justement qu'on lui montre —, le signe de vie du frère est passé de
quatre secondes à une.

**Délais mesurés** (essai local, deux navigateurs) : l'anneau apparaît chez le
frère entre 0,1 et 0,8 seconde après le clic du guide ; il revient dans le
miroir en 2 à 3 secondes — le retard du miroir lui-même. La marque du guide,
elle, paraît en moins de 20 millisecondes.

Reconnaître l'anneau de CE repère : chaque repère dessine chez le frère un
anneau neuf, qui porte un numéro rrweb neuf. Le miroir note le numéro de
l'anneau présent au moment du clic (celui du repère précédent, s'il n'est pas
encore effacé) et attend un numéro différent (`anneauArrive`).

## Qui guide qui

| Le guide | Les frères qu'il peut guider |
| --- | --- |
| qui dirige la commission (responsable, administrateur qui a la case) | tous |
| un pilote | ceux de son département |
| parrain, coach, expert | personne |

Jamais soi-même, jamais un candidat : la liste ne contient que des frères.
La règle est dans la base (`accompagnants.peut_guider`), pas dans l'écran.

## Les garde-fous

- **L'accord du frère, à chaque fois.** Rien ne s'affiche avant.
- **Le bandeau reste** tant que l'écran est partagé, et le frère arrête d'un
  clic.
- **Le guide désigne, il n'agit pas.** Son clic ne traverse jamais : chez le
  frère, il ne devient qu'un anneau, qui ne prend aucun clic.
- **Un guidage à la fois** par personne, de chaque côté.
- **Seulement l'espace où le frère a accepté.** L'enregistrement n'existe que
  là : un guidage d'ACCOMPAGNANTS ne montre jamais EMPLOI, et l'inverse ; le
  portail, « Mon compte » et les autres onglets du navigateur ne sont jamais
  vus.
- **Les mots de passe sont masqués** à l'enregistrement.
- **Extinction automatique** : 90 secondes après que le guide a cessé de
  regarder (onglet quitté, page fermée), deux minutes sans signe du frère, ou
  dès que le droit disparaît (frère retiré de la commission).
- **Le journal** : chaque partage accepté y est inscrit — « Écran d'un frère
  regardé », le guide, le frère, l'instant.
- **Aucune copie.** L'écran n'est écrit ni en base ni sur le disque.

## ⚠️ Ce que le miroir montre de plus que les droits du guide

Le miroir montre **ce que le frère a sous les yeux**, donc ce que les droits
*du frère* lui ouvrent. C'est le seul endroit de la commission où la RLS n'est
pas le contrôle d'accès : un pilote qui regarde l'écran d'un parrain voit le
livret que ce parrain a ouvert, même s'il ne l'aurait pas ouvert lui-même.

Ce qui borne l'écart :

- un pilote ne guide que les frères de son département, dont il voit déjà les
  candidats — à une exception près : un frère membre de deux départements
  peut ouvrir, pendant le partage, le livret d'un candidat de l'autre ; qui
  dirige voit déjà tout ;
- **le téléphone d'un candidat ne part pas dans le miroir**, quel que soit le
  guide (migrations 0152 et 0153). La base ne le rend qu'à qui dirige la
  commission, au pilote de son département et à sa Team. Il ne sert pas à
  guider, et un pilote lirait sinon, dans le cas ci-dessus, le numéro d'un
  candidat que ses droits ne lui ouvrent pas. Le composant
  `TelephoneDuCandidat` porte la classe `rr-block` : rrweb n'enregistre alors
  de l'élément que sa taille, ni son texte ni son lien `tel:`. Le guide voit
  « Téléphone : » suivi d'un blanc — y compris celui qui dirige la commission,
  qui le lit en ouvrant lui-même la fiche ;
- les images (photos, pièces) sont demandées par le navigateur du guide, avec
  **sa** session : celles qu'il n'a pas le droit de voir restent vides ;
- le frère choisit ce qu'il affiche pendant le partage, et le journal garde
  la trace de qui a regardé qui.

## Comment ça marche

Ce n'est pas une vidéo. La bibliothèque **rrweb** (licence MIT) enregistre la
page du frère — sa structure, ses styles, puis chaque changement, la souris,
la saisie — et la redessine chez le guide dans un cadre isolé
(`sandbox="allow-same-origin"`, sans script). Cela fonctionne sur téléphone et
tablette, où le partage d'écran vidéo des navigateurs n'existe pas.

```
navigateur du frère ──POST /api/accompagnants/guidage/ecran──▶ relais en mémoire
                                                                     │
navigateur du guide ◀──GET /api/accompagnants/guidage/ecran──────────┘

navigateur du guide ──POST /api/accompagnants/guidage/repere─▶ relais en mémoire
                                                                     │
navigateur du frère ◀── réponse de son prochain envoi d'écran ───────┘
```

- **La base** (`accompagnants.guidage`, fermée) tient la demande, l'accord,
  la fin et les signes de vie. Fonctions : `accompagnants_freres_a_guider`,
  `accompagnants_demander_guidage`, `accompagnants_repondre_guidage`,
  `accompagnants_terminer_guidage`, `accompagnants_guidage`. Les lignes closes
  depuis plus d'un jour sont supprimées à la demande suivante.
- **Le relais** (`apps/web/src/lib/accompagnants-guidage-relais.ts`) garde en
  mémoire, par guidage, les événements depuis la dernière « page entière ».
  À chaque appel, la route vérifie la session puis demande à la base si le
  guidage est accepté et de quel côté est l'appelant : le frère seul dépose,
  le guide seul lit — et le guide seul pose un repère, que le frère seul
  reçoit.
- **Les routes** sont écrites une fois, dans `apps/web/src/lib/guidage-serveur.ts`
  (`routesDuGuidage(espace)`) : les fichiers de `api/accompagnants/guidage/`
  et de `api/guidage/` (EMPLOI) n'y font que choisir leur espace. Les clés du
  relais portent l'espace (`accompagnants:<id>`, `emploi:<id>`) : deux
  guidages ne se croisent pas.
- **Les écrans** : `components/accompagnants/guidage/` — `EcranPartage`
  (frère), `OngletGuider` et `MiroirDEcran` (guide). Ils reçoivent leur
  espace (`espace="emploi"`, « accompagnants » par défaut) ; ce qui diffère
  d'un espace à l'autre — l'adresse des routes, le nom affiché, la photo —
  tient dans `apps/web/src/lib/guidage-espaces.ts`.

Le guide interroge une fois par seconde ; le frère envoie ce qui a changé au
plus tard 400 ms après, et un signe de vie chaque seconde quand rien ne
change. Une page entière pèse environ 300 Ko (la feuille de styles y est
incluse) ; la suite, quelques centaines d'octets par geste.

## Dans EMPLOI

Demande du 15 décembre 2026 : avoir « Guider un frère » dans EMPLOI, rangé
dans « Pilotage » (migration 0155). Passé dans « Admin » le même jour, à la
demande.

**Où.** L'entrée « Guider un frère » est la dernière de la famille « Admin »
de la colonne, après « Connexions » ; elle ouvre `/espace/guider`. Cette
famille ne se montre qu'aux administrateurs, et la page renvoie les autres à
leur accueil. Le
côté du frère — la demande, le bandeau, le repère — est posé sur tout
l'atelier d'EMPLOI (`app/espace/layout.tsx`), donc sur chaque écran de
`/espace`. La page d'un candidat ne le porte pas.

**Qui guide qui.**

| Le guide | Les frères qu'il peut guider |
| --- | --- |
| un administrateur qui a la commission EMPLOI | les référents et les administrateurs d'EMPLOI connectés |
| un référent | personne |

Jamais soi-même, jamais un candidat. La règle est dans la base
(`public.peut_guider_dans_emploi`), pas dans l'écran : la liste revient vide
à un référent, et sa demande est refusée. C'est le choix le plus fermé — il
n'y a pas de « pilote » dans EMPLOI. L'ouvrir à un référent pour les référents
de sa loge se déciderait à part (voir l'encadré plus bas).

**Qui est « connecté ».** Celui dont la session est ouverte et dont l'espace
EMPLOI a donné signe de vie depuis moins de deux minutes — la même règle que
les pastilles « Aussi en ligne » (`profil.connecte_depuis`, `profil.vu_le`,
migration 0058). Le nom et la photo sont ceux de la fiche de référent ; un
administrateur sans fiche porte le nom de son compte, sans photo.

**La trace.** EMPLOI n'a pas de journal. La ligne d'un partage **accepté**
reste donc douze mois dans `public.guidage_emploi` : le guide, le frère, les
instants de la demande, de l'accord et de la fin. Aucun écran ne la lit ;
elle se consulte en base, à la demande. Une demande refusée, retirée ou
expirée n'a rien montré : sa ligne part au bout d'un jour.

**Ce que le miroir montre.** L'écart décrit plus haut n'existe pas ici
aujourd'hui : un administrateur d'EMPLOI lit déjà les fiches, les suivis, les
messages et les documents des candidats de toutes les loges — ce qu'un
référent peut afficher dans `/espace`. La vérification a porté sur ces quatre
lectures (`est_admin()` dans chacune), pas sur chaque écran un à un.

> ⚠️ **Si l'on ouvre un jour le guidage à un référent** (guider les référents
> de sa loge), cet écart revient : un référent ne lit que les candidats de sa
> loge, et verrait dans le miroir ceux qu'un autre affiche. Il faudra alors
> reprendre cette section et la fiche du registre (5 terdecies).

**Les pièces.**

- la base : `public.guidage_emploi` (fermée, RLS sans policy) ; fonctions
  `emploi_freres_a_guider`, `emploi_demander_guidage`,
  `emploi_repondre_guidage`, `emploi_terminer_guidage`, `emploi_guidage` ;
- les routes : `/api/guidage`, `/api/guidage/freres`, `/api/guidage/ecran`,
  `/api/guidage/repere` ;
- la page : `app/espace/guider/page.tsx` ; l'entrée du menu :
  `lib/navigation.ts` (`rolesAutorises: ['admin']`) ;
- la place de la fenêtre : `globals.css`, « EMPLOI — guider un frère » — en
  bas à gauche du contenu, après la colonne ; sur un téléphone, au-dessus de
  la barre d'onglets.

**Ce qui n'est pas fait.**

- **Un compte qui vient de se connecter compte comme présent deux minutes**,
  même s'il est parti dans une autre commission : il figure dans la liste, la
  demande part, mais il ne la voit pas et elle expire seule.
- **Chaque écran d'EMPLOI ouvert interroge le serveur toutes les cinq
  secondes** pour savoir si une demande l'attend (une vérification de session
  et une requête en base). Négligeable à l'échelle des référents ; à revoir si
  le nombre de comptes connectés change d'ordre de grandeur.
- **Les noms dans le code** : les trois composants restent sous
  `components/accompagnants/guidage/` et leurs classes CSS gardent le préfixe
  `accompagnants-`, bien qu'EMPLOI s'en serve. Les déplacer est un renommage
  sans effet à l'écran, à faire quand aucun autre chantier ne touche ces
  fichiers.

## Limites connues

- **Un seul conteneur.** Le relais vit dans la mémoire du processus web. Avec
  plusieurs conteneurs, il faudrait un relais partagé. Une mise en ligne
  pendant un partage le vide : le frère renvoie une page entière, l'écran
  revient en quelques secondes.
- **Un grand écran vu d'un téléphone est petit.** Le miroir réduit l'écran du
  frère à la largeur disponible, sans jamais l'agrandir. Pour guider, un
  ordinateur ou une tablette est préférable ; l'inverse (un téléphone vu d'un
  ordinateur) est parfaitement lisible.
- **Le personnage de l'aide** (dessiné dans un canvas) n'apparaît pas dans le
  miroir.
- **Le survol** n'est pas toujours rendu à l'identique.
- **Un frère malveillant** pourrait envoyer un faux écran au guide. Le cadre
  isolé empêche tout script ; il reste que le navigateur du guide irait
  chercher les images que ce faux écran désigne. Risque accepté : seuls des
  frères de la commission peuvent être guidés, et seulement après que le
  guide les a choisis.
- **Le guide ne prend pas la main** : il désigne, le frère clique (« Montrer
  où cliquer », plus haut).
- **L'anneau met deux à trois secondes à revenir dans le miroir.** La marque
  du guide comble l'attente, mais elle montre l'endroit du clic, pas l'élément
  retenu : c'est l'anneau qui dit quel bouton le frère voit entouré.
- **Sur un téléphone, la marque est grande** devant un écran d'ordinateur
  réduit : elle garde sa taille (28 px) quand le miroir rétrécit, et peut
  couvrir un petit bouton le temps que l'anneau revienne.
- **Désigner se fait à la souris ou au doigt**, pas au clavier : le miroir est
  une image de la page, on n'y circule pas avec la touche de tabulation.
- **Sur un téléphone, viser est difficile** quand l'écran du frère est grand :
  le miroir est réduit. Toucher près d'un bouton ne suffit pas, il faut le
  toucher ; mais toucher son texte ou son icône le désigne en entier.
- **Ce qui recouvre un élément le cache aussi au repère** : le guide désigne ce
  qu'il voit. Sur un téléphone, un bouton passé sous le bandeau du partage ne
  se désigne pas tant que le frère n'a pas fait défiler.

## Dans l'aide

Le bouton « Aide » de la commission a quatre parcours pour cet onglet : voir
l'écran d'un frère, pourquoi un frère n'est pas dans la liste, ce que le frère
voit et accepte, et arrêter. Le premier dit aussi qu'un clic dans l'écran du
frère y pose un repère. Ils reprennent les règles de cette page — l'accord,
les deux minutes, les 90 secondes, le repère — et un test les compare au code : changer
l'une d'elles demande de reprendre le texte (`docs/aide.md`, « L'onglet
« Guider un frère » »).

Dans EMPLOI, le bouton « Aide » a les quatre mêmes parcours, pour
l'administration seulement : ils partent de l'entrée de la famille
« Admin », disent la règle d'EMPLOI (référents et administrateurs connectés)
et la trace gardée douze mois, et sont comparés à la migration 0155
(`docs/aide.md`, « Mise à jour du 15 décembre 2026 »).

## Tests

- `supabase/tests/0150_guidage_des_accompagnants.test.sql` : qui guide qui,
  l'accord, le journal, les expirations, la table fermée.
- `apps/web/tests/accompagnants-guidage.test.ts` : la validation des envois,
  le relais (page entière, suite, reprise, silence, oubli, cloisonnement), et
  le repère — sa validation, son passage par le relais (rendu une fois,
  périmé, cloisonné), sa place à l'écran, et les garde-fous : la route vérifie
  la session puis le droit, rien ne clique chez le frère ; chez le guide, la
  ligne sous le titre du miroir, et la marque du clic (ôtée à l'arrivée de
  l'anneau de ce repère, seule sinon, sans envoi de plus).
- `apps/web/tests/aide.test.ts` : les ancres de l'onglet, et les textes de
  l'aide comparés à l'écran et à la migration — pour ACCOMPAGNANTS (0150) et
  pour EMPLOI (0155).
- `supabase/tests/0155_guidage_dans_emploi.test.sql` : EMPLOI — l'administrateur
  seul guide, la liste (ni soi, ni candidat, ni absent, ni compte sans
  EMPLOI), l'accord et sa trace, les expirations, le droit qui disparaît, un
  jour et douze mois de conservation, la table fermée.
- `apps/web/tests/guidage-emploi.test.ts` : EMPLOI — chaque route liée à son
  espace, la session avant la base, le frère seul dépose et le guide seul lit,
  les deux espaces cloisonnés dans le relais, l'entrée du menu réservée à
  l'administration, la page fermée aux autres, les mêmes délais qu'en 0150.
