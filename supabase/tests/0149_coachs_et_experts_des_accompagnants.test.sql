-- Tests de la migration 0149_coachs_et_experts_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * qui dirige voit coachs, experts et leurs invitations en attente ;
--   * le pilote, son département ; un coach ou un expert, sa seule ligne ;
--   * un parrain, un candidat ne voient rien ; un rôle inconnu ne rend rien ;
--   * le coach porte ses candidats en suivi ; l'expert, ceux de ses
--     interventions proposées ou acceptées (pas les faites).

\set ON_ERROR_STOP on
\o /dev/null

\set admin   'cccccccc-0149-0000-0000-00000000000a'
\set pilote  'cccccccc-0149-0000-0000-00000000000b'
\set landais 'cccccccc-0149-0000-0000-00000000000c'
\set coach   'cccccccc-0149-0000-0000-00000000000d'
\set coach40 'cccccccc-0149-0000-0000-00000000000e'
\set expert  'cccccccc-0149-0000-0000-00000000000f'
\set parrain 'cccccccc-0149-0000-0000-000000000010'
\set cand1   'cccccccc-0149-0000-0000-000000000011'
\set cand2   'cccccccc-0149-0000-0000-000000000012'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',   'admin-0149@example.org',   '{"role":"referent"}'),
  (:'pilote',  'pilote-0149@example.org',  '{"role":"referent"}'),
  (:'landais', 'landais-0149@example.org', '{"role":"referent"}'),
  (:'coach',   'coach-0149@example.org',   '{"role":"referent"}'),
  (:'coach40', 'coach40-0149@example.org', '{"role":"referent"}'),
  (:'expert',  'expert-0149@example.org',  '{"role":"referent"}'),
  (:'parrain', 'parrain-0149@example.org', '{"role":"referent"}'),
  (:'cand1',   'cand1-0149@example.org',   '{"role":"referent"}'),
  (:'cand2',   'cand2-0149@example.org',   '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
update public.profil set prenom = 'Anne', nom = 'Alpha' where id = :'cand1';
update public.profil set prenom = 'Bob', nom = 'Bravo' where id = :'cand2';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

select public.accompagnants_inviter(:'admin', 'pilote-0149@example.org', 'P', 'Pilote', 'pilote', '33', 'e-0149-1');
select public.accompagnants_inviter(:'admin', 'landais-0149@example.org', 'L', 'Landais', 'pilote', '40', 'e-0149-2');
select public.accompagnants_inviter(:'pilote', 'coach-0149@example.org', 'Co', 'Ach', 'coach', '33', 'e-0149-3');
select public.accompagnants_inviter(:'landais', 'coach40-0149@example.org', 'Cl', 'Andes', 'coach', '40', 'e-0149-4');
select public.accompagnants_inviter(:'pilote', 'expert-0149@example.org', 'Ex', 'Pert', 'expert', '33', 'e-0149-5');
select public.accompagnants_inviter(:'pilote', 'parrain-0149@example.org', 'Pa', 'Rrain', 'parrain', '33', 'e-0149-6');
select public.accompagnants_inviter(:'pilote', 'cand1-0149@example.org', 'Anne', 'Alpha', 'candidat', '33', 'e-0149-7');
select public.accompagnants_inviter(:'pilote', 'cand2-0149@example.org', 'Bob', 'Bravo', 'candidat', '33', 'e-0149-8');
select public.accompagnants_inviter(:'pilote', 'coach-attente-0149@example.org', null, null, 'coach', '33', 'e-0149-9');
select public.accompagnants_inviter(:'pilote', 'expert-attente-0149@example.org', null, null, 'expert', '33', 'e-0149-10');

insert into accompagnants.accompagnement (candidat_id, departement, etat, soumis_le, valide_le)
select c, '33', 'team', now() - interval '10 days', now() - interval '5 days'
  from unnest(array[:'cand1', :'cand2']::uuid[]) c;
insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id)
select a.id, 'coach', :'coach' from accompagnants.accompagnement a where a.candidat_id = :'cand1';
insert into accompagnants.rendez_vous (accompagnement_id, genre, prevu_le)
select a.id, 'coach', now() - interval '2 days' from accompagnants.accompagnement a where a.candidat_id = :'cand1';
insert into accompagnants.intervention_expert (accompagnement_id, expert_id, objectif, etat)
select a.id, :'expert', 'Bilan', 'acceptee' from accompagnants.accompagnement a where a.candidat_id = :'cand1';
insert into accompagnants.intervention_expert (accompagnement_id, expert_id, objectif, etat, conseils)
select a.id, :'expert', 'Fini', 'faite', 'Conseils' from accompagnants.accompagnement a where a.candidat_id = :'cand2';

