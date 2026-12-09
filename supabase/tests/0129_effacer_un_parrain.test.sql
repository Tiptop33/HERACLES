-- Tests de la migration 0129_effacer_un_parrain.sql.
--
-- Une loge, Auch-0129. Léa, référente ; Ada, administratrice. Paul, parrain,
-- a présenté Bob dans HERACLES, a une invitation encore ouverte, et une fiche
-- `parrain` de Bubble pour Cid, candidat repris. Paul a aussi un compte, et il
-- est parrain du dossier de Cid au sens de la RLS. Vera, autre parrain, ne
-- doit pas être touchée.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

-- Le test de 0126 rejoue 0006, qui repose l'ancien `candidat_avant_modification`.
-- Le serveur, lui, rejoue toutes les migrations dans l'ordre : 0129 passe
-- après 0006. Rejouer 0129 remet la base dans cet ordre-là.
\ir ../migrations/0129_effacer_un_parrain.sql

\set lea   'aaaaaaaa-0129-0000-0000-000000000001'
\set ada   'aaaaaaaa-0129-0000-0000-000000000002'
\set paul  'aaaaaaaa-0129-0000-0000-000000000003'
\set c_bob 'cccccccc-0129-0000-0000-000000000001'
\set c_cid 'cccccccc-0129-0000-0000-000000000002'
\set c_eve 'cccccccc-0129-0000-0000-000000000003'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'lea',  'lea0129@example.org',  '{"role":"referent"}'),
  (:'ada',  'ada0129@example.org',  '{"role":"admin"}'),
  (:'paul', 'paul0129@example.org', '{"role":"referent"}')
on conflict (id) do nothing;
update public.profil set role = 'admin' where id = :'ada';

insert into public.loge (bubble_id, nom) values ('loge-0129-auch', 'Auch — 0129')
on conflict (bubble_id) do nothing;
select id as auch from public.loge where bubble_id = 'loge-0129-auch' \gset

insert into public.referent (bubble_id, profil_id, nom, prenom, email, loge_id) values
  ('ref-0129-lea',  :'lea',  'LEA',  'Léa',  'lea0129@example.org',  :'auch'::uuid),
  ('ref-0129-paul', :'paul', 'PAUL', 'Paul', 'paul0129@example.org', :'auch'::uuid)
on conflict (bubble_id) do nothing;
select id as r_lea  from public.referent where bubble_id = 'ref-0129-lea' \gset
select id as r_paul from public.referent where bubble_id = 'ref-0129-paul' \gset

insert into public.candidat (id, bubble_id, loge_id, numero, nom, prenom, parrain_email, parrain_id) values
  (:'c_bob', null,            :'auch', 1291, 'BOB', 'Bob', 'paul0129@example.org', null),
  (:'c_cid', 'cand-0129-cid', :'auch', 1292, 'CID', 'Cid', 'Paul0129@example.org ', :'r_paul'),
  (:'c_eve', null,            :'auch', 1293, 'EVE', 'Eve', 'vera0129@example.org', null)
on conflict do nothing;

insert into public.bubble_brut (type_bubble, bubble_id, donnees) values
  ('parrain', 'par-0129-cid',
   '{"_id":"par-0129-cid","NOM":"PAUL","PRENOM":"Paul","TELEPHONE":"612345678",
     "EMAIL PARRAIN":"paul0129@example.org","LOGE PARRAIN":"x","CHAMP INCONNU":"Paul",
     "LIEN PARENTE":"Oncle","URGENCE":"3","Modified Date":"2026-03-04T10:00:00.000Z"}')
on conflict (type_bubble, bubble_id) do update set donnees = excluded.donnees;

delete from public.parrainage where loge_id = :'auch';
insert into public.parrainage
  (loge_id, envoye_par, parrain_email, parrain_nom, parrain_prenom, parrain_telephone,
   parrain_loge, jeton_parrain_empreinte, presente_le, candidat_id, cree_le, bubble_id)
values
  (:'auch', :'r_lea', 'Paul0129@example.org', 'PAUL', 'Paul', '06 12 34 56 78', 'Loge X',
   'empreinte-0129-a', now(), :'c_bob', '2026-10-01', null),
  (:'auch', :'r_lea', 'paul0129@example.org', null, null, null, null,
   'empreinte-0129-b', null, null, '2026-11-01', null),
  (:'auch', null, 'paul0129@example.org', 'PAUL', 'Paul', null, null,
   null, '2026-01-01', :'c_cid', '2026-01-01', 'par-0129-cid'),
  (:'auch', :'r_lea', 'vera0129@example.org', 'VERA', 'Vera', null, null,
   'empreinte-0129-d', now(), :'c_eve', '2026-10-01', null);

select id as ligne_paul from public.parrainage where jeton_parrain_empreinte = 'empreinte-0129-a' \gset

\o
\echo '— Fermé'
select public.verifier(
  not has_function_privilege('anon', 'public.effacer_un_parrain(uuid)', 'execute'),
  'un visiteur n''efface rien');
select public.verifier(
  not has_table_privilege('authenticated', 'public.parrain_efface', 'select'),
  'la liste des empreintes n''est lisible par personne');

