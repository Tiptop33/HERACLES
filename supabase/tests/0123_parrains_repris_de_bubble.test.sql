-- Tests de la migration 0123_parrains_repris_de_bubble.sql.
--
-- Une loge, Agen-0123, son référent Paul, et quatre candidats repris de
-- Bubble :
--   * Ana, présentée par Jean — seul candidat de Jean ;
--   * Bea et Cid, présentés tous deux par Marc, dont la fiche Bubble désigne
--     Cid (NUM-CANDIT-PARRAIN) : la présentation va à Cid, pas à Bea ;
--   * Dan, présenté par Luc, mais qui a déjà un parrainage saisi dans
--     HERACLES : il n'en reçoit pas de Bubble.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set paul  'aaaaaaaa-0123-0000-0000-000000000001'
\set c_ana 'cccccccc-0123-0000-0000-000000000001'
\set c_bea 'cccccccc-0123-0000-0000-000000000002'
\set c_cid 'cccccccc-0123-0000-0000-000000000003'
\set c_dan 'cccccccc-0123-0000-0000-000000000004'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'paul', 'paul0123@example.org', '{"role":"referent"}')
on conflict (id) do nothing;

insert into public.loge (bubble_id, nom) values ('loge-0123-agen', 'Agen — 0123')
on conflict (bubble_id) do nothing;
select id as agen from public.loge where bubble_id = 'loge-0123-agen' \gset

insert into public.referent (bubble_id, profil_id, nom, prenom, loge_id) values
  ('ref-0123-paul', :'paul', 'PAUL', 'Paul', :'agen'::uuid)
on conflict (bubble_id) do nothing;
select id as r_paul from public.referent where bubble_id = 'ref-0123-paul' \gset

-- Une loge de Guyenne et Gascogne, et une loge de l'annuaire restée brute.
insert into public.loge_du_reseau (nom, bubble_id) values ('Les Essais — 0123', 'ldr-0123-essais')
on conflict do nothing;
insert into public.bubble_brut (type_bubble, bubble_id, donnees) values
  ('loges', 'ldr-0123-annuaire', '{"_id":"ldr-0123-annuaire","NOM_LOGES":"L''Annuaire — 0123"}')
on conflict do nothing;

insert into public.candidat (id, bubble_id, loge_id, referent_id, numero, nom, prenom,
                             parrain_bubble_id, parrain_email, cree_le) values
  (:'c_ana', 'cand-0123-ana', :'agen', :'r_paul', 1231, 'ANA', 'Ana', 'par-0123-jean', null,
   '2026-03-02 10:00+01'),
  (:'c_bea', 'cand-0123-bea', :'agen', :'r_paul', 1232, 'BEA', 'Bea', 'par-0123-marc', 'marc0123@example.org',
   '2026-04-01 10:00+02'),
  (:'c_cid', 'cand-0123-cid', :'agen', :'r_paul', 1233, 'CID', 'Cid', 'par-0123-marc', null,
   '2026-05-01 10:00+02'),
  (:'c_dan', 'cand-0123-dan', :'agen', :'r_paul', 1234, 'DAN', 'Dan', 'par-0123-luc', null,
   '2026-06-01 10:00+02')
on conflict do nothing;

-- Dan : un parrainage saisi dans HERACLES.
insert into public.parrainage (loge_id, candidat_id, parrain_nom, presente_le,
                               jeton_candidat_empreinte, candidat_expire_le)
select :'agen', :'c_dan', 'Saisi-dans-HERACLES', now(), repeat('d', 63) || '4', now() + interval '30 days'
 where not exists (select 1 from public.parrainage where candidat_id = :'c_dan'::uuid);

-- Les fiches `parrain`, comme l'API de Bubble les rend : téléphone en nombre.
insert into public.bubble_brut (type_bubble, bubble_id, donnees) values
  ('parrain', 'par-0123-jean', '{
     "_id":"par-0123-jean", "NOM":"JEAN", "PRENOM":"Jean",
     "EMAIL PARRAIN":" Jean0123@Example.org ", "TELEPHONE":612345678,
     "LOGE PARRAIN":"ldr-0123-essais", "LOGE REFERENT PARRAIN":"loge-0123-agen",
     "Created By":"ref-0123-paul", "Created Date":"2026-03-01T09:00:00.000Z",
     "CM":"Oui", "DEVOILER":"Non", "URGENCE":4, "URGENCE MOTIVE":"Fin de droits",
     "LIEN PARENTE":"Oncle"}'),
  ('parrain', 'par-0123-marc', '{
     "_id":"par-0123-marc", "NOM":"MARC", "PRENOM":"Marc",
     "EMAIL PARRAIN":"marc0123@example.org", "TELEPHONE":33556000000,
     "LOGE PARRAIN":"ldr-0123-annuaire", "LOGE REFERENT PARRAIN":"loge-0123-agen",
     "NUM-CANDIT-PARRAIN":"cand-0123-cid", "Created Date":"2026-03-15T09:00:00.000Z",
     "CM":"Peut-être", "URGENCE":5, "LIEN PARENTE":"Père"}'),
  ('parrain', 'par-0123-luc', '{
     "_id":"par-0123-luc", "NOM":"LUC", "PRENOM":"Luc",
     "EMAIL PARRAIN":"luc0123@example.org", "LOGE REFERENT PARRAIN":"loge-0123-agen",
     "Created Date":"2026-05-20T09:00:00.000Z", "URGENCE":1}')
on conflict (type_bubble, bubble_id) do update set donnees = excluded.donnees;

\o
\echo '— Le téléphone rangé en nombre'
select public.verifier(public.telephone_de_bubble('612345678') = '0612345678',
  'neuf chiffres : le 0 national revient');
