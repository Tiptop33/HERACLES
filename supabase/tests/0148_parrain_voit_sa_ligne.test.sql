-- Tests de la migration 0148_parrain_voit_sa_ligne.sql.
--
-- Ce qu'on éprouve :
--   * un parrain voit sa propre ligne, avec ses candidats, et rien d'autre :
--     ni les autres parrains, ni les invitations en attente ;
--   * un parrain de deux départements voit ses deux lignes ;
--   * le pilote voit toujours tout son département, qui dirige tout ;
--   * un coach, un candidat ne voient rien ; un parrain retiré non plus.

\set ON_ERROR_STOP on
\o /dev/null

\set admin    'cccccccc-0148-0000-0000-00000000000a'
\set pilote   'cccccccc-0148-0000-0000-00000000000b'
\set parrain  'cccccccc-0148-0000-0000-00000000000c'
\set autre    'cccccccc-0148-0000-0000-00000000000d'
\set coach    'cccccccc-0148-0000-0000-00000000000e'
\set cand     'cccccccc-0148-0000-0000-00000000000f'
\set ancien   'cccccccc-0148-0000-0000-000000000010'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',   'admin-0148@example.org',   '{"role":"referent"}'),
  (:'pilote',  'pilote-0148@example.org',  '{"role":"referent"}'),
  (:'parrain', 'parrain-0148@example.org', '{"role":"referent"}'),
  (:'autre',   'autre-0148@example.org',   '{"role":"referent"}'),
  (:'coach',   'coach-0148@example.org',   '{"role":"referent"}'),
  (:'cand',    'cand-0148@example.org',    '{"role":"referent"}'),
  (:'ancien',  'ancien-0148@example.org',  '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

select public.accompagnants_inviter(:'admin', 'pilote-0148@example.org', 'P', 'Pilote', 'pilote', '33', 'e-0148-1');
select public.accompagnants_inviter(:'pilote', 'parrain-0148@example.org', 'Pa', 'Rrain', 'parrain', '33', 'e-0148-2');
-- Le même frère est aussi parrain dans les Landes.
select public.accompagnants_inviter(:'admin', 'parrain-0148@example.org', 'Pa', 'Rrain', 'parrain', '40', 'e-0148-3');
select public.accompagnants_inviter(:'pilote', 'autre-0148@example.org', 'Au', 'Tre', 'parrain', '33', 'e-0148-4');
select public.accompagnants_inviter(:'pilote', 'coach-0148@example.org', 'Co', 'Ach', 'coach', '33', 'e-0148-5');
select public.accompagnants_inviter(:'pilote', 'cand-0148@example.org', 'Ca', 'Nd', 'candidat', '33', 'e-0148-6');
select public.accompagnants_inviter(:'pilote', 'ancien-0148@example.org', 'An', 'Cien', 'parrain', '33', 'e-0148-7');
select public.accompagnants_inviter(:'pilote', 'attente-0148@example.org', null, null, 'parrain', '33', 'e-0148-8');
select public.accompagnants_retirer(:'pilote',
  (select id from accompagnants.membre where profil_id = :'ancien' and role = 'parrain'));

insert into accompagnants.accompagnement (candidat_id, departement, etat, soumis_le, valide_le)
values (:'cand', '33', 'team', now() - interval '5 days', now() - interval '2 days');
insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id)
select a.id, 'parrain', :'parrain' from accompagnants.accompagnement a where a.candidat_id = :'cand';

\echo '— le parrain voit ses lignes, et elles seules'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0148-0000-0000-00000000000c"}';
  select public.verifier(
    (select count(*) from public.accompagnants_parrains()) = 2
      and not exists (select 1 from public.accompagnants_parrains() p where p.email <> 'parrain-0148@example.org'),
    'ses deux départements, aucun autre parrain, aucune invitation');
  select public.verifier(
    (select jsonb_array_length(p.candidats) from public.accompagnants_parrains() p where p.departement = '33') = 1,
    'avec son candidat');
commit;

\echo '— le pilote et qui dirige, comme avant'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0148-0000-0000-00000000000b"}';
  select public.verifier(
    (select count(*) from public.accompagnants_parrains() p where p.email like '%-0148@example.org') = 3,
    'le pilote : deux parrains de Gironde et l''invitation en attente');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0148-0000-0000-00000000000a"}';
  select public.verifier(
    (select count(*) from public.accompagnants_parrains() p where p.email like '%-0148@example.org') = 4,
    'qui dirige : les trois lignes de parrain et l''invitation');
commit;

\echo '— les autres ne voient rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0148-0000-0000-00000000000e"}';
  select public.verifier(not exists (select 1 from public.accompagnants_parrains()), 'le coach ne voit rien');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0148-0000-0000-00000000000f"}';
  select public.verifier(not exists (select 1 from public.accompagnants_parrains()), 'le candidat ne voit rien');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0148-0000-0000-000000000010"}';
  select public.verifier(not exists (select 1 from public.accompagnants_parrains()), 'le parrain retiré ne voit rien');
commit;

\o
\echo '0148 : tout est vert.'
