-- Tests de la migration 0152_visio_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * les salles de chacun : qui dirige (administrateur qui a la case,
--     responsable) les a toutes, dans l'ordre de la commission ; un pilote, un
--     parrain, un coach, un expert ont « commission » et la salle de leur
--     département ; un frère de deux départements, les deux ;
--   * un rôle de candidat n'ouvre aucune salle, même à qui est frère ailleurs ;
--   * un candidat, un administrateur sans la case, un frère retiré : rien ;
--   * entrer : une ligne dans une salle ouverte — son propre compte, son nom,
--     sa photo s'il en a une —, aucune dans la salle d'un autre département,
--     une salle inconnue ou sans salle nommée ;
--   * anon n'appelle rien, et la règle interne reste fermée au navigateur.

\set ON_ERROR_STOP on
\o /dev/null

\set admin    'cccccccc-0152-0000-0000-00000000000a'
\set resp     'cccccccc-0152-0000-0000-00000000000b'
\set pilote   'cccccccc-0152-0000-0000-00000000000c'
\set landais  'cccccccc-0152-0000-0000-00000000000d'
\set parrain  'cccccccc-0152-0000-0000-00000000000e'
\set double   'cccccccc-0152-0000-0000-00000000000f'
\set expert   'cccccccc-0152-0000-0000-000000000010'
\set cand     'cccccccc-0152-0000-0000-000000000011'
\set mixte    'cccccccc-0152-0000-0000-000000000012'
\set sanscase 'cccccccc-0152-0000-0000-000000000013'
\set retire   'cccccccc-0152-0000-0000-000000000014'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',    'admin-0152@example.org',    '{"role":"referent"}'),
  (:'resp',     'resp-0152@example.org',     '{"role":"referent"}'),
  (:'pilote',   'pilote-0152@example.org',   '{"role":"referent"}'),
  (:'landais',  'landais-0152@example.org',  '{"role":"referent"}'),
  (:'parrain',  'parrain-0152@example.org',  '{"role":"referent"}'),
  (:'double',   'double-0152@example.org',   '{"role":"referent"}'),
  (:'expert',   'expert-0152@example.org',   '{"role":"referent"}'),
  (:'cand',     'cand-0152@example.org',     '{"role":"referent"}'),
  (:'mixte',    'mixte-0152@example.org',    '{"role":"referent"}'),
  (:'sanscase', 'sanscase-0152@example.org', '{"role":"referent"}'),
  (:'retire',   'retire-0152@example.org',   '{"role":"referent"}')
on conflict do nothing;

-- Deux administrateurs d'HERACLES : l'un a coché ACCOMPAGNANTS, l'autre non.
update public.profil set role = 'admin' where id in (:'admin', :'sanscase');
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

select public.accompagnants_inviter(:'admin', 'resp-0152@example.org', 'Re', 'Sp', 'responsable', null, 'e-0152-1', null);
select public.accompagnants_inviter(:'admin', 'pilote-0152@example.org', 'Pi', 'Lote', 'pilote', '33', 'e-0152-2', null);
select public.accompagnants_inviter(:'admin', 'landais-0152@example.org', 'La', 'Ndais', 'pilote', '40', 'e-0152-3', null);
select public.accompagnants_inviter(:'landais', 'parrain-0152@example.org', 'Pa', 'Rrain', 'parrain', '40', 'e-0152-4', null);
-- Le même frère, coach en Gironde et parrain dans les Landes.
select public.accompagnants_inviter(:'pilote', 'double-0152@example.org', 'Do', 'Uble', 'coach', '33', 'e-0152-5', null);
select public.accompagnants_inviter(:'landais', 'double-0152@example.org', 'Do', 'Uble', 'parrain', '40', 'e-0152-6', null);
select public.accompagnants_inviter(:'admin', 'expert-0152@example.org', 'Ex', 'Pert', 'expert', '64pb', 'e-0152-7', null);
select public.accompagnants_inviter(:'pilote', 'cand-0152@example.org', 'Ca', 'Nd', 'candidat', '33', 'e-0152-8', null);
-- Candidat dans le Lot-et-Garonne, et parrain en Gironde : frère par son second rôle.
select public.accompagnants_inviter(:'admin', 'mixte-0152@example.org', 'Mi', 'Xte', 'candidat', '47', 'e-0152-9', null);
select public.accompagnants_inviter(:'pilote', 'mixte-0152@example.org', 'Mi', 'Xte', 'parrain', '33', 'e-0152-10', null);
select public.accompagnants_inviter(:'pilote', 'retire-0152@example.org', 'Re', 'Tire', 'parrain', '33', 'e-0152-11', null);

-- Les noms affichés en réunion : ceux de la fiche, posés ici sans ambiguïté.
update public.profil set prenom = 'Paul', nom = 'Pilote' where id = :'pilote';
update public.profil set prenom = 'Denis', nom = 'Double' where id = :'double';

-- Une photo pour le frère des deux départements.
insert into accompagnants.photo (profil_id, chemin) values
  (:'double', 'photos/' || :'double' || '.jpg')
on conflict do nothing;

