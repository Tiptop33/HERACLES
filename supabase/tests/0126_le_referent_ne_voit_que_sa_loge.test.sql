-- Tests de la migration 0126_le_referent_ne_voit_que_sa_loge.sql.
--
-- Deux loges : Mirande-0126, celle de Rob, et Vic-0126, celle de Sue. Rob est
-- le référent de Kim, candidate rattachée à Vic. Vic compte aussi Lou, que
-- suit Sue, et range un compte rendu.
--
-- Rob suit Kim — sa fiche, sa photo, le nom de sa loge — et ne voit rien
-- d'autre de Vic. Sue voit toute sa loge, comme avant.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set rob   'aaaaaaaa-0126-0000-0000-000000000001'
\set sue   'aaaaaaaa-0126-0000-0000-000000000002'
\set c_kim 'cccccccc-0126-0000-0000-000000000001'
\set c_lou 'cccccccc-0126-0000-0000-000000000002'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'rob', 'rob0126@example.org', '{"role":"referent"}'),
  (:'sue', 'sue0126@example.org', '{"role":"referent"}')
on conflict (id) do nothing;

insert into public.loge (bubble_id, nom) values
  ('loge-0126-mirande', 'Mirande — 0126'),
  ('loge-0126-vic', 'Vic — 0126')
on conflict (bubble_id) do nothing;
select id as mirande from public.loge where bubble_id = 'loge-0126-mirande' \gset
select id as vic from public.loge where bubble_id = 'loge-0126-vic' \gset

insert into public.referent (bubble_id, profil_id, nom, prenom, email, loge_id) values
  ('ref-0126-rob', :'rob', 'ROB', 'Rob', 'rob0126@example.org', :'mirande'::uuid),
  ('ref-0126-sue', :'sue', 'SUE', 'Sue', 'sue0126@example.org', :'vic'::uuid)
on conflict (bubble_id) do nothing;
select id as r_rob from public.referent where bubble_id = 'ref-0126-rob' \gset
select id as r_sue from public.referent where bubble_id = 'ref-0126-sue' \gset

insert into public.candidat (id, loge_id, numero, nom, prenom, referent_id, photo_chemin) values
  (:'c_kim', :'vic', 1261, 'KIM', 'Kim', :'r_rob', 'candidat/photo/kim0126.jpg'),
  (:'c_lou', :'vic', 1262, 'LOU', 'Lou', :'r_sue', 'candidat/photo/lou0126.jpg')
on conflict do nothing;

insert into public.document (bubble_id, loge_id, type_document)
values ('doc-0126-cr', :'vic', 'compte-rendu')
on conflict do nothing;

\o
\echo '— Rob, référent de Kim, d''une autre loge'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'rob' || '"}', true);

  select public.verifier(
    (select array_agg(l) from public.loges_visibles() l) = array[:'mirande'::uuid],
    'il ne voit le contenu que de sa loge');
  select public.verifier(
    exists (select 1 from public.loge where id = :'vic'::uuid),
    'il lit toujours le nom de la loge de Kim');

  select public.verifier(
    exists (select 1 from public.candidats_de_la_loge() where id = :'c_kim'::uuid)
    and not exists (select 1 from public.candidats_de_la_loge() where id = :'c_lou'::uuid),
    'sa liste : Kim, pas Lou');
  select public.verifier(
    exists (select 1 from public.fiche_candidat(:'c_kim'::uuid))
    and not exists (select 1 from public.fiche_candidat(:'c_lou'::uuid)),
    'la fiche de Kim, pas celle de Lou');
  select public.verifier(
    public.chemin_photo_candidat(:'c_kim'::uuid) is not null
    and public.chemin_photo_candidat(:'c_lou'::uuid) is null,
    'la photo de Kim, pas celle de Lou');
  select public.verifier(
    not exists (select 1 from public.document where bubble_id = 'doc-0126-cr'),
    'les documents de Vic lui sont fermés');
  select public.verifier(
    not exists (select 1 from public.annuaire_referents() where id = :'r_sue'::uuid),
    'l''annuaire de Vic aussi');
commit;

\echo '— Sue, référente de Vic : rien ne change'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'sue' || '"}', true);

  select public.verifier(
    (select count(*) from public.candidats_de_la_loge()
      where id in (:'c_kim'::uuid, :'c_lou'::uuid)) = 2,
    'elle voit Kim et Lou');
  select public.verifier(
    exists (select 1 from public.document where bubble_id = 'doc-0126-cr'),
    'et les documents de sa loge');
commit;

-- Le serveur rejoue toutes les migrations à chaque déploiement, sur une base
-- qui porte des données : 0006 repose l'ancienne règle, 0124 puis 0126 la
-- resserrent. Rejouer ces trois-là ici.
\echo '— Rejouer 0006, 0124 et 0126 sur une base qui porte des données'
\o /dev/null
\ir ../migrations/0006_espace_referent.sql
\ir ../migrations/0124_le_parrain_ne_voit_que_ses_candidats.sql
\ir ../migrations/0126_le_referent_ne_voit_que_sa_loge.sql
\o
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'rob' || '"}', true);
  select public.verifier(
    exists (select 1 from public.candidats_de_la_loge() where id = :'c_kim'::uuid)
    and not exists (select 1 from public.candidats_de_la_loge() where id = :'c_lou'::uuid),
    'après le rejeu, Rob voit toujours Kim, et toujours pas Lou');
commit;
