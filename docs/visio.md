# La visio des frères

Demande de Ludo, 14 décembre 2026 (migration 0154). Dans la commission
ACCOMPAGNANTS, les frères se réunissent en vidéo, à plusieurs, dans une salle
de la commission ou de leur département. On ne planifie rien et l'on n'invite
personne : on entre, on sort, et l'écran dit qui est là.

**Rien n'apparaît à l'écran tant que le serveur vidéo n'est pas installé** sur
le serveur : une commande, une fois, et deux ports à ouvrir — voir « Installer
la visio ».

Le vocabulaire : une **salle** est permanente — la commission, ou un
département ; la **réunion** est ce qui s'y passe tant qu'un frère y est. Le
**laissez-passer** est le jeton signé qui ouvre une salle, une seule, pendant
cinq minutes. Le **serveur vidéo** est le programme, installé à part sur le
serveur, par lequel passent l'image et le son.

## Ce que chacun voit

**L'onglet « Visio »** du menu, pour les frères seulement :

- « Salles de réunion » : chaque salle ouverte au frère, avec à qui elle
  s'adresse, combien de frères s'y trouvent et lesquels (photo ou initiales,
  prénom et nom) ;
- un bouton par salle : « Rejoindre » ; « Vous y êtes » dans celle où l'on
  est ; « Changer de salle » dans les autres tant qu'on est en réunion — il
  fait quitter l'une pour entrer dans l'autre ;
- « Salle pleine : 25 frères en réunion. » quand il n'y a plus de place, et
  « Présence indisponible pour l'instant. » quand le serveur vidéo ne répond
  pas : on peut alors entrer quand même.

**La fenêtre de la réunion**, ouverte par « Rejoindre » : flottante et non
modale, elle reste ouverte — et la réunion continue — quand on passe d'un
onglet à l'autre. C'est fait pour consulter un dossier en parlant.

| Taille | Où | Ce qu'on y voit |
| --- | --- | --- |
| ordinaire | à droite, sous le titre de l'écran ; se déplace par sa barre | quatre vignettes |
| agrandie | tout le contenu, à côté du menu ; « Échap » la ramène | neuf vignettes |
| réduite | une barre en bas de l'écran, avec le chat et l'aide | plus rien : on entend, et plus aucune image n'est reçue |

- Sa barre porte le nom de la salle, « Visio · 3 frères », et les deux boutons
  de taille.
- Quatre gestes, en bas : **Micro**, **Caméra**, **Écran** (partager son
  écran, sur ordinateur seulement) et **Quitter**. La barre réduite garde le
  micro et « Quitter », et montre la caméra et le partage tant qu'ils sont
  allumés : ce qui part de soi reste toujours sous les yeux.
- Quand un frère partage son écran, l'écran occupe la scène et quatre
  vignettes passent en bande.
- Les frères qui n'ont pas de vignette sont en marge, en photo (dix au plus,
  puis « +N »).
- **Qui a une vignette**, quand ils sont plus nombreux que les places : une
  caméra allumée passe devant une caméra éteinte ; à caméras égales, celui qui
  vient de parler passe devant celui qui s'est tu depuis le plus longtemps.
  L'écran ne danse pas : qui y est y reste, à sa place, tant que personne de
  plus digne n'attend. Sa propre image, caméra allumée, ne cède jamais.
- Les messages de la fenêtre : « Vous êtes seul dans la salle pour
  l'instant : elle reste ouverte. », « La liaison a faibli : reprise en
  cours… », « Activer le son » quand le navigateur attend un geste pour
  diffuser le son, et la raison pour laquelle un micro ou une caméra n'a pas
  démarré.
- Quand la réunion s'arrête sans qu'on l'ait quittée, la fenêtre dit pourquoi
  et propose « Rejoindre de nouveau ».

**Sur un téléphone** (736 px de large au plus), la fenêtre ordinaire occupe
l'écran et « agrandie » n'existe pas. **Sur un téléphone ou une tablette**, le
geste « Écran » n'apparaît pas : leurs navigateurs ne savent pas partager
l'écran.

