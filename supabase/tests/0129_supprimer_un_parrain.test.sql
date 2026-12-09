-- Tests de la migration 0129_supprimer_un_parrain.sql.
--
-- Deux loges : Lombez-0129, celle de Léa, Secrétaire, et Samatan-0129, celle
-- de Max, référent sans titre. Ada, administratrice.
--
-- À Lombez, Paul a présenté Bob (ligne HERACLES) et Cid (ligne reprise de
-- Bubble). À Samatan, Zoé a présenté Dan.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set lea   'aaaaaaaa-0129-0000-0000-000000000001'
\set max   'aaaaaaaa-0129-0000-0000-000000000002'
\set ada   'aaaaaaaa-0129-0000-0000-000000000003'
\set c_bob 'cccccccc-0129-0000-0000-000000000001'
\set c_cid 'cccccccc-0129-0000-0000-000000000002'
\set c_dan 'cccccccc-0129-0000-0000-000000000003'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'lea', 'lea0129@example.org', '{"role":"referent"}'),
  (:'max', 'max0129@example.org', '{"role":"referent"}'),
  (:'ada', 'ada0129@example.org', '{"role":"admin"}')
on conflict (id) do nothing;
update public.profil set role = 'admin' where id = :'ada';

insert into public.loge (bubble_id, nom) values
  ('loge-0129-lombez', 'Lombez — 0129'),
  ('loge-0129-samatan', 'Samatan — 0129')
on conflict (bubble_id) do nothing;
select id as lombez from public.loge where bubble_id = 'loge-0129-lombez' \gset
select id as samatan from public.loge where bubble_id = 'loge-0129-samatan' \gset

insert into public.referent (bubble_id, profil_id, nom, prenom, email, loge_id, college) values
  ('ref-0129-lea', :'lea', 'LEA', 'Léa', 'lea0129@example.org', :'lombez'::uuid, 'Secrétaire'),
  ('ref-0129-max', :'max', 'MAX', 'Max', 'max0129@example.org', :'samatan'::uuid, null)
on conflict (bubble_id) do nothing;

insert into public.candidat (id, bubble_id, loge_id, numero, nom, prenom) values
  (:'c_bob', null,            :'lombez',  1291, 'BOB', 'Bob'),
  (:'c_cid', 'cand-0129-cid', :'lombez',  1292, 'CID', 'Cid'),
  (:'c_dan', null,            :'samatan', 1293, 'DAN', 'Dan')
on conflict do nothing;

delete from public.parrainage_supprime where bubble_id like 'par-0129-%';
delete from public.parrainage where parrain_email like '%0129@example.org';
insert into public.parrainage
  (loge_id, parrain_email, parrain_nom, jeton_parrain_empreinte,
   presente_le, candidat_id, bubble_id)
values
  (:'lombez',  'paul0129@example.org', 'PAUL', 'empreinte-0129-a', now(), :'c_bob', null),
  (:'lombez',  'paul0129@example.org', 'PAUL', 'empreinte-0129-b', now(), :'c_cid', 'par-0129-paul'),
  (:'samatan', 'zoe0129@example.org',  'ZOE',  'empreinte-0129-c', now(), :'c_dan', null);

select array_agg(id) as paul from public.parrainage
 where parrain_email = 'paul0129@example.org' \gset
select array_agg(id) as zoe from public.parrainage
 where parrain_email = 'zoe0129@example.org' \gset

\o
\echo '— Max, référent sans titre'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'max' || '"}', true);
  select public.verifier(not public.puis_je_supprimer_des_parrains(),
    'pas de corbeille pour lui');
  do $$
  begin
    perform public.supprimer_un_parrain(
      (select array_agg(id) from public.parrainage where parrain_email = 'zoe0129@example.org'));
    raise exception 'la suppression aurait dû être refusée';
  exception when insufficient_privilege then null;
  end $$;
commit;
select public.verifier(
  (select count(*) = 1 from public.parrainage where parrain_email = 'zoe0129@example.org'),
  'Zoé est toujours là');

\echo '— Léa, Secrétaire de Lombez'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'lea' || '"}', true);
  select public.verifier(public.puis_je_supprimer_des_parrains(), 'elle a la corbeille');
  select public.verifier(
    (select issue = 'introuvable' and lignes = 0 from public.supprimer_un_parrain(:'zoe'::uuid[])),
    'Zoé, de Samatan, est hors de sa vue : introuvable');
  select public.verifier(
    (select issue = 'supprime' and lignes = 2 from public.supprimer_un_parrain(:'paul'::uuid[])),
    'Paul et ses deux lignes partent');
  select public.verifier(
    (select issue = 'introuvable' from public.supprimer_un_parrain(:'paul'::uuid[])),
    'une seconde fois : introuvable');
  select public.verifier(
    (select issue = 'introuvable' from public.supprimer_un_parrain(null)),
    'rien demandé, rien supprimé');
commit;

select public.verifier(
  (select count(*) = 1 from public.parrainage where parrain_email = 'zoe0129@example.org'),
  'Zoé est toujours là');
select public.verifier(
  (select count(*) = 3 from public.candidat where id in (:'c_bob', :'c_cid', :'c_dan')),
  'les fiches des candidats restent');
select public.verifier(
  exists (select 1 from public.parrainage_supprime
           where bubble_id = 'par-0129-paul' and candidat_id = :'c_cid'::uuid)
  and not exists (select 1 from public.parrainage_supprime where candidat_id = :'c_bob'::uuid),
  'seul le couple venu de Bubble est noté');

\echo '— La reprise ne le recrée pas'
insert into public.parrainage
  (loge_id, parrain_email, jeton_parrain_empreinte, candidat_id, bubble_id)
values
  (:'lombez', 'paul0129@example.org', 'empreinte-0129-d', :'c_cid', 'par-0129-paul')
on conflict (bubble_id, candidat_id) where bubble_id is not null do update
  set parrain_email = excluded.parrain_email;
select public.verifier(
  not exists (select 1 from public.parrainage where bubble_id = 'par-0129-paul'),
  'la ligne supprimée n''est pas réécrite');
insert into public.parrainage
  (loge_id, parrain_email, jeton_parrain_empreinte, candidat_id, bubble_id)
values
  (:'lombez', 'paul0129@example.org', 'empreinte-0129-e', :'c_bob', 'par-0129-autre');
select public.verifier(
  exists (select 1 from public.parrainage where bubble_id = 'par-0129-autre'),
  'un autre couple de Bubble s''écrit normalement');
delete from public.parrainage where bubble_id = 'par-0129-autre';

\echo '— Ada, administratrice'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'ada' || '"}', true);
  select public.verifier(
    (select issue = 'supprime' and lignes = 1 from public.supprimer_un_parrain(:'zoe'::uuid[])),
    'elle supprime Zoé, dans une autre loge');
commit;

\echo '— Fermé'
select public.verifier(
  not has_table_privilege('authenticated', 'public.parrainage_supprime', 'select')
  and not has_table_privilege('authenticated', 'public.parrainage_supprime', 'insert'),
  'la liste des couples supprimés ne se lit ni ne s''écrit directement');
select public.verifier(
  not has_function_privilege('anon', 'public.supprimer_un_parrain(uuid[])', 'execute'),
  'un visiteur ne supprime rien');
