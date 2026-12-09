-- Tests de la migration 0131_tri_des_offres.sql.
--
-- Qui est qui :
--   · Rémi  référent — a l'écran France Travail
--
-- Ce qu'on éprouve, sur trois offres fabriquées que le mot « zz0131 » isole :
--   * sans tri, l'ordre d'avant : la plus récemment actualisée d'abord ;
--   * le tri par intitulé, entreprise, lieu et date de parution, dans les deux
--     sens, sans accents ni majuscules ;
--   * une case vide reste en fin de liste dans les deux sens ;
--   * le tri précède le découpage en pages ;
--   * un tri inconnu laisse l'ordre d'avant ;
--   * `offres_en_cours` rend exactement ce que rend la nouvelle, sans tri ;
--   * anon n'exécute pas la nouvelle fonction.
--
-- Données fabriquées, dans une transaction annulée à la fin.

\set ON_ERROR_STOP on
\o /dev/null

begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('dddddddd-0131-0000-0000-000000000001', 'remi0131@example.org', '{"role":"referent"}')
on conflict do nothing;

--  A : « Électricien », Zénith, Agen,     parue il y a 3 jours, actualisée il y a 1 jour
--  B : « boulanger »,  —,       Bordeaux, parue il y a 1 jour,  actualisée il y a 3 jours
--  C : « Charpentier », atelier, —,       parution inconnue,    actualisée il y a 2 jours
insert into public.offre_emploi (source_id, intitule, entreprise_nom, lieu_libelle,
                                 date_creation, date_actualisation) values
  ('ft-0131-a', 'Électricien zz0131', 'Zénith',  'Agen',     now() - interval '3 days', now() - interval '1 day'),
  ('ft-0131-b', 'boulanger zz0131',   null,      'Bordeaux', now() - interval '1 day',  now() - interval '3 days'),
  ('ft-0131-c', 'Charpentier zz0131', 'atelier', '  ',       null,                      now() - interval '2 days');

-- Les lettres des offres d'une page, dans l'ordre rendu : A, B ou C selon
-- l'intitulé.
create function pg_temp.ordre(le_tri text, le_sens text, limite int default 50, decalage int default 0)
returns text
language sql
as $$
  select coalesce(string_agg(case left(e->>'intitule', 1)
                               when 'É' then 'A' when 'b' then 'B' when 'C' then 'C' end,
                             '' order by n), '')
    from jsonb_array_elements(
           public.offres_en_cours_triees(null, null, limite, decalage, 'zz0131',
                                         le_tri, le_sens)->'offres')
         with ordinality as t(e, n)
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0131-0000-0000-000000000001"}', true);

-- ===========================================================================
\echo '— sans tri : l''ordre d''avant'
select public.verifier(pg_temp.ordre(null, null) = 'ACB',
  'la plus récemment actualisée d''abord');
select public.verifier(pg_temp.ordre('n''importe quoi; drop table x', 'decroissant') = 'ACB',
  'un tri inconnu laisse l''ordre d''avant');

-- ===========================================================================
\echo '— les quatre tris, dans les deux sens'
select public.verifier(pg_temp.ordre('intitule', null) = 'BCA',
  'intitulé de A à Z, sans accents ni majuscules (« Électricien » après « Charpentier »)');
select public.verifier(pg_temp.ordre('intitule', 'decroissant') = 'ACB',
  'intitulé de Z à A');
select public.verifier(pg_temp.ordre('entreprise', 'croissant') = 'CAB',
  'entreprise de A à Z, l''offre sans entreprise en dernier');
select public.verifier(pg_temp.ordre('entreprise', 'decroissant') = 'ACB',
  'entreprise de Z à A, l''offre sans entreprise toujours en dernier');
select public.verifier(pg_temp.ordre('lieu', null) = 'ABC',
  'lieu de A à Z, un lieu fait d''espaces compte pour vide');
select public.verifier(pg_temp.ordre('lieu', 'decroissant') = 'BAC',
  'lieu de Z à A, le lieu vide toujours en dernier');
select public.verifier(pg_temp.ordre('parution', null) = 'ABC',
  'la plus anciennement parue d''abord, la parution inconnue en dernier');
select public.verifier(pg_temp.ordre('parution', 'decroissant') = 'BAC',
  'la plus récemment parue d''abord, la parution inconnue toujours en dernier');

-- ===========================================================================
\echo '— le tri précède les pages'
select public.verifier(pg_temp.ordre('intitule', null, 1, 1) = 'C',
  'la deuxième page d''une offre, triée par intitulé, est la deuxième du tri');
select public.verifier(
  (public.offres_en_cours_triees(null, null, 1, 0, 'zz0131', 'lieu', null)->>'total')::int = 3,
  'le total compte toutes les offres retenues, pas la page');

-- ===========================================================================
\echo '— l''ancienne fonction rend la même chose, sans tri'
select public.verifier(
  public.offres_en_cours(null, null, 50, 0, 'zz0131')
    = public.offres_en_cours_triees(null, null, 50, 0, 'zz0131', null, null),
  'offres_en_cours rappelle offres_en_cours_triees sans tri');
reset role;

-- ===========================================================================
\echo '— les droits'
select public.verifier(
  not has_function_privilege('anon',
    'public.offres_en_cours_triees(text[], text, integer, integer, text, text, text)', 'execute'),
  'anon n''exécute pas offres_en_cours_triees');
select public.verifier(
  has_function_privilege('authenticated',
    'public.offres_en_cours_triees(text[], text, integer, integer, text, text, text)', 'execute'),
  'un compte connecté l''exécute — la fonction refuse elle-même qui n''est pas référent');

rollback;