**Quitter l'espace Accompagnants, ou recharger la page, fait quitter la
réunion.** Rejoindre la même salle depuis un second appareil fait sortir le
premier, qui le lit : « Vous avez rejoint cette réunion depuis un autre
appareil ou un autre onglet : elle continue là-bas. »

## Qui entre où

| La salle | Qui y entre |
| --- | --- |
| « Commission » | tous les frères de la commission |
| « Gironde », « Landes », « Lot-et-Garonne », « Pays Basque », « Béarn » | les frères qui ont un rôle dans ce département (pilote, parrain, coach, expert), et qui dirige la commission (responsable, administrateur qui a la case) |

Un frère de deux départements a les deux salles. **Jamais un candidat** : il
n'a ni l'onglet ni aucune salle, et la base ne lui rend rien. Un frère retiré
de la commission n'a plus de salle.

On ne voit qui est en réunion que **là où l'on peut entrer** : un parrain de
Gironde ne sait pas qui est dans la salle des Landes.

La règle est dans la base (`accompagnants.salles_de_visio`), pas dans l'écran.
Une seule règle, lue par la liste des salles et par l'entrée : l'écran qui
montre et la porte qui ouvre ne peuvent pas diverger.

## Les garde-fous

- **Micro et caméra coupés à l'entrée.** Rien ne part tant que le frère ne l'a
  pas demandé.
- **Rien n'est enregistré.** Ni l'image, ni la voix, ni l'écran partagé. Rien
  n'est écrit en base — la migration ne crée aucune table — et entrer en
  réunion n'est pas inscrit au journal : il ne reste aucune trace de qui s'est
  réuni, ni quand. Le serveur vidéo n'a pas de disque où écrire (« Ce que le
  serveur vidéo retient »).
- **Le nom affiché vient de la base**, jamais de l'écran : il est scellé dans
  le laissez-passer, et le frère ne peut pas le changer en réunion.
- **Le laissez-passer** vaut pour une salle, cinq minutes — le temps d'entrer.
  Le secret qui le signe ne quitte pas le serveur.
- **Aucun tiers.** Le navigateur ne parle qu'à notre serveur. Deux réglages y
  veillent, parce que la bibliothèque comme le serveur vidéo iraient sinon
  demander leur adresse publique à des serveurs de Google : `iceServers` vide
  côté navigateur, `use_external_ip: false` côté serveur vidéo. Vérifié sur
  une réunion : le navigateur ne demande rien hors du site, et le serveur
  vidéo ne cherche à joindre aucun autre nom.
- **Vingt-cinq places par salle.** L'application refuse la suivante, en
  clair ; le serveur vidéo tient la même limite.
- **Seulement sa voix, son image, son écran.** Pas le son de l'ordinateur, que
  le partage d'écran ne porte pas ; pas de messages entre navigateurs — le
  chat des frères existe déjà.
- **Chiffré en transit** : l'entrée dans la salle en HTTPS, l'image et le son
  en DTLS-SRTP. ⚠️ Ce n'est pas un chiffrement de bout en bout : le serveur
  vidéo — le nôtre — relaie l'image et le son, et les voit donc en clair.

## Comment ça marche

```
navigateur ──POST /api/accompagnants/visio/jeton──▶ HERACLES ──▶ la base : cette salle
    │                                                  │           lui est-elle ouverte ?
    │◀──────────── laissez-passer (5 min) ─────────────┘
    │
    ├── wss://<site>/livekit ──▶ façade (Nginx ou Traefik) ──▶ serveur vidéo   l'entrée
    └── UDP 7882, à défaut TCP 7881 ─────────────────────────▶ serveur vidéo   l'image, le son
```

Le serveur vidéo ne connaît personne : il laisse entrer quiconque présente un
laissez-passer signé avec le secret qu'il partage avec HERACLES. **C'est donc
HERACLES qui décide qui entre**, et il ne signe que ce que la base lui rend.

