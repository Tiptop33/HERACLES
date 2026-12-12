-- Tests de la migration 0142_pilotage_des_accompagnants.sql.
--
-- Ce qu'on éprouve, sur le candidat suivi en 0140 (même base de test) :
--   * le tableau de bord : le pilote voit son candidat et ses alertes ; le
--     pilote d'un autre département, non ; le candidat, rien ;
--   * la relance : le pilote obtient l'adresse du parrain, la Team non ;
--   * l'exclusion : proposée par le pilote (motif obligatoire, une seule en
--     attente), décidée par qui dirige ; le candidat exclu sort du suivi ;
--   * le journal : lu par qui dirige, pas par le pilote ;
--   * anon n'appelle rien.

\set ON_ERROR_STOP on
\o /dev/null

select set_config('test.acc', a.id::text, false)
  from accompagnants.accompagnement a where a.candidat_id = 'cccccccc-0140-0000-0000-00000000000d';

-- Une action en retard, pour l'alerte.
insert into accompagnants.action (accompagnement_id, libelle, echeance)
values (current_setting('test.acc')::uuid, 'Action oubliée', current_date - 3);

\echo '— le tableau de bord du pilote'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000b"}';
  select public.verifier(
    exists (select 1 from public.accompagnants_tableau_de_bord() t
             where t.id = current_setting('test.acc')::uuid and t.parrain is not null
               and 'actions_en_retard' = any(t.alertes)),
    'le pilote voit son candidat, sa Team et l''action en retard');
  select public.verifier(
    (select r.email from public.accompagnants_a_relancer(current_setting('test.acc')::uuid, 'parrain') r)
      = 'parrain-0140@example.org',
    'le pilote obtient l''adresse du parrain qu''il relance');
  do $$
  begin
    perform public.accompagnants_proposer_exclusion(current_setting('test.acc')::uuid, '   ');
    raise exception 'ÉCHEC — une exclusion sans motif a été proposée';
  exception when invalid_parameter_value then null;
  end
  $$;
  select public.accompagnants_proposer_exclusion(current_setting('test.acc')::uuid, 'Absent à trois points de suite');
  do $$
  begin
    perform public.accompagnants_proposer_exclusion(current_setting('test.acc')::uuid, 'Encore');
    raise exception 'ÉCHEC — deux propositions en attente';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_decider_exclusion(current_setting('test.acc')::uuid, 'exclu', current_date);
    raise exception 'ÉCHEC — le pilote a décidé l''exclusion';
  exception when insufficient_privilege then null;
  end
  $$;
  select public.verifier(not exists (select 1 from public.accompagnants_journal(50)),
    'le pilote ne lit pas le journal');
commit;

\echo '— les autres ne voient rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000c"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_tableau_de_bord() t where t.id = current_setting('test.acc')::uuid),
    'le pilote des Landes ne voit pas ce candidat');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000e"}';
  select public.verifier(not exists (select 1 from public.accompagnants_tableau_de_bord()),
    'le parrain n''a pas de tableau de bord');
  do $$
  begin
    perform public.accompagnants_a_relancer(current_setting('test.acc')::uuid, 'candidat');
    raise exception 'ÉCHEC — le parrain a obtenu l''adresse du candidat';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— qui dirige décide ; le candidat exclu sort du suivi'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000a"}';
  do $$
  begin
    perform public.accompagnants_decider_exclusion(current_setting('test.acc')::uuid, 'exclu', current_date + 5);
    raise exception 'ÉCHEC — une réunion à venir a été enregistrée';
  exception when invalid_parameter_value then null;
  end
  $$;
  select public.accompagnants_decider_exclusion(current_setting('test.acc')::uuid, 'exclu', current_date);
  select public.verifier(
    (select t.etat from public.accompagnants_tableau_de_bord() t where t.id = current_setting('test.acc')::uuid) = 'exclu',
    'le tableau de bord le dit exclu');
  select public.verifier(
    exists (select 1 from public.accompagnants_journal(50) j where j.geste = 'candidat exclu')
      and exists (select 1 from public.accompagnants_journal(50) j where j.geste = 'parrain désigné' and j.detail ? 'frere'),
    'le journal garde l''exclusion et la Team formée');
  do $$
  begin
    perform 1 from accompagnants.journal;
    raise exception 'ÉCHEC — le journal est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0140-0000-0000-00000000000e"}';
  select public.verifier(public.accompagnants_suivi(current_setting('test.acc')::uuid) is null,
    'le parrain ne lit plus le suivi d''un exclu');
commit;

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_tableau_de_bord();
    raise exception 'ÉCHEC — anon a lu le tableau de bord';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\o
\echo '0142 : tout est passé'
