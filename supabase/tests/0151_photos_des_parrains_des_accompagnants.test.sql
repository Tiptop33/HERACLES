-- Tests de la migration 0151_photos_des_parrains_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * la liste avec photo rend, pour chaque parrain, son compte (`profil_id`)
--     et `a_photo` — vrai pour qui a posé une photo, faux sinon ; une
--     invitation en attente n'a ni compte ni photo ;
--   * `a_photo` dit exactement ce que la route des photos servira : là où il
--     est vrai, `accompagnants_chemin_de_photo()` rend un chemin ;
--   * les mêmes yeux que 0144 et 0148 : qui dirige voit tout ; un pilote, son
--     département ; un parrain, sa propre ligne et elle seule — avec sa photo
--     s'il en a une, sans rien des autres parrains ni des invitations ; un
--     coach, un candidat, rien ; anon n'appelle rien ;
--   * un frère parrain dans deux départements a deux lignes, le même compte ;
--   * la photo d'un coach n'entre pas dans la liste ; celle d'un parrain
--     retiré en sort avec lui ;
--   * l'ancienne liste (0144, 0148) rend toujours ses neuf colonnes, et les
--     mêmes lignes que la nouvelle — pour qui dirige comme pour un parrain.

\set ON_ERROR_STOP on
\o /dev/null