- **La base** (migration 0154) : aucune table. `accompagnants.salles_de_visio`
  porte la règle ; `accompagnants_salles_de_visio()` liste les salles de la
  personne connectée ; `accompagnants_entrer_en_visio(salle)` rend son compte,
  son prénom, son nom et si elle a une photo — ou rien, si la salle ne lui est
  pas ouverte.
- **Les routes** vérifient la session, puis appellent la base **avec** cette
  session, jamais avec `service_role` :
  - `GET /api/accompagnants/visio/salles` — les salles du frère, et qui s'y
    trouve ;
  - `POST /api/accompagnants/visio/jeton` — le laissez-passer d'une salle ;
    403 si elle ne lui est pas ouverte, 409 si elle est pleine, 503 tant que
    la visio n'est pas installée.
- **Le laissez-passer** (`lib/accompagnants-visio-serveur.ts`) est un JWT signé
  en HS256 par `node:crypto`, sans bibliothèque : l'identité est l'identifiant
  du compte, le nom celui de la base, les droits ceux d'une seule salle —
  entrer, publier micro, caméra et écran, recevoir les autres.
- **La présence** : HERACLES demande au serveur vidéo qui est dans une salle
  (`ListParticipants`), avec un jeton de trente secondes qui ne vaut que pour
  cette salle. La réponse est gardée quatre secondes, pour que vingt frères
  qui regardent l'onglet ne posent pas vingt fois la question. L'onglet relit
  toutes les dix secondes tant qu'il est à l'écran. Un serveur vidéo muet vaut
  « indisponible », jamais « personne ».
- **Les écrans** : `components/accompagnants/visio/` — `OngletVisio`,
  `FenetreDeVisio`, `Pictos`. Ce que l'écran et les routes partagent — les
  salles, les phrases, qui est à l'écran, la grille — est dans
  `lib/accompagnants-visio.ts` ; ce que l'onglet et la fenêtre se disent, dans
  `lib/accompagnants-visio-reunion.ts`.
- **La bibliothèque** `livekit-client` (2.26, licence Apache 2.0) n'est
  chargée qu'à la première entrée en réunion : elle ne pèse sur aucun autre
  écran d'HERACLES.
- **Le serveur vidéo** est un LiveKit (1.14, licence Apache 2.0), libre et
  hébergé chez nous : un seul conteneur, `heracles-visio`, dans son propre
  projet Docker. Il relaie l'image et le son sans les transformer.

Trois réglages relient l'application au serveur vidéo, dans `.env.essai` :
`VISIO_URL` (`wss://<site>/livekit`), `VISIO_CLE` et `VISIO_SECRET`. Sans les
trois, l'onglet n'existe pas et les routes répondent 503. Ils ne se
renseignent pas à la main : c'est le script d'installation qui les pose.

### Ce qui borne le débit

Chaque caméra est envoyée en trois finesses — 320 × 180, 640 × 360 et
jusqu'à 960 × 540 —, et le serveur vidéo ne transmet à chacun que celle qui
convient à sa vignette. La règle est écrite dans le code (`qualitePour`), et non
laissée au navigateur, pour que le débit soit prévisible :

| Ce que la fenêtre montre | Finesse reçue |
| --- | --- |
| agrandie, une vignette | haute |
| agrandie, deux à quatre vignettes | moyenne |
| agrandie, cinq à neuf vignettes | basse |
| ordinaire, une vignette | moyenne |
| ordinaire, deux à quatre vignettes | basse |
| un écran partagé | l'écran (1 Mbit/s et 8 images par seconde au plus), et quatre vignettes en basse |
| réduite, ou onglet du navigateur caché | aucune image |

Une finesse que personne ne regarde n'est pas envoyée par le navigateur du
frère.

## Ce que le serveur vidéo retient

