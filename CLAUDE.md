# HERACLES

Application d'accompagnement vers l'emploi : des **candidats** en recherche d'emploi,
d'alternance ou de stage sont suivis par des **référents** et des **parrains**, rattachés à des
**loges**. Elle remplace une application Bubble existante (`heracles-42268`), dont le modèle de
données a été repris.

## ⏳ Échéance : 5 décembre 2026

HERACLES doit être **en ligne et en service le 5 décembre 2026**, en remplacement de
l'application Bubble. Jalons visés (détail et marges dans le cadrage, § 10) :

| Fin | Lot |
| --- | --- |
| août | 2 — reprise des données Bubble |
| septembre | 3 — la fiche candidat |
| octobre | 4 — les offres d'emploi |
| 14 novembre | 5 — la loge et l'administration |
| 21 novembre | 6 — mise en ligne, puis deux semaines de vérification |
| **5 décembre** | **bascule depuis Bubble** |

Toute décision qui décale un lot doit être signalée : la date de bascule, elle, ne bouge pas.

## Où l'on travaille : HERACLES, jamais Bubble

| Site | Adresse | Ce qu'on y fait |
| --- | --- | --- |
| **HERACLES** | `oaf-heracles.fr` — API `api.oaf-heracles.fr` | toutes les modifications demandées |
| **Bubble** | `heracles-42268.bubbleapps.io` | **rien** — on n'y modifie rien ; ses données sont relues par la reprise complète rétablie le 26 novembre 2026 |

**Depuis le 27 novembre 2026, HERACLES est sur `oaf-heracles.fr`**, l'ancien domaine de
Bubble. La bascule de domaine a été faite ce jour-là, en avance sur le 5 décembre, avec
`infra/essai/changer-de-domaine.sh` (`docs/changer-de-domaine.md`).

- `essai.oaf-heracles.cloud` et `www.oaf-heracles.fr` renvoient vers `oaf-heracles.fr`, chemin
  compris : les liens déjà envoyés aboutissent toujours.
- La zone DNS de `oaf-heracles.fr` est chez **IONOS** ; celle de `oaf-heracles.cloud`, chez
  Hostinger. L'entrée `essai` de `oaf-heracles.cloud` reste : elle porte la redirection, le
  déploiement automatique et la sauvegarde du Mac.
- Sur le serveur, l'instance garde ses noms internes d'essai (`heracles-essai`,
  `/opt/heracles-essai-depot`, ports 3003 et 8101). Ils ne désignent plus un site de test :
  c'est l'instance en service, avec ses données réelles.

Une demande de modification vise **toujours** HERACLES. L'application Bubble ne se modifie en
aucun cas : ni ses données, ni ses réglages, ni ses écrans. Elle reste telle qu'elle est,
joignable à son adresse d'origine, jusqu'à son arrêt. L'abandon de la reprise, décidé le
24 novembre 2026, a été annulé le 26 : une reprise complète (`reprendre-bubble.sh --fichiers`)
peut être rejouée. Elle lit Bubble à son adresse d'origine, jamais `oaf-heracles.fr`, et
remplace sur les fiches communes ce que Bubble renseigne.

## Langue

**Toutes les réponses sont rédigées en français.** Cela vaut pour les messages de discussion,
les messages de commit, les descriptions de pull request, les commentaires du code et la
documentation.

## Vocabulaire — un mot, une chose

Ces mots viennent de l'application existante. Ils s'emploient partout, à l'identique : dans
l'interface, dans le code, dans les noms de tables et de colonnes.

