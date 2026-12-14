# Guider un frère en voyant son écran

Demande de Ludo, 14 décembre 2026 (migration 0150). Dans la commission
ACCOMPAGNANTS, qui dirige la commission ou un pilote choisit un frère connecté
dans une liste ; le frère accepte, et son écran de l'espace Accompagnants
s'affiche chez celui qui le guide, jusqu'à ce que l'un des deux arrête.

Le vocabulaire : le **guide** est celui qui regarde ; le **frère** est celui
dont l'écran s'affiche.

## Ce que chacun voit

**Le guide** — onglet « Guider un frère » du menu :

1. la liste des frères connectés qu'il peut guider, avec « Voir son écran » ;
2. « En attente de l'accord de … », et « Retirer la demande » ;
3. l'écran du frère, en direct (une à deux secondes de retard), avec
   « Arrêter ». Le cadre est inerte : on regarde, on ne clique pas à la place
   du frère. Si le frère quitte l'espace, masque son onglet ou perd sa
   connexion, une ligne le dit ; l'écran reprend à son retour.

**Le frère** — sur tous les écrans de l'espace :

1. une fenêtre flottante, non modale : « … souhaite voir votre écran »,
   « Accepter » ou « Refuser ». Sans réponse, la demande expire en deux
   minutes ;
2. tant que le partage dure, un bandeau « … voit votre écran », avec
   « Arrêter ».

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
- **Un guidage à la fois** par personne, de chaque côté.
- **Seulement l'espace Accompagnants.** L'enregistrement n'existe que là :
  EMPLOI, le portail ou les autres onglets du navigateur ne sont jamais vus.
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
  le guide seul lit.
- **Les écrans** : `components/accompagnants/guidage/` — `EcranPartage`
  (frère), `OngletGuider` et `MiroirDEcran` (guide).

Le guide interroge une fois par seconde ; le frère envoie ce qui a changé au
plus tard 400 ms après. Une page entière pèse environ 300 Ko (la feuille de
styles y est incluse) ; la suite, quelques centaines d'octets par geste.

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
- **Le guide ne désigne rien** sur l'écran du frère : il voit, et explique de
  vive voix ou par le chat. Faire pointer le personnage de l'aide sur l'écran
  du frère serait un prolongement.

## Dans l'aide

Le bouton « Aide » de la commission a quatre parcours pour cet onglet : voir
l'écran d'un frère, pourquoi un frère n'est pas dans la liste, ce que le frère
voit et accepte, et arrêter. Ils reprennent les règles de cette page — l'accord,
les deux minutes, les 90 secondes — et un test les compare au code : changer
l'une d'elles demande de reprendre le texte (`docs/aide.md`, « L'onglet
« Guider un frère » »).

## Tests

- `supabase/tests/0150_guidage_des_accompagnants.test.sql` : qui guide qui,
  l'accord, le journal, les expirations, la table fermée.
- `apps/web/tests/accompagnants-guidage.test.ts` : la validation des envois,
  et le relais (page entière, suite, reprise, silence, oubli, cloisonnement).
- `apps/web/tests/aide.test.ts` : les ancres de l'onglet, et les textes de
  l'aide comparés à l'écran et à la migration.