**De l'image et du son : rien.** Il les relaie et ne les écrit nulle part. Son
conteneur est en lecture seule, sans volume où écrire, et aucun service
d'enregistrement n'est installé. Une salle n'existe dans sa mémoire que tant
qu'un frère y est.

**Son journal**, lui, est sur le disque du serveur : trois fichiers de dix
mégaoctets au plus, puis les plus anciens s'effacent.

- Au réglage ordinaire (`warn`), **il n'écrit rien quand tout va bien** —
  vérifié : une réunion n'y laisse aucune ligne. Un avertissement, s'il en
  survient un, peut nommer la salle et l'identifiant de compte concernés.
- Au réglage bavard (`HERACLES_VISIO_JOURNAL=info`, pour chercher une panne),
  il écrit pour chaque frère : l'identifiant de son compte, la salle, l'instant
  de son entrée et de sa sortie, la durée, son adresse IP, son navigateur et
  son système, et l'instant où il allume micro ou caméra. **Pas son nom**, ni
  image, ni son. C'est une trace de qui s'est réuni : on ne le laisse pas en
  place (« Au quotidien », chercher une panne).

**Le laissez-passer voyage dans l'adresse** de la connexion
(`?access_token=…`). Avec Nginx, cette adresse ne s'écrit dans aucun journal
(`access_log off` sur `/livekit/`, vérifié). ⚠️ Avec Traefik, elle s'y écrit
si ses journaux d'accès sont activés. Le laissez-passer n'y vaut que cinq
minutes et pour une salle, mais il porte l'identifiant et le nom du frère :
la ligne dit qui est entré, et d'où.

**L'adresse IP** de chaque frère est vue par le serveur vidéo, comme par tout
serveur. Elle n'est pas montrée aux autres frères : chacun n'est relié qu'au
serveur.

## Installer la visio

À faire **une fois**, sur le serveur, après la mise en ligne de la version qui
porte la visio. L'installation recrée le conteneur de l'application à la fin :
le site s'interrompt quelques secondes.

```bash
sudo /opt/heracles-essai-depot/infra/essai/installer-visio.sh
```

Puis, **à la main** — le script ne peut pas le faire : ouvrir en entrée, dans
le pare-feu du serveur chez l'hébergeur,

| Port | Protocole | Ce qui y passe |
| --- | --- | --- |
| 7881 | TCP | l'image et le son, quand l'UDP ne passe pas |
| 7882 | UDP | l'image et le son |

**Ce pare-feu est actif** sur le serveur d'HERACLES (constaté le 15 décembre
2026) : il refuse tout ce qu'aucune de ses règles n'accepte. Chez Hostinger,
dans hPanel :

1. **VPS**, le serveur, puis **Sécurité › Pare-feu** ;
2. sur le pare-feu actif — son interrupteur est allumé —, **⋮ › Modifier** :
   la page « Configuration du pare-feu » s'ouvre ;
3. dans « Ajout d'une règle de pare-feu », ajouter deux règles, sans toucher à
   celles qui sont déjà là : **Accepter · TCP · 7881 · N'importe où**, puis
   **Accepter · UDP · 7882 · N'importe où**, chacune par **Ajouter une
   règle**. La liste les montre ensuite en anglais : `Accept`, `Any` ;
4. cliquer sur **Appliquer les modifications** si hPanel le propose : d'ici
   là, le serveur garde les anciennes règles. Compter ensuite deux minutes.

**Le protocole compte** : le 7882 est en UDP. Le 15 décembre 2026, sa règle
avait d'abord été saisie en TCP. Et **pas de second pare-feu** : un serveur
n'en a qu'un d'actif à la fois, et un pare-feu neuf qui n'aurait que ces deux
règles couperait le site et l'accès SSH.

