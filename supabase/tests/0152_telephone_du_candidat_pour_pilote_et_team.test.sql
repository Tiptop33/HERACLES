-- Tests de la migration 0152_telephone_du_candidat_pour_pilote_et_team.sql.
--
-- Ce qu'on éprouve, en devenant chacun tour à tour :
--   * le pilote du département voit le téléphone du candidat, sur le suivi
--     et sur le dossier d'engagement — y compris avant la validation ;
--   * le parrain et le coach de la Team le voient sur le suivi ;
--   * un numéro non renseigné arrive `null`, clé présente : « pas de numéro »
--     ne se confond pas avec « pas pour vous » ;
--   * ne le voient pas : l'expert seulement sollicité, le parrain d'une autre
--     Team, le pilote d'un autre département, un autre candidat, le candidat
--     lui-même (ces lectures ne lui renvoient pas son numéro) ;
--   * qui dirige la commission : il le voit depuis la migration 0153, et
--     c'est le test 0153 qui l'éprouve — tous les tests passent sur une base
--     qui a reçu toutes les migrations ;
--   * le parrain remplacé ne le voit plus ; le candidat exclu n'est plus
--     montré avec son numéro ;
--   * anon n'appelle rien, et la fonction de droit ne s'appelle pas du dehors.

\set ON_ERROR_STOP on
\o /dev/null

\set admin    'cccccccc-0152-0000-0000-00000000000a'
\set pilote   'cccccccc-0152-0000-0000-00000000000b'
\set landais  'cccccccc-0152-0000-0000-00000000000c'
\set parrain  'cccccccc-0152-0000-0000-00000000000d'
\set coach    'cccccccc-0152-0000-0000-00000000000e'
\set parrain2 'cccccccc-0152-0000-0000-00000000000f'
\set expert   'cccccccc-0152-0000-0000-000000000010'
\set cand1    'cccccccc-0152-0000-0000-000000000011'
\set cand2    'cccccccc-0152-0000-0000-000000000012'
\set cand3    'cccccccc-0152-0000-0000-000000000013'
\set cand4    'cccccccc-0152-0000-0000-000000000014'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',    'admin-0152@example.org',    '{"role":"referent"}'),
  (:'pilote',   'pilote-0152@example.org',   '{"role":"referent"}'),
  (:'landais',  'landais-0152@example.org',  '{"role":"referent"}'),
  (:'parrain',  'parrain-0152@example.org',  '{"role":"referent"}'),
  (:'coach',    'coach-0152@example.org',    '{"role":"referent"}'),
  (:'parrain2', 'parrain2-0152@example.org', '{"role":"referent"}'),
  (:'expert',   'expert-0152@example.org',   '{"role":"referent"}'),
  (:'cand1',    'cand1-0152@example.org',    '{"role":"referent"}'),
  (:'cand2',    'cand2-0152@example.org',    '{"role":"referent"}'),
  (:'cand3',    'cand3-0152@example.org',    '{"role":"referent"}'),
  (:'cand4',    'cand4-0152@example.org',    '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
update public.profil set prenom = 'Anne', nom = 'Alpha' where id = :'cand1';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

select public.accompagnants_inviter(:'admin', 'pilote-0152@example.org', 'P', 'Pilote', 'pilote', '33', 'e-0152-1');
select public.accompagnants_inviter(:'admin', 'landais-0152@example.org', 'L', 'Landais', 'pilote', '40', 'e-0152-2');
select public.accompagnants_inviter(:'pilote', 'parrain-0152@example.org', 'Pa', 'Rrain', 'parrain', '33', 'e-0152-3');
select public.accompagnants_inviter(:'pilote', 'coach-0152@example.org', 'Co', 'Ach', 'coach', '33', 'e-0152-4');
select public.accompagnants_inviter(:'pilote', 'parrain2-0152@example.org', 'Pb', 'Rrain', 'parrain', '33', 'e-0152-5');
select public.accompagnants_inviter(:'pilote', 'expert-0152@example.org', 'Ex', 'Pert', 'expert', '33', 'e-0152-6');
select public.accompagnants_inviter(:'pilote', 'cand1-0152@example.org', 'Anne', 'Alpha', 'candidat', '33', 'e-0152-7');
select public.accompagnants_inviter(:'pilote', 'cand2-0152@example.org', 'Bob', 'Bravo', 'candidat', '33', 'e-0152-8');
select public.accompagnants_inviter(:'pilote', 'cand3-0152@example.org', 'Cléo', 'Charlie', 'candidat', '33', 'e-0152-9');
select public.accompagnants_inviter(:'pilote', 'cand4-0152@example.org', 'Dan', 'Delta', 'candidat', '33', 'e-0152-10');

-- Des numéros fabriqués. Celui d'Anne porte des espaces autour : ils tombent.
update public.profil set telephone = '  06 11 22 33 44  ' where id = :'cand1';
update public.profil set telephone = '   ' where id = :'cand2';
update public.profil set telephone = '06 55 66 77 88' where id = :'cand3';
update public.profil set telephone = '06 99 00 11 22' where id = :'cand4';

-- Trois candidats en suivi, un dont le dossier attend la validation.
insert into accompagnants.accompagnement (candidat_id, departement, etat, soumis_le, valide_le)
select c, '33', 'team', now() - interval '10 days', now() - interval '5 days'
  from unnest(array[:'cand1', :'cand2', :'cand4']::uuid[]) c;
insert into accompagnants.accompagnement (candidat_id, departement, etat, soumis_le)
values (:'cand3', '33', 'a_valider', now() - interval '1 day');
insert into accompagnants.dossier_engagement (accompagnement_id)
select a.id from accompagnants.accompagnement a
 where a.candidat_id in (:'cand1', :'cand2', :'cand3', :'cand4')
on conflict do nothing;

select a.id as acc1 from accompagnants.accompagnement a where a.candidat_id = :'cand1' \gset
select a.id as acc2 from accompagnants.accompagnement a where a.candidat_id = :'cand2' \gset
select a.id as acc3 from accompagnants.accompagnement a where a.candidat_id = :'cand3' \gset
select a.id as acc4 from accompagnants.accompagnement a where a.candidat_id = :'cand4' \gset

insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id) values
  (:'acc1', 'parrain', :'parrain'),
  (:'acc1', 'coach',   :'coach'),
  (:'acc2', 'parrain', :'parrain2'),
  (:'acc4', 'parrain', :'parrain');
