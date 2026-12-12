-- Tests de la migration 0141_financements_et_prevenance_des_accompagnants.sql.
--
-- Ce qu'on éprouve, sur le candidat suivi en 0140 (même base de test) :
--   * la Team enregistre, modifie, supprime un financement ; le candidat le
--     lit et ne l'écrit pas ;
--   * l'adresse à prévenir : rendue au pilote pour le parrain qu'il a
--     désigné, à la Team pour l'expert sollicité ; à personne d'autre ;
--   * anon n'appelle rien.

\set ON_ERROR_STOP on
\o /dev/null

select set_config('test.acc', a.id::text, false)
  from accompagnants.accompagnement a where a.candidat_id = 'cccccccc-0140-0000-0000-00000000000d';

\echo '— la Team suit un financement'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000e"}';
  select set_config('test.fin', public.accompagnants_enregistrer_financement(current_setting('test.acc')::uuid, null,
    'Région Nouvelle-Aquitaine', 'Formation ébénisterie', 2500, null, 'demande', '2027-01-05', null)::text, false);
  select public.accompagnants_enregistrer_financement(current_setting('test.acc')::uuid,
    current_setting('test.fin')::uuid, 'Région Nouvelle-Aquitaine', 'Formation ébénisterie', 2500, 2000, 'accorde',
    '2027-01-05', '2027-02-01');
  select public.verifier(
    (public.accompagnants_suivi(current_setting('test.acc')::uuid) -> 'financements' -> 0 ->> 'etat') = 'accorde',
    'le financement est accordé');
  select set_config('test.inter', public.accompagnants_solliciter_expert(current_setting('test.acc')::uuid,
    'cccccccc-0140-0000-0000-000000000011', 'Monter le dossier de financement')::text, false);
  select public.verifier(
    (select a.email from public.accompagnants_a_prevenir(current_setting('test.acc')::uuid, 'expert',
       current_setting('test.inter')::uuid) a) = 'expert-0140@example.org',
    'la Team obtient l''adresse de l''expert qu''elle sollicite');
  select public.verifier(
    not exists (select 1 from public.accompagnants_a_prevenir(current_setting('test.acc')::uuid, 'parrain', null)),
    'la Team n''obtient pas l''adresse du parrain : elle ne l''a pas désigné');
commit;

\echo '— le pilote obtient l adresse du parrain qu il a désigné'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000b"}';
  select public.verifier(
    (select a.email from public.accompagnants_a_prevenir(current_setting('test.acc')::uuid, 'parrain', null) a)
      = 'parrain-0140@example.org',
    'le pilote obtient l''adresse du parrain');
commit;

\echo '— le candidat lit, n écrit pas, n obtient aucune adresse'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000d"}';
  select public.verifier(
    jsonb_array_length(public.accompagnants_mon_suivi() -> 'financements') = 1,
    'le candidat lit le financement');
  do $$
  begin
    perform public.accompagnants_supprimer_financement(current_setting('test.acc')::uuid,
                                                      current_setting('test.fin')::uuid);
    raise exception 'ÉCHEC — le candidat a supprimé un financement';
  exception when insufficient_privilege then null;
  end
  $$;
  select public.verifier(
    not exists (select 1 from public.accompagnants_a_prevenir(current_setting('test.acc')::uuid, 'parrain', null)),
    'le candidat n''obtient aucune adresse');
  do $$
  begin
    perform 1 from accompagnants.financement;
    raise exception 'ÉCHEC — la table est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000e"}';
  select public.accompagnants_supprimer_financement(current_setting('test.acc')::uuid, current_setting('test.fin')::uuid);
  select public.verifier(
    jsonb_array_length(public.accompagnants_suivi(current_setting('test.acc')::uuid) -> 'financements') = 0,
    'la Team l''a supprimé');
commit;

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_a_prevenir(current_setting('test.acc')::uuid, 'parrain', null);
    raise exception 'ÉCHEC — anon a obtenu une adresse';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\o
\echo '0141 : tout est passé'