\set admin    'cccccccc-0151-0000-0000-00000000000a'
\set pilote   'cccccccc-0151-0000-0000-00000000000b'
\set landais  'cccccccc-0151-0000-0000-00000000000c'
\set avec     'cccccccc-0151-0000-0000-00000000000d'
\set sans     'cccccccc-0151-0000-0000-00000000000e'
\set dax      'cccccccc-0151-0000-0000-00000000000f'
\set coach    'cccccccc-0151-0000-0000-000000000010'
\set cand     'cccccccc-0151-0000-0000-000000000011'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',   'admin-0151@example.org',   '{"role":"referent"}'),
  (:'pilote',  'pilote-0151@example.org',  '{"role":"referent"}'),
  (:'landais', 'landais-0151@example.org', '{"role":"referent"}'),
  (:'avec',    'avec-0151@example.org',    '{"role":"referent"}'),
  (:'sans',    'sans-0151@example.org',    '{"role":"referent"}'),
  (:'dax',     'dax-0151@example.org',     '{"role":"referent"}'),
  (:'coach',   'coach-0151@example.org',   '{"role":"referent"}'),
  (:'cand',    'cand-0151@example.org',    '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

select public.accompagnants_inviter(:'admin', 'pilote-0151@example.org', 'P', 'Pilote', 'pilote', '33', 'e-0151-1', null);
select public.accompagnants_inviter(:'admin', 'landais-0151@example.org', 'L', 'Landais', 'pilote', '40', 'e-0151-2', null);
select public.accompagnants_inviter(:'pilote', 'avec-0151@example.org', 'Av', 'Ec', 'parrain', '33', 'e-0151-3', null);
select public.accompagnants_inviter(:'pilote', 'sans-0151@example.org', 'Sa', 'Ns', 'parrain', '33', 'e-0151-4', null);
select public.accompagnants_inviter(:'landais', 'dax-0151@example.org', 'Da', 'X', 'parrain', '40', 'e-0151-5', null);
select public.accompagnants_inviter(:'pilote', 'coach-0151@example.org', 'Co', 'Ach', 'coach', '33', 'e-0151-6', null);
select public.accompagnants_inviter(:'pilote', 'cand-0151@example.org', 'Ca', 'Nd', 'candidat', '33', 'e-0151-7', null);
-- Une invitation de parrain en attente : pas de compte derrière.
select public.accompagnants_inviter(:'pilote', 'attente-0151@example.org', null, null, 'parrain', '33', 'e-0151-8', null);
-- Le même frère, parrain aussi dans les Landes.
select public.accompagnants_inviter(:'landais', 'avec-0151@example.org', 'Av', 'Ec', 'parrain', '40', 'e-0151-9', null);

-- Trois photos posées : deux parrains, et un coach qui n'a rien à faire dans la liste.
insert into accompagnants.photo (profil_id, chemin) values
  (:'avec',  'photos/' || :'avec'  || '.jpg'),
  (:'dax',   'photos/' || :'dax'   || '.png'),
  (:'coach', 'photos/' || :'coach' || '.webp')
on conflict do nothing;

\echo '— qui dirige voit tous les parrains, avec leur compte et leur photo'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0151-0000-0000-00000000000a"}';
  select public.verifier(
    (select count(*) from public.accompagnants_parrains_avec_photo() p where p.email like '%-0151@example.org') = 5,
    'cinq lignes : trois parrains, dont un dans deux départements, et une invitation');
  select public.verifier(
    (select bool_and(p.profil_id = 'cccccccc-0151-0000-0000-00000000000d' and p.a_photo)
       from public.accompagnants_parrains_avec_photo() p where p.email = 'avec-0151@example.org'),
    'le parrain qui a une photo : son compte, et a_photo vrai');
  select public.verifier(
    (select count(*) from public.accompagnants_parrains_avec_photo() p where p.email = 'avec-0151@example.org') = 2
      and (select count(distinct p.id) from public.accompagnants_parrains_avec_photo() p
            where p.email = 'avec-0151@example.org') = 2
      and (select count(distinct p.departement) from public.accompagnants_parrains_avec_photo() p
            where p.email = 'avec-0151@example.org') = 2,
    'parrain dans deux départements : deux lignes, le même compte, deux identifiants de ligne');
  select public.verifier(
    (select p.profil_id = 'cccccccc-0151-0000-0000-00000000000e' and not p.a_photo
       from public.accompagnants_parrains_avec_photo() p where p.email = 'sans-0151@example.org'),
    'le parrain sans photo : son compte, et a_photo faux');
  select public.verifier(
    (select p.a_photo from public.accompagnants_parrains_avec_photo() p where p.email = 'dax-0151@example.org'),
    'le parrain des Landes a sa photo');
  select public.verifier(
    (select p.nature = 'invitee' and p.profil_id is null and not p.a_photo
       from public.accompagnants_parrains_avec_photo() p where p.email = 'attente-0151@example.org'),
    'une invitation en attente : ni compte, ni photo');
  select public.verifier(
    not exists (select 1 from public.accompagnants_parrains_avec_photo() p where p.a_photo is null),
    'a_photo n''est jamais vide');
  select public.verifier(
    not exists (select 1 from public.accompagnants_parrains_avec_photo() p where p.email = 'coach-0151@example.org'),
    'le coach n''est pas dans la liste, photo ou non');
  -- Ce que `a_photo` annonce, la route le servira — et rien de plus.
  select public.verifier(
    not exists (select 1 from public.accompagnants_parrains_avec_photo() p
                 where p.nature = 'membre' and p.email like '%-0151@example.org'
                   and p.a_photo <> (public.accompagnants_chemin_de_photo(p.profil_id) is not null)),
    'a_photo dit exactement ce que accompagnants_chemin_de_photo() rend');
commit;

\echo '— l ancienne liste rend les mêmes lignes, sur ses neuf colonnes'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0151-0000-0000-00000000000a"}';
  select public.verifier(
    (select count(*) from public.accompagnants_parrains() p where p.email like '%-0151@example.org') = 5,
    'l''ancienne liste : cinq lignes aussi');
  select public.verifier(
    not exists (
      (select p.id, p.nature, p.prenom, p.nom, p.email, p.telephone, p.departement, p.depuis, p.candidats
         from public.accompagnants_parrains() p
       except
       select n.id, n.nature, n.prenom, n.nom, n.email, n.telephone, n.departement, n.depuis, n.candidats
         from public.accompagnants_parrains_avec_photo() n)
      union all
      (select n.id, n.nature, n.prenom, n.nom, n.email, n.telephone, n.departement, n.depuis, n.candidats
         from public.accompagnants_parrains_avec_photo() n
       except
       select p.id, p.nature, p.prenom, p.nom, p.email, p.telephone, p.departement, p.depuis, p.candidats
         from public.accompagnants_parrains() p)),
    'l''ancienne et la nouvelle rendent les mêmes lignes');
  select public.verifier(
    (select pronargs = 0 and array_length(proargnames, 1) = 9
       from pg_proc where oid = 'public.accompagnants_parrains()'::regprocedure),
    'l''ancienne garde ses neuf colonnes : 0144 et 0148 peuvent la redéfinir au prochain déploiement');
commit;

\echo '— le pilote voit son département, photo comprise'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0151-0000-0000-00000000000b"}';
  -- Les autres tests ont laissé des parrains en Gironde : on ne compte que les nôtres.
  select public.verifier(
    (select count(*) from public.accompagnants_parrains_avec_photo() p where p.email like '%-0151@example.org') = 3
      and not exists (select 1 from public.accompagnants_parrains_avec_photo() p where p.departement <> '33'),
    'le pilote de Gironde : ses deux parrains et l''invitation, rien des Landes');
  select public.verifier(
    (select p.a_photo from public.accompagnants_parrains_avec_photo() p where p.email = 'avec-0151@example.org'),
    'il voit la photo de son parrain');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0151-0000-0000-00000000000c"}';
  select public.verifier(
    (select count(*) from public.accompagnants_parrains_avec_photo() p where p.email like '%-0151@example.org') = 2
      and not exists (select 1 from public.accompagnants_parrains_avec_photo() p where p.departement <> '40'),
    'le pilote des Landes : ses deux parrains, rien de la Gironde');
commit;

\echo '— un parrain ne voit que sa propre ligne, avec sa photo (0148)'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0151-0000-0000-00000000000d"}';
  -- Parrain en Gironde et dans les Landes : ses deux lignes, et rien d'autre.
  select public.verifier(
    (select count(*) from public.accompagnants_parrains_avec_photo()) = 2
      and (select bool_and(p.nature = 'membre' and p.email = 'avec-0151@example.org'
                           and p.profil_id = 'cccccccc-0151-0000-0000-00000000000d')
             from public.accompagnants_parrains_avec_photo() p),
    'le parrain ne voit que ses propres lignes : ni les autres parrains, ni les invitations');
  select public.verifier(
    (select bool_and(p.a_photo) from public.accompagnants_parrains_avec_photo() p),
    'il y voit sa photo');
  select public.verifier(
    public.accompagnants_chemin_de_photo('cccccccc-0151-0000-0000-00000000000d') is not null,
    'et la route des photos la lui servira');
  -- L'ancienne liste, qui s'appuie sur la nouvelle, lui rend les mêmes lignes.
  select public.verifier(
    (select count(*) from public.accompagnants_parrains()) = 2
      and not exists (select 1 from public.accompagnants_parrains() p where p.email <> 'avec-0151@example.org'),
    'l''ancienne liste lui rend ses deux lignes aussi');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0151-0000-0000-00000000000e"}';
  select public.verifier(
    (select count(*) from public.accompagnants_parrains_avec_photo()) = 1
      and (select p.profil_id = 'cccccccc-0151-0000-0000-00000000000e' and not p.a_photo
             from public.accompagnants_parrains_avec_photo() p),
    'le parrain sans photo : sa seule ligne, a_photo faux');
commit;

\echo '— les autres ne voient rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0151-0000-0000-000000000010"}';
  select public.verifier(not exists (select 1 from public.accompagnants_parrains_avec_photo()),
    'le coach ne voit pas la liste');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0151-0000-0000-000000000011"}';
  select public.verifier(not exists (select 1 from public.accompagnants_parrains_avec_photo()),
    'le candidat ne voit pas la liste');
  -- La table des photos reste fermée au navigateur.
  do $$
  begin
    perform 1 from accompagnants.photo;
    raise exception 'ÉCHEC — le navigateur a lu la table des photos';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_parrains_avec_photo();
    raise exception 'ÉCHEC — anon a lu la liste des parrains avec photo';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_parrains();
    raise exception 'ÉCHEC — anon a lu l''ancienne liste des parrains';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— un parrain retiré sort de la liste, sa photo avec lui'
select public.accompagnants_retirer(:'landais',
  (select id from accompagnants.membre where profil_id = :'dax' and role = 'parrain' and departement = '40'));
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0151-0000-0000-00000000000a"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_parrains_avec_photo() p where p.email = 'dax-0151@example.org'),
    'retiré : plus dans la liste');
  select public.verifier(
    (select count(*) from public.accompagnants_parrains_avec_photo() p where p.email like '%-0151@example.org') = 4,
    'les quatre autres lignes restent');
commit;

\o
\echo '0151 : tout est passé'
