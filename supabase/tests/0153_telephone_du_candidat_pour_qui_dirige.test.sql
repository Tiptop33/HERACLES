-- Tests de la migration 0153_telephone_du_candidat_pour_qui_dirige.sql.
--
-- Ce qu'on éprouve, en devenant chacun tour à tour :
--   * qui dirige la commission voit le téléphone du candidat, sur le suivi et
--     sur le dossier d'engagement, quel que soit le département : le
--     responsable, et l'administrateur d'HERACLES qui a coché Accompagnants ;
--   * un numéro non renseigné lui arrive `null`, clé présente ;
--   * l'administrateur d'HERACLES qui n'a pas coché Accompagnants ne voit
--     rien ; le responsable retiré de la commission non plus ;
--   * le pilote du département et la Team le voient toujours (0152) ;
--   * ne le voient toujours pas : l'expert seulement sollicité, le pilote d'un
--     autre département, un autre candidat, le candidat lui-même par ces
--     lectures ;
--   * le candidat exclu n'est montré avec son numéro à personne, pas même à
--     qui dirige ;
--   * la fonction de droit ne s'appelle pas du dehors.

\set ON_ERROR_STOP on
\o /dev/null

\set admin       'cccccccc-0153-0000-0000-00000000000a'
\set responsable 'cccccccc-0153-0000-0000-00000000000b'
\set sans_case   'cccccccc-0153-0000-0000-00000000000c'
\set pilote      'cccccccc-0153-0000-0000-00000000000d'
\set landais     'cccccccc-0153-0000-0000-00000000000e'
\set parrain     'cccccccc-0153-0000-0000-00000000000f'
\set expert      'cccccccc-0153-0000-0000-000000000010'
\set cand1       'cccccccc-0153-0000-0000-000000000011'
\set cand2       'cccccccc-0153-0000-0000-000000000012'
\set cand3       'cccccccc-0153-0000-0000-000000000013'
\set cand4       'cccccccc-0153-0000-0000-000000000014'
\set cand5       'cccccccc-0153-0000-0000-000000000015'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',       'admin-0153@example.org',       '{"role":"referent"}'),
  (:'responsable', 'responsable-0153@example.org', '{"role":"referent"}'),
  (:'sans_case',   'sans-case-0153@example.org',   '{"role":"referent"}'),
  (:'pilote',      'pilote-0153@example.org',      '{"role":"referent"}'),
  (:'landais',     'landais-0153@example.org',     '{"role":"referent"}'),
  (:'parrain',     'parrain-0153@example.org',     '{"role":"referent"}'),
  (:'expert',      'expert-0153@example.org',      '{"role":"referent"}'),
  (:'cand1',       'cand1-0153@example.org',       '{"role":"referent"}'),
  (:'cand2',       'cand2-0153@example.org',       '{"role":"referent"}'),
  (:'cand3',       'cand3-0153@example.org',       '{"role":"referent"}'),
  (:'cand4',       'cand4-0153@example.org',       '{"role":"referent"}'),
  (:'cand5',       'cand5-0153@example.org',       '{"role":"referent"}')
on conflict do nothing;
-- Deux administrateurs d'HERACLES : l'un a coché Accompagnants, l'autre non.
update public.profil set role = 'admin' where id in (:'admin', :'sans_case');
update public.profil set prenom = 'Anne', nom = 'Alpha' where id = :'cand1';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

select public.accompagnants_inviter(:'admin', 'responsable-0153@example.org', 'R', 'Esponsable', 'responsable', null, 'e-0153-0');
select public.accompagnants_inviter(:'admin', 'pilote-0153@example.org', 'P', 'Pilote', 'pilote', '33', 'e-0153-1');
select public.accompagnants_inviter(:'admin', 'landais-0153@example.org', 'L', 'Landais', 'pilote', '40', 'e-0153-2');
select public.accompagnants_inviter(:'pilote', 'parrain-0153@example.org', 'Pa', 'Rrain', 'parrain', '33', 'e-0153-3');
select public.accompagnants_inviter(:'pilote', 'expert-0153@example.org', 'Ex', 'Pert', 'expert', '33', 'e-0153-4');
select public.accompagnants_inviter(:'pilote', 'cand1-0153@example.org', 'Anne', 'Alpha', 'candidat', '33', 'e-0153-5');
select public.accompagnants_inviter(:'pilote', 'cand2-0153@example.org', 'Bob', 'Bravo', 'candidat', '33', 'e-0153-6');
select public.accompagnants_inviter(:'pilote', 'cand3-0153@example.org', 'Cléo', 'Charlie', 'candidat', '33', 'e-0153-7');
select public.accompagnants_inviter(:'pilote', 'cand4-0153@example.org', 'Dan', 'Delta', 'candidat', '33', 'e-0153-8');
-- Un candidat des Landes : qui dirige voit tous les départements.
select public.accompagnants_inviter(:'landais', 'cand5-0153@example.org', 'Eve', 'Echo', 'candidat', '40', 'e-0153-9');

