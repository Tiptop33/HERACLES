-- Tests de la migration 0130_parrains_par_referent_et_par_loge.sql.
--
-- Une loge, Fleurance-0130. Léa invite Paul, qui présente Bob ; Bob est suivi
-- par Max. Une invitation de Léa reste sans réponse. Un dossier de Mirande,
-- autre loge, présenté par Paul : Léa ne voit pas son candidat.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set lea   'aaaaaaaa-0130-0000-0000-000000000001'
\set max   'aaaaaaaa-0130-0000-0000-000000000002'
\set c_bob 'cccccccc-0130-0000-0000-000000000001'
\set c_eve 'cccccccc-0130-0000-0000-000000000002'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'lea', 'lea0130@example.org', '{"role":"referent"}'),
  (:'max', 'max0130@example.org', '{"role":"referent"}')
on conflict (id) do nothing;

insert into public.loge (bubble_id, nom) values
  ('loge-0130-fleurance', 'Fleurance — 0130'),
  ('loge-0130-mirande', 'Mirande — 0130')
on conflict (bubble_id) do nothing;
select id as fleurance from public.loge where bubble_id = 'loge-0130-fleurance' \gset
select id as mirande from public.loge where bubble_id = 'loge-0130-mirande' \gset

insert into public.referent (bubble_id, profil_id, nom, prenom, email, loge_id) values
  ('ref-0130-lea', :'lea', 'LEA', 'Léa', 'lea0130@example.org', :'fleurance'::uuid),
  ('ref-0130-max', :'max', 'MAX', 'Max', 'max0130@example.org', :'fleurance'::uuid)
on conflict (bubble_id) do nothing;
select id as r_lea from public.referent where bubble_id = 'ref-0130-lea' \gset
select id as r_max from public.referent where bubble_id = 'ref-0130-max' \gset

insert into public.candidat (id, loge_id, numero, nom, prenom, referent_id) values
  (:'c_bob', :'fleurance', 1301, 'BOB', 'Bob', :'r_max'),
  (:'c_eve', :'mirande',   1302, 'EVE', 'Eve', :'r_max')
on conflict do nothing;

delete from public.parrainage where loge_id in (:'fleurance', :'mirande');
insert into public.parrainage
  (loge_id, envoye_par, parrain_email, jeton_parrain_empreinte, presente_le, candidat_id, cree_le)
values
  (:'fleurance', :'r_lea', 'paul0130@example.org', 'empreinte-0130-a', now(), :'c_bob', '2026-10-01'),
  (:'fleurance', :'r_lea', 'paul0130@example.org', 'empreinte-0130-b', null, null, '2026-11-01'),
  -- Une ligne de la loge de Léa dont le candidat est passé à Mirande.
  (:'fleurance', null, 'paul0130@example.org', 'empreinte-0130-c', now(), :'c_eve', '2026-09-01');

\o
\echo '— Léa, référente de Fleurance'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'lea' || '"}', true);

  select public.verifier(
    (select envoye_par_id = :'r_lea'::uuid and candidat_referent_id = :'r_max'::uuid
            and candidat_referent_nom = 'Max MAX'
       from public.les_parrains() where candidat_id = :'c_bob'::uuid),
    'l''auteur de l''invitation et le référent du candidat, par leur identifiant');
  select public.verifier(
    (select bool_and(loge_id = :'fleurance'::uuid and loge_nom = 'Fleurance — 0130')
       from public.les_parrains() where parrain_email = 'paul0130@example.org'),
    'la loge du dossier, par son identifiant');
  select public.verifier(
    (select envoye_par_id = :'r_lea'::uuid and candidat_referent_id is null
       from public.les_parrains()
      where candidat_id is null and presente_le is null and parrain_email = 'paul0130@example.org'),
    'une invitation sans réponse : un auteur, pas encore de référent');
  select public.verifier(
    (select count(*) = 1 from public.les_parrains()
      where candidat_id is null and presente_le is not null
        and candidat_referent_nom is null and candidat_referent_id is null),
    'un candidat hors de sa vue : ni son nom, ni son référent');
commit;

\echo '— Toujours fermé'
select public.verifier(
  not has_function_privilege('anon', 'public.les_parrains()', 'execute'),
  'un visiteur ne lit pas le tableau');
