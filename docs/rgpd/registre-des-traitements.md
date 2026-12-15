# Registre des traitements — HERACLES

Le registre que l'article 30 du RGPD demande de tenir : ce que l'application
fait des données personnelles, pour qui, chez qui, et combien de temps. Il
suit la trame du modèle de la CNIL.

**Il vit à côté du code**, et il évolue avec lui : toute PR qui ajoute une
donnée, un écran qui en montre, ou un prestataire qui en voit passer, met ce
fichier à jour dans la même PR.

Il ne contient aucune donnée personnelle : seulement la description des
traitements.

> **À compléter avant la bascule du 5 décembre 2026** — tout ce qui est marqué
> ⚠️ ci-dessous. Faire relire l'ensemble par la personne chargée du RGPD dans
> l'association, et par un juriste pour les points ⚖️.

---

## Le responsable de traitement

| | |
| --- | --- |
| Organisme | ⚠️ *nom de l'association, forme juridique, n° RNA ou SIREN* |
| Adresse | ⚠️ |
| Représentant légal | ⚠️ *nom, qualité (président…)* |
| Délégué à la protection des données | ⚠️ *aucun désigné, ou nom et contact* |
| Contact pour exercer ses droits | ⚠️ *adresse électronique à afficher aux candidats* |
| Dernière mise à jour du registre | 15 décembre 2026 |

---

## 1. Le suivi des candidats

| | |
| --- | --- |
| **Finalité** | Accompagner une personne dans sa recherche d'emploi, d'alternance ou de stage : tenir sa fiche, la suivre dans la durée, lui proposer des offres. |
| **Base légale** | Consentement : le candidat coche la case de consentement en envoyant sa fiche (`/candidature/<jeton>`). ⚖️ *Pour les 107 fiches reprises de Bubble, la base légale de l'époque est à retrouver.* |
| **Personnes concernées** | Les candidats. |
| **Données** | Identité (civilité — Madame, Monsieur ou vide, donnée par le candidat dans son formulaire ou sur sa page (migration 0121), ou par son référent, son parrain ou l'administration sur la fiche, jamais déduite du prénom, et qui ne sert qu'à accorder « Inscrit » / « Inscrite » devant la date d'inscription sur l'en-tête de la fiche ; migration 0120 — nom, prénom, âge, situation familiale, photo) ; coordonnées (adresse électronique, téléphone, adresse postale) ; recherche (type, métier visé, mobilité, dates de stage, jusqu'à trois secteurs d'activité classés dans la nomenclature NAF — proposés par le candidat dans son formulaire, confirmés par son référent, son parrain ou l'administration sur la fiche, lus par les mêmes personnes que la fiche ; migrations 0088, 0092 et 0103 — ou repris de Bubble, à confirmer, d'après la correspondance validée par l'administration dans Paramètres › Secteurs d'activité, écran qui ne montre que des intitulés de secteur et des nombres de fiches, sans aucun nom ; migration 0093) ; permis et véhicule ; parcours (formation, expériences, compétences, informatique, savoir-être, centres d'intérêt) ; CV et lettre de motivation ; suivi écrit par les référents. |
| **Données sensibles** | Aucune n'est demandée. Mais les champs libres — parcours, suivi, motif d'urgence — peuvent en recevoir (santé, situation financière). ⚖️ *Une consigne aux référents est à prévoir : n'y écrire que ce qui sert l'accompagnement.* |
| **Destinataires** | Les référents de la loge du candidat : un référent ne voit que les dossiers de sa loge, et la base l'impose (RLS) ; parmi eux, seuls le référent et le parrain du candidat corrigent sa fiche. Le parrain d'un candidat d'une autre loge lit et corrige ce candidat-là, et lui seul : jusqu'à la migration 0124 (9 décembre 2026), ce parrainage lui ouvrait toute la loge du candidat — ses autres candidats, ses documents, son suivi. Depuis la migration 0125, les parrains repris de Bubble qui ont une fiche de référent, sous la même adresse, deviennent parrains de leurs dossiers. De même, depuis la migration 0126, le référent d'un candidat rattaché à une autre loge lit et corrige ce candidat, et lui seul : il ne voit plus le reste de cette loge (autres candidats, documents, annuaire, compteurs), seulement son nom. Les administrateurs, qui lisent et, depuis la migration 0104 (décision du 24 novembre 2026), corrigent toute fiche — qui retrouvent aussi les dossiers refermés, toutes loges, dans Paramètres › Archives (« Candidat Clôturé », « Candidat Archivé ») : photo, nom, prénom, métier, ville, numéro de fiche, rien de plus que la liste de l'écran Candidats. Avec, depuis la migration 0071, la date de création, et celle de la clôture ou de l'archivage. ⚠️ *Ces dossiers refermés restent en base sans limite : c'est la durée de conservation ci-dessous qui doit y mettre fin.* |
| **Sous-traitants** | Hostinger (hébergement), Brevo (courriels), Anthropic (lecture du CV, si le candidat la demande). Voir § 8. |
| **Transferts hors UE** | Seulement si le candidat demande la lecture de son CV (§ 5). |
| **Clôture et archivage** | Depuis la migration 0071, un dossier se clôture dans HERACLES (administrateur, Vénérable Maître, Secrétaire) : qui l'a refermé — « Lui-même », « Heraclés », « Autre » — et la date. Deux mois plus tard, le Vénérable Maître ou le Secrétaire de la loge confirme l'archivage, ou le repousse d'un mois. Pour les dossiers repris de Bubble, la date approchée est la dernière modification de la fiche dans Bubble (`bubble_modifie_le`, recopiée à chaque mise en ligne jusqu'à la bascule). L'archivage date le dossier, il ne l'efface pas. Depuis la migration 0072, les mêmes personnes peuvent rouvrir un dossier clôturé et pas archivé : le motif et la date de clôture sont effacés, la date de réouverture est notée (`rouvert_le`). |
| **Durée de conservation** | ⚠️ *À fixer* — point ouvert n° 4 du cadrage : combien de temps garde-t-on le dossier d'un candidat inactif ? Proposition à trancher : 2 ans après le dernier contact, puis suppression, documents compris. La date d'archivage (0071) donne désormais un point de départ. |
| **Sécurité** | Voir § 9. |

## 2. La présentation d'un candidat par un parrain

| | |
| --- | --- |
| **Finalité** | Permettre à un parrain de présenter un candidat à la commission, par un lien personnel (`/parrainage/<jeton>`). |
| **Base légale** | ⚖️ *Intérêt légitime de l'association à recevoir les présentations, ou consentement du parrain qui remplit le formulaire : à trancher.* |
| **Personnes concernées** | Les parrains ; les candidats qu'ils présentent. |
| **Données** | Du parrain : nom, prénom, téléphone, loge, adresse électronique d'invitation. Du candidat : nom, prénom, adresse électronique, type de recherche, lien avec le parrain. Pour la commission : le candidat connaît-il l'appartenance du parrain, un membre peut-il se dévoiler, degré et motif d'urgence. Depuis la migration 0127 (9 décembre 2026) : le **nombre d'ouvertures de la page du parrain**, avec la date de la première et de la dernière — un compteur, ni l'heure de chaque passage, ni l'adresse IP, ni le navigateur ; et la date de dernière modification de la ligne. |
| **Données sensibles** | ⚖️ *L'appartenance d'une personne à une loge peut révéler des convictions philosophiques (article 9 du RGPD). Elle se lit dans le rattachement d'un parrain ou d'un référent à une loge, et dans les réponses « connaît votre appartenance » et « peut se dévoiler ». L'exception de l'article 9.2.d (traitement par une association à but philosophique, pour ses membres, sans communication à des tiers) est à confirmer.* |
| **Destinataires** | Les référents de la loge qui a invité le parrain. Depuis la migration 0127, l'écran **Suivi › Parrains** rassemble ces données par parrain : un référent y voit les parrains de sa loge, les dates d'invitation, de présentation et de modification, le nombre d'ouvertures de leur page, s'ils ont un compte, et les candidats présentés (numéro, nom, dates du dossier, référent, état) qu'il voit déjà par ailleurs ; un dossier passé depuis dans une autre loge reste une ligne sans nom. Les administrateurs y voient tous les parrains et, pour un parrain qui a un compte de référent, le nombre et la date de ses connexions, tirés du journal des connexions (§ 3) qui leur est déjà réservé. ⚖️ *Ce rapprochement — un parrain, ses candidats, son activité — est un profil d'usage : la finalité « suivi des parrainages » est à écrire, et les parrains à informer du compteur.* |
| **Origine** | Le formulaire du parrain, pour les dossiers ouverts dans HERACLES. Pour les candidats repris de Bubble : les fiches `parrain` de l'application d'origine, recopiées dans `bubble_brut` puis dépliées dans `parrainage` (migration 0123) — mêmes données, sans lien ni jeton ; elles s'affichent sur la fiche du candidat, à ceux qui la lisent déjà (§ 1). |
| **Sous-traitants** | Hostinger, Brevo. |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | Lien du parrain : valable 30 jours. Données de la présentation : ⚠️ *celle du dossier du candidat (§ 1).* |
| **Effacement à la demande** | Depuis la migration 0129 (9 décembre 2026), l'administration efface un parrain depuis Suivi › Parrains (corbeille, puis confirmation). Son nom, son prénom, son adresse, son téléphone et sa loge sont retirés de toutes ses lignes, dans toutes les loges, ainsi que de la fiche des candidats et de la copie brute de Bubble (`bubble_brut`, dont seuls l'identifiant, les dates, l'auteur, la loge du référent et la présentation du candidat restent). Ses invitations sans candidat sont supprimées. La présentation des candidats (date, lien de parenté, urgence…) reste : c'est leur dossier. Il perd l'accès aux dossiers qu'il a présentés (`candidat.parrain_id`). Pour qu'une reprise de Bubble ne le ramène pas, la base garde dans `parrain_efface` l'**empreinte SHA-256 de son adresse**, jamais l'adresse, avec la date et le compte de l'administrateur ; table lisible par personne. ⚠️ *Son compte HERACLES, s'il en a un, n'est pas touché : il s'efface à part, dans Administration › Comptes (§ 3). Les courriels déjà envoyés restent chez Brevo selon sa propre durée de conservation (§ 4).* |
| **Sécurité** | Le lien est le seul droit : seule son empreinte est conservée en base, il expire et ne sert qu'une fois. |

