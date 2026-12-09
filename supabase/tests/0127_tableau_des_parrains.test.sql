-- Tests de la migration 0127_tableau_des_parrains.sql.
--
-- Deux loges : Lombez-0127, celle de Léa, référente, et Samatan-0127, celle
-- de Max. Ada, administratrice, voit tout.
--
-- À Lombez, deux parrainages ouverts dans HERACLES par la même adresse
-- (Paul), dont l'un a présenté Bob ; une ligne reprise de Bubble pour Cid.
-- Paul a un compte de référent, et deux connexions au journal. À Samatan,
-- un parrainage que Léa ne doit pas voir.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set lea   'aaaaaaaa-0127-0000-0000-000000000001'
\set max   'aaaaaaaa-0127-0000-0000-000000000002'
\set ada   'aaaaaaaa-0127-0000-0000-000000000003'
\set paul  'aaaaaaaa-0127-0000-0000-000000000004'
\set c_bob 'cccccccc-0127-0000-0000-000000000001'
\set c_cid 'cccccccc-0127-0000-0000-000000000002'
\set c_dan 'cccccccc-0127-0000-0000-000000000003'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'lea',  'lea0127@example.org',  '{"role":"referent"}'),
  (:'max',  'max0127@example.org',  '{"role":"referent"}'),
  (:'ada',  'ada0127@example.org',  '{"role":"admin"}'),
  (:'paul', 'paul0127@example.org', '{"role":"referent"}')
on conflict (id) do nothing;
-- Le rôle demandé à l'inscription n'est jamais pris tel quel : on le pose.
update public.profil set role = 'admin' where id = :'ada';

insert into public.loge (bubble_id, nom) values
  ('loge-0127-lombez', 'Lombez — 0127'),
  ('loge-0127-samatan', 'Samatan — 0127')
on conflict (bubble_id) do nothing;
select id as lombez from public.loge where bubble_id = 'loge-0127-lombez' \gset
select id as samatan from public.loge where bubble_id = 'loge-0127-samatan' \gset

insert into public.referent (bubble_id, profil_id, nom, prenom, email, loge_id) values
  ('ref-0127-lea',  :'lea',  'LEA',  'Léa',  'lea0127@example.org',  :'lombez'::uuid),
  ('ref-0127-max',  :'max',  'MAX',  'Max',  'max0127@example.org',  :'samatan'::uuid),
  ('ref-0127-paul', :'paul', 'PAUL', 'Paul', 'paul0127@example.org', :'samatan'::uuid)
on conflict (bubble_id) do nothing;
select id as r_lea  from public.referent where bubble_id = 'ref-0127-lea' \gset
select id as r_paul from public.referent where bubble_id = 'ref-0127-paul' \gset

insert into public.candidat (id, bubble_id, loge_id, numero, nom, prenom) values
  (:'c_bob', null,             :'lombez',  1271, 'BOB', 'Bob'),
  (:'c_cid', 'cand-0127-cid',  :'lombez',  1272, 'CID', 'Cid'),
  (:'c_dan', null,             :'samatan', 1273, 'DAN', 'Dan')
on conflict do nothing;

insert into public.bubble_brut (type_bubble, bubble_id, donnees) values
  ('parrain', 'par-0127-cid', '{"_id":"par-0127-cid","Modified Date":"2026-03-04T10:00:00.000Z"}')
on conflict (type_bubble, bubble_id) do update set donnees = excluded.donnees;

delete from public.parrainage where parrain_email like '%0127@example.org';
insert into public.parrainage
  (loge_id, envoye_par, parrain_email, parrain_nom, parrain_prenom,
   jeton_parrain_empreinte, presente_le, candidat_id, cree_le, bubble_id)
values
  (:'lombez', :'r_lea', 'Paul0127@example.org', 'PAUL', 'Paul',
   'empreinte-0127-a', now(), :'c_bob', '2026-10-01', null),
  (:'lombez', :'r_lea', 'paul0127@example.org', null, null,
   'empreinte-0127-b', null, null, '2026-11-01', null),
  (:'lombez', null, 'vieux0127@example.org', 'VIEUX', 'Vieux',
   'empreinte-0127-c', '2026-01-01', :'c_cid', '2026-01-01', 'par-0127-cid'),
  (:'samatan', null, 'autre0127@example.org', 'AUTRE', 'Autre',
   'empreinte-0127-d', now(), :'c_dan', '2026-10-01', null);