-- Des numéros fabriqués.
update public.profil set telephone = '06 11 22 33 44' where id = :'cand1';
update public.profil set telephone = null where id = :'cand2';
update public.profil set telephone = '06 55 66 77 88' where id = :'cand3';
update public.profil set telephone = '06 99 00 11 22' where id = :'cand4';
update public.profil set telephone = '06 40 40 40 40' where id = :'cand5';

insert into accompagnants.accompagnement (candidat_id, departement, etat, soumis_le, valide_le)
select c, '33', 'team', now() - interval '10 days', now() - interval '5 days'
  from unnest(array[:'cand1', :'cand2', :'cand4']::uuid[]) c;
insert into accompagnants.accompagnement (candidat_id, departement, etat, soumis_le)
values (:'cand3', '33', 'a_valider', now() - interval '1 day');
insert into accompagnants.accompagnement (candidat_id, departement, etat, soumis_le, valide_le)
values (:'cand5', '40', 'team', now() - interval '10 days', now() - interval '5 days');
insert into accompagnants.dossier_engagement (accompagnement_id)
select a.id from accompagnants.accompagnement a
 where a.candidat_id in (:'cand1', :'cand2', :'cand3', :'cand4', :'cand5')
on conflict do nothing;

select a.id as acc1 from accompagnants.accompagnement a where a.candidat_id = :'cand1' \gset
select a.id as acc2 from accompagnants.accompagnement a where a.candidat_id = :'cand2' \gset
select a.id as acc3 from accompagnants.accompagnement a where a.candidat_id = :'cand3' \gset
select a.id as acc4 from accompagnants.accompagnement a where a.candidat_id = :'cand4' \gset
select a.id as acc5 from accompagnants.accompagnement a where a.candidat_id = :'cand5' \gset

insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id)
values (:'acc1', 'parrain', :'parrain');
insert into accompagnants.intervention_expert (accompagnement_id, expert_id, objectif, etat)
values (:'acc1', :'expert', 'Bilan', 'proposee');
-- Dan est exclu : la décision est enregistrée.
insert into accompagnants.exclusion (accompagnement_id, motif, decision, reunion_le)
values (:'acc4', 'Absent à trois points de suite', 'exclu', current_date);

\echo '— l''administrateur qui a coché Accompagnants'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-00000000000a"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44'
      and (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'prenom') = 'Anne',
    'qui dirige voit le téléphone sur le suivi');
  select public.verifier(
    (public.accompagnants_dossier_du_candidat(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44'
      and public.accompagnants_dossier_du_candidat(:'acc1') ? 'champs',
    'qui dirige voit le téléphone sur le dossier d''engagement');
  select public.verifier(
    (public.accompagnants_dossier_du_candidat(:'acc3') -> 'candidat' ->> 'telephone') = '06 55 66 77 88'
      and (public.accompagnants_dossier_du_candidat(:'acc3') ->> 'etat') = 'a_valider',
    'qui dirige le voit dès avant la validation du dossier');
  select public.verifier(
    (public.accompagnants_suivi(:'acc5') -> 'candidat' ->> 'telephone') = '06 40 40 40 40'
      and (public.accompagnants_dossier_du_candidat(:'acc5') -> 'candidat' ->> 'telephone') = '06 40 40 40 40',
    'qui dirige le voit dans tous les départements');
  select public.verifier(
    (public.accompagnants_suivi(:'acc2') -> 'candidat') ? 'telephone'
      and (public.accompagnants_suivi(:'acc2') -> 'candidat' -> 'telephone') = 'null'::jsonb,
    'un numéro non renseigné lui arrive null, clé présente');
  select public.verifier(
    public.accompagnants_dossier_du_candidat(:'acc4') is not null
      and not ((public.accompagnants_dossier_du_candidat(:'acc4') -> 'candidat') ? 'telephone')
      and public.accompagnants_suivi(:'acc4') is null,
    'le candidat exclu n''est plus montré avec son numéro, même à qui dirige');
commit;

\echo '— le responsable de la commission'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-00000000000b"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44'
      and (public.accompagnants_dossier_du_candidat(:'acc3') -> 'candidat' ->> 'telephone') = '06 55 66 77 88'
      and (public.accompagnants_suivi(:'acc5') -> 'candidat' ->> 'telephone') = '06 40 40 40 40',
    'le responsable voit le téléphone, sur le suivi et sur le dossier');
commit;

\echo '— ceux qui le voyaient déjà (0152)'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-00000000000d"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44'
      and (public.accompagnants_dossier_du_candidat(:'acc3') -> 'candidat' ->> 'telephone') = '06 55 66 77 88',
    'le pilote du département le voit toujours');
  select public.verifier(
    public.accompagnants_suivi(:'acc5') is null and public.accompagnants_dossier_du_candidat(:'acc5') is null,
    'et toujours rien d''un autre département');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-00000000000f"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44',
    'le parrain de la Team le voit toujours');