## 3. Les comptes des référents et la vie de la loge

| | |
| --- | --- |
| **Finalité** | Donner accès à l'application aux référents et aux administrateurs ; tenir l'annuaire, les réunions et les présences de la loge. Depuis la migration 0110 (26 novembre 2026) : tenir le **journal des connexions des référents** — qui s'est connecté, quel jour, à quelle heure, combien de temps — à la demande de l'administration. ⚖️ *La finalité précise de ce journal (sécurité des accès ? suivi de l'usage ?) reste à écrire : elle conditionne sa base légale et l'information due aux référents.* |
| **Base légale** | ⚖️ *Intérêt légitime de l'association, ou exécution de l'adhésion : à trancher.* |
| **Personnes concernées** | Les référents, les parrains qui ont un compte, les administrateurs. |
| **Données** | Identité, adresse électronique, téléphone, photo, loge, fonction (Vénérable Maître, Secrétaire…), présences aux réunions, empreintes des derniers mots de passe (pour en interdire la réutilisation). **Journal des connexions** (table `connexion_referent`, migration 0110) : pour chaque connexion d'un référent, la date et l'heure de début, le dernier signe de vie, l'heure de déconnexion — d'où la durée. Jusqu'à cette migration, « qui est là » ne gardait aucun historique ; ce n'est plus vrai. Rien n'est noté pour les candidats. |
| **Commissions** | Depuis la migration 0132 (12 décembre 2026) : les **commissions qu'un compte peut ouvrir** — Emploi, Santé, Juridique, Logement, Aidants, Accompagnants —, une ligne par compte et par commission (table `profil_commission`). C'est un droit d'accès de l'accompagnant, pas une donnée sur un candidat : aucune donnée de santé, de logement ou de justice n'est enregistrée à ce jour, ces commissions n'ayant pas encore d'écran. Chacun lit ses propres commissions ; les administrateurs, celles de tous, dans Administration › Comptes, où ils les cochent. ⚖️ *À l'ouverture des commissions Santé et Juridique, un traitement distinct sera à décrire ici : elles porteront des données sensibles (article 9), ce que le présent ajout ne couvre pas.* |
| **Données sensibles** | ⚖️ *Même remarque qu'au § 2 : l'appartenance à une loge.* |
| **Destinataires** | Les membres de la loge, selon leur fonction ; les administrateurs. Depuis la migration 0109, l'écran Admin › Comptes montre aux seuls administrateurs le nom, l'adresse de connexion, le rôle et la loge de chaque compte ouvert, hors comptes des candidats. Depuis la migration 0113, l'administrateur y efface un compte : la personne ne peut plus se connecter, son profil et ses invitations acceptées partent ; sa fiche référent reste dans l'annuaire, détachée du compte. Ne s'effacent pas ainsi : son propre compte, le compte d'un candidat, celui d'un référent qui accompagne encore des candidats. Le journal des connexions n'est lu que par les administrateurs (Admin › Connexions) : un référent ne lit ni ses connexions ni celles des autres. Depuis la migration 0118 (27 novembre 2026), le même écran en tire la **durée cumulée par référent** — toutes ses connexions additionnées, sur les douze mois que garde le journal — et classe les référents de la plus longue durée à la plus courte ; aucune donnée nouvelle n'est collectée, mais ce total mesure le temps que chacun passe sur l'application. |
| **Sous-traitants** | Hostinger, Brevo (courriels de connexion et de réinitialisation). |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | ⚠️ *À fixer : jusqu'au départ de la loge, puis… ?* Les invitations (adresse, rôle, loge, état) se suppriment à la main depuis Administration › Invitations depuis la migration 0107, quel que soit leur état ; aucune purge automatique n'est encore fixée. Depuis la migration 0108, l'administration y corrige aussi l'adresse : une invitation pas encore acceptée repart à la nouvelle adresse, et le compte vide laissé par l'ancien envoi — jamais utilisé, relié à rien — est retiré ; une invitation acceptée change l'adresse de connexion du compte et celle de sa fiche référent. Depuis la migration 0111, un lien se renvoie à la même adresse : nouveau jeton, sept jours, l'ancien cesse de valoir. **Journal des connexions : douze mois**, purge automatique à l'ouverture de chaque nouvelle connexion ; supprimer la fiche d'un référent supprime ses connexions. |
| **Sécurité** | Entrée sur invitation seulement ; mots de passe hachés ; messages d'erreur qui ne révèlent pas qu'une adresse est inscrite. Journal des connexions : RLS, lecture réservée aux administrateurs, aucune écriture directe — seules les fonctions de présence y écrivent, pour la personne connectée. Réunions et présences : tenues et lues par l'administration seule depuis la migration 0117 (27 novembre 2026), chacun pour la loge de sa fiche ; un référent ne voit plus la feuille d'appel ni le registre. ⚠️ *Les référents doivent être informés de l'existence de ce journal avant sa mise en service.* |

## 3 bis. Les loges du réseau et leurs secteurs d'activité

| | |
| --- | --- |
| **Finalité** | Savoir quels secteurs d'activité sont présents dans chacune des 73 loges du réseau, pour orienter un candidat vers les loges qui peuvent l'aider. |
| **Base légale** | ⚖️ *Intérêt légitime de l'association : à confirmer.* |
| **Personnes concernées** | Les Secrétaires des loges du réseau — extérieurs à l'application, sans compte HERACLES. |
| **Données** | Du Secrétaire : nom, adresse électronique. De la loge : nom, numéro, province. Du lien personnel : son empreinte (jamais le lien lui-même), sa date d'envoi et sa date de fin. Les secteurs d'activité cochés (NAF, de la division à la sous-classe) — **ni nom ni nombre** de membres (migration 0089). **Origine** : les 73 loges sont reprises de l'ancienne application Bubble (type `loges`, rattachées à la loge HERACLES ; migration 0094) — nom, numéro, province, écusson, et l'adresse de la loge, devenue celle du Secrétaire (36 loges sur 73) ; le nom du Secrétaire est saisi par l'administration. La reprise recopie au passage les 1 389 loges de l'annuaire Bubble dans la réserve brute (`bubble_brut`, fermée) ; seules les 73 en sortent. |
| **Données sensibles** | ⚖️ *Le nom d'un Secrétaire, rattaché à une loge, révèle son appartenance — même remarque qu'au § 2 (article 9 du RGPD). Un secteur rare et très précis, coché dans une petite loge, peut aussi désigner un membre pour qui connaît la loge.* |
| **Destinataires** | Les administrateurs de HERACLES (Paramètres › Loges de Guyenne et Gascogne). Le Secrétaire voit, par son lien, la page de sa seule loge : le nom, le numéro et la province de la loge, son propre nom et les secteurs cochés. Jamais montré aux candidats. |
| **Sous-traitants** | Hostinger (hébergement), Brevo (envoi du lien). |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | ⚠️ *À fixer : tant que la loge fait partie du réseau ; le nom et l'adresse d'un Secrétaire sont remplacés à chaque changement de Secrétaire, et la loge retirée de la liste emporte ses secteurs.* |
| **Sécurité** | Tables fermées (RLS, aucune policy, aucun droit de table) ; tout passe par des fonctions qui vérifient l'administration ou le lien. Le lien personnel vaut 90 jours, seule son empreinte est conservée, et un nouvel envoi remplace l'ancien lien, qui cesse aussitôt de valoir. |

## 4. Les courriels de l'application

| | |
| --- | --- |
| **Finalité** | Envoyer le lien au parrain, le lien au candidat, le lien au Secrétaire d'une loge du réseau (§ 3 bis), et les courriels de connexion. Depuis la migration 0105 : l'invitation du candidat à sa page, ses liens de connexion, et l'alerte au référent quand son candidat lui écrit — l'alerte nomme le candidat et son numéro de dossier, **jamais le texte du message**. |
| **Base légale** | Celle du traitement que le courriel sert (§ 1 à 3). |
| **Données** | Adresse électronique et prénom du destinataire, nom de la loge, texte du courriel, lien personnel. |
| **Sous-traitant** | Brevo, société française — hébergement dans l'Union européenne. Voir `docs/brevo.md`. |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | ⚠️ *Celle des journaux d'envoi chez Brevo : à relever dans le compte Brevo.* |

## 4 bis. La page du candidat

| | |
| --- | --- |
| **Finalité** | Laisser le candidat tenir lui-même sa fiche à jour, déposer ses CV et ses lettres de motivation, voir les offres de ses secteurs et dire à son référent où il en est (migration 0105, décision du 25 novembre 2026). |
| **Base légale** | Celle du § 1 : le consentement donné avec la fiche. ⚖️ *Pour les 107 fiches reprises de Bubble, l'invitation à la page est l'occasion de recueillir ce consentement, qui manque : à trancher.* |
| **Personnes concernées** | Les candidats ; leur référent et leur parrain, destinataires des messages. |
| **Données** | Le compte du candidat (adresse électronique, sans mot de passe) et son rattachement à sa fiche ; les champs de la fiche qu'il saisit lui-même (ceux du § 1, sauf l'adresse électronique, que seul le référent change) ; sa photo ; jusqu'à cinq CV et cinq lettres de motivation, avec leur nom, leur format, leur taille et leur date de dépôt ; ses messages, datés, avec la date de leur correction ; la date de son invitation, de sa première et de sa dernière visite ; les départements qu'il coche pour ses offres. |
| **Ce que le candidat ne voit pas** | Tout ce qui relève de l'accompagnement : l'appréciation, l'urgence, ce qu'il sait de l'appartenance du parrain, si un membre peut se dévoiler, la loge. La base le lui ferme : il n'a aucun droit de lecture sur la table `candidat`, et sa fiche lui est rendue par une fonction qui nomme ses colonnes. |
| **Données sensibles** | Les messages et les documents sont libres : ils peuvent en recevoir. Même remarque qu'au § 1. |
| **Destinataires** | Le candidat lui-même. Ses documents : les mêmes personnes que sa fiche (§ 1). Ses messages : **son référent et son parrain seulement** — ni le reste de la loge, ni l'administration. |
| **Sous-traitants** | Hostinger (hébergement), Brevo (invitation, liens de connexion, alerte au référent). |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | ⚠️ *Celle du dossier (§ 1).* Un document que le candidat supprime quitte la base et le stockage aussitôt, sans corbeille. Un message ne se supprime pas : il se corrige pendant 24 heures, puis il est gardé tel quel, et ne part qu'avec le dossier. ⚖️ *Le droit à l'effacement d'un message isolé est à prévoir dans la procédure du § 10.* |
| **Sécurité** | Le compte n'est relié à une fiche que par l'invitation envoyée à l'adresse de cette fiche : jeton de 32 octets, dont seule l'empreinte est gardée, valable 30 jours, qui ne sert qu'une fois — une adresse identique ne suffit jamais. L'invitation ne vaut que pour l'adresse à laquelle elle est partie, et n'ouvre de session que la première fois. Les liens de connexion ne partent qu'aux comptes de candidats reliés à une fiche, trois au plus par quart d'heure et par adresse ; ils ne servent qu'une fois et expirent vite. La réponse du formulaire ne dit jamais si une adresse est connue, ni par son texte ni par sa durée. Un candidat connecté ne lit rien de la vie de la loge (collège, réunions, modèles de courriels). Les fichiers restent dans le seau privé, servis par l'application après contrôle des droits. |

