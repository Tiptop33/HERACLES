-- Tests de la migration 0140_team_et_livret_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * pas de Team ni de livret avant la validation du dossier ;
--   * le pilote du département désigne parrain et coach, parmi les frères de
--     ce rôle et de ce département seulement ; un autre pilote, non ;
--   * la Team écrit le livret, le plan d'actions, les rendez-vous ; le
--     candidat lit tout et n'écrit que le résumé de ses attentes ;
--   * l'expert sollicité ne voit que son intervention, répond, et ne rouvre
--     pas une intervention close ; un expert non sollicité ne voit rien ;
--   * les tables sont fermées, anon n'appelle rien.

\set ON_ERROR_STOP on
\o /dev/null

\set admin   'cccccccc-0140-0000-0000-00000000000a'
\set pilote  'cccccccc-0140-0000-0000-00000000000b'
\set landais 'cccccccc-0140-0000-0000-00000000000c'
\set cand    'cccccccc-0140-0000-0000-00000000000d'
\set parrain 'cccccccc-0140-0000-0000-00000000000e'
\set coach   'cccccccc-0140-0000-0000-00000000000f'
\set coach40 'cccccccc-0140-0000-0000-000000000010'
\set expert  'cccccccc-0140-0000-0000-000000000011'
\set expert2 'cccccccc-0140-0000-0000-000000000012'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',   'admin-0140@example.org',   '{"role":"referent"}'),
  (:'pilote',  'pilote-0140@example.org',  '{"role":"referent"}'),
  (:'landais', 'landais-0140@example.org', '{"role":"referent"}'),
  (:'cand',    'cand-0140@example.org',    '{"role":"referent"}'),
  (:'parrain', 'parrain-0140@example.org', '{"role":"referent"}'),
  (:'coach',   'coach-0140@example.org',   '{"role":"referent"}'),
  (:'coach40', 'coach40-0140@example.org', '{"role":"referent"}'),
  (:'expert',  'expert-0140@example.org',  '{"role":"referent"}'),
  (:'expert2', 'expert2-0140@example.org', '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);
select public.accompagnants_inviter(:'admin', 'pilote-0140@example.org', 'P', 'Pilote', 'pilote', '33', 'e-0140-1');
select public.accompagnants_inviter(:'admin', 'landais-0140@example.org', 'L', 'Landais', 'pilote', '40', 'e-0140-2');
select public.accompagnants_inviter(:'pilote', 'cand-0140@example.org', 'C', 'Candidat', 'candidat', '33', 'e-0140-3');
select public.accompagnants_inviter(:'pilote', 'parrain-0140@example.org', 'Pa', 'Parrain', 'parrain', '33', 'e-0140-4');
select public.accompagnants_inviter(:'pilote', 'coach-0140@example.org', 'Co', 'Coach', 'coach', '33', 'e-0140-5');
select public.accompagnants_inviter(:'landais', 'coach40-0140@example.org', 'Cl', 'Landes', 'coach', '40', 'e-0140-6');
select public.accompagnants_inviter(:'pilote', 'expert-0140@example.org', 'Ex', 'Pert', 'expert', '33', 'e-0140-7');
select public.accompagnants_inviter(:'landais', 'expert2-0140@example.org', 'Ex2', 'Pert2', 'expert', '40', 'e-0140-8');

-- Le dossier du candidat, envoyé : le parcours complet est éprouvé en 0137-0138.
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000d"}';
  select public.accompagnants_enregistrer_dossier('{rebondir}',
    '{"metier_rebondir":"Menuisier","lieu_residence":"Bordeaux","projet_resume":"Reprendre","attentes":"Un appui"}');
  select public.accompagnants_signer_charte();
commit;
insert into accompagnants.piece_jointe (accompagnement_id, genre, nom, chemin, format, taille)
select a.id, 'cv', 'CV', a.id::text || '/cv-0140.pdf', 'pdf', 100
  from accompagnants.accompagnement a where a.candidat_id = :'cand'
on conflict do nothing;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000d"}';
  select public.accompagnants_envoyer_dossier();
commit;
select set_config('test.acc', id::text, false) from accompagnants.accompagnement where candidat_id = :'cand';

\echo '— avant la validation : pas de Team'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000b"}';
  do $$
  begin
    perform public.accompagnants_designer(current_setting('test.acc')::uuid, 'parrain',
                                          'cccccccc-0140-0000-0000-00000000000e');
    raise exception 'ÉCHEC — une Team s''est formée avant la validation';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
  select public.accompagnants_valider_dossier(current_setting('test.acc')::uuid);
commit;

\echo '— le pilote forme la Team'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000b"}';
  select public.verifier(
    (select count(*) from public.accompagnants_designables(current_setting('test.acc')::uuid) d
      where d.role in ('parrain', 'coach') and d.profil_id::text like 'cccccccc-0140-%') = 2,
    'il voit le parrain et le coach de Gironde, pas le coach des Landes');
  do $$
  begin
    perform public.accompagnants_designer(current_setting('test.acc')::uuid, 'coach',
                                          'cccccccc-0140-0000-0000-000000000010');
    raise exception 'ÉCHEC — un coach des Landes a été désigné en Gironde';
  exception when invalid_parameter_value then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_designer(current_setting('test.acc')::uuid, 'parrain',
                                          'cccccccc-0140-0000-0000-00000000000f');
    raise exception 'ÉCHEC — un coach a été désigné parrain';
  exception when invalid_parameter_value then null;
  end
  $$;
  select public.accompagnants_designer(current_setting('test.acc')::uuid, 'parrain', 'cccccccc-0140-0000-0000-00000000000e');
  select public.accompagnants_designer(current_setting('test.acc')::uuid, 'coach', 'cccccccc-0140-0000-0000-00000000000f');
  select public.verifier(
    jsonb_array_length(public.accompagnants_suivi(current_setting('test.acc')::uuid) -> 'team') = 2
      and (public.accompagnants_suivi(current_setting('test.acc')::uuid) -> 'droits' ->> 'former')::boolean
      and not (public.accompagnants_suivi(current_setting('test.acc')::uuid) -> 'droits' ->> 'ecrire')::boolean,
    'la Team compte deux frères ; le pilote forme, il n''écrit pas le livret');
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000c"}';
  select public.verifier(public.accompagnants_suivi(current_setting('test.acc')::uuid) is null,
    'le pilote des Landes ne lit pas le suivi');
  do $$
  begin
    perform public.accompagnants_designer(current_setting('test.acc')::uuid, 'coach', null);
    raise exception 'ÉCHEC — le pilote des Landes a touché la Team';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— la Team tient le livret, les actions, les rendez-vous'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000e"}';
  select public.verifier(
    exists (select 1 from public.accompagnants_mes_accompagnements() m
             where m.id = current_setting('test.acc')::uuid and m.relation = 'parrain'),
    'le parrain retrouve son candidat');
  select public.accompagnants_enregistrer_livret(current_setting('test.acc')::uuid,
    '{"problematique":"Licencié","objectif":"Retrouver un atelier"}');
  select set_config('test.action', public.accompagnants_enregistrer_action(
    current_setting('test.acc')::uuid, null, 'Mettre à jour le CV', 'candidat', '2027-01-15', null)::text, true);
  select public.accompagnants_enregistrer_action(current_setting('test.acc')::uuid,
    current_setting('test.action')::uuid, 'Mettre à jour le CV', 'candidat', '2027-01-15', 'faite');
  select public.accompagnants_enregistrer_rendez_vous(current_setting('test.acc')::uuid, null, 'parrain',
    '2027-01-10 18:00+01', 'Bordeaux', null);
  do $$
  begin
    perform public.accompagnants_enregistrer_livret(current_setting('test.acc')::uuid, '{"pirate":"x"}');
    raise exception 'ÉCHEC — une rubrique inconnue est passée';
  exception when invalid_parameter_value then null;
  end
  $$;
  do $$
  begin
    perform 1 from accompagnants.livret;
    raise exception 'ÉCHEC — le livret est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
  select set_config('test.inter', public.accompagnants_solliciter_expert(current_setting('test.acc')::uuid,
    'cccccccc-0140-0000-0000-000000000011', 'Relire le business plan')::text, false);
commit;

\echo '— le candidat lit tout, n écrit que ses attentes'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000d"}';
  select public.verifier(
    (public.accompagnants_mon_suivi() -> 'livret' ->> 'objectif') = 'Retrouver un atelier'
      and (public.accompagnants_mon_suivi() -> 'actions' -> 0 ->> 'etat') = 'faite'
      and jsonb_array_length(public.accompagnants_mon_suivi() -> 'rendez_vous') = 1
      and jsonb_array_length(public.accompagnants_mon_suivi() -> 'interventions') = 1,
    'le candidat lit son livret, ses actions, ses rendez-vous, les interventions');
  select public.accompagnants_enregistrer_livret(current_setting('test.acc')::uuid, '{"resume_attentes":"Être épaulé"}');
  do $$
  begin
    perform public.accompagnants_enregistrer_livret(current_setting('test.acc')::uuid, '{"objectif":"Autre"}');
    raise exception 'ÉCHEC — le candidat a changé l''objectif';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_enregistrer_action(current_setting('test.acc')::uuid, null, 'X', null, null, null);
    raise exception 'ÉCHEC — le candidat a écrit une action';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— l expert'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-000000000012"}';
  select public.verifier(public.accompagnants_suivi(current_setting('test.acc')::uuid) is null,
    'un expert non sollicité ne voit rien');
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-000000000011"}';
  select public.verifier(
    not (public.accompagnants_suivi(current_setting('test.acc')::uuid) ? 'livret')
      and jsonb_array_length(public.accompagnants_suivi(current_setting('test.acc')::uuid) -> 'interventions') = 1,
    'l''expert sollicité voit son intervention, pas le livret');
  select public.verifier(
    exists (select 1 from public.accompagnants_mes_accompagnements() m where m.relation = 'expert'),
    'il retrouve le candidat dans ses accompagnements');
  do $$
  begin
    perform public.accompagnants_repondre_intervention(current_setting('test.inter')::uuid, 'faite', '  ', null);
    raise exception 'ÉCHEC — une intervention a été close sans conseils';
  exception when check_violation then null;
  end
  $$;
  select public.accompagnants_repondre_intervention(current_setting('test.inter')::uuid, 'acceptee', null, '2027-01-20');
  select public.accompagnants_repondre_intervention(current_setting('test.inter')::uuid, 'faite', 'Revoir les marges', '2027-01-20');
  do $$
  begin
    perform public.accompagnants_repondre_intervention(current_setting('test.inter')::uuid, 'acceptee', null, null);
    raise exception 'ÉCHEC — une intervention close a été rouverte';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000f"}';
  do $$
  begin
    perform public.accompagnants_repondre_intervention(current_setting('test.inter')::uuid, 'refusee', null, null);
    raise exception 'ÉCHEC — le coach a répondu à la place de l''expert';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_suivi(current_setting('test.acc')::uuid);
    raise exception 'ÉCHEC — anon a lu un suivi';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\o
\echo '0140 : tout est passé'