| Mot | Ce qu'il désigne |
| --- | --- |
| **candidat** | la personne accompagnée, en recherche d'emploi, d'alternance ou de stage |
| **référent** | celui qui suit le candidat dans la durée |
| **parrain** | celui qui présente le candidat et l'introduit |
| **loge** | le groupe local auquel se rattachent référents, candidats et documents |
| **loge du réseau** | l'une des 73 loges extérieures à l'application, dont le Secrétaire coche les secteurs d'activité par un lien personnel — ce n'est **pas** une « loge ». **À l'écran : « Loges de Guyenne et Gascogne »** (« une loge de Guyenne et Gascogne ») ; le code, les tables et les adresses gardent `loge_du_reseau`, pour que les liens déjà envoyés restent valables |
| **offre** | une offre d'emploi, alimentée depuis France Travail |
| **commission** | l'un des six domaines d'HERACLES : Emploi, Santé, Juridique, Logement, Aidants, Accompagnants (ces deux derniers sont distincts). Un compte en ouvre une ou plusieurs. **Attention :** dans Emploi, « la commission » désigne aussi la réunion mensuelle (compte rendu, affiche) — les libellés existants ne changent pas ; dans le code, `commission` (type SQL, `lib/commissions.ts`) est toujours le domaine |

Ne jamais écrire « chercheur », « demandeur d'emploi » ou « utilisateur » à la place de
« candidat ». Un vocabulaire flottant finit toujours par produire deux tables pour la même
chose.

## Sécurité — la règle qui prime sur les autres

L'application manipule des données personnelles de personnes vulnérables : parcours,
coordonnées, CV, et l'appartenance à une organisation. L'application d'origine les exposait à
tout Internet ; c'est précisément ce qu'il ne faut pas reproduire.

1. **Fermé par défaut.** Toute table porte `enable row level security`. Une policy ne s'ajoute
   qu'avec l'écran qui la justifie, et jamais plus large que cet écran.
2. **La RLS est le contrôle d'accès**, pas un filtre écrit dans une page. Une requête serveur
   qui « oublie » son `where` ne doit rien renvoyer de plus.
3. **`service_role` seulement après avoir vérifié les droits.** Cette clé contourne la RLS :
   d'abord la session, ensuite le contrôle métier, alors seulement `supabaseAdmin()`.
4. **Aucune donnée réelle dans le dépôt.** Ni export, ni copie de fiche, ni capture. Les tests
   fabriquent leurs propres données.
5. **Aucun secret dans le dépôt.** `.env` est ignoré ; `.env.example` ne contient que des
   valeurs d'exemple.

## Base de données

- Les migrations vivent dans `supabase/migrations/NNNN_nom.sql`, numérotées sur quatre
  chiffres, à la suite.
- **Idempotentes** : `if not exists`, `drop policy if exists` avant `create policy`,
  `on conflict do nothing` pour les seeds. Une migration doit pouvoir se rejouer.
- En-tête commentée : ce que ça change, et pourquoi.
- Schéma `public.` explicite.
- Toute table qui touche à une personne : RLS activée dans la migration qui la crée.
- **Toute migration s'accompagne de son test** dans `supabase/tests/NNNN_nom.test.sql`.

Avant tout commit touchant à la base :

```bash
./supabase/tests/executer.sh          # harnais + migrations + tests, base jetable
```

Le harnais (`supabase/tests/harnais.sql`) reconstitue le minimum de Supabase — schéma `auth`,
`auth.uid()`, rôles `anon` / `authenticated` / `service_role` — ce qui permet d'éprouver la RLS
sur un PostgreSQL nu, sans lancer les dix conteneurs de la pile.

Un test de RLS se joue **en devenant l'utilisateur** :

```sql
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"<uuid>"}';
  -- ce que cette personne voit, et rien d'autre
commit;
```

## Application web

- `apps/web`, Next.js en App Router, TypeScript.
- **`proxy.ts`, pas `middleware.ts`** : depuis Next.js 16.2 l'ancienne convention est dépréciée.
- Next.js de ce dépôt embarque sa documentation dans `node_modules/next/dist/docs/` : la lire
  avant d'inventer une convention de route ou de fichier.
- Routes serveur : session vérifiée d'abord, `supabaseServer()` (donc RLS) par défaut.
- Validation des entrées avec `zod`, messages d'erreur en français.
- Messages d'erreur d'authentification volontairement neutres : ne jamais révéler qu'une
  adresse est inscrite.

