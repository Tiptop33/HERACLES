-- Tests de la migration 0145_parrain_retire_seulement_sans_candidat.sql.
--
-- Ce qu'on éprouve :
--   * un parrain désigné dans une Team en suivi ne peut pas être retiré, et
--     rien ne bouge (ni membre, ni Team, ni liste des retirés) ;
--   * un candidat exclu ne le retient pas ;
--   * une fois remplacé dans la Team, il se retire comme avant ;
--   * un parrain sans candidat se retire tout de suite ;
--   * un coach désigné dans une Team est retenu lui aussi (0149) ;
--   * l'annulation d'une invitation de parrain marche toujours.

\set ON_ERROR_STOP on
\o /dev/null

\set admin    'cccccccc-0145-0000-0000-00000000000a'
\set pilote   'cccccccc-0145-0000-0000-00000000000b'
\set parrain  'cccccccc-0145-0000-0000-00000000000c'
\set parrain2 'cccccccc-0145-0000-0000-00000000000d'
\set libre    'cccccccc-0145-0000-0000-00000000000e'
\set coach    'cccccccc-0145-0000-0000-00000000000f'
\set cand1    'cccccccc-0145-0000-0000-000000000010'
\set cand2    'cccccccc-0145-0000-0000-000000000011'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',    'admin-0145@example.org',    '{"role":"referent"}'),
  (:'pilote',   'pilote-0145@example.org',   '{"role":"referent"}'),
  (:'parrain',  'parrain-0145@example.org',  '{"role":"referent"}'),
  (:'parrain2', 'parrain2-0145@example.org', '{"role":"referent"}'),
  (:'libre',    'libre-0145@example.org',    '{"role":"referent"}'),
  (:'coach',    'coach-0145@example.org',    '{"role":"referent"}'),
  (:'cand1',    'cand1-0145@example.org',    '{"role":"referent"}'),
  (:'cand2',    'cand2-0145@example.org',    '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

select public.accompagnants_inviter(:'admin', 'pilote-0145@example.org', 'P', 'Pilote', 'pilote', '33', 'e-0145-1');
select public.accompagnants_inviter(:'pilote', 'parrain-0145@example.org', 'Pa', 'Rrain', 'parrain', '33', 'e-0145-2');
select public.accompagnants_inviter(:'pilote', 'parrain2-0145@example.org', 'Pb', 'Rrain', 'parrain', '33', 'e-0145-3');
select public.accompagnants_inviter(:'pilote', 'libre-0145@example.org', 'Li', 'Bre', 'parrain', '33', 'e-0145-4');
select public.accompagnants_inviter(:'pilote', 'coach-0145@example.org', 'Co', 'Ach', 'coach', '33', 'e-0145-5');
select public.accompagnants_inviter(:'pilote', 'cand1-0145@example.org', 'A', 'Un', 'candidat', '33', 'e-0145-6');
select public.accompagnants_inviter(:'pilote', 'cand2-0145@example.org', 'B', 'Deux', 'candidat', '33', 'e-0145-7');
select public.accompagnants_inviter(:'pilote', 'attente-0145@example.org', 'At', 'Tente', 'parrain', '33', 'e-0145-8');

-- cand1 en suivi, parrain + coach ; cand2 en suivi puis exclu, parrain2.
insert into accompagnants.accompagnement (candidat_id, departement, etat, soumis_le, valide_le)
select c, '33', 'team', now() - interval '20 days', now() - interval '10 days'
  from unnest(array[:'cand1', :'cand2']::uuid[]) c
on conflict do nothing;
insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id)
select a.id, 'parrain', :'parrain' from accompagnants.accompagnement a where a.candidat_id = :'cand1';
insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id)
select a.id, 'coach', :'coach' from accompagnants.accompagnement a where a.candidat_id = :'cand1';
insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id)
select a.id, 'parrain', :'parrain2' from accompagnants.accompagnement a where a.candidat_id = :'cand2';
insert into accompagnants.exclusion (accompagnement_id, motif, propose_par, decision, reunion_le)
select a.id, 'Absent', :'pilote', 'exclu', current_date from accompagnants.accompagnement a where a.candidat_id = :'cand2';

\echo '— un parrain qui suit un candidat reste'
do $$
begin
  perform public.accompagnants_retirer('cccccccc-0145-0000-0000-00000000000b',
    (select id from accompagnants.membre where profil_id = 'cccccccc-0145-0000-0000-00000000000c' and role = 'parrain'));
  raise exception 'ÉCHEC — un parrain qui suit un candidat a été retiré';
exception when object_not_in_prerequisite_state then null;
end
$$;
select public.verifier(
  exists (select 1 from accompagnants.membre where profil_id = :'parrain' and role = 'parrain'),
  'il est toujours parrain dans la commission');
select public.verifier(
  exists (select 1 from accompagnants.team_membre where profil_id = :'parrain' and role_team = 'parrain'),
  'il est toujours dans la Team');
select public.verifier(
  not exists (select 1 from accompagnants.membre_retire where profil_id = :'parrain'),
  'il n''est pas dans la liste des retirés');

\echo '— le candidat exclu ne retient pas son parrain'
select public.verifier(
  public.accompagnants_retirer(:'pilote',
    (select id from accompagnants.membre where profil_id = :'parrain2' and role = 'parrain')) = 'membre',
  'le parrain d''un candidat exclu se retire');

\echo '— sans candidat, le retrait se fait'
select public.verifier(
  public.accompagnants_retirer(:'pilote',
    (select id from accompagnants.membre where profil_id = :'libre' and role = 'parrain')) = 'membre',
  'un parrain sans candidat se retire');

\echo '— le coach est retenu lui aussi (depuis 0149)'
do $$
begin
  perform public.accompagnants_retirer('cccccccc-0145-0000-0000-00000000000b',
    (select id from accompagnants.membre where profil_id = 'cccccccc-0145-0000-0000-00000000000f' and role = 'coach'));
  raise exception 'ÉCHEC — un coach dans une Team en suivi a été retiré';
exception when object_not_in_prerequisite_state then null;
end
$$;

\echo '— remplacé dans la Team, le parrain se retire'
delete from accompagnants.team_membre where profil_id = :'parrain' and role_team = 'parrain';
select public.verifier(
  public.accompagnants_retirer(:'pilote',
    (select id from accompagnants.membre where profil_id = :'parrain' and role = 'parrain')) = 'membre',
  'une fois remplacé, il se retire');
select public.verifier(
  exists (select 1 from accompagnants.membre_retire where profil_id = :'parrain' and role = 'parrain'),
  'il passe dans la liste des retirés');

\echo '— l invitation de parrain s annule toujours'
select public.verifier(
  public.accompagnants_retirer(:'pilote',
    (select id from accompagnants.invitation where jeton_empreinte = 'e-0145-8')) = 'invitation',
  'l''invitation en attente est annulée');

\o
\echo '0145 : tout est vert.'