Sans ces deux ports, ni l'image ni le son ne passent : après une quinzaine
de secondes de « Connexion à la salle… », chacun lit « La liaison vidéo n'a
pas pu s'établir : le réseau où vous êtes bloque peut-être la visio… »
(vérifié). **Si tout le monde lit ce message, ce sont les ports.** Un
pare-feu `ufw` posé sur le serveur ne filtre pas ces deux ports : Docker les
publie sans passer par lui. Seul le pare-feu de l'hébergeur compte.

### Ce que fait le script, dans l'ordre

1. **Vérifie** qu'HERACLES est installé, que la version déployée porte la
   visio, et quelle façade sert le site (celle que `deployer.sh` a reconnue).
2. **S'assure que les trois ports sont libres** : 7880 (local), 7881, 7882.
3. **Trouve l'adresse publique** : l'adresse IPv4 où mène le nom du site, qui
   doit être une adresse de la machine. Elle est écrite dans la configuration
   du serveur vidéo, qui l'annonce aux navigateurs.
4. **Fabrique la clé et le secret**, sur place (`openssl rand`), et les range
   aussitôt dans `.env.essai` : une relance les retrouve au lieu d'en refaire.
5. **Écrit la configuration** dans `/opt/heracles-visio` : `livekit.yaml` (en
   600 : il porte le secret), `.env` (sans secret) et `docker-compose.yml`,
   copié de `infra/docker-compose.visio.yml`.
6. **Démarre le serveur vidéo** et attend qu'il réponde. L'image, épinglée par
   son empreinte, n'est téléchargée que si elle manque.
7. **Le déclare à la façade**, sous `https://<site>/livekit/` :
   - Traefik le découvre par les étiquettes du conteneur ;
   - pour Nginx, le script écrit `/etc/nginx/heracles-visio.conf` et, dans une
     configuration écrite avant la visio, pose la ligne qui l'inclut — après
     en avoir gardé une copie, `heracles-essai.avant-visio-<horodatage>`. Si
     `nginx -t` refuse l'ensemble, il retire ce qu'il vient de poser et
     s'arrête.
8. **Vérifie de l'extérieur** que `https://<site>/livekit/` répond. Sinon il
   s'arrête là, et **l'application n'a pas été touchée**.
9. **Donne l'adresse à l'application** (`VISIO_URL`), qui redémarre et montre
   l'onglet « Visio ». Dernière preuve, prise dans le conteneur de
   l'application : elle joint le serveur vidéo et s'y fait reconnaître.

`VISIO_URL` est écrite en dernier, et c'est elle qui fait apparaître
l'onglet : **une installation qui échoue en route ne montre rien aux frères.**

Le script est **rejouable** : rien n'est fabriqué deux fois, et le serveur
vidéo ne redémarre que si quelque chose a changé pour lui.

### Vérifier

**Le port TCP**, depuis un autre poste — jamais depuis le serveur, ni dans une
session SSH ouverte sur lui : le test ne traverserait pas le pare-feu de
l'hébergeur.

```bash
nc -vz oaf-heracles.fr 7881        # macOS, Linux → « succeeded »
```

Sous Windows, dans PowerShell :

```powershell
Test-NetConnection oaf-heracles.fr -Port 7881    # → TcpTestSucceeded : True
```

Une réponse qui se fait attendre, puis un échec : les paquets sont jetés en
route. Pour savoir où, écouter sur le serveur pendant qu'on relance le test
depuis le poste :

```bash
sudo timeout 60 tcpdump -ni any -c 6 tcp port 7881
```

`0 packets captured` : les paquets n'arrivent pas jusqu'au serveur. C'est le
pare-feu de l'hébergeur, à moins que le réseau du poste ne bloque lui-même ce
port à la sortie, comme certains réseaux d'entreprise : refaire le test depuis
un autre réseau tranche. Des lignes `… > <adresse>.7881: Flags [S]` : ils
arrivent, et c'est le serveur lui-même qui les jette.

**L'UDP** ne se vérifie pas ainsi. La vraie preuve se fait **à deux, sur deux
appareils**, dont un hors du réseau du premier (un téléphone en 4G) :
Accompagnants › Visio › Rejoindre, micro et caméra allumés — on se voit et
l'on s'entend. Pendant l'appel, sur le serveur :

