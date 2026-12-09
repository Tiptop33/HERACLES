-- Tests de la migration 0125_droit_du_parrain_repris_de_bubble.sql.
--
-- Deux loges : Nérac-0125, où sont les candidats, et Condom-0125, où est
-- Zoé, référente. Dans Bubble, Zoé avait présenté Eva, sous son adresse
-- écrite autrement (majuscules, blancs). Fil, lui, a déjà un parrain dans
-- HERACLES ; Gus a été présenté par quelqu'un qui n'a pas de compte.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set zoe   'aaaaaaaa-0125-0000-0000-000000000001'
\set ugo   'aaaaaaaa-0125-0000-0000-000000000002'
\set c_eva 'cccccccc-0125-0000-0000-000000000001'
\set c_fil 'cccccccc-0125-0000-0000-000000000002'
\set c_gus 'cccccccc-0125-0000-0000-000000000003'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'zoe', 'zoe0125@example.org', '{"role":"referent"}'),
  (:'ugo', 'ugo0125@example.org', '{"role":"referent"}')
on conflict (id) do nothing;

insert into public.loge (bubble_id, nom) values
  ('loge-0125-nerac', 'Nérac — 0125'),
  ('loge-0125-condom', 'Condom — 0125')
on conflict (bubble_id) do nothing;
select id as nerac from public.loge where bubble_id = 'loge-0125-nerac' \gset
select id as condom from public.loge where bubble_id = 'loge-0125-condom' \gset

insert into public.referent (bubble_id, profil_id, nom, prenom, email, loge_id) values
  ('ref-0125-zoe', :'zoe', 'ZOE', 'Zoé', 'zoe0125@example.org', :'condom'::uuid),
  ('ref-0125-ugo', :'ugo', 'UGO', 'Ugo', 'ugo0125@example.org', :'nerac'::uuid)
on conflict (bubble_id) do nothing;
select id as r_zoe from public.referent where bubble_id = 'ref-0125-zoe' \gset
select id as r_ugo from public.referent where bubble_id = 'ref-0125-ugo' \gset

insert into public.candidat (id, bubble_id, loge_id, numero, nom, prenom,
                             parrain_bubble_id, parrain_id) values
  (:'c_eva', 'cand-0125-eva', :'nerac', 1241, 'EVA', 'Eva', 'par-0125-zoe', null),
  (:'c_fil', 'cand-0125-fil', :'nerac', 1242, 'FIL', 'Fil', 'par-0125-zoe', :'r_ugo'),
  (:'c_gus', 'cand-0125-gus', :'nerac', 1243, 'GUS', 'Gus', 'par-0125-nul', null)
on conflict do nothing;

insert into public.bubble_brut (type_bubble, bubble_id, donnees) values
  ('parrain', 'par-0125-zoe', '{"_id":"par-0125-zoe","NOM":"ZOE","PRENOM":"Zoé",
     "EMAIL PARRAIN":"  ZOE0125@Example.ORG ","Created Date":"2026-02-01T09:00:00.000Z"}'),
  ('parrain', 'par-0125-nul', '{"_id":"par-0125-nul","NOM":"NUL","PRENOM":"Sans-compte",
     "EMAIL PARRAIN":"personne0125@example.org","Created Date":"2026-02-02T09:00:00.000Z"}')
on conflict (type_bubble, bubble_id) do update set donnees = excluded.donnees;

-- 0123 déplie, comme au déploiement.
select public.deverser_parrains_bubble();

\o
\echo '— Le rattachement'
select * from public.rattacher_les_parrains_bubble() \gset r_
select public.verifier(:r_rattaches >= 1, 'au moins un parrain rattaché');

select public.verifier(
  (select parrain_id = :'r_zoe'::uuid from public.candidat where id = :'c_eva'::uuid),
  'Eva : Zoé, reconnue par son adresse malgré la casse et les blancs, devient sa marraine');
select public.verifier(
  (select parrain_id = :'r_ugo'::uuid from public.candidat where id = :'c_fil'::uuid),
  'Fil garde le parrain qu''il avait dans HERACLES');
select public.verifier(
  (select parrain_id is null from public.candidat where id = :'c_gus'::uuid),
  'Gus : un parrain sans compte n''obtient rien');
select public.verifier(
  not exists (select 1 from public.parrainage
               where bubble_id like 'par-0125-%' and parrain_rattache_le is null),
  'chaque ligne examinée est marquée');

\echo '— Le droit qui en découle'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'zoe' || '"}', true);
  select public.verifier(
    exists (select 1 from public.fiche_candidat(:'c_eva'::uuid)),
    'Zoé, d''une autre loge, lit la fiche d''Eva');
  select public.verifier(
    not exists (select 1 from public.fiche_candidat(:'c_gus'::uuid)),
    'mais pas celle de Gus, qu''elle n''a pas présenté');
commit;

\echo '— Un retrait décidé par la loge tient'
update public.candidat set parrain_id = null where id = :'c_eva'::uuid;
select * from public.rattacher_les_parrains_bubble() \gset r2_
select public.verifier(:r2_examinees = 0, 'second passage : rien à examiner');
select public.verifier(
  (select parrain_id is null from public.candidat where id = :'c_eva'::uuid),
  'Eva reste sans parrain : le droit ne revient pas d''office');

\echo '— Fermé'
select public.verifier(
  not has_function_privilege('authenticated', 'public.rattacher_les_parrains_bubble()', 'execute')
  and not has_function_privilege('anon', 'public.rattacher_les_parrains_bubble()', 'execute'),
  'ni un référent ni un visiteur ne peut lancer le rattachement');