\echo '— Léa, référente, ne peut pas effacer'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'lea' || '"}', true);
  select set_config('test.ligne', :'ligne_paul', true);
  do $$
  begin
    perform public.effacer_un_parrain(current_setting('test.ligne')::uuid);
    raise exception 'attendu : refus';
  exception when insufficient_privilege then null;
  end $$;
commit;
select public.verifier(
  (select count(*) = 3 from public.parrainage where lower(parrain_email) = 'paul0129@example.org'),
  'le refus ne change rien');

\echo '— Ada, administratrice, efface Paul'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'ada' || '"}', true);
  select public.verifier(
    (select lignes = 2 and invitations = 1 and a_un_compte
       from public.effacer_un_parrain(:'ligne_paul'::uuid)),
    'ses deux présentations et son invitation, quelle que soit la casse de l''adresse ; son compte est signalé');
  select public.verifier(
    not exists (select 1 from public.les_parrains() where lower(parrain_email) like 'paul0129%'),
    'il n''apparaît plus dans le tableau');
commit;

select public.verifier(
  (select bool_and(parrain_email is null and parrain_nom is null and parrain_prenom is null
                   and parrain_telephone is null and parrain_loge is null
                   and parrain_efface_le is not null)
     from public.parrainage where loge_id = :'auch' and parrain_email is null),
  'nom, prénom, adresse, téléphone et loge retirés');
select public.verifier(
  (select count(*) = 2 from public.parrainage where loge_id = :'auch' and parrain_efface_le is not null),
  'les présentations restent : celle des candidats n''est pas perdue');
select public.verifier(
  not exists (select 1 from public.parrainage where jeton_parrain_empreinte = 'empreinte-0129-b'),
  'l''invitation sans candidat est supprimée, et son lien avec elle');
select public.verifier(
  (select revoque_le is null and presente_le is not null and candidat_id = :'c_bob'::uuid
     from public.parrainage where jeton_parrain_empreinte = 'empreinte-0129-a'),
  'une présentation faite reste une présentation');
select public.verifier(
  (select count(*) = 0 from public.candidat
    where id in (:'c_bob'::uuid, :'c_cid'::uuid) and parrain_email is not null),
  'son adresse quitte la fiche des candidats');
select public.verifier(
  (select parrain_id is null from public.candidat where id = :'c_cid'),
  'il ne lit plus le dossier de Cid');
select public.verifier(
  (select donnees ? 'efface' and not (donnees ? 'NOM') and not (donnees ? 'EMAIL PARRAIN')
          and not (donnees ? 'TELEPHONE') and not (donnees ? 'CHAMP INCONNU')
          and donnees->>'LIEN PARENTE' = 'Oncle'
     from public.bubble_brut where bubble_id = 'par-0129-cid'),
  'la copie brute de Bubble ne garde que la présentation du candidat');
select public.verifier(
  (select count(*) = 1 from public.parrain_efface
    where empreinte = public.empreinte_d_adresse('paul0129@example.org')),
  'seule l''empreinte de l''adresse est gardée');
select public.verifier(
  (select parrain_email = 'vera0129@example.org' and parrain_nom = 'VERA'
     from public.parrainage where jeton_parrain_empreinte = 'empreinte-0129-d')
  and (select parrain_email = 'vera0129@example.org' from public.candidat where id = :'c_eve'),
  'Vera n''est pas touchée');

\echo '— Une reprise de Bubble ne le ramène pas'
insert into public.bubble_brut (type_bubble, bubble_id, donnees) values
  ('parrain', 'par-0129-cid',
   '{"_id":"par-0129-cid","NOM":"PAUL","PRENOM":"Paul","EMAIL PARRAIN":" PAUL0129@example.org",
     "LIEN PARENTE":"Oncle"}')
on conflict (type_bubble, bubble_id) do update set donnees = excluded.donnees;
update public.candidat set parrain_email = 'paul0129@example.org' where id = :'c_cid';
\o /dev/null
select * from public.deverser_parrains_bubble();
\o
select public.verifier(
  not (select donnees ? 'NOM' or donnees ? 'EMAIL PARRAIN'
         from public.bubble_brut where bubble_id = 'par-0129-cid'),
  'la fiche brute réécrite est vidée de nouveau');
select public.verifier(
  (select parrain_email is null from public.candidat where id = :'c_cid'),
  'l''adresse ne revient pas sur un candidat repris');
select public.verifier(
  (select parrain_email is null and parrain_nom is null
     from public.parrainage where bubble_id = 'par-0129-cid'),
  'la ligne reprise reste sans parrain');

\echo '— Mais HERACLES peut l''inviter de nouveau'
update public.candidat set parrain_email = 'paul0129@example.org' where id = :'c_bob';
select public.verifier(
  (select parrain_email = 'paul0129@example.org' from public.candidat where id = :'c_bob'),
  'un dossier ouvert dans HERACLES n''est pas filtré');

\echo '— Une ligne sans parrain ne s''efface pas'
select id as ligne_cid from public.parrainage where bubble_id = 'par-0129-cid' \gset
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'ada' || '"}', true);
  select set_config('test.ligne', :'ligne_cid', true);
  do $$
  begin
    perform public.effacer_un_parrain(current_setting('test.ligne')::uuid);
    raise exception 'attendu : introuvable';
  exception when no_data_found then null;
  end $$;
commit;