```bash
sudo timeout 60 tcpdump -ni any -c 10 udp port 7882
```

Des lignes `UDP, length …` : l'image et le son passent par l'UDP, comme
prévu. `0 packets captured` alors que la visio marche : elle s'est rabattue
sur le TCP 7881, moins fluide. Le plus souvent, la règle du 7882 n'est pas en
UDP, ou pas encore appliquée.

### Quand le script s'arrête

Il dit pourquoi, et ce qui n'a pas changé. On corrige, puis on le relance : il
reprend où il s'est arrêté.

| Ce qu'il dit | Ce que c'est | Ce qu'on fait |
| --- | --- | --- |
| « … n'a pas encore la version qui porte la visio » | la fusion n'est pas encore déployée | attendre le déploiement automatique |
| « Le port … est déjà publié par le conteneur … », ou « tenu par un service du système » | un autre programme occupe un des trois ports | le libérer |
| « … mène à …, qui n'est pas une adresse de ce serveur » | le serveur est derrière une traduction d'adresse, ou le nom passe par un intermédiaire | `sudo HERACLES_VISIO_IP=<adresse IPv4> …/installer-visio.sh` |
| « L'image du serveur vidéo ne se télécharge pas » | le registre de Docker limite les téléchargements | relancer un peu plus tard |
| « nginx -t échoue » | une erreur dans la configuration de Nginx, parfois celle d'un autre site | la corriger ; le script a retiré ce qu'il avait posé |
| « https://…/livekit/ ne répond pas comme attendu » | la façade ne mène pas au serveur vidéo | suivre les pistes qu'il affiche |
| « L'application ne joint pas le serveur vidéo » | 401 : le secret diffère ; 404 : la façade ; autre : le conteneur ne joint pas le site | relancer ; sinon `--retirer`, le temps de comprendre |

## Au quotidien

- **Une mise en ligne d'HERACLES ne touche pas à la visio.** Le serveur vidéo
  est seul dans son projet Docker, que `mettre-a-jour.sh` ne connaît pas : une
  réunion en cours continue pendant que l'application redémarre (vérifié).
  Seules l'entrée dans une salle et la présence attendent son retour.
- **Après un redémarrage du serveur**, les deux conteneurs repartent seuls.
- **Voir ce que dit le serveur vidéo** : `docker logs --tail 50 heracles-visio`.
- **Changement d'adresse IP du serveur** : relancer le script. Il réécrit
  l'adresse annoncée et redémarre le serveur vidéo.
- **Changement de domaine** : `changer-de-domaine.sh` s'en charge. `VISIO_URL`
  suit le nouveau nom, et le script d'installation est rejoué à la fin
  (`docs/changer-de-domaine.md`).
- **Monter de version** : changer l'étiquette **et** l'empreinte de l'image
  dans `infra/docker-compose.visio.yml`, fusionner, puis relancer le script.
  Vérifier d'abord que `livekit-client` et le serveur s'accordent.
- **Chercher une panne** : le journal bavard, le temps de la reproduire, puis
  le retour au réglage ordinaire. La troisième commande refait le conteneur,
  ce qui efface les lignes déjà écrites.

  ```bash
  sudo HERACLES_VISIO_JOURNAL=info /opt/heracles-essai-depot/infra/essai/installer-visio.sh
  sudo /opt/heracles-essai-depot/infra/essai/installer-visio.sh
  cd /opt/heracles-visio && sudo docker compose -p heracles-visio up -d --force-recreate
  ```

- **Retirer la visio** : l'onglet disparaît, le serveur vidéo s'arrête, sa
  configuration est effacée. Rien n'est perdu : la visio ne garde rien.

  ```bash
  sudo /opt/heracles-essai-depot/infra/essai/installer-visio.sh --retirer
  ```