select public.verifier(public.telephone_de_bubble('33556000000') = '+33556000000',
  'onze chiffres en 33 : le + revient');
select public.verifier(public.telephone_de_bubble('612345678.0') = '0612345678',
  'un nombre écrit avec sa décimale');
select public.verifier(public.telephone_de_bubble(null) is null
                       and public.telephone_de_bubble('  ') is null,
  'rien, ou des blancs : pas de numéro');

\echo '— Le dépliage'
select * from public.deverser_parrains_bubble() \gset r_

select public.verifier(:r_crees >= 3, 'trois lignes créées (Ana, Bea, Cid)');
select public.verifier(
  (select count(*) from public.parrainage where bubble_id like 'par-0123-%') = 3,
  'une ligne par couple parrain-candidat, et rien pour Dan');
select public.verifier(
  (select count(*) from public.parrainage where candidat_id = :'c_dan'::uuid) = 1
  and (select parrain_nom from public.parrainage where candidat_id = :'c_dan'::uuid) = 'Saisi-dans-HERACLES',
  'le parrainage saisi dans HERACLES l''emporte');

select public.verifier(
  (select parrain_nom = 'JEAN' and parrain_prenom = 'Jean'
          and parrain_email = 'jean0123@example.org'
          and parrain_telephone = '06 12 34 56 78'
          and parrain_loge = 'Les Essais — 0123'
          and envoye_par = :'r_paul'::uuid
          and presente_le = '2026-03-02 10:00+01'::timestamptz
          and jeton_parrain_empreinte is null
     from public.parrainage where candidat_id = :'c_ana'::uuid),
  'Ana : nom, adresse, téléphone remis en forme, loge en clair, référent, date');

select public.verifier(
  (select lien_parente = 'Oncle' and connait_appartenance = 'Oui'
          and peut_se_devoiler = 'Non' and urgence = 4 and urgence_motif = 'Fin de droits'
          and parrain_email = 'jean0123@example.org'
     from public.candidat where id = :'c_ana'::uuid),
  'Ana, seule candidate de Jean : sa présentation est reprise');

select public.verifier(
  (select count(*) from public.parrainage
    where bubble_id = 'par-0123-marc' and parrain_loge = 'L''Annuaire — 0123') = 2,
  'Marc vaut pour ses deux candidats, avec la loge de l''annuaire');

select public.verifier(
  (select urgence = 5 and lien_parente = 'Père' and connait_appartenance is null
     from public.candidat where id = :'c_cid'::uuid),
  'Cid, désigné par la fiche : la présentation va à lui ; « Peut-être » n''est pas Oui/Non');
select public.verifier(
  (select urgence is null and lien_parente is null
     from public.candidat where id = :'c_bea'::uuid),
  'Bea, non désignée : pas de présentation attribuée au hasard');

\echo '— La fiche du candidat montre le parrain'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'paul' || '"}', true);
  select public.verifier(
    (select parrain_presentateur = 'Jean JEAN' and parrain_telephone = '06 12 34 56 78'
       from public.fiche_candidat(:'c_ana'::uuid)),
    'le référent voit le parrain sur la fiche d''Ana');
  select public.verifier(
    not exists (select 1 from public.parrainages_de_ma_loge() p
                 where p.candidat_id in (:'c_ana'::uuid, :'c_bea'::uuid, :'c_cid'::uuid)),
    'le tableau de suivi de « Nouveau candidat » ne montre pas les lignes reprises');
  select public.verifier(
    public.renvoyer_le_lien_du_candidat(:'c_ana'::uuid, repeat('e', 64)) is null,
    'pas de lien à renvoyer pour un dossier de Bubble');
commit;

\echo '— Rejouable, et HERACLES fait foi'
update public.candidat set urgence = null, lien_parente = 'Corrigé' where id = :'c_ana'::uuid;
update public.bubble_brut
   set donnees = donnees || '{"TELEPHONE":698765432}'
 where type_bubble = 'parrain' and bubble_id = 'par-0123-jean';

select * from public.deverser_parrains_bubble() \gset r2_
select public.verifier(:r2_crees = 0, 'second passage : aucune ligne créée');
select public.verifier(
  (select count(*) from public.parrainage where bubble_id like 'par-0123-%') = 3,
  'second passage : aucun doublon');
select public.verifier(
  (select parrain_telephone = '06 98 76 54 32' from public.parrainage where candidat_id = :'c_ana'::uuid),
  'le téléphone du parrain suit Bubble');
select public.verifier(
  (select urgence is null and lien_parente = 'Corrigé' from public.candidat where id = :'c_ana'::uuid),
  'une case vidée ou corrigée dans HERACLES ne revient pas');

\echo '— Fermé'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'paul' || '"}', true);
  select public.verifier(
    not has_function_privilege('authenticated', 'public.deverser_parrains_bubble()', 'execute'),
    'un référent ne peut pas lancer le dépliage');
commit;

-- Le déploiement du 9 décembre 2026 s'est arrêté là : le serveur rejoue
-- toutes les migrations, 0060 passe avant 0123 et reposait sa contrainte à
-- deux cas, que les lignes reprises (adresse du parrain, pas de jeton) ne
-- respectent pas. Les rejouer ici, sur une base qui porte ces lignes.
\echo '— Rejouer 0060 puis 0123 sur une base qui porte des lignes reprises'
\ir ../migrations/0060_candidat_sans_parrain.sql
\ir ../migrations/0123_parrains_repris_de_bubble.sql
select public.verifier(
  (select count(*) from public.parrainage where bubble_id like 'par-0123-%') = 3,
  'les lignes reprises survivent au rejeu des migrations');