Avant tout commit touchant à l'application :

```bash
cd apps/web && npm run lint && npx tsc --noEmit -p . && npm test && npm run build
```

Vitest exécute les tests sans contrôler leurs types : c'est `tsc` qui les
vérifie. Avec Next.js 16.5.1, `next build` lance lui aussi le `tsc` du projet,
tests compris : une erreur de type dans un test arrête donc la construction,
celle de l'image du serveur comprise. Le CI fait la même vérification, dans le
même ordre.

## ACCOMPAGNANTS : sur tous les écrans

**Règle de Ludo, 12 décembre 2026 :** tout ce qui se fait sur la commission
ACCOMPAGNANTS (ajout, modification, suppression) doit fonctionner sur
**téléphone, tablette et ordinateur**. Un écran, un menu ou une fenêtre de la
commission qui n'a pas été vérifié sur une largeur de téléphone (environ
375 px) et de tablette (environ 820 px) n'est pas terminé.

## L'écran ne change pas sans qu'on l'ait demandé

**Toute modification visuelle se demande avant de se faire.** Ajouter un élément, en retirer
un, en afficher un, en masquer un, en déplacer un, remplacer un libellé par une icône, changer
un ordre d'affichage : la question se pose d'abord, et l'on attend la réponse.

Ce qui a été demandé explicitement est déjà répondu — on ne redemande pas une corbeille qu'on
vient de commander. La règle porte sur **ce qui vient en plus** : les décisions prises en
chemin, jugées « cohérentes » ou « pendant qu'on y est ». C'est exactement là qu'un écran
dérive sans que personne ne l'ait voulu.

Deux exceptions, et deux seulement :

- **une correction de panne** — un élément qui n'apparaît pas, une donnée invisible, un bouton
  qui ne mène nulle part. Rétablir ce qui devait être là n'est pas un changement d'écran ;
- **ce qu'impose une règle de ce fichier** — la sécurité, le vocabulaire, la langue.

Dans le doute, poser la question. Une question coûte une minute ; un écran qu'il faut défaire
coûte une journée, et la confiance de ceux qui s'en servent.

## Isolation vis-à-vis de MyCollabus

HERACLES est **totalement isolé** d'EKOPLAN / MyCollabus : dépôt, nom de stack, ports, base de
données et domaine distincts. Ne jamais réutiliser les volumes, les ports, les identifiants ni
les données d'un autre projet.

| | Local | Production |
| --- | --- | --- |
| Application web | `3002` | `127.0.0.1:3002` |
| API Supabase (Kong) | `54331` | `127.0.0.1:8100` |
| PostgreSQL | `54332` | interne au réseau Docker |
| Studio | `54333` | — |
| Boîte mail de test | `54334` | SMTP réel |

Stack Docker `heracles-prod`, conteneurs préfixés `heracles-`, base `heracles`.

La visio des frères (`docs/visio.md`) a son propre projet Docker, `heracles-visio`, et trois
ports : 7880 sur `127.0.0.1`, 7881 (TCP) et 7882 (UDP) ouverts sur l'adresse publique.

L'isolation vaut aussi pour l'**apparence** : HERACLES a sa propre identité visuelle. Ne pas
reprendre la charte de MyCollabus — ni ses couleurs, ni ses composants. Ce sont deux produits
pour deux publics : des professionnels du bâtiment d'un côté, des personnes en recherche
d'emploi et leurs accompagnants de l'autre.

## Commits

Un commit par étape terminée. Le message dit **ce que ça change pour la personne qui s'en
sert**, pas la liste des fichiers touchés.

## Documentation