insert into public.connexion_referent (referent_id, debut, dernier_signe) values
  (:'r_paul', '2026-11-02 09:00+01', '2026-11-02 09:30+01'),
  (:'r_paul', '2026-11-20 14:00+01', '2026-11-20 14:10+01');

\o
\echo '— Les ouvertures de la page du parrain'
select public.noter_l_ouverture_du_parrain('empreinte-0127-b');
select public.noter_l_ouverture_du_parrain('empreinte-0127-b');
select public.noter_l_ouverture_du_parrain('empreinte-inconnue');
select public.noter_l_ouverture_du_parrain(null);
select public.verifier(
  (select ouvertures = 2 and premiere_ouverture_le is not null
          and derniere_ouverture_le >= premiere_ouverture_le
     from public.parrainage where jeton_parrain_empreinte = 'empreinte-0127-b'),
  'deux ouvertures comptées, première et dernière notées');
select public.verifier(
  (select modifie_le is null from public.parrainage
    where jeton_parrain_empreinte = 'empreinte-0127-b'),
  'une ouverture n''est pas une modification');
select public.verifier(
  (select sum(ouvertures) = 2 from public.parrainage where parrain_email like '%0127@example.org'),
  'un jeton inconnu ou nul ne compte rien');

\echo '— La date de modification'
update public.parrainage set parrain_nom = parrain_nom
 where jeton_parrain_empreinte = 'empreinte-0127-a';
select public.verifier(
  (select modifie_le is null from public.parrainage where jeton_parrain_empreinte = 'empreinte-0127-a'),
  'réécrire la même valeur, comme la reprise, ne la fait pas bouger');
update public.parrainage set parrain_telephone = '06 00 00 01 27'
 where jeton_parrain_empreinte = 'empreinte-0127-a';
select public.verifier(
  (select modifie_le is not null from public.parrainage where jeton_parrain_empreinte = 'empreinte-0127-a'),
  'un vrai changement la pose');

\echo '— Léa, référente de Lombez'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'lea' || '"}', true);

  select public.verifier(
    (select count(*) = 3 from public.les_parrains() where parrain_email like '%0127@example.org'),
    'elle voit les trois parrainages de sa loge, ligne reprise comprise');
  select public.verifier(
    not exists (select 1 from public.les_parrains() where parrain_email = 'autre0127@example.org'),
    'pas celui de Samatan');
  select public.verifier(
    (select candidat_nom = 'BOB' and candidat_numero = 1271 and etat = 'attente_candidat'
       from public.les_parrains() where candidat_id = :'c_bob'::uuid),
    'Bob, présenté, avec son numéro et son état');
  select public.verifier(
    (select etat = 'repris' and repris_de_bubble
            and modifie_le = '2026-03-04T10:00:00Z'::timestamptz
       from public.les_parrains() where candidat_id = :'c_cid'::uuid),
    'la ligne de Bubble prend son « Modified Date »');
  select public.verifier(
    (select bool_and(a_un_compte) and bool_and(connexions is null)
       from public.les_parrains() where lower(parrain_email) = 'paul0127@example.org'),
    'Paul a un compte, mais ses connexions ne sont pas pour elle');
commit;

\echo '— Ada, administratrice'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'ada' || '"}', true);

  select public.verifier(
    (select count(*) = 4 from public.les_parrains() where parrain_email like '%0127@example.org'),
    'elle voit les quatre parrainages');
  select public.verifier(
    (select bool_and(connexions = 2) from public.les_parrains()
      where lower(parrain_email) = 'paul0127@example.org'),
    'et les deux connexions de Paul à HERACLES');
  select public.verifier(
    (select connexions = 0 and not a_un_compte from public.les_parrains()
      where parrain_email = 'vieux0127@example.org'),
    'un parrain sans compte : aucune connexion');
commit;

\echo '— Fermé'
select public.verifier(
  not has_table_privilege('authenticated', 'public.parrainage', 'select'),
  'la table reste fermée en lecture directe');
select public.verifier(
  not has_function_privilege('anon', 'public.les_parrains()', 'execute'),
  'un visiteur ne lit pas le tableau');
select public.verifier(
  not has_function_privilege('authenticated', 'public.noter_l_ouverture_du_parrain(text)', 'execute')
  and not has_function_privilege('anon', 'public.noter_l_ouverture_du_parrain(text)', 'execute'),
  'personne d''autre que la page ne compte une ouverture');