\echo '— qui dirige a toutes les salles, dans l ordre de la commission'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000a"}';
  select public.verifier(
    (select array_agg(s.code order by s.n) from public.accompagnants_salles_de_visio() with ordinality as s (code, n))
      = array['commission', '33', '40', '47', '64pb', '64b'],
    'administrateur qui a la case : les six salles, commission d''abord');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000b"}';
  select public.verifier(
    (select array_agg(s.code order by s.n) from public.accompagnants_salles_de_visio() with ordinality as s (code, n))
      = array['commission', '33', '40', '47', '64pb', '64b'],
    'responsable : les six salles');
  select public.verifier(
    (select count(*) from public.accompagnants_entrer_en_visio('64b')) = 1,
    'responsable : entre dans la salle d''un département où il n''a pas de rôle');
commit;

\echo '— un frère a la commission et la salle de son département'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000c"}';
  select public.verifier(
    (select array_agg(s.code order by s.n) from public.accompagnants_salles_de_visio() with ordinality as s (code, n))
      = array['commission', '33'],
    'pilote de Gironde : commission et Gironde');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000e"}';
  select public.verifier(
    (select array_agg(s.code order by s.n) from public.accompagnants_salles_de_visio() with ordinality as s (code, n))
      = array['commission', '40'],
    'parrain des Landes : commission et Landes');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-000000000010"}';
  select public.verifier(
    (select array_agg(s.code order by s.n) from public.accompagnants_salles_de_visio() with ordinality as s (code, n))
      = array['commission', '64pb'],
    'expert du Pays Basque : commission et Pays Basque');
commit;

\echo '— un frère de deux départements a les deux salles'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000f"}';
  select public.verifier(
    (select array_agg(s.code order by s.n) from public.accompagnants_salles_de_visio() with ordinality as s (code, n))
      = array['commission', '33', '40'],
    'coach en Gironde et parrain dans les Landes : commission, Gironde, Landes');
commit;

\echo '— un rôle de candidat n ouvre aucune salle'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-000000000012"}';
  select public.verifier(
    (select array_agg(s.code order by s.n) from public.accompagnants_salles_de_visio() with ordinality as s (code, n))
      = array['commission', '33'],
    'candidat dans le Lot-et-Garonne et parrain en Gironde : pas la salle du Lot-et-Garonne');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('47')),
    'il n''entre pas dans la salle du département où il n''est que candidat');
commit;

\echo '— entrer : son propre compte, son nom, dans une salle qui lui est ouverte'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000c"}';
  select public.verifier(
    (select count(*) from public.accompagnants_entrer_en_visio('33')) = 1,
    'pilote de Gironde : entre dans la salle de Gironde');
  select public.verifier(
    (select e.profil_id = 'cccccccc-0152-0000-0000-00000000000c' and e.prenom = 'Paul' and e.nom = 'Pilote'
       from public.accompagnants_entrer_en_visio('33') e),
    'la porte rend son compte et son nom, ceux de sa fiche');
  select public.verifier(
    (select not e.a_photo from public.accompagnants_entrer_en_visio('commission') e),
    'sans photo posée : a_photo est faux');
  select public.verifier(
    (select count(*) from public.accompagnants_entrer_en_visio('commission')) = 1,
    'il entre dans la salle de la commission');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('40')),
    'il n''entre pas dans la salle d''un autre département');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('inconnue')),
    'une salle inconnue n''ouvre rien');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('')),
    'une salle sans nom n''ouvre rien');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio(null)),
    'sans salle nommée : rien');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('COMMISSION')),
    'le nom d''une salle ne se devine pas à la casse près');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-00000000000f"}';
  select public.verifier(
    (select e.a_photo and e.prenom = 'Denis' and e.nom = 'Double'
       from public.accompagnants_entrer_en_visio('40') e),
    'avec une photo posée : a_photo est vrai');
commit;

\echo '— les autres n ont aucune salle'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-000000000011"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_salles_de_visio()),
    'le candidat n''a aucune salle');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('commission')),
    'le candidat n''entre pas dans la salle de la commission');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('33')),
    'ni dans celle de son département');
  -- La règle interne reste fermée au navigateur.
  do $$
  begin
    perform 1 from accompagnants.salles_de_visio('cccccccc-0152-0000-0000-00000000000a');
    raise exception 'ÉCHEC — le navigateur a lu les salles d''un autre compte';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-000000000013"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_salles_de_visio()),
    'un administrateur qui n''a pas coché la commission n''a aucune salle');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('commission')),
    'et n''entre nulle part');
commit;
begin;
  set local role authenticated;
  -- Une session sans compte derrière.
  set local request.jwt.claims = '{}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_salles_de_visio()),
    'sans compte : aucune salle');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('commission')),
    'sans compte : aucune entrée');
commit;

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_salles_de_visio();
    raise exception 'ÉCHEC — anon a lu les salles de visio';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_entrer_en_visio('commission');
    raise exception 'ÉCHEC — anon est entré en visio';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— un frère retiré n a plus de salle'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-000000000014"}';
  select public.verifier(
    (select count(*) from public.accompagnants_entrer_en_visio('33')) = 1,
    'avant le retrait : il entre dans la salle de Gironde');
commit;
select public.accompagnants_retirer(:'pilote',
  (select id from accompagnants.membre where profil_id = :'retire' and role = 'parrain' and departement = '33'));
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0152-0000-0000-000000000014"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_salles_de_visio()),
    'retiré : plus aucune salle');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('33')),
    'retiré : il n''entre plus dans la salle de Gironde');
  select public.verifier(
    not exists (select 1 from public.accompagnants_entrer_en_visio('commission')),
    'ni dans celle de la commission');
commit;

\o
\echo '0152 : tout est passé'