insert into accompagnants.intervention_expert (accompagnement_id, expert_id, objectif, etat)
values (:'acc1', :'expert', 'Bilan', 'proposee');
-- Dan est exclu : la décision est enregistrée.
insert into accompagnants.exclusion (accompagnement_id, motif, decision, reunion_le)
values (:'acc4', 'Absent à trois points de suite', 'exclu', current_date);

\echo '— le pilote du département : sur le suivi et sur le dossier'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000b"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44',
    'le pilote voit le téléphone sur le suivi, sans les espaces autour');
  select public.verifier(
    (public.accompagnants_dossier_du_candidat(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44',
    'le pilote voit le téléphone sur le dossier d''engagement');
  select public.verifier(
    (public.accompagnants_dossier_du_candidat(:'acc3') -> 'candidat' ->> 'telephone') = '06 55 66 77 88'
      and (public.accompagnants_dossier_du_candidat(:'acc3') ->> 'etat') = 'a_valider',
    'le pilote le voit dès avant la validation du dossier');
  select public.verifier(
    (public.accompagnants_suivi(:'acc2') -> 'candidat') ? 'telephone'
      and (public.accompagnants_suivi(:'acc2') -> 'candidat' -> 'telephone') = 'null'::jsonb
      and (public.accompagnants_dossier_du_candidat(:'acc2') -> 'candidat') ? 'telephone'
      and (public.accompagnants_dossier_du_candidat(:'acc2') -> 'candidat' -> 'telephone') = 'null'::jsonb,
    'un numéro non renseigné arrive null, clé présente');
  select public.verifier(
    (public.accompagnants_dossier_du_candidat(:'acc1') -> 'candidat' ->> 'email') = 'cand1-0152@example.org'
      and public.accompagnants_dossier_du_candidat(:'acc1') ? 'champs',
    'le reste du dossier arrive comme avant');
  select public.verifier(
    public.accompagnants_dossier_du_candidat(:'acc4') is not null
      and not ((public.accompagnants_dossier_du_candidat(:'acc4') -> 'candidat') ? 'telephone')
      and public.accompagnants_suivi(:'acc4') is null,
    'le candidat exclu n''est plus montré avec son numéro');
commit;

\echo '— la Team : le parrain et le coach'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000d"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44',
    'le parrain voit le téléphone de son candidat');
  select public.verifier(public.accompagnants_suivi(:'acc2') is null,
    'le parrain ne lit pas le suivi d''un autre candidat');
  select public.verifier(public.accompagnants_dossier_du_candidat(:'acc1') is null,
    'la Team ne lit toujours pas le dossier d''engagement');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000e"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44',
    'le coach voit le téléphone de son candidat');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000f"}';
  select public.verifier(public.accompagnants_suivi(:'acc1') is null,
    'le parrain d''une autre Team ne voit rien du candidat');
  select public.verifier(
    (public.accompagnants_suivi(:'acc2') -> 'candidat') ? 'telephone',
    'et voit, pour le sien, qu''aucun numéro n''est renseigné');
