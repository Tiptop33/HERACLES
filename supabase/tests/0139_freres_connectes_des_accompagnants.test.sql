-- Tests de la migration 0139_freres_connectes_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * un frère qui ouvre l'espace apparaît dans la liste des connectés, et
--     disparaît après deux minutes sans signe de vie ;
--   * un candidat ne figure pas dans la liste et ne la voit pas ;
--   * la photo : posée sous un chemin à son nom seulement, lisible d'un
--     autre frère, pas d'un candidat ; le retrait rend le chemin ;
--   * les tables sont fermées, anon n'appelle rien.

\set ON_ERROR_STOP on
\o /dev/null

\set admin  'cccccccc-0139-0000-0000-00000000000a'
\set pilote 'cccccccc-0139-0000-0000-00000000000b'
\set coach  'cccccccc-0139-0000-0000-00000000000c'
\set cand   'cccccccc-0139-0000-0000-00000000000d'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',  'admin-0139@example.org',  '{"role":"referent"}'),
  (:'pilote', 'pilote-0139@example.org', '{"role":"referent"}'),
  (:'coach',  'coach-0139@example.org',  '{"role":"referent"}'),
  (:'cand',   'cand-0139@example.org',   '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);
select public.accompagnants_inviter(:'admin', 'pilote-0139@example.org', 'Paul', 'Pilote', 'pilote', '33', 'e-0139-1');
select public.accompagnants_inviter(:'pilote', 'coach-0139@example.org', 'Colette', 'Coach', 'coach', '33', 'e-0139-2');
select public.accompagnants_inviter(:'pilote', 'cand-0139@example.org', 'Cé', 'Candidat', 'candidat', '33', 'e-0139-3');

\echo '— le pilote ouvre l espace : il est connecté'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000b"}';
  select public.verifier(
    exists (select 1 from public.accompagnants_freres_connectes() c
             where c.profil_id = 'cccccccc-0139-0000-0000-00000000000b' and c.moi and not c.a_photo),
    'il se voit, en premier, sans photo');
commit;

\echo '— l administrateur qui a la case est un frère'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000a"}';
  select public.verifier(
    exists (select 1 from public.accompagnants_freres_connectes() c where c.moi),
    'l''administrateur se voit connecté');
commit;

\echo '— le candidat ne voit rien et n apparaît pas'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000d"}';
  select public.verifier(not exists (select 1 from public.accompagnants_freres_connectes()),
    'la liste reste vide pour un candidat');
commit;
select public.verifier(
  not exists (select 1 from accompagnants.presence where profil_id = :'cand'),
  'le candidat ne laisse aucune trace de présence');

\echo '— le coach voit le pilote ; le pilote absent depuis 3 minutes disparaît'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000c"}';
  select public.verifier(
    (select count(*) from public.accompagnants_freres_connectes() c
      where c.profil_id in ('cccccccc-0139-0000-0000-00000000000b', 'cccccccc-0139-0000-0000-00000000000c')) = 2,
    'le coach voit le pilote et lui-même');
commit;
update accompagnants.presence set vu_le = now() - interval '3 minutes' where profil_id = :'pilote';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000c"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_freres_connectes() c
                 where c.profil_id = 'cccccccc-0139-0000-0000-00000000000b'),
    'trois minutes sans signe de vie : plus connecté');
  do $$
  begin
    perform 1 from accompagnants.presence;
    raise exception 'ÉCHEC — la table de présence est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— la photo'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000b"}';
  do $$
  begin
    perform public.accompagnants_poser_ma_photo('photos/cccccccc-0139-0000-0000-00000000000c.jpg');
    raise exception 'ÉCHEC — le pilote a posé une photo au nom du coach';
  exception when insufficient_privilege then null;
  end
  $$;
  select public.verifier(public.accompagnants_poser_ma_photo('photos/cccccccc-0139-0000-0000-00000000000b.jpg') is null,
    'première photo : rien à remplacer');
  select public.verifier(
    public.accompagnants_poser_ma_photo('photos/cccccccc-0139-0000-0000-00000000000b.png')
      = 'photos/cccccccc-0139-0000-0000-00000000000b.jpg',
    'la photo remplacée rend son ancien chemin');
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000c"}';
  select public.verifier(
    public.accompagnants_chemin_de_photo('cccccccc-0139-0000-0000-00000000000b')
      = 'photos/cccccccc-0139-0000-0000-00000000000b.png',
    'le coach lit la photo du pilote');
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000d"}';
  select public.verifier(public.accompagnants_chemin_de_photo('cccccccc-0139-0000-0000-00000000000b') is null,
    'le candidat ne lit pas la photo');
  do $$
  begin
    perform public.accompagnants_poser_ma_photo('photos/cccccccc-0139-0000-0000-00000000000d.jpg');
    raise exception 'ÉCHEC — un candidat a posé une photo';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0139-0000-0000-00000000000b"}';
  select public.verifier(
    public.accompagnants_retirer_ma_photo() = 'photos/cccccccc-0139-0000-0000-00000000000b.png',
    'le retrait rend le chemin à vider');
commit;

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_freres_connectes();
    raise exception 'ÉCHEC — anon a lu les connectés';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\o
\echo '0139 : tout est passé'