\echo '— qui dirige voit tout'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0149-0000-0000-00000000000a"}';
  select public.verifier(
    (select count(*) from public.accompagnants_freres_du_role('coach') f where f.email like '%-0149@example.org') = 3,
    'deux coachs et une invitation de coach');
  select public.verifier(
    (select count(*) from public.accompagnants_freres_du_role('expert') f where f.email like '%-0149@example.org') = 2,
    'un expert et une invitation d''expert');
  select public.verifier(not exists (select 1 from public.accompagnants_freres_du_role('parrain')),
    'un autre rôle ne rend rien');
commit;

\echo '— le pilote, son département, avec les candidats'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0149-0000-0000-00000000000b"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_freres_du_role('coach') f where f.departement <> '33'),
    'le pilote de Gironde ne voit pas le coach des Landes');
  select public.verifier(
    (select (f.candidats -> 0 ->> 'nom') = 'Alpha' and f.candidats -> 0 ->> 'dernier_echange' is not null
       from public.accompagnants_freres_du_role('coach') f where f.email = 'coach-0149@example.org'),
    'le coach porte son candidat et son dernier rendez-vous');
  select public.verifier(
    (select jsonb_array_length(f.candidats) = 1 and f.candidats -> 0 ->> 'nom' = 'Alpha'
       from public.accompagnants_freres_du_role('expert') f where f.email = 'expert-0149@example.org'),
    'l''expert porte l''intervention acceptée, pas la faite');
commit;

\echo '— chacun sa ligne'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0149-0000-0000-00000000000d"}';
  select public.verifier(
    (select count(*) from public.accompagnants_freres_du_role('coach')) = 1
      and exists (select 1 from public.accompagnants_freres_du_role('coach') f where f.email = 'coach-0149@example.org'),
    'le coach ne voit que sa ligne');
  select public.verifier(not exists (select 1 from public.accompagnants_freres_du_role('expert')),
    'le coach ne voit pas les experts');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0149-0000-0000-00000000000f"}';
  select public.verifier(
    (select count(*) from public.accompagnants_freres_du_role('expert')) = 1,
    'l''expert ne voit que sa ligne');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0149-0000-0000-000000000010"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_freres_du_role('coach'))
      and not exists (select 1 from public.accompagnants_freres_du_role('expert')),
    'le parrain ne voit ni coachs ni experts');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0149-0000-0000-000000000011"}';
  select public.verifier(not exists (select 1 from public.accompagnants_freres_du_role('coach')),
    'le candidat ne voit rien');
commit;

\echo '— la corbeille retient le coach et l expert qui suivent un candidat'
do $$
begin
  perform public.accompagnants_retirer('cccccccc-0149-0000-0000-00000000000b',
    (select id from accompagnants.membre where profil_id = 'cccccccc-0149-0000-0000-00000000000d' and role = 'coach'));
  raise exception 'ÉCHEC — le coach d''une Team en suivi a été retiré';
exception when object_not_in_prerequisite_state then null;
end
$$;
do $$
begin
  perform public.accompagnants_retirer('cccccccc-0149-0000-0000-00000000000b',
    (select id from accompagnants.membre where profil_id = 'cccccccc-0149-0000-0000-00000000000f' and role = 'expert'));
  raise exception 'ÉCHEC — l''expert d''une intervention acceptée a été retiré';
exception when object_not_in_prerequisite_state then null;
end
$$;
-- Son intervention faite, l'expert part.
update accompagnants.intervention_expert set etat = 'faite', conseils = 'Vu' where expert_id = :'expert';
select public.verifier(
  public.accompagnants_retirer(:'pilote',
    (select id from accompagnants.membre where profil_id = :'expert' and role = 'expert')) = 'membre',
  'l''expert sans intervention en cours se retire');
-- Le coach des Landes, sans candidat, part tout de suite.
select public.verifier(
  public.accompagnants_retirer(:'landais',
    (select id from accompagnants.membre where profil_id = :'coach40' and role = 'coach')) = 'membre',
  'le coach sans candidat se retire');

\o
\echo '0149 : tout est vert.'
