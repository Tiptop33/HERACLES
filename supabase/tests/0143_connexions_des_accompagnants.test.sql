-- Tests de la migration 0143_connexions_des_accompagnants.sql.
--
-- Ce qu'on éprouve (comptes créés par le test 0139) :
--   * le signe de vie d'un frère ouvre une connexion, le suivant la prolonge ;
--     après plus de trois minutes de silence, une nouvelle s'ouvre ;
--   * un candidat n'est pas inscrit ;
--   * qui dirige lit l'historique ; un pilote, un candidat n'y lisent rien ;
--   * la table est fermée, anon n'appelle rien.

\set ON_ERROR_STOP on
\o /dev/null

\set admin  'cccccccc-0139-0000-0000-00000000000a'
\set pilote 'cccccccc-0139-0000-0000-00000000000b'
\set cand   'cccccccc-0139-0000-0000-00000000000d'

delete from accompagnants.connexion where profil_id::text like 'cccccccc-0139-%';

\echo '— le pilote ouvre l espace deux fois de suite : une seule connexion'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000b"}';
  select count(*) from public.accompagnants_freres_connectes();
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000b"}';
  select count(*) from public.accompagnants_freres_connectes();
commit;
select public.verifier((select count(*) from accompagnants.connexion where profil_id = :'pilote') = 1,
  'deux signes de vie rapprochés : une connexion');

\echo '— après dix minutes de silence, une nouvelle connexion'
update accompagnants.connexion set debut = now() - interval '40 minutes', fin = now() - interval '10 minutes'
 where profil_id = :'pilote';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000b"}';
  select count(*) from public.accompagnants_freres_connectes();
commit;
select public.verifier((select count(*) from accompagnants.connexion where profil_id = :'pilote') = 2,
  'une deuxième connexion');
select public.verifier(
  exists (select 1 from accompagnants.connexion where profil_id = :'pilote' and fin - debut = interval '30 minutes'),
  'la première garde sa durée');

\echo '— un candidat n est pas inscrit'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000d"}';
  select count(*) from public.accompagnants_freres_connectes();
  select public.verifier((select count(*) from public.accompagnants_connexions()) = 0, 'le candidat ne lit rien');
commit;
select public.verifier(not exists (select 1 from accompagnants.connexion where profil_id = :'cand'),
  'aucune connexion de candidat');

\echo '— le pilote ne lit pas l historique ; qui dirige le lit'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000b"}';
  select public.verifier((select count(*) from public.accompagnants_connexions()) = 0, 'le pilote ne lit rien');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000a"}';
  select public.verifier(
    (select count(*) from public.accompagnants_connexions() c where c.profil_id = 'cccccccc-0139-0000-0000-00000000000b') = 2,
    'l administrateur qui a la case lit les deux connexions du pilote');
commit;

\echo '— la table est fermée, anon n appelle rien'
begin;
  set local role authenticated;
  do $$
  begin
    perform 1 from accompagnants.connexion;
    raise exception 'ÉCHEC — table lue directement';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_connexions();
    raise exception 'ÉCHEC — anon a lu l historique';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\o
\echo '0143 : tout est passé'