- Cadrage : `docs/specs/2026-08-04-heracles-cadrage.md`
- Modèle repris de Bubble : `docs/specs/2026-08-04-modele-bubble.md`
- Plans par lot : `docs/plans/`
- **MAJBUBBLE** — `docs/MAJBUBBLE.md` : la reprise des données Bubble.
  Abandonnée le 24 novembre 2026, **rétablie le 26** : une reprise complète
  est rejouée à la main sur le serveur ; les mises en ligne, elles,
  n'interrogent toujours plus Bubble. Le document est le mode d'emploi de
  `reprendre-bubble.sh`, qui fonctionne tant que Bubble répond.
- **Courriels** — `docs/brevo.md` : les deux canaux d'envoi (authentification
  en SMTP, application par l'API) et le paramétrage de Brevo.
- **Lecture du CV** — `docs/lecture-du-cv.md` : le CV du candidat lu par Claude
  pour pré-remplir sa fiche, la clé `ANTHROPIC_API_KEY`, et ce qui reste à
  régler côté données personnelles.
- **Documents de la commission** — `docs/mise-en-page.md` : le compte rendu,
  l'affiche et l'affichette identiques à ceux de Bubble, leurs réglages dans
  Paramètres › Mise en page, le CV anonyme produit de la fiche et validé par le
  référent, et son lien public.
- **Registre des traitements (RGPD)** — `docs/rgpd/registre-des-traitements.md`.
  Toute PR qui ajoute une donnée personnelle, un écran qui en montre ou un
  prestataire qui en voit passer le met à jour.
- **Changer de domaine** — `docs/changer-de-domaine.md` : le passage de HERACLES sur
  `oaf-heracles.fr`, fait le 27 novembre 2026 ; la zone DNS chez IONOS,
  `changer-de-domaine.sh`, la redirection des anciens liens et le retour en arrière.
- **Sauvegarde** — `docs/sauvegarde.md`. Le serveur porte des données réelles :
  base, fichiers, et la copie qui doit en sortir. À lire avant toute opération
  qui touche à la base.
- **Secteurs d'activité** — `docs/secteurs-d-activite.md` : la nomenclature NAF
  qui range candidats, loges et offres, les dix décisions qui la fondent, et ce
  qui reste à faire.
- **Offres de France Travail** — `docs/france-travail.md` : la réception des
  offres par l'application (route planifiée, minuterie sur le serveur), les
  identifiants `FRANCE_TRAVAIL_*`, et ce qui reste à confirmer.
- **Offres saisies** — `docs/offres-saisies.md` : les offres d'emploi, de
  stage ou d'alternance que référents et administration saisissent sur
  l'écran « Offres internes » ; trente jours prolongeables, six mois au plus
  hors de la liste, l'étiquette du type, le contact visible des candidats, et
  qui peut quoi.
- **Page candidat** — `docs/page-candidat.md` : la page où le candidat tient
  sa fiche, ses CV et lettres, voit ses offres et écrit à son référent ;
  l'invitation, la connexion par lien, et ce que le candidat ne voit jamais.
- **Commissions** — `docs/commissions.md` : les six commissions, les cases
  d'Admin › Comptes, l'aiguillage après la connexion, le portail, et ce qui
  reste à faire avant d'en ouvrir une deuxième.
- **Guider un frère** — `docs/guidage.md` : dans ACCOMPAGNANTS, voir l'écran
  d'un frère connecté pour le guider ; l'accord à chaque fois, qui guide qui,
  le relais en mémoire, et ce que le miroir montre de plus que les droits du
  guide.
- **Visio des frères** — `docs/visio.md` : dans ACCOMPAGNANTS, les réunions en
  vidéo des frères ; les six salles et qui y entre, le laissez-passer, le
  serveur vidéo installé à part sur le serveur (`installer-visio.sh`, deux
  ports à ouvrir), ce qu'il retient, et les limites connues.
- **Aide intégrée** — `docs/aide.md` : le bouton « Aide », le catalogue des
  parcours, les ancres `data-aide` et le personnage qui désigne. Tout écran qui
  porte une ancre la garde, ou le test de l'aide casse.