commit;

\echo '— ceux qui ne le voient toujours pas'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-00000000000c"}';
  select public.verifier(
    public.accompagnants_suivi(:'acc1') is null and public.accompagnants_dossier_du_candidat(:'acc1') is null,
    'l''administrateur qui n''a pas coché Accompagnants ne voit rien');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-000000000010"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'droits' ->> 'expert')::boolean
      and not ((public.accompagnants_suivi(:'acc1') -> 'candidat') ? 'telephone'),
    'l''expert seulement sollicité ne voit pas le téléphone');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-00000000000e"}';
  select public.verifier(
    public.accompagnants_suivi(:'acc1') is null and public.accompagnants_dossier_du_candidat(:'acc1') is null,
    'le pilote d''un autre département ne voit rien');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-000000000012"}';
  select public.verifier(
    public.accompagnants_suivi(:'acc1') is null and public.accompagnants_dossier_du_candidat(:'acc1') is null,
    'un autre candidat ne voit rien');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-000000000011"}';
  select public.verifier(
    (public.accompagnants_mon_suivi() -> 'droits' ->> 'candidat')::boolean
      and not ((public.accompagnants_mon_suivi() -> 'candidat') ? 'telephone')
      and not ((public.accompagnants_mon_dossier() -> 'candidat') ? 'telephone'),
    'ni le suivi ni le dossier ne renvoient au candidat son propre numéro');
commit;

\echo '— la règle, d''un seul tenant'
select public.verifier(
  accompagnants.voit_le_telephone_du_candidat(:'admin', :'acc1')
    and accompagnants.voit_le_telephone_du_candidat(:'responsable', :'acc3')
    and accompagnants.voit_le_telephone_du_candidat(:'responsable', :'acc5')
    and accompagnants.voit_le_telephone_du_candidat(:'pilote', :'acc1')
    and accompagnants.voit_le_telephone_du_candidat(:'parrain', :'acc1')
    and not accompagnants.voit_le_telephone_du_candidat(:'admin', :'acc4')
    and not accompagnants.voit_le_telephone_du_candidat(:'sans_case', :'acc1')
    and not accompagnants.voit_le_telephone_du_candidat(:'landais', :'acc1')
    and not accompagnants.voit_le_telephone_du_candidat(:'expert', :'acc1')
    and not accompagnants.voit_le_telephone_du_candidat(:'cand1', :'acc1')
    and not accompagnants.voit_le_telephone_du_candidat(null, :'acc1'),
  'qui dirige, le pilote du département, la Team — et personne d''autre');

-- Le responsable est retiré de la commission : le droit part avec le rôle.
select public.verifier(
  public.accompagnants_retirer(:'admin',
    (select id from accompagnants.membre where profil_id = :'responsable' and role = 'responsable')) = 'membre',
  'le responsable se retire');
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0153-0000-0000-00000000000b"}';
  select public.verifier(
    public.accompagnants_suivi(:'acc1') is null and public.accompagnants_dossier_du_candidat(:'acc1') is null,
    'le responsable retiré ne voit plus rien');
commit;

\echo '— rien du dehors'
select public.verifier(
  not has_function_privilege('authenticated', 'accompagnants.voit_le_telephone_du_candidat(uuid, uuid)', 'execute')
    and not has_function_privilege('anon', 'accompagnants.voit_le_telephone_du_candidat(uuid, uuid)', 'execute')
    and not has_function_privilege('anon', 'public.accompagnants_suivi(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.accompagnants_dossier_du_candidat(uuid)', 'execute'),
  'la fonction de droit ne s''appelle pas du navigateur, anon n''appelle rien');

\o
\echo '0153 : tout est vert.'