- **Sauvegarde** : rien à sauvegarder de plus. `sauvegarder.sh --avec-secrets`
  emporte `.env.essai`, donc la clé et le secret. Sur une machine refaite à
  neuf, relancer le script d'installation : il les reprend et refait le reste.

⚠️ **Tout redémarrage du serveur vidéo fait sortir tout le monde des salles.**
Le script le dit quand il en provoque un. On le relance en dehors d'une
réunion.

## La charge sur le serveur

Le serveur est partagé avec le reste d'HERACLES et avec MyCollabus. Le
conteneur du serveur vidéo est plafonné à la moitié des cœurs de la machine
et à 1 Go de mémoire : au-delà, c'est la vidéo qui saccade, pas le site.

Ordres de grandeur, **calculés et non mesurés** :

- un frère reçoit au plus 1,5 à 1,7 Mbit/s — neuf vignettes en basse, ou un
  écran partagé et sa bande ; en fenêtre ordinaire, trois fois moins. Sur un
  forfait mobile, une heure de réunion agrandie pèse de l'ordre de 0,7 Go ;
- une salle pleine, vingt-cinq frères en fenêtre agrandie : 40 à 60 Mbit/s
  sortants du serveur.

À surveiller lors des premières réunions nombreuses : le débit sortant du
serveur, et la réactivité du site pendant la réunion.

## Limites connues

- **Pas de relais.** L'image et le son vont du navigateur au serveur par les
  ports 7882 ou 7881. Un réseau qui ne laisse sortir que le port 443 — certaines
  entreprises, certains Wi-Fi publics — ne passe pas, et le frère lit pourquoi.
  Y remédier demande un relais TURN sur le port 443, donc un nom ou une
  adresse à part : ce port est celui du site.
- **IPv4 seulement.** Le serveur vidéo n'annonce qu'une adresse IPv4.
- **Le son sur Safari** attend un geste : la fenêtre propose « Activer le
  son ». Le mécanisme est éprouvé sur un navigateur de test, pas sur un vrai
  Safari d'iPad, d'iPhone ou de Mac.
- **Un frère retiré de la commission reste dans la réunion où il est**, jusqu'à
  ce qu'il la quitte : le droit n'est vérifié qu'à l'entrée. Il n'obtient plus
  de laissez-passer ensuite. Un prolongement le sortirait à la suppression
  (`RemoveParticipant`, et `token_revocation` côté serveur vidéo).
- **Personne ne modère.** Nul ne peut couper le micro d'un autre ni le sortir
  de la salle.
- **La présence a jusqu'à dix secondes de retard**, et un frère dont la
  connexion tombe brutalement reste listé vingt à trente secondes.
- **Si l'application ne joint pas le serveur vidéo**, on entre quand même : la
  limite de vingt-cinq n'est alors tenue que par le serveur vidéo, et le
  vingt-sixième lit « Le serveur vidéo n'a pas ouvert la salle. »
- **Une seule caméra** : pas de bascule entre la caméra avant et la caméra
  arrière d'un téléphone, ni de choix du micro.
- **Les fenêtres se partagent le même côté de l'écran.** La réunion, le chat
  et l'aide s'ouvrent à droite : la dernière touchée passe devant. Sur un
  téléphone, ouvrir la réunion referme le chat et l'aide.
- **Le guidage ne transporte ni l'image ni le son** : le guide qui regarde
  l'écran d'un frère en réunion voit la fenêtre comme lui — les noms des
  présents, les micros ouverts ou coupés — et n'entend rien
  (`docs/guidage.md`). À la place de l'image d'une caméra ou d'un écran
  partagé, son miroir montre une vignette sombre, où le navigateur dessine
  les commandes d'un lecteur vide. Son repère, lui, passe devant la
  fenêtre : il peut désigner un bouton de la réunion.
