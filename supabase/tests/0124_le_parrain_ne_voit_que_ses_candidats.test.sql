-- Tests de la migration 0124_le_parrain_ne_voit_que_ses_candidats.sql.
--
-- Deux loges : Auch-0124, celle de Pia, et Lectoure-0124, celle de Noé. Pia a
-- présenté Ida, candidate de Lectoure. Lectoure suit aussi Jim, que Pia n'a
-- jamais présenté, et range un compte rendu.
--
-- Pia lit Ida — sa fiche, sa photo, son nom de loge — et rien d'autre de
-- Lectoure. Noé, référent de Lectoure, voit toute sa loge comme avant.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set pia   'aaaaaaaa-0124-0000-0000-000000000001'
\set noe   'aaaaaaaa-0124-0000-0000-000000000002'
\set c_ida 'cccccccc-0124-0000-0000-000000000001'
\set c_jim 'cccccccc-0124-0000-0000-000000000002'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'pia', 'pia0124@example.org', '{"role":"referent"}'),
  (:'noe', 'noe0124@example.org', '{"role":"referent"}')
on conflict (id) do nothing;

insert into public.loge (bubble_id, nom) values
  ('loge-0124-auch', 'Auch — 0124'),
  ('loge-0124-lectoure', 'Lectoure — 0124')
on conflict (bubble_id) do nothing;
select id as auch from public.loge where bubble_id = 'loge-0124-auch' \gset
select id as lectoure from public.loge where bubble_id = 'loge-0124-lectoure' \gset

insert into public.referent (bubble_id, profil_id, nom, prenom, email, loge_id) values
  ('ref-0124-pia', :'pia', 'PIA', 'Pia', 'pia0124@example.org', :'auch'::uuid),
  ('ref-0124-noe', :'noe', 'NOE', 'Noé', 'noe0124@example.org', :'lectoure'::uuid)
on conflict (bubble_id) do nothing;
select id as r_pia from public.referent where bubble_id = 'ref-0124-pia' \gset
select id as r_noe from public.referent where bubble_id = 'ref-0124-noe' \gset

insert into public.candidat (id, loge_id, numero, nom, prenom, referent_id, parrain_id, photo_chemin) values
  (:'c_ida', :'lectoure', 1241, 'IDA', 'Ida', :'r_noe', :'r_pia', 'candidat/photo/ida0124.jpg'),
  (:'c_jim', :'lectoure', 1242, 'JIM', 'Jim', :'r_noe', null,    'candidat/photo/jim0124.jpg')
on conflict do nothing;

insert into public.document (bubble_id, loge_id, type_document)
values ('doc-0124-cr', :'lectoure', 'compte-rendu')
on conflict do nothing;

\o
\echo '— Pia, marraine d''Ida, d''une autre loge'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'pia' || '"}', true);

  select public.verifier(
    not (:'lectoure'::uuid in (select public.loges_visibles())),
    'la loge d''Ida ne lui est plus ouverte');
  select public.verifier(
    exists (select 1 from public.loge where id = :'lectoure'::uuid),
    'elle en lit toujours le nom');

  select public.verifier(
    exists (select 1 from public.candidats_de_la_loge() where id = :'c_ida'::uuid),
    'Ida est dans sa liste');
  select public.verifier(
    not exists (select 1 from public.candidats_de_la_loge() where id = :'c_jim'::uuid),
    'Jim n''y est plus');

  select public.verifier(
    exists (select 1 from public.fiche_candidat(:'c_ida'::uuid)),
    'elle lit la fiche d''Ida');
  select public.verifier(
    not exists (select 1 from public.fiche_candidat(:'c_jim'::uuid)),
    'mais plus celle de Jim');

  select public.verifier(
    public.chemin_photo_candidat(:'c_ida'::uuid) = 'candidat/photo/ida0124.jpg',
    'la photo d''Ida s''affiche');
  select public.verifier(
    public.chemin_photo_candidat(:'c_jim'::uuid) is null,
    'celle de Jim non');

  select public.verifier(
    not exists (select 1 from public.document where bubble_id = 'doc-0124-cr'),
    'les documents de Lectoure lui sont fermés');

  select public.verifier(
    exists (select 1 from public.candidat where id = :'c_ida'::uuid)
    and not exists (select 1 from public.candidat where id = :'c_jim'::uuid),
    'la table elle-même : Ida, pas Jim');
commit;

\echo '— Noé, référent de Lectoure : rien ne change'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'noe' || '"}', true);

  select public.verifier(
    (select count(*) from public.candidats_de_la_loge()
      where id in (:'c_ida'::uuid, :'c_jim'::uuid)) = 2,
    'il voit Ida et Jim');
  select public.verifier(
    exists (select 1 from public.fiche_candidat(:'c_jim'::uuid)),
    'il lit la fiche de Jim');
  select public.verifier(
    exists (select 1 from public.document where bubble_id = 'doc-0124-cr'),
    'et les documents de sa loge');
commit;