commit;

\echo '— qui dirige la commission (son téléphone : test 0153)'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000a"}';
  -- Qui dirige la commission : le téléphone lui est rendu depuis 0153 (voir
  -- son test). Ici, seulement que ses deux lectures s'ouvrent comme avant.
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'droits' ->> 'lire')::boolean
      and (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'prenom') = 'Anne',
    'qui dirige la commission lit le suivi');
  select public.verifier(
    public.accompagnants_dossier_du_candidat(:'acc3') ? 'champs',
    'qui dirige la commission lit le dossier');
commit;

\echo '— ceux qui ne le voient pas'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-000000000010"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'droits' ->> 'expert')::boolean
      and not (public.accompagnants_suivi(:'acc1') -> 'droits' ->> 'lire')::boolean
      and not ((public.accompagnants_suivi(:'acc1') -> 'candidat') ? 'telephone'),
    'l''expert seulement sollicité ne voit pas le téléphone');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000c"}';
  select public.verifier(
    public.accompagnants_suivi(:'acc1') is null and public.accompagnants_dossier_du_candidat(:'acc1') is null,
    'le pilote d''un autre département ne voit rien');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-000000000012"}';
  select public.verifier(
    public.accompagnants_suivi(:'acc1') is null and public.accompagnants_dossier_du_candidat(:'acc1') is null,
    'un autre candidat ne voit rien');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-000000000011"}';
  select public.verifier(
    (public.accompagnants_mon_suivi() -> 'droits' ->> 'candidat')::boolean
      and not ((public.accompagnants_mon_suivi() -> 'candidat') ? 'telephone')
      and not ((public.accompagnants_mon_dossier() -> 'candidat') ? 'telephone'),
    'ni le suivi ni le dossier ne renvoient au candidat son propre numéro');
commit;

\echo '— le droit suit la Team'
-- Une Team ne compte qu'une fois le dossier validé : ici, une ligne posée à
-- la main sur un dossier qui attend encore.
insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id)
values (:'acc3', 'coach', :'coach');
select public.verifier(
  not accompagnants.voit_le_telephone_du_candidat(:'coach', :'acc3')
    and accompagnants.voit_le_telephone_du_candidat(:'coach', :'acc1')
    and accompagnants.voit_le_telephone_du_candidat(:'pilote', :'acc3')
    and not accompagnants.voit_le_telephone_du_candidat(:'landais', :'acc1')
    and not accompagnants.voit_le_telephone_du_candidat(:'expert', :'acc1')
    and not accompagnants.voit_le_telephone_du_candidat(:'parrain', :'acc4')
    and not accompagnants.voit_le_telephone_du_candidat(null, :'acc1'),
  'pilote du département ou Team d''un dossier validé ; ni autre pilote, ni expert, ni après l''exclusion');
delete from accompagnants.team_membre where accompagnement_id = :'acc3';

-- Le parrain d'Anne est remplacé.
update accompagnants.team_membre set profil_id = :'parrain2'
 where accompagnement_id = :'acc1' and role_team = 'parrain';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000d"}';
  select public.verifier(public.accompagnants_suivi(:'acc1') is null,
    'le parrain remplacé ne voit plus rien du candidat');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000f"}';
  select public.verifier(
    (public.accompagnants_suivi(:'acc1') -> 'candidat' ->> 'telephone') = '06 11 22 33 44',
    'son remplaçant le voit');
commit;

\echo '— rien du dehors'
select public.verifier(
  not has_function_privilege('anon', 'public.accompagnants_suivi(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.accompagnants_dossier_du_candidat(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.accompagnants_suivi(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.accompagnants_dossier_du_candidat(uuid)', 'execute'),
  'anon n''appelle ni le suivi ni le dossier');
select public.verifier(
  not has_function_privilege('authenticated', 'accompagnants.voit_le_telephone_du_candidat(uuid, uuid)', 'execute')
    and not has_function_privilege('authenticated', 'accompagnants.telephone_du_candidat(uuid)', 'execute')
    and not has_function_privilege('anon', 'accompagnants.telephone_du_candidat(uuid)', 'execute'),
  'les fonctions internes ne s''appellent pas du navigateur');

\o
\echo '0152 : tout est vert.'