- **Avec Traefik**, deux points : le laissez-passer figure dans ses journaux
  d'accès s'ils sont activés ; et pendant un changement de domaine, la visio
  est indisponible quelques minutes. Le serveur vidéo se déclare à Traefik
  comme l'application le fait déjà — par les étiquettes de son conteneur,
  sans réseau Docker commun : là où Traefik sert l'application, il sert aussi
  la visio. Dans le cas contraire, la vérification de l'extérieur arrête
  l'installation avant que l'onglet n'apparaisse.

**Ce qui n'existe pas** (rien n'a été ajouté sans demande) : pas de
planification ni d'invitation, pas de notification quand une réunion commence,
pas d'enregistrement, pas de main levée, pas de fond flouté, pas de salle
privée à deux, pas de discussion écrite dans la réunion.

## Dans l'aide

Aucun parcours de l'aide ne porte sur la visio, et l'onglet ne porte aucune
ancre `data-aide` : rien n'a été ajouté sans demande (`docs/aide.md`).

## Tests

- `supabase/tests/0154_visio_des_accompagnants.test.sql` : qui a quelles
  salles — qui dirige, le frère d'un département, celui de deux, le rôle de
  candidat seul, le frère retiré, l'anonyme —, et ce que l'entrée rend.
- `apps/web/tests/accompagnants-visio.test.ts` : les salles, la lecture
  tolérante de ce qui revient de la base et du serveur vidéo, les phrases de
  l'écran, qui est à l'écran, la grille, les réglages, le laissez-passer (ses
  droits, sa durée, sa signature), la présence (mémoire, silence du serveur
  vidéo), et **l'installation** : les ports, le chemin `/livekit/`, les vingt-
  cinq places et les trois réglages y sont comparés entre l'application, la
  composition, le script et le modèle Nginx — changer l'un sans l'autre casse
  le test.

## Ce qui a été éprouvé, et ce qui ne l'a pas été

**Éprouvé les 14 et 15 décembre 2026**, sur un banc d'essai — des navigateurs
Chromium pilotés, caméras et micros simulés, un vrai serveur vidéo en
conteneur :

- des réunions à deux, à trois et à douze : image reçue, son en lecture,
  partage d'écran, changement de salle, second appareil, salle pleine, serveur
  vidéo arrêté avant l'entrée puis pendant la réunion, et une liaison vidéo
  impossible — ports fermés, réseau limité —, dite au frère après seize
  secondes ;
- l'écran aux trois largeurs — téléphone (375 px), tablette (820 px),
  ordinateur —, en clair et en sombre, et la fenêtre à ses trois tailles ;
- le script d'installation derrière Traefik (3.6 et 2.11) et derrière Nginx
  (1.24) : installation, second passage sans effet, retrait, et ses arrêts —
  port pris, adresse qui mène ailleurs, façade muette, `nginx -t` en échec,
  application qui ne joint pas le serveur vidéo ;
- à travers la façade : aucune requête hors du site, aucun serveur tiers dans
  la liaison, et une mise en ligne d'HERACLES pendant une réunion, qui
  continue.
- le guidage pendant une réunion (`docs/guidage.md`), aux trois largeurs : la
  fenêtre de réunion se range au-dessus de la demande puis du bandeau « …
  voit votre écran », le miroir du guide montre la fenêtre et les noms sans
  image ni son, son repère se pose sur un bouton de la réunion, devant la
  fenêtre, et le clic du frère passe au travers.

**Éprouvé le 15 décembre 2026 sur le serveur en service** : l'installation
derrière Traefik, l'image de l'application construite avec la bibliothèque
vidéo, les règles ajoutées au pare-feu de l'hébergeur, et le port 7881 joint
depuis un poste extérieur.

**Pas éprouvé**, faute de pouvoir le faire d'ici :

- le passage de l'image et du son par l'UDP (7882) plutôt que par le repli
  TCP : le contrôle par `tcpdump` décrit plus haut reste à faire ;
- un vrai Safari (iPad, iPhone, Mac), de vraies caméras et de vrais micros ;
- une salle de plus de douze frères, et la charge réelle sur le serveur.