## 4 ter. Les offres saisies à la main

| | |
| --- | --- |
| **Finalité** | Proposer aux candidats des offres d'emploi, de stage ou de stage en alternance trouvées ailleurs qu'à France Travail : un référent ou l'administration les saisit sur l'écran « Offres internes » (migrations 0114 et 0115, décisions du 27 novembre 2026). |
| **Base légale** | ⚖️ *Intérêt légitime de l'association, pour le contact du recruteur : à confirmer.* |
| **Personnes concernées** | La personne à joindre pour postuler, chez l'employeur, quand le référent la renseigne ; le référent qui saisit l'offre. |
| **Données** | **Contact** (`offre_emploi.contact`, champ libre, facultatif) : nom, adresse électronique ou téléphone de la personne à joindre. **Auteur de l'offre** (table `offre_saisie`) : le compte qui l'a saisie, et quand. Le reste de l'offre — intitulé, entreprise, lieu, contrat, durée, secteur, description, lien — ne désigne personne. Les offres de France Travail, elles, ne gardent toujours aucun contact (`docs/france-travail.md`). |
| **Données sensibles** | Aucune n'est demandée. ⚖️ *La description est un champ libre : n'y écrire que l'annonce.* |
| **Destinataires** | **Le contact** : tous les référents et administrateurs (écran « Offres internes ») et les candidats qui voient l'offre sur leur page — décision du 27 novembre 2026 : le candidat peut postuler directement. **L'auteur** : personne à l'écran ; la table est fermée (RLS sans policy, aucun droit de table), seules les fonctions des offres saisies la lisent pour dire qui peut modifier l'offre. |
| **Sous-traitants** | Hostinger (hébergement). |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | L'offre reste en ligne trente jours, prolongeables ; au-delà, elle sort de la liste sans être effacée, et reste prolongeable. **Six mois au plus hors de la liste** (migration 0116, décision du 27 novembre 2026) : une offre ni prolongée ni retirée est supprimée — contact et auteur compris — quand sa dernière mise en ligne a plus de trente jours et six mois, par la purge qui suit chaque réception des offres de France Travail (toutes les trois heures). Son auteur ou l'administration peut la retirer à tout moment, ce qui la supprime aussitôt. Le compte de l'auteur effacé (0113), l'offre reste, sans auteur, jusqu'à ce terme. |
| **Sécurité** | Écriture par des fonctions seulement : saisir (référent ou administrateur), modifier, prolonger, retirer (son auteur ou l'administration) ; chaque champ contrôlé en base ; aucune policy d'écriture sur `offre_emploi`. Voir `docs/offres-saisies.md`. |

## 5. La lecture du CV pour pré-remplir la fiche

| | |
| --- | --- |
| **Finalité** | Éviter au candidat de recopier son CV dans le formulaire. |
| **Base légale** | Consentement : la lecture ne part que si le candidat clique sur « Remplir le formulaire à partir de mon CV », après en avoir été informé sous le bouton. La case de consentement le rappelle. |
| **Personnes concernées** | Les candidats qui demandent la lecture. |
| **Données** | Le contenu du CV : identité, coordonnées, âge, formation, expériences, compétences. Et sa photo, quand il en a une : le serveur de HERACLES sort du fichier les images qui pourraient l'être, et Claude désigne celle qui est un portrait. Ces images font partie du CV déjà transmis. |
| **Destinataires** | Le candidat lui-même : ce qui est lu remplit son formulaire, qu'il relit avant d'envoyer. La photo lui est montrée : il la garde ou la refuse. Gardée, elle rejoint son dossier (§ 1), et ses référents la voient. |
| **Sous-traitant** | Anthropic. Cocontractant : Anthropic Ireland, Limited (client dans l'EEE). Accord de traitement des données (DPA) du 24 février 2025, intégré aux conditions commerciales : <https://www.anthropic.com/legal/data-processing-addendum>. Espace de travail « HERACLES » dédié, clé dédiée, limite de 10 $ par mois. |
| **Transferts hors UE** | États-Unis. Le traitement est restreint aux États-Unis dans la console d'Anthropic (zone d'inférence « US », réglée le 9 novembre 2026). Garantie : clauses contractuelles types de la Commission européenne (DPA, module 2, responsable vers sous-traitant). |
| **Durée de conservation** | Chez HERACLES : rien n'est conservé de la lecture, sauf la photo que le candidat a gardée, qui suit la durée de son dossier (§ 1). Chez Anthropic : suppression automatique sous 30 jours ; jamais utilisé pour entraîner les modèles (conditions commerciales, § B). La conservation zéro se demande à leur équipe commerciale. |
| **Sécurité** | Cinq lectures par lien et par quart d'heure ; le journal du serveur ne note jamais un contenu. Voir `docs/lecture-du-cv.md`. |

## 5 ter. L'aide intégrée : la question posée à Claude

| | |
| --- | --- |
| **Finalité** | Aider un référent ou un administrateur à trouver une fonction de l'application, quand la recherche locale de l'aide n'a rien trouvé. |
| **Base légale** | Intérêt légitime : faciliter l'usage de l'outil. Rien ne part sans un clic sur « Demander à Claude », et l'avertissement est écrit sous le bouton. |
| **Personnes concernées** | Les référents et les administrateurs qui posent la question. Par ricochet, toute personne dont ils taperaient le nom dans la question — ce que l'avertissement demande de ne pas faire. |
| **Données** | Le texte de la question (300 caractères au plus) et le catalogue de l'aide (des libellés d'écran). **Aucune donnée de la base** : ni fiche, ni nom, ni identifiant de la personne qui demande. |
| **Destinataires** | La personne elle-même : Claude rend des identifiants de parcours d'aide, que le serveur recoupe avec le catalogue de son rôle. |
| **Sous-traitant** | Anthropic, aux conditions du § 5 : même espace de travail, même clé, même limite de 10 $ par mois. |
| **Transferts hors UE** | États-Unis, comme au § 5 (zone d'inférence « US », clauses contractuelles types). |
| **Durée de conservation** | Chez HERACLES : la question n'est ni enregistrée ni notée au journal. Pour tenir la limite, la base garde **qui a demandé et quand** (table `aide_question`, migration 0082) — jamais le texte ; ces lignes sont effacées au-delà d'un jour, au passage suivant. Chez Anthropic : suppression automatique sous 30 jours ; jamais utilisé pour entraîner les modèles. |
| **Sécurité** | Session exigée ; dix questions par personne et par quart d'heure, comptées en base dans une table fermée à tous (RLS sans policy) ; le journal ne note que la nature d'un échec. Tant que la recherche locale trouve, la question ne quitte pas le navigateur. Voir `docs/aide.md`. |

## 5 quater. La commission Accompagnants : membres et invitations

| | |
| --- | --- |
| **Finalité** | Ouvrir la commission Accompagnants (aide aux frères qui rebondissent, se diversifient, créent ou redressent une entreprise) à ses membres : responsable, pilotes, parrains, coachs, experts, candidats. |
| **Base légale** | ⚖️ *Intérêt légitime de l'association à organiser la commission, à confirmer.* |
| **Personnes concernées** | Les frères invités dans la commission, et les experts extérieurs. |
| **Données** | Nom, prénom, adresse électronique, **téléphone** ; rôle dans la commission et département (Gironde, Landes, Lot-et-Garonne, Pays Basque, Béarn) ; qui a invité, dates d'invitation et d'acceptation. Migration 0133. Tables à part, dans le schéma `accompagnants`, qu'aucun écran ni aucune fonction d'EMPLOI ne lit. **Qui donne quoi**, depuis le 14 décembre 2026 : celui qui invite ne saisit plus que l'adresse, le rôle et le département ; le frère donne lui-même son prénom, son nom et son **téléphone, obligatoire** (numérotation française), en ouvrant son compte sur l'écran du lien d'invitation, puis, sauf s'il est candidat, une photo s'il le veut (§ 5 sexies). Le téléphone est demandé pour que le pilote et la commission puissent le joindre, et l'écran le lui dit sous le champ, avant qu'il ne tape son numéro : « Pour que la commission puisse vous joindre. » (14 décembre 2026). Il lui dit ensuite qui le voit, selon le rôle que porte l'invitation : à un parrain, un coach ou un expert, « Seuls le voient ceux qui dirigent la commission et le pilote de votre département. » ; à un candidat, « Seuls le voient ceux qui dirigent la commission, le pilote de votre département, votre parrain et votre coach. » (migrations 0152 et 0153, 14 décembre 2026) ; à un pilote ou un responsable, « Personne d’autre ne le voit dans l’application. » Un test tient ces quatre phrases identiques à celles de l'écran, et casse si un nouvel écran ou une nouvelle fonction de la commission vient à lire un téléphone. Il est enregistré sur sa fiche (`profil.telephone`) ; il le corrige par le stylo posé sur sa propre ligne dans les listes de la commission (migrations 0148 et 0149 — le numéro y reste obligatoire), ou dans « Mon compte », où il peut aussi l'effacer. Dans la commission, trois onglets montrent un téléphone : « Parrains » (0144), « Coachs » et « Experts » (0149), chacun celui des frères de ce rôle, au responsable, aux administrateurs qui ont coché Accompagnants et au pilote du département (voir « Destinataires »). Depuis la migration 0152 (14 décembre 2026), le téléphone d'un candidat est montré à ceux qui ont à l'appeler : le pilote de son département, sur le dossier d'engagement qu'il ouvre (§ 5 quinquies) et en tête du suivi, et sa Team — son parrain et son coach —, en tête du suivi (§ 5 septies) ; il n'est dans aucune liste. Depuis la migration 0153 (décision du même jour), il l'est aussi, sur ces deux mêmes écrans, à ceux qui dirigent la commission — le responsable et les administrateurs qui ont coché Accompagnants —, qui font pour tous les départements ce qu'un pilote fait dans le sien. Un frère qui avait déjà un compte HERACLES entre sans cet écran : rien ne lui est demandé, et sa fiche garde ce qu'elle portait. ⚠️ *Minimisation, à trancher par le responsable de traitement : le téléphone est exigé à l'ouverture du compte quel que soit le rôle, candidat compris, alors que la commission ne montre que celui des parrains, des coachs, des experts et, depuis les migrations 0152 et 0153, des candidats — celui d'un pilote ou d'un responsable n'apparaît sur aucun écran, ce que l'écran d'ouverture du compte leur dit, sous un numéro pourtant exigé « pour que la commission puisse vous joindre » ; il n'est pas demandé au frère qui avait déjà un compte, et qui l'a donné peut l'effacer ensuite. Est-il nécessaire pour chaque rôle ?* ⚠️ *Information : l'écran dit désormais pourquoi le numéro est demandé et qui le voit ; sa case « J'accepte les CGU et la politique de confidentialité » ne renvoie toujours à aucun texte — à ajouter à l'écran ou au règlement des accompagnants. Depuis le 15 décembre 2026, « Mon compte » dit qui voit le numéro, sous le champ, à qui tient un rôle dans la commission : la même phrase, choisie d'après ses rôles (`quiVoitMonTelephone()` — celle du candidat prime, puis celle des listes) ; un compte qui n'y tient aucun rôle n'y lit rien de plus qu'avant. La phrase parle du numéro de « Mon compte » (`profil.telephone`), que seules les fonctions de la commission lisent ; le téléphone d'une fiche de référent d'EMPLOI est une autre donnée, avec ses propres destinataires. « Mon compte » ne dit pas pourquoi le numéro est demandé ; la fenêtre du stylo, où il se corrige aussi, ne dit ni pourquoi ni qui.* **Candidats déjà inscrits — informés par courriel le 15 décembre 2026.** La phrase « Personne d’autre ne le voit dans l’application. » a été montrée aux candidats dans la seule soirée du 14 décembre 2026, entre sa mise en ligne et celle de la migration 0152 ; avant, l'écran ne disait rien de qui voit le numéro. Tout candidat inscrit avant la migration 0152 a donc donné son numéro sans savoir que son pilote, son parrain et son coach le liraient. La phrase « Seuls le voient le pilote de votre département, votre parrain et votre coach. » a ensuite été montrée entre la mise en ligne de la migration 0152 (14 décembre 2026, 23 h 56) et celle de la migration 0153 : un candidat inscrit dans cet intervalle a donné son numéro sans savoir que ceux qui dirigent la commission le liraient aussi. **Un courriel d'information est parti vers les candidats déjà inscrits le 15 décembre 2026.** Le texte préparé pour cet envoi dit qui voit le numéro — ceux qui dirigent la commission, le pilote du département, le parrain et le coach tant qu'ils accompagnent le candidat —, qu'il n'était affiché à personne jusqu'au 14 décembre 2026, et comment le corriger ou l'effacer dans « Mon compte ». Depuis la mise en ligne de la migration 0153 (15 décembre 2026, 9 h 19), l'écran d'ouverture du compte dit la phrase exacte : un candidat qui ouvre son compte ensuite n'a pas à être informé après coup. ⚠️ *Restent ouverts : le courriel invite à répondre à l'adresse d'envoi, alors qu'aucun contact pour exercer ses droits n'est encore désigné (« Le responsable de traitement », en tête de ce registre) ; et un frère ou un candidat qui avait déjà un compte HERACLES entre sans l'écran d'ouverture du compte : rien ne lui présente cette phrase à son entrée — il la lit dans « Mon compte » s'il l'ouvre (depuis le 15 décembre 2026) —, alors que le numéro de sa fiche, s'il en porte un, est montré aux mêmes personnes.* **Invitations émises avant ce changement** : la base n'a pas changé (colonne `accompagnants.invitation.telephone`, argument `telephone_donne`, migration 0144). Une invitation encore en attente, ou annulée puis réactivée, garde le prénom, le nom et le téléphone que celui qui invitait avait saisis ; le téléphone n'a été demandé à l'invitation qu'entre la migration 0144 et ce changement, tous deux du 14 décembre 2026. Le numéro que le frère tape en ouvrant son compte le remplace sur sa fiche ; si l'invitation est réactivée pour un frère qui a ouvert un compte entre-temps, il est recopié sur sa fiche quand elle n'en porte pas. ⚠️ *Pour ces seules invitations, s'il en reste (à relever en base), le numéro vient d'un tiers : le frère doit en être informé. Il reste sur la ligne de l'invitation, que rien n'efface d'elle-même.* |
| **Données sensibles** | ⚖️ *Le rôle « candidat » révèle qu'un frère traverse une difficulté professionnelle, et l'appartenance à la commission révèle l'appartenance à l'obédience (article 9). Le courriel d'invitation ne nomme ni l'une ni l'autre au-delà de « commission Accompagnants ».* |
| **Destinataires** | Le responsable de la commission et les administrateurs qui ont coché Accompagnants : tous les membres. Un pilote : ceux de son département. Les autres membres ne voient pas la liste. La base l'impose : le schéma est fermé au navigateur, on n'y lit que par des fonctions qui portent ce contrôle. Depuis la migration 0144, l'onglet « Parrains » montre aux mêmes personnes, et à elles seules, les parrains (nom, adresse, **téléphone**, département, date d'entrée) et, pour chacun, le nom des candidats dont il est le parrain avec la date de leur dernier échange — ce que le tableau de bord (5 octies) leur montre déjà. Depuis la migration 0149, les onglets « Coachs » et « Experts » font de même pour les coachs et les experts (nom, adresse, **téléphone**, département, date d'entrée, et le nom de leurs candidats en cours). Un parrain, un coach ou un expert ouvre l'onglet de son rôle et n'y voit que sa propre ligne, pour la corriger (0148, 0149) : ni les autres frères, ni leurs téléphones, ni les invitations. Le téléphone d'un candidat est montré, depuis les migrations 0152 et 0153, au responsable de la commission et aux administrateurs qui ont coché Accompagnants (dossier d'engagement et suivi), au pilote de son département (dossier d'engagement et suivi) et à sa Team — son parrain et son coach — (suivi), et à eux seuls : ni à l'expert seulement sollicité, ni à un pilote d'un autre département, ni à un autre candidat, ni à un administrateur qui n'a pas coché Accompagnants. La base en décide (`accompagnants.voit_le_telephone_du_candidat()`), pas la page ; le numéro cesse d'être montré à l'exclusion du candidat, et quand un parrain ou un coach est remplacé. Il n'est transmis à aucun guide dans l'écran partagé du guidage (§ 5 undecies). Le téléphone d'un pilote ou d'un responsable n'est montré par aucun écran de la commission. Depuis le 15 décembre 2026, « Mon compte » dit à chaque membre, et à lui seul, le ou les rôles qu'il tient dans la commission et leur département, en tête de page et à côté du mot « HERACLES » : la page les lit sous sa session (`accompagnants_mes_roles`), qui ne rend que les siens. Aucun destinataire ne s'ajoute, et aucune donnée nouvelle n'est collectée. |
| **Sous-traitants** | Hostinger, Brevo (le courriel d'invitation). |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | Lien d'invitation : valable 7 jours, une seule fois. Membres : jusqu'à leur retrait de la commission (migration 0134) ; leur compte reste, sans accès. Depuis la migration 0135, le rôle retiré est gardé dans la liste des « frères retirés » (nom, adresse, rôle, département, date et auteur du retrait) jusqu'à ce qu'un responsable ou un pilote le réactive ou l'efface. L'effacement supprime aussi le compte quand il n'a plus aucune commission ni rôle d'EMPLOI (décision du 12 décembre 2026). Depuis la migration 0136, une invitation annulée par la corbeille est gardée de même (adresse, nom, rôle, date et auteur de l'annulation) jusqu'à sa réactivation ou son effacement ; l'effacement supprime aussi le compte jamais ouvert que Supabase avait créé pour elle, s'il ne sert à rien d'autre. ⚠️ *Rien n'efface de lui-même un frère retiré ni un compte resté sans commission : une durée est à fixer.* |
| **Sécurité** | Seule l'empreinte du jeton est conservée. Un compte né d'une invitation Accompagnants n'ouvre pas EMPLOI. |

## 5 quinquies. La commission Accompagnants : le dossier d'engagement du candidat

| | |
| --- | --- |
| **Finalité** | Connaître la situation et le projet du candidat avant de lui former une Team (parrain, coach, experts) ; recueillir son engagement à la charte ; permettre au pilote de valider ou de renvoyer le dossier (migration 0137, repris du dossier papier V7). |
| **Base légale** | ⚖️ *Consentement du candidat, qui remplit et envoie lui-même son dossier, ou intérêt légitime de l'association : à confirmer.* |
| **Personnes concernées** | Les candidats de la commission Accompagnants (pas ceux d'EMPLOI). |
| **Données** | Parcours choisis ; lieu de résidence ; projet professionnel, talents, attentes, besoins ; dernière entreprise, ancienneté, inscription à France Travail et fin de droits. **Facultatives**, et signalées comme telles à l'écran : date de naissance, situation familiale, enfants, revenus actuels. **CV** (obligatoire pour envoyer le dossier) et **lettre de motivation** (facultative), un de chaque au plus, avec leur nom, format, taille et date de dépôt (migration 0138). Signature de la charte (version, date). État du dossier, dates d'envoi et de validation, qui l'a validé, motif d'un renvoi. |
| **Données sensibles** | ⚖️ *La situation financière (revenus, fin de droits) et familiale relève de la vie privée la plus intime, et le dossier révèle une difficulté professionnelle. Minimisation : ces champs sont facultatifs. À examiner avec le responsable de traitement.* |
| **Destinataires** | Le candidat ; le pilote de son département ; le responsable de la commission et les administrateurs qui ont coché Accompagnants. Ni les autres membres, ni EMPLOI. Depuis les migrations 0152 et 0153, le pilote du département, le responsable et les administrateurs qui ont coché Accompagnants lisent aussi sur ce dossier, dès avant sa validation, le **téléphone** du candidat (donnée du § 5 quater, qui ne fait pas partie du dossier) ; le candidat qui relit son dossier le lit sans ce numéro. |
| **Sous-traitants** | Hostinger. |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | ⚠️ *À fixer : le dossier suit le candidat tant qu'il a un compte (il part avec le compte supprimé) ; rien ne l'efface de lui-même à la fin de l'accompagnement.* |
| **Sécurité** | Tables du schéma `accompagnants`, fermées (RLS sans policy, aucun droit pour `authenticated`) : on n'y accède que par des fonctions qui vérifient qui appelle. Le candidat ne change pas lui-même l'état de son dossier. CV et lettre : seau privé `accompagnants`, distinct du seau `documents` d'EMPLOI, sans aucune policy ; le serveur y dépose sous un chemin qu'il fixe, après que la base a vérifié que le dossier est celui du candidat et encore modifiable ; il ne les sert qu'après `accompagnants_piece_a_ouvrir()` (le candidat, le pilote du département, qui dirige la commission), jamais par une adresse signée. Le format est lu dans les octets du fichier ; une pièce remplacée ou retirée quitte le seau. |

## 5 septies. La commission Accompagnants : la Team et le livret de suivi

| | |
| --- | --- |
| **Finalité** | Accompagner le candidat une fois son dossier validé : désigner sa Team (parrain, coach), tenir son livret, son plan d'actions et ses rendez-vous, solliciter des experts (migration 0140, repris du « Livret de l'Accompagnant » papier). |
| **Base légale** | ⚖️ *Celle du dossier d'engagement (§ 5 quinquies) : à confirmer.* |
| **Personnes concernées** | Les candidats en suivi ; les frères de leur Team ; les experts sollicités. |
| **Données** | Qui est parrain et coach, désigné par qui et quand. Livret : problématique, résumé des attentes, objectif, orientation stratégique (texte libre). Actions : libellé, qui la mène, échéance, état. Rendez-vous : nature, date, lieu, compte rendu. Interventions d'experts : expert, objectif, réponse, conseils, date de rendez-vous. Financements (0141) : organisme, objet, montants demandé et obtenu, état, dates de demande et de réponse. ⚠️ *Les textes libres (problématique, comptes rendus, conseils) peuvent contenir des éléments très personnels.* |
| **Destinataires** | Le candidat ; sa Team ; le pilote de son département ; le responsable et les administrateurs qui ont la case Accompagnants. L'expert sollicité : seulement ses interventions (objet, nom du candidat), pas le livret. Ni EMPLOI. Depuis les migrations 0152 et 0153, la Team, le pilote du département, le responsable et les administrateurs qui ont la case Accompagnants lisent aussi, en tête du suivi, le **téléphone** du candidat (donnée du § 5 quater) ; ni l'expert sollicité, ni le candidat lui-même ne le reçoivent par cet écran. |
| **Sous-traitants** | Hostinger. Brevo, pour le courriel qui prévient le frère désigné ou sollicité (son adresse et son prénom seulement, rien du candidat). |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | ⚠️ *À fixer avec celle du dossier : rien ne s'efface de soi-même à la fin de l'accompagnement ; tout part avec le compte du candidat.* |
| **Sécurité** | Tables du schéma `accompagnants`, fermées ; fonctions qui vérifient la place de l'appelant (candidat, Team, pilote, expert sollicité) avant toute lecture ou écriture. |

## 5 octies. La commission Accompagnants : pilotage, relances, exclusion, journal

| | |
| --- | --- |
| **Finalité** | Permettre au pilote et au responsable de suivre les engagements des candidats et de leur Team, de les relancer, et de tracer la procédure d'exclusion (proposée par le pilote, décidée par la commission) (migration 0142). |
| **Base légale** | ⚖️ *Celle du dossier d'engagement (§ 5 quinquies) : à confirmer.* |
| **Personnes concernées** | Les candidats de la commission Accompagnants ; les frères de leur Team ; les pilotes et responsables qui agissent. |
| **Données** | Journal : instant, auteur, geste, candidat concerné, détail (frère désigné, motif de renvoi ou d'exclusion, date de réunion). Exclusion : motif, auteur et date de la proposition, décision, date de la réunion, auteur de l'enregistrement. Le tableau de bord ne stocke rien : il calcule à partir du suivi. ⚠️ *Le motif d'exclusion est un texte libre, potentiellement sensible.* |
| **Destinataires** | Tableau de bord : le pilote du département, le responsable et les administrateurs qui ont la case Accompagnants. Journal et décision : le responsable et ces administrateurs seulement. Ni la Team, ni le candidat, ni EMPLOI. |
| **Sous-traitants** | Hostinger. Brevo, pour le courriel de relance (adresse et prénom du destinataire, rappel général des engagements, rien de la situation du candidat). |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | ⚠️ *À fixer : le journal et les exclusions restent tant que l'accompagnement existe ; ils partent avec le compte du candidat.* |
| **Sécurité** | Tables `accompagnants.journal` et `accompagnants.exclusion` fermées ; journal écrit par des déclencheurs et des fonctions `security definer`, jamais par le navigateur ; lecture par des fonctions qui vérifient la place de l'appelant. |

## 5 nonies. La commission Accompagnants : historique des connexions des intervenants

| | |
| --- | --- |
| **Finalité** | Permettre au responsable de la commission de mesurer l'activité des intervenants bénévoles dans l'espace Accompagnants : jour, heure et durée de chaque connexion, cumuls par mois et par an (demande de Ludo, 12 décembre 2026, migration 0143). |
| **Base légale** | ⚖️ *Intérêt légitime de l'association (coordination et suivi de l'engagement des bénévoles) : à confirmer.* ⚠️ *Les frères doivent en être informés (mention à ajouter, par exemple dans le règlement intérieur des accompagnants).* |
| **Personnes concernées** | Les frères de la commission (responsable, pilote, parrain, coach, expert, administrateur qui a la case). **Pas les candidats.** |
| **Données** | Début et fin de chaque connexion à l'espace de la commission. |
| **Destinataires** | Le responsable de la commission et les administrateurs qui ont la case Accompagnants seulement. Ni les autres frères, ni les candidats, ni EMPLOI. |
| **Sous-traitants** | Hostinger. |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | ⚠️ *À fixer (proposition : 24 mois) : rien ne s'efface de soi-même ; tout part avec le compte du frère.* |
| **Sécurité** | Table `accompagnants.connexion` fermée ; écrite seulement par la fonction du signe de vie, pour l'appelant lui-même ; lue par une fonction qui vérifie que l'appelant dirige la commission. |

## 5 sexies. La commission Accompagnants : frères connectés et photo

| | |
| --- | --- |
| **Finalité** | Montrer aux frères de la commission lesquels d'entre eux sont en ligne (demande du 12 décembre 2026), avec leur photo ou leurs initiales (migration 0139). |
| **Base légale** | ⚖️ *Intérêt légitime de l'association (coordination entre bénévoles) ; la photo est déposée volontairement par le frère, qui peut la retirer : à confirmer.* |
| **Personnes concernées** | Les frères de la commission Accompagnants (responsable, pilote, parrain, coach, expert, administrateur qui a la case). **Pas les candidats.** |
| **Données** | Instant du dernier signe de vie dans l'espace de la commission (une ligne par frère, écrasée à chaque minute) ; photo facultative. Prénom et nom affichés au survol. |
| **Destinataires** | Les autres frères de la commission. Ni les candidats, ni EMPLOI. Depuis la migration 0151 (14 décembre 2026), la photo d'un parrain est aussi montrée dans l'onglet « Parrains » (§ 5), dans ses deux affichages — en liste ou en petites cartes —, à ceux qui ont cet onglet : qui dirige la commission et les pilotes, des frères qui la voyaient déjà parmi les frères connectés, et le parrain lui-même, sur sa propre ligne (0148). La base applique la même règle, d'un frère à un frère : aucun destinataire ne s'ajoute. Le choix de l'affichage est retenu dans le navigateur par un cookie (`heracles-vue-des-parrains`, « liste » ou « cartes », un an) qui ne dit rien de la personne. |
| **Sous-traitants** | Hostinger. |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | La présence : une seule valeur par frère, remplacée à chaque visite ; ⚠️ *elle reste en base après la dernière visite (elle part avec le compte)*. La photo : jusqu'à ce que le frère la retire ou que son compte soit supprimé. |
| **Sécurité** | Tables `accompagnants.presence` et `accompagnants.photo` fermées ; fonctions qui vérifient que l'appelant est un frère. Photo dans le seau privé `accompagnants`, servie par une route qui demande d'abord le droit à la base, jamais par une adresse signée ; format lu dans les octets. |

## 5 decies. La commission Accompagnants : le chat des frères

| | |
| --- | --- |
| **Finalité** | Permettre aux frères de la commission d'échanger entre eux dans un fil commun (demande du 14 décembre 2026, migration 0146). |
| **Base légale** | ⚖️ *Intérêt légitime de l'association (coordination entre bénévoles) : à confirmer.* |
| **Personnes concernées** | Les frères de la commission Accompagnants (responsable, pilote, parrain, coach, expert, administrateur qui a la case). **Pas les candidats**, qui ne lisent ni n'écrivent. ⚠️ *Un frère peut toutefois y nommer un candidat : voir « Données sensibles ».* |
| **Données** | Le texte du message (2 000 caractères au plus), son auteur, l'instant. À l'écran : prénom, nom, photo ou initiales de l'auteur. Depuis la migration 0147, pour la pastille des messages non lus : le numéro du dernier message que chaque frère a eu sous les yeux (une ligne par frère, écrasée à chaque lecture ; **ni l'instant de la lecture, ni l'historique**). |
| **Données sensibles** | ⚠️ *Texte libre, lu par tous les frères de tous les départements : rien n'empêche d'y écrire le nom d'un candidat ou sa situation, alors que le livret, lui, n'est ouvert qu'à sa Team et à son pilote. Une consigne aux frères est à prévoir (ne pas y nommer de candidat), par exemple dans le règlement intérieur des accompagnants.* |
| **Destinataires** | Les frères de la commission. Ni les candidats, ni EMPLOI. Le repère de lecture d'un frère n'est rendu à personne : il ne sert qu'à calculer son propre compte de non lus ; ni les autres frères ni le responsable ne voient qui a lu quoi. |
| **Sous-traitants** | Hostinger. |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | Douze mois : un message plus ancien est supprimé à l'écriture du message suivant. Le repère de lecture : une seule valeur par frère, qui part avec son compte. ⚖️ *Durée retenue par défaut, à confirmer.* Les messages d'un compte supprimé partent avec lui. ⚠️ *Un frère ne peut pas supprimer lui-même un de ses messages : une demande d'effacement passe par l'administrateur, en base.* |
| **Sécurité** | Table `accompagnants.message_du_chat` fermée (RLS sans policy, aucun droit pour `authenticated`) ; lue et écrite seulement par deux fonctions qui vérifient que l'appelant est un frère ; l'auteur est celui de la session, jamais une valeur envoyée par l'écran. Table `accompagnants.lecture_du_chat` fermée de même : chaque frère n'y écrit, par une fonction, que son propre repère, et n'en lit qu'un compte. |

## 5 undecies. La commission Accompagnants : guider un frère en voyant son écran

| | |
| --- | --- |
| **Finalité** | Permettre à qui dirige la commission, ou à un pilote, de voir l'écran d'un frère connecté pour le guider dans sa démarche (demande du 14 décembre 2026, migration 0150 ; `docs/guidage.md`). |
| **Base légale** | ⚖️ *Consentement du frère, donné à chaque partage et retirable à tout instant (bouton « Arrêter ») : à confirmer. Pour les candidats dont les données s'affichent sur l'écran partagé : intérêt légitime de l'association (former et assister ses bénévoles), à confirmer.* |
| **Personnes concernées** | Les frères de la commission (celui qui guide, celui qui est guidé). **Indirectement, les candidats** dont le frère affiche le dossier ou le livret pendant le partage. Un candidat ne guide personne et n'est jamais guidé. |
| **Données** | En base : qui a demandé à voir l'écran de qui, la réponse, les instants de début et de fin, le dernier signe de vie de chacun. Au journal : « écran d'un frère regardé », le guide, le frère, l'instant. **En transit seulement** : la page que le frère a sous les yeux dans l'espace Accompagnants — texte affiché, saisie en cours, mouvements de la souris. Les mots de passe sont masqués. Dans l'autre sens, **le repère** que le guide pose pour montrer où cliquer (14 décembre 2026) : le numéro d'un élément de la page et une position dans cet élément — aucune donnée personnelle ; en mémoire, dix secondes au plus, jamais écrit. |
| **Données sensibles** | ⚠️ *L'écran partagé montre ce que les droits du frère lui ouvrent, pas ceux du guide : le livret d'un candidat ouvert pendant le partage est vu par le guide. Un pilote ne guide que les frères de son département, dont il voit déjà les candidats — sauf ceux qu'un frère membre de deux départements suit dans l'autre ; qui dirige voit déjà tout. Le téléphone d'un candidat (migrations 0152 et 0153) ne part dans l'écran partagé pour aucun guide : il ne sert pas à guider, et un pilote lirait sinon celui d'un candidat d'un autre département — l'élément est marqué `rr-block`, ni son texte ni son lien ne quittent le navigateur du frère. Une consigne aux guides est à prévoir (ne regarder que ce qui sert à guider).* |
| **Destinataires** | Le guide, et lui seul, pendant le partage. Qui dirige la commission lit la ligne du journal. Ni les candidats, ni EMPLOI. |
| **Sous-traitants** | Hostinger. La bibliothèque rrweb tourne dans le navigateur et n'envoie rien à un tiers. |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | L'écran : **aucune** — il n'est écrit ni en base ni sur le disque ; il attend en mémoire du serveur que le guide le lise, et la quitte à la fin du partage (au plus tard cinq minutes après le dernier accès). Les lignes de la table : un jour après la fin, supprimées à la demande suivante. La ligne du journal : comme le journal (5 octies). ⚖️ *À confirmer.* |
| **Sécurité** | Rien ne s'affiche sans l'accord du frère ; bandeau permanent pendant le partage ; extinction automatique si le guide ne regarde plus (90 s) ou si le frère ne donne plus signe (2 min). Table `accompagnants.guidage` fermée (RLS sans policy) ; fonctions qui vérifient qui guide qui (`accompagnants.peut_guider`). Les routes de l'écran vérifient la session puis l'état du guidage en base à chaque appel : le frère seul dépose, le guide seul lit. Chez le guide, l'écran est redessiné dans un cadre isolé, sans script. Le guide désigne, il n'agit pas : son clic dans le miroir ne devient chez le frère qu'un anneau, qui ne prend aucun clic ; aucun droit du frère ne passe au guide, et la fenêtre de demande l'annonce avant l'accord. |

## 5 duodecies. La commission Accompagnants : la visio des frères

| | |
| --- | --- |
| **Finalité** | Permettre aux frères de la commission de se réunir en vidéo, à plusieurs, dans une salle de la commission ou de leur département (demande du 14 décembre 2026, migration 0154 ; `docs/visio.md`). |
| **Base légale** | ⚖️ *Intérêt légitime de l'association (coordination entre bénévoles) ; chaque frère choisit d'entrer, puis d'ouvrir son micro et sa caméra, coupés à l'entrée : à confirmer.* |
| **Personnes concernées** | Les frères de la commission Accompagnants (responsable, pilote, parrain, coach, expert, administrateur qui a la case). **Pas les candidats**, qui n'ont aucune salle. ⚠️ *Un frère peut toutefois y parler d'un candidat, ou montrer son dossier en partageant son écran : voir « Données sensibles ».* |
| **Données** | **En direct seulement, sans enregistrement** : la voix, l'image de la caméra, l'écran partagé. À l'écran des frères de la salle : prénom, nom, photo ou initiales de chacun, son micro et sa caméra ouverts ou non, qui parle. Dans l'onglet « Visio » : qui se trouve dans chaque salle à l'instant. Vus par le serveur vidéo, pour acheminer : l'identifiant du compte, l'adresse IP, le navigateur et le système. **Rien en base** : la migration ne crée aucune table, et l'entrée en réunion n'est pas inscrite au journal de la commission. |
| **Données sensibles** | ⚠️ *La parole est libre, et l'écran partagé montre ce que le frère a sous les yeux. Dans la salle « Commission », ouverte aux frères de tous les départements, on peut nommer un candidat ou montrer son livret à des frères qui n'y ont pas accès. Une consigne aux frères est à prévoir (parler d'un candidat dans la salle de son département ; ne partager que ce que tous les présents peuvent voir), par exemple dans le règlement intérieur des accompagnants.* |
| **Destinataires** | Les frères présents dans la même salle, tant qu'ils y sont. La liste des présents d'une salle : les frères à qui cette salle est ouverte — la commission pour tous, un département pour ses frères et pour qui dirige. Ni les candidats, ni EMPLOI. Le guide qui regarde l'écran d'un frère en réunion (§ 5 undecies) voit la fenêtre comme lui — les noms des présents, les micros ouverts ou coupés — mais ni l'image ni le son : le miroir ne les transporte pas. Personne ne peut écouter ni revoir une réunion après coup. |
| **Sous-traitants** | Hostinger. Le serveur vidéo (LiveKit, logiciel libre) est installé sur le serveur de l'association : aucun service en ligne de son éditeur n'est utilisé. La bibliothèque vidéo tourne dans le navigateur. Ni l'un ni l'autre n'interroge de serveur tiers : les deux réglages qui l'empêchent sont dans `docs/visio.md`, « Les garde-fous ». |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | La voix, l'image, l'écran : **aucune** — relayés, jamais écrits. Qui s'est réuni, et quand : **aucune** trace dans l'application. Le journal technique du serveur vidéo n'écrit rien au réglage ordinaire ; au réglage bavard, activé à la main le temps de chercher une panne, il note l'identifiant du compte, la salle, les instants d'entrée et de sortie, l'adresse IP et le navigateur — 30 Mo au plus, à remettre au réglage ordinaire puis à effacer, la panne trouvée (`docs/visio.md`, « Ce que le serveur vidéo retient »). ⚠️ *Si la façade du serveur est Traefik et que ses journaux d'accès sont activés, l'adresse d'entrée dans la salle s'y écrit, avec le laissez-passer — qui ne vaut que cinq minutes — et l'adresse IP : à vérifier sur le serveur.* |
| **Sécurité** | Micro et caméra coupés à l'entrée. La base décide qui entre où (`accompagnants.salles_de_visio`), appelée avec la session de la personne, jamais avec `service_role` ; l'application ne signe qu'ensuite un laissez-passer, pour une seule salle et cinq minutes ; le secret qui signe ne quitte pas le serveur. Le nom affiché vient de la base, jamais de l'écran. Vingt-cinq personnes par salle. Chiffrement en transit (HTTPS, DTLS-SRTP) ; ⚠️ *pas de chiffrement de bout en bout : le serveur vidéo, celui de l'association, relaie l'image et le son et les voit donc en clair.* Conteneur en lecture seule, sans privilège, à la version épinglée. ⚠️ *Un frère retiré de la commission reste dans la réunion où il se trouve jusqu'à ce qu'il la quitte ; personne ne peut l'en sortir.* |

## 5 terdecies. EMPLOI : guider un frère en voyant son écran

| | |
| --- | --- |
| **Finalité** | Permettre à un administrateur d'EMPLOI de voir l'écran d'un référent, ou d'un autre administrateur, connecté, pour le guider dans l'application (demande du 15 décembre 2026, migration 0155 ; `docs/guidage.md`, « Dans EMPLOI »). |
| **Base légale** | ⚖️ *Consentement du frère guidé, donné à chaque partage et retirable à tout instant (bouton « Arrêter ») : à confirmer. Pour les candidats dont les données s'affichent sur l'écran partagé : intérêt légitime de l'association (former et assister ses bénévoles), à confirmer.* |
| **Personnes concernées** | Les référents et les administrateurs d'EMPLOI (celui qui guide, celui qui est guidé). **Indirectement, les candidats** dont le frère affiche la fiche pendant le partage. Un candidat ne guide personne et n'est jamais guidé : sa page ne porte pas la fonction. |
| **Données** | En base (`guidage_emploi`) : qui a demandé à voir l'écran de qui, la réponse, les instants de la demande, de l'accord et de la fin, le dernier signe de vie de chacun. **En transit seulement** : la page que le frère a sous les yeux dans l'espace EMPLOI — texte affiché, saisie en cours, mouvements de la souris. Les mots de passe sont masqués. Dans l'autre sens, **le repère** que le guide pose pour montrer où cliquer : le numéro d'un élément de la page et une position dans cet élément — aucune donnée personnelle ; en mémoire, dix secondes au plus, jamais écrit. |
| **Données sensibles** | ⚠️ *L'écran partagé montre des fiches de candidats : parcours, coordonnées, CV. Le guide est un administrateur d'EMPLOI, qui lit déjà les fiches, les suivis, les messages et les documents de toutes les loges : le miroir ne lui ouvre rien de plus. Ce ne serait plus vrai si le guidage était un jour ouvert à un référent, qui ne lit que les candidats de sa loge. Une consigne aux guides est à prévoir (ne regarder que ce qui sert à guider).* |
| **Destinataires** | Le guide, et lui seul, pendant le partage. La trace d'un partage n'est lue par aucun écran : elle se consulte en base, à la demande. Ni les candidats, ni les autres commissions. |
| **Sous-traitants** | Hostinger. La bibliothèque rrweb tourne dans le navigateur et n'envoie rien à un tiers. |
| **Transferts hors UE** | Aucun. |
| **Durée de conservation** | L'écran : **aucune** — il n'est écrit ni en base ni sur le disque ; il attend en mémoire du serveur que le guide le lise, et la quitte à la fin du partage (au plus tard cinq minutes après le dernier accès). La ligne d'un partage **accepté** : **douze mois** après sa fin — EMPLOI n'a pas de journal, elle en tient lieu. La ligne d'une demande refusée, retirée ou expirée, qui n'a rien montré : un jour. Les suppressions se font à la demande suivante. ⚖️ *À confirmer.* |
| **Sécurité** | Rien ne s'affiche sans l'accord du frère ; bandeau permanent pendant le partage ; extinction automatique si le guide ne regarde plus (90 s), si le frère ne donne plus signe (2 min), ou dès que le droit de l'un des deux disparaît. Table `public.guidage_emploi` fermée (RLS sans policy) ; fonctions qui vérifient qui guide qui (`public.peut_guider_dans_emploi` : un administrateur d'EMPLOI seulement). Les routes de l'écran vérifient la session puis l'état du guidage en base à chaque appel : le frère seul dépose, le guide seul lit. Le relais en mémoire est cloisonné par espace : un guidage d'EMPLOI ne croise jamais un guidage d'ACCOMPAGNANTS. Chez le guide, l'écran est redessiné dans un cadre isolé, sans script. Le guide désigne, il n'agit pas : son clic ne devient chez le frère qu'un anneau, qui ne prend aucun clic. |

## 5 bis. Les documents de la commission : compte rendu, affiche, affichette, CV anonyme

| | |
| --- | --- |
| **Finalité** | Rendre compte de chaque réunion (compte rendu) et faire connaître les dossiers en cours au-delà de la loge (affiche, affichette), comme le faisait l'application Bubble. |
| **Base légale** | Celle du suivi des candidats (§ 1) et de la vie de la loge (§ 3). ⚖️ *La diffusion de l'affiche et de l'affichette hors de la loge, avec le lien du CV anonyme, est à couvrir par la case de consentement du candidat : à vérifier dans son libellé.* |
| **Personnes concernées** | Les candidats ; les référents présents ou absents ; le Vénérable Maître et le Secrétaire de la loge, qui signent ; les personnes de la liste de diffusion. |
| **Données** | **Compte rendu** — référents : nom, prénom, adresse électronique, téléphone, présence du jour, taux de présence ; candidats en cours : numéro, date d'entrée, définition et intitulé de l'emploi recherché, nom, prénom, référent, dernier commentaire du suivi. **Affiche** — par dossier : numéro, date d'entrée, intitulé de l'emploi recherché, lien du CV anonyme ; **aucun nom de candidat**. **Affichette** — un dossier : numéro, type et intitulé de l'emploi recherché, rayon d'action, QR code du CV anonyme ; **aucun nom de candidat**. Les deux portent les nom, téléphone et adresse du Vénérable Maître et du Secrétaire. **CV anonyme produit par HERACLES** (migration 0073) — un dossier : numéro, type et intitulé de l'emploi recherché, secteur, métier, date de début souhaitée, mobilité, permis B et véhicule, expériences, formations, compétences, savoir-être, informatique, date de validation, et une adresse de contact : celle réglée dans Paramètres › Mise en page, ou à défaut **l'adresse électronique du Secrétaire de la loge** (migration 0076) — une donnée du référent qui porte ce titre, publique comme sur l'affichette, que le lien sans compte rend aussi quand il doit refaire le PDF, et que Paramètres › Mise en page montre à l'administration dans le champ du contact (`email_du_secretaire_de_ma_loge()`, 0077, la loge de la personne connectée seulement) ; **ni nom, ni prénom, ni photo, ni âge, ni adresse, ni ville, ni téléphone, ni courriel, ni situation familiale, ni loge, ni référent, ni parrain**. Les champs sont recopiés un à un (`donneesDuCvAnonyme()`), jamais la fiche entière. |
| **Destinataires** | Compte rendu : les membres de la loge. Affiche et affichette : faites pour circuler — les loges de la province et leurs membres. Les exemplaires archivés (ci-dessous) : les référents de la loge, depuis leur accueil, pour l'exercice en cours ; l'administration, toutes loges, et pour les exercices précédents dans Paramètres › Archives. |
| **Le lien du CV anonyme** | `/cv-anonyme/<jeton>` s'ouvre **sans compte** (migration 0067) : c'est la seule porte de l'application ouverte à `anon`. Elle ne donne que le CV anonyme, jamais le CV nominatif ni la fiche ; seulement tant que le dossier est en cours ; à qui détient le jeton (122 bits tirés au hasard, propres au candidat). Réponse ni mise en cache, ni indexée (`X-Robots-Tag: noindex`), sans `Referer`. ⚠️ *Un lien qui a circulé ne se reprend pas : pour couper l'accès avant la fin du dossier, il faut aujourd'hui changer le jeton en base. Un geste d'administration est à prévoir.* ⚖️ *Le CV « anonyme » doit l'être réellement.* Pour le fichier déposé (Bubble, ou à la main), c'est la commission qui le prépare, et c'est sa responsabilité de n'y laisser ni nom ni coordonnée. Pour le CV **produit par HERACLES** (0073), le choix des champs écarte l'identité ; les champs libres pourraient encore porter un nom d'employeur, voire le nom de la personne : le lien ne le sert donc qu'une fois **validé** : par un référent de la loge du candidat après relecture — le référent du dossier ou tout autre (0074), `valider_cv_anonyme()`, contrôlée en base —, ou **par HERACLES** (0078, décision du 10 novembre 2026) quand le candidat a un CV original et qu'aucun champ imprimé ne contient son nom, son prénom, son adresse ou son téléphone, ni aucune adresse électronique, aucun numéro de téléphone, aucun lien web (`cv_anonyme_suspect()`). ⚠️ *Cette vérification cherche des mots, elle ne lit pas : un nom d'employeur, un surnom, un nom mal orthographié ou celui d'un tiers passent. Pour ces CV, plus personne ne relit avant la diffusion ; un référent peut retirer la validation à tout moment, et elle ne revient pas d'elle-même avant la prochaine modification du CV.* Un dossier qui a déjà un CV anonyme déposé par la commission n'est pas validé d'office. Toute modification d'un champ imprimé efface la validation ; jusqu'à la relecture, le lien sert le fichier déposé s'il y en a un, sinon rien. Depuis la migration 0075, le PDF validé est **conservé** : une copie par validation, voir la ligne « Conservation des exemplaires ». |
| **Sous-traitants** | Hostinger. Aucun autre : les documents se produisent sur le serveur, sans service extérieur. |
| **Transferts hors UE** | Aucun. |
| **Conservation des exemplaires** | Depuis la migration 0069, chaque compte rendu, affiche ou affichette produit depuis la feuille d'appel est **archivé** : un PDF dans le seau privé `documents` (`archives/<loge>/…`), une ligne dans `document`, liée à la réunion. Redemander le même document remplace l'exemplaire du même nom. Les 139 PDF repris de Bubble (table `PDFs`) sont dans la même table. Les comptes rendus, affiches et affichettes de Bubble sont rapatriés dans ce même seau à chaque mise en ligne, jusqu'à la bascule. L'accueil montre ceux de l'exercice réglé dans Paramètres › Exercice, et l'écran « Documents » (`/espace/documents`, l'onglet du téléphone) montre exactement les mêmes, lus par la même fonction de la base, donc avec les mêmes droits ; l'administration seule peut les effacer, fichier compris (migration 0119 ; le Vénérable Maître et le Secrétaire le pouvaient dans leur loge jusqu'au 27 novembre 2026). Supprimer le dossier d'un candidat efface ses affichettes. **CV anonyme validé** (migration 0075) : à chaque validation, le PDF relu est rangé dans le même seau (`candidats/<id>/cv-anonyme-valide-<instant>.pdf`) ; une seule copie par candidat — la validation suivante remplace la précédente —, mêmes champs que le CV servi, **sans nom ni coordonnée** ; elle reste après une validation retirée ou effacée, comme trace de ce qui a été relu, et part avec le dossier quand on le supprime. ⚠️ *Le compte rendu archivé garde le nom, le prénom et le dernier commentaire des candidats de la séance, et les coordonnées des référents, même après la suppression d'un dossier : c'est le registre de la commission. Sa durée de conservation est à fixer avec celle des dossiers (§ 1, point ouvert n° 4 du cadrage) — rien ne l'efface aujourd'hui de lui-même.* |
| **Durée de conservation** | Le lien du CV anonyme s'éteint à la clôture ou à l'archivage du dossier — y compris le QR code d'une affichette archivée. La copie figée du CV anonyme reste dans le seau, non servie, jusqu'à la suppression du dossier : ⚠️ *à fixer avec la durée de conservation des dossiers*. Les exemplaires archivés : ⚠️ *à fixer*, voir la ligne précédente. |
| **Sécurité** | Production sous la session de qui demande, sous la RLS ; depuis la migration 0117 (27 novembre 2026), **la réunion est réservée à l'administration** : un référent n'ouvre plus l'appel, ne lit plus la feuille, le registre ni les présences, et ne produit plus de compte rendu, d'affiche ni d'affichette depuis la feuille d'appel — la base le refuse, pas seulement l'écran. Il lit toujours les exemplaires archivés de sa loge, et tire toujours l'affichette depuis la fiche d'un candidat ; réglages de mise en page écrits par l'administration seule ; aucune ressource chargée depuis le réseau à la production d'un PDF. Exemplaires archivés : déposés par le serveur après vérification de la réunion, lus par une route qui vérifie la session puis la policy de `document`, jamais par une adresse signée ; un exemplaire effacé ne se lit plus. |

## 6. Les sauvegardes

| | |
| --- | --- |
| **Finalité** | Pouvoir restaurer la base et les documents après une panne ou une erreur. |
| **Base légale** | Intérêt légitime : la sécurité des données (article 32 du RGPD). |
| **Données** | Toute la base et tous les fichiers déposés (CV, lettres, photos). |
| **Où** | Sur le serveur (`/var/backups/heracles`, lisible par `root` seul), et une copie tirée chaque jour sur le poste de l'administrateur. ⚠️ *Vérifier que ce dossier est chiffré sur le poste (FileVault).* |
| **Durée de conservation** | 14 archives sur le serveur, 30 sur le poste. Voir `docs/sauvegarde.md`. |

## 7. La reprise des données de l'application Bubble

| | |
| --- | --- |
| **Finalité** | Reprendre dans HERACLES les dossiers tenus dans l'application Bubble (`heracles-42268`), qui ferme le 5 décembre 2026. |
| **Données** | 107 candidats, 71 comptes, leurs documents. |
| **Sous-traitant** | Bubble Group, Inc. ⚠️ *Hébergement à vérifier (probablement aux États-Unis) — jusqu'à la fermeture de l'application.* |
| **Durée** | Fin du traitement à la fermeture de Bubble. ⚠️ *Après la bascule : supprimer l'application Bubble et ses données, et la table `bubble_brut` une fois la reprise vérifiée — à décider.* |
| **Remarque** | Le 4 août 2026, l'API de Bubble exposait les fiches à tout Internet (cadrage, § 9). Le correctif a été transmis. ⚖️ *Une violation de données a-t-elle à être notifiée à la CNIL ? À examiner.* |

---

## 8. Les prestataires

| Prestataire | Ce qu'il voit | Où | Contrat |
| --- | --- | --- | --- |
| Hostinger | tout : le serveur porte la base et les fichiers | ⚠️ *centre de données à relever dans hPanel* | ⚠️ *DPA d'Hostinger à archiver* |
| Brevo | adresses électroniques, texte des courriels | Union européenne | ⚠️ *DPA de Brevo à archiver* |
| Anthropic | le CV, si le candidat demande la lecture ; la question posée à l'aide, si le référent clique sur « Demander à Claude » | États-Unis | DPA du 24 février 2025, clauses contractuelles types |
| Mission interministérielle de l'apprentissage (La bonne alternance) | pour le bloc « Offres en alternance » de la fiche : un code postal, des codes ROME et le centre de la commune — rien qui désigne le candidat ; rien n'est conservé | ⚠️ *à vérifier* | ⚠️ *conditions d'utilisation de l'API à archiver* |
| Bubble | l'ancienne application, jusqu'au 5 décembre 2026 | ⚠️ *à vérifier* | ⚠️ *à archiver* |

Ne voient **aucune** donnée personnelle : GitHub (le code seul, et le dépôt n'en
contient aucune), France Travail (les offres viennent de chez eux ; pour le
bloc « Entreprises qui recrutent » de la fiche, ne partent que des divisions
NAF et un numéro de département, sans rien qui désigne le candidat — et la
liste reçue, des entreprises en données ouvertes, n'est pas conservée ; pour
le bloc « Offres en alternance », ROMEO reçoit l'intitulé du métier recherché,
seul), l'éditeur de LiveKit (le serveur vidéo de la visio des frères,
§ 5 duodecies, est un logiciel libre installé sur le serveur de l'association :
il ne lui envoie rien, et aucun service en ligne de cet éditeur n'est utilisé).

## 9. Les mesures de sécurité, pour tous les traitements

- **Fermé par défaut** : chaque table porte la sécurité au niveau des lignes
  (RLS) ; une règle d'accès ne s'ajoute qu'avec l'écran qui la justifie.
- **Liens personnels** pour les parrains et les candidats : seule leur empreinte
  est conservée, ils expirent au bout de 30 jours.
- **Lien du CV anonyme** (§ 5 bis) : la seule adresse lisible sans compte ; elle
  ne sert que le CV anonyme d'un dossier en cours — celui qu'HERACLES produit,
  une fois validé par un référent de la loge (0073, 0074) ou par HERACLES
  quand rien n'y est suspect (0078), dans sa copie figée à la validation
  (0075), ou à défaut le fichier déposé. La copie est lue au
  chemin que la base rend, jamais à un chemin venu de la requête.
- **Chiffrement en transit** (HTTPS) ; base jamais exposée sur Internet.
- **Aucun secret ni aucune donnée réelle dans le dépôt de code.**
- **Sauvegardes** quotidiennes, sorties du serveur (§ 6).

## 10. Les droits des personnes

⚠️ *À écrire : comment un candidat, un parrain ou un référent demande l'accès à
ses données, leur rectification ou leur suppression — à quelle adresse, sous
quel délai (un mois), et qui le fait dans l'application. La case de
consentement promet déjà que le candidat « peut demander leur suppression ».*

Ce que l'application sait déjà faire : **effacer un parrain** à sa demande,
par l'administration, depuis Suivi › Parrains (migration 0129, § 2).

