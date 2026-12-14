-- Tests de la migration 0150_guidage_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * la liste : qui dirige voit tous les frères connectés, le pilote ceux de
--     son département, un coach personne ; jamais soi, jamais un candidat,
--     jamais un frère qui n'est pas connecté ;
--   * demander : refusé sans le droit, refusé pour un frère absent, refusé
--     quand l'un des deux est déjà pris ;
--   * répondre : seul le frère visé répond ; l'accord est inscrit au journal
--     au nom du guide ; un refus clôt la demande ;
--   * où j'en suis : chacun voit son côté, un tiers ne voit rien ; l'état clos
--     reste lisible vingt secondes ;
--   * arrêter : l'un ou l'autre ; une demande retirée est « annulée » ;
--   * l'expiration : demande sans réponse, guide qui ne regarde plus, frère
--     sans signe de vie, frère retiré de la commission ;
--   * la table est fermée au navigateur, anon n'appelle rien.

\set ON_ERROR_STOP on
\o /dev/null

\set admin   'cccccccc-0150-0000-0000-00000000000a'
\set pilote  'cccccccc-0150-0000-0000-00000000000b'
\set coach   'cccccccc-0150-0000-0000-00000000000c'
\set cand    'cccccccc-0150-0000-0000-00000000000d'
\set ailleurs 'cccccccc-0150-0000-0000-00000000000e'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',    'admin-0150@example.org',    '{"role":"referent"}'),
  (:'pilote',   'pilote-0150@example.org',   '{"role":"referent"}'),
  (:'coach',    'coach-0150@example.org',    '{"role":"referent"}'),
  (:'cand',     'cand-0150@example.org',     '{"role":"referent"}'),
  (:'ailleurs', 'ailleurs-0150@example.org', '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);
select public.accompagnants_inviter(:'admin', 'pilote-0150@example.org', 'Paul', 'Pilote', 'pilote', '33', 'e-0150-1');
select public.accompagnants_inviter(:'pilote', 'coach-0150@example.org', 'Colette', 'Coach', 'coach', '33', 'e-0150-2');
select public.accompagnants_inviter(:'pilote', 'cand-0150@example.org', 'Cé', 'Candidat', 'candidat', '33', 'e-0150-3');
-- Un parrain d'un autre département : le pilote de la Gironde ne le guide pas.
select public.accompagnants_inviter(:'admin', 'ailleurs-0150@example.org', 'Anne', 'Ailleurs', 'parrain', '47', 'e-0150-4');

update public.profil set prenom = 'Paul', nom = 'Pilote' where id = :'pilote';
update public.profil set prenom = 'Colette', nom = 'Coach' where id = :'coach';

-- Les présences des tests précédents sont vidées : on part de rien.
delete from accompagnants.guidage;
delete from accompagnants.presence;

\echo '— personne n est connecté : la liste est vide, la demande est refusée'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000a"}';
  select public.verifier((select count(*) from public.accompagnants_freres_a_guider()) = 0, 'aucun frère connecté');
  do $$
  begin
    perform public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
    raise exception 'ÉCHEC — un frère absent a reçu une demande';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
commit;

-- Tout le monde se connecte (le candidat n'écrit aucune présence : 0139).
insert into accompagnants.presence (profil_id) values
  (:'admin'), (:'pilote'), (:'coach'), (:'ailleurs'), (:'cand')
on conflict on constraint presence_pkey do update set vu_le = now();

\echo '— la liste : tout pour qui dirige, le département pour le pilote, rien pour le coach'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000a"}';
  select public.verifier(
    (select array_agg(profil_id::text order by profil_id::text) from public.accompagnants_freres_a_guider())
      = array['cccccccc-0150-0000-0000-00000000000b', 'cccccccc-0150-0000-0000-00000000000c',
              'cccccccc-0150-0000-0000-00000000000e'],
    'qui dirige voit les trois frères — ni lui-même, ni le candidat');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.verifier(
    (select array_agg(profil_id::text) from public.accompagnants_freres_a_guider())
      = array['cccccccc-0150-0000-0000-00000000000c'],
    'le pilote de la Gironde ne voit que le coach de la Gironde');
  do $$
  begin
    perform public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000e');
    raise exception 'ÉCHEC — le pilote a demandé l écran d un frère d un autre département';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000a');
    raise exception 'ÉCHEC — le pilote a demandé l écran de qui dirige';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000d');
    raise exception 'ÉCHEC — le pilote a demandé l écran d un candidat';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000b');
    raise exception 'ÉCHEC — le pilote a demandé son propre écran';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.verifier((select count(*) from public.accompagnants_freres_a_guider()) = 0, 'un coach ne guide personne');
  do $$
  begin
    perform public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000b');
    raise exception 'ÉCHEC — un coach a demandé l écran du pilote';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000d"}';
  select public.verifier((select count(*) from public.accompagnants_freres_a_guider()) = 0, 'un candidat ne voit aucune liste');
  select public.verifier((select count(*) from public.accompagnants_guidage()) = 0, 'un candidat n a aucun guidage');
commit;

\echo '— le pilote demande l écran du coach : chacun voit son côté, un tiers rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
  select public.verifier(
    (select cote = 'guide' and etat = 'demande' and prenom = 'Colette' and autre = 'cccccccc-0150-0000-0000-00000000000c'
       from public.accompagnants_guidage(true)),
    'le pilote se voit guide d une demande faite à Colette');
commit;
select id as guidage from accompagnants.guidage where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.verifier(
    (select cote = 'frere' and etat = 'demande' and prenom = 'Paul' from public.accompagnants_guidage()),
    'le coach voit la demande de Paul');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000a"}';
  select public.verifier((select count(*) from public.accompagnants_guidage()) = 0, 'qui dirige ne voit pas le guidage des autres');
  select public.verifier(
    (select occupe from public.accompagnants_freres_a_guider() where profil_id = 'cccccccc-0150-0000-0000-00000000000c'),
    'pour qui dirige, le coach est déjà pris');
  do $$
  begin
    perform public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
    raise exception 'ÉCHEC — deux guides pour un même frère';
  exception when unique_violation then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000b');
    raise exception 'ÉCHEC — un guide déjà pris a été demandé comme frère';
  exception when unique_violation then null;
  end
  $$;
commit;

\echo '— seul le frère visé répond ; son accord est inscrit au journal au nom du guide'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select set_config('test.guidage', :'guidage', true);
  do $$
  begin
    perform public.accompagnants_repondre_guidage(current_setting('test.guidage')::uuid, true);
    raise exception 'ÉCHEC — le guide a accepté à la place du frère';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.verifier(public.accompagnants_repondre_guidage(:'guidage', true) = 'accepte', 'le coach accepte');
  select set_config('test.guidage', :'guidage', true);
  do $$
  begin
    perform public.accompagnants_repondre_guidage(current_setting('test.guidage')::uuid, false);
    raise exception 'ÉCHEC — une demande déjà acceptée a reçu une seconde réponse';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
commit;
select public.verifier(
  (select count(*) from accompagnants.journal j
    where j.geste = 'écran d''un frère regardé' and j.qui = :'pilote'
      and j.detail ->> 'frere' = :'coach') = 1,
  'une ligne au journal : le pilote a regardé l écran du coach');
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000a"}';
  select public.verifier(
    (select detail ->> 'frere' = 'Colette Coach' and qui = 'Paul Pilote'
       from public.accompagnants_journal(1)),
    'le journal donne les noms, pas les identifiants');
commit;

\echo '— le signe de vie du guide ne part que s il regarde'
update accompagnants.guidage set vu_guide_le = now() - interval '60 seconds', vu_frere_le = now() - interval '60 seconds'
 where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.verifier((select etat = 'accepte' from public.accompagnants_guidage()), 'le guidage vit encore');
commit;
select public.verifier(
  (select vu_guide_le < now() - interval '50 seconds' and vu_frere_le < now() - interval '50 seconds'
     from accompagnants.guidage where id = :'guidage'),
  'un guide qui ne regarde pas ne donne aucun signe de vie, et ne touche pas à celui du frère');
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.accompagnants_guidage(true);
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.accompagnants_guidage();
commit;
select public.verifier(
  (select vu_guide_le > now() - interval '5 seconds' and vu_frere_le > now() - interval '5 seconds'
     from accompagnants.guidage where id = :'guidage'),
  'le guide qui regarde et le frère donnent chacun le leur');

\echo '— le frère arrête : terminé, lisible vingt secondes, puis plus rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.verifier(public.accompagnants_terminer_guidage(), 'le coach arrête');
  select public.verifier(not public.accompagnants_terminer_guidage(), 'rien à arrêter une seconde fois');
  select public.verifier(
    (select etat = 'termine' and clos_par_moi from public.accompagnants_guidage()),
    'le coach lit « terminé », par lui');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.verifier(
    (select etat = 'termine' and not clos_par_moi from public.accompagnants_guidage(true)),
    'le pilote lit « terminé », par l autre');
commit;
update accompagnants.guidage set clos_le = now() - interval '30 seconds' where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.verifier((select count(*) from public.accompagnants_guidage(true)) = 0, 'trente secondes après, plus rien');
commit;

\echo '— une demande que le guide retire est annulée ; que le frère écarte, refusée'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
  select public.verifier(public.accompagnants_terminer_guidage(), 'le pilote retire sa demande');
commit;
select public.verifier(
  (select etat = 'annule' from accompagnants.guidage order by demande_le desc, clos_le desc limit 1),
  'la demande retirée est « annulée »');
update accompagnants.guidage set clos_le = now() - interval '30 seconds';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
commit;
select id as guidage from accompagnants.guidage where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.verifier(public.accompagnants_repondre_guidage(:'guidage', false) = 'refuse', 'le coach refuse');
commit;
select public.verifier(
  (select count(*) from accompagnants.journal j where j.geste = 'écran d''un frère regardé' and j.qui = :'pilote') = 1,
  'un refus n ajoute rien au journal');
update accompagnants.guidage set clos_le = now() - interval '30 seconds';

\echo '— l expiration : demande sans réponse, guide parti, frère muet'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
commit;
select id as guidage from accompagnants.guidage where etat = 'demande' \gset
update accompagnants.guidage set demande_le = now() - interval '3 minutes' where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.verifier(
    (select etat = 'expire' and not clos_par_moi from public.accompagnants_guidage()),
    'la demande restée sans réponse a expiré');
  select set_config('test.guidage', :'guidage', true);
  do $$
  begin
    perform public.accompagnants_repondre_guidage(current_setting('test.guidage')::uuid, true);
    raise exception 'ÉCHEC — une demande expirée a été acceptée';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
commit;
update accompagnants.guidage set clos_le = now() - interval '30 seconds';

-- Un guidage accepté, puis le guide cesse de regarder.
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
commit;
select id as guidage from accompagnants.guidage where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.accompagnants_repondre_guidage(:'guidage', true);
commit;
update accompagnants.guidage set vu_guide_le = now() - interval '100 seconds' where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.verifier((select etat = 'expire' from public.accompagnants_guidage()),
    'le guide ne regarde plus depuis 100 secondes : le guidage s éteint');
commit;
update accompagnants.guidage set clos_le = now() - interval '30 seconds';

-- Un guidage accepté, puis le frère ne donne plus signe.
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
commit;
select id as guidage from accompagnants.guidage where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.accompagnants_repondre_guidage(:'guidage', true);
commit;
update accompagnants.guidage set vu_frere_le = now() - interval '3 minutes' where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.verifier((select etat = 'expire' from public.accompagnants_guidage(true)),
    'le frère est muet depuis trois minutes : le guidage s éteint');
commit;
update accompagnants.guidage set clos_le = now() - interval '30 seconds';

\echo '— le frère retiré de la commission : son guidage s éteint, il ne voit plus rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
commit;
select id as guidage from accompagnants.guidage where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.accompagnants_repondre_guidage(:'guidage', true);
commit;
select public.accompagnants_retirer(:'pilote', (select id from accompagnants.membre where profil_id = :'coach'));
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000b"}';
  select public.verifier((select etat = 'expire' from public.accompagnants_guidage(true)),
    'le coach n est plus un frère : le guidage s éteint');
  select public.verifier((select count(*) from public.accompagnants_freres_a_guider()) = 0,
    'et il n est plus dans la liste du pilote');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000c"}';
  select public.verifier((select count(*) from public.accompagnants_guidage()) = 0, 'retiré : plus aucun guidage lisible');
commit;

\echo '— les lignes closes depuis plus d un jour partent à la demande suivante'
update accompagnants.guidage set clos_le = now() - interval '2 days';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000a"}';
  select public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000b');
commit;
select public.verifier((select count(*) from accompagnants.guidage) = 1, 'il ne reste que la demande qui vient d être faite');

\echo '— la table est fermée au navigateur, anon n appelle rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0150-0000-0000-00000000000a"}';
  do $$
  begin
    perform 1 from accompagnants.guidage;
    raise exception 'ÉCHEC — la table des guidages est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_guidage();
    raise exception 'ÉCHEC — anon a lu un guidage';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_freres_a_guider();
    raise exception 'ÉCHEC — anon a lu la liste des frères à guider';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_demander_guidage('cccccccc-0150-0000-0000-00000000000c');
    raise exception 'ÉCHEC — anon a demandé un écran';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_terminer_guidage();
    raise exception 'ÉCHEC — anon a arrêté un guidage';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

delete from accompagnants.guidage;
delete from accompagnants.presence;

\o
\echo '0150 : tout est passé'
