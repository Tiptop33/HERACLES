-- ---------------------------------------------------------------------------
-- 0131 — trier les offres de France Travail
--
-- Ce que ça change : l'écran « France Travail » se trie par date de parution,
-- par intitulé, par entreprise ou par lieu, dans un sens ou dans l'autre
-- (demande du 9 décembre 2026, comme la liste des candidats et le tableau des
-- parrains). Sans tri choisi, l'ordre ne change pas : la plus récemment
-- actualisée d'abord.
--
-- Pourquoi en base : la liste compte des milliers d'offres, cinquante par
-- page. Trier la page affichée ne rangerait que ces cinquante-là ; le tri doit
-- précéder le découpage en pages.
--
-- Pourquoi une fonction de plus, `offres_en_cours_triees`, plutôt que deux
-- paramètres de plus à `offres_en_cours` : une même fonction ne peut pas
-- exister sous deux signatures dont l'une prolonge l'autre par des valeurs
-- par défaut — l'appel deviendrait ambigu —, et les migrations se rejouent
-- toutes à chaque déploiement : 0115 recréerait l'ancienne signature à côté
-- de la nouvelle. `offres_en_cours` garde donc sa signature et ne fait plus
-- que rappeler la nouvelle, sans tri : un seul corps à tenir.
--
--   · le_tri   : 'parution' (date de parution, `date_creation`), 'intitule',
--                'entreprise' ou 'lieu' ; toute autre valeur, ou null : l'ordre
--                d'avant ;
--   · le_sens  : 'decroissant' renverse ; toute autre valeur : croissant.
--
-- Les textes se comparent sans accents ni majuscules (`naf_sans_accent`). Une
-- case vide reste en fin de liste dans les deux sens ; à égalité, l'ordre
-- d'avant départage.
--
-- Accès : inchangé — référents et administration, comme l'écran. Rejouable :
-- `create or replace`, sans changement de signature ni de type de retour.
-- ---------------------------------------------------------------------------

create or replace function public.offres_en_cours_triees(
  les_departements text[]  default null,
  le_secteur       text    default null,
  limite           integer default 50,
  decalage         integer default 0,
  la_recherche     text    default null,
  le_tri           text    default null,
  le_sens          text    default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  resultat jsonb;
  mots     text[] := public.mots_d_une_recherche(la_recherche);
  tri      text   := case when le_tri in ('parution', 'intitule', 'entreprise', 'lieu')
                          then le_tri end;
  montant  boolean := coalesce(le_sens, '') <> 'decroissant';
begin
  if not public.est_referent_ou_admin() then
    raise exception 'Les offres sont réservées aux référents'
      using errcode = 'insufficient_privilege';
  end if;

  with retenues as (
    select o.id, o.intitule, o.entreprise_nom, o.lieu_libelle, o.type_contrat_libelle,
           o.type_offre, o.date_creation,
           coalesce(o.date_actualisation, o.date_creation) as quand,
           -- La clé du tri choisi : un texte sans accents, ou une date. Vide
           -- (null) quand il n'y a rien à comparer — elle ira en fin de liste.
           case tri
             when 'intitule'   then nullif(btrim(public.naf_sans_accent(o.intitule)), '')
             when 'entreprise' then nullif(btrim(public.naf_sans_accent(o.entreprise_nom)), '')
             when 'lieu'       then nullif(btrim(public.naf_sans_accent(o.lieu_libelle)), '')
           end as cle_texte,
           case when tri = 'parution' then o.date_creation end as cle_date
      from public.offre_emploi o
     where o.origine = 'france_travail'
       and coalesce(o.date_actualisation, o.date_creation) > now() - interval '30 days'
       and (coalesce(cardinality(les_departements), 0) = 0
            or public.departement_d_une_offre(o.departement, o.lieu_code_postal,
                                           o.lieu_code_insee, o.lieu_libelle)
               = any (les_departements))
       and (nullif(btrim(le_secteur), '') is null
            or public.section_naf_d_une_offre(o.code_naf) = btrim(le_secteur))
       and (cardinality(mots) = 0
            or o.texte_cherche like all (mots))
  ),
  rangees as (
    -- Une seule expression d'ordre, numérotée : la page et le tableau JSON
    -- suivent le même rang, sans le réécrire deux fois.
    select r.*,
           row_number() over (
             order by
               case when montant     then r.cle_texte end asc  nulls last,
               case when not montant then r.cle_texte end desc nulls last,
               case when montant     then r.cle_date  end asc  nulls last,
               case when not montant then r.cle_date  end desc nulls last,
               r.quand desc, r.id) as rang
      from retenues r
  ),
  la_page as (
    select g.* from rangees g
     order by g.rang
     limit least(greatest(coalesce(limite, 50), 1), 200)
    offset greatest(coalesce(decalage, 0), 0)
  )
  select jsonb_build_object(
           'total', (select count(*) from retenues),
           'offres', coalesce(
             (select jsonb_agg(jsonb_build_object(
                       'id', p.id, 'intitule', p.intitule, 'entreprise_nom', p.entreprise_nom,
                       'lieu_libelle', p.lieu_libelle,
                       'type_contrat_libelle', p.type_contrat_libelle,
                       'type_offre', p.type_offre,
                       'date_creation', p.date_creation)
                     order by p.rang)
                from la_page p),
             '[]'::jsonb))
    into resultat;

  return resultat;
end
$$;

comment on function public.offres_en_cours_triees(text[], text, integer, integer, text, text, text) is
  'Une page des offres de France Travail en cours — l''écran France Travail —, '
  'filtrées comme par offres_en_cours, et triées par date de parution, '
  'intitulé, entreprise ou lieu, dans un sens ou dans l''autre (0131). Sans '
  'tri : la plus récemment actualisée d''abord. Réservée aux référents et à '
  'l''administration ; 200 lignes par page au plus.';

revoke all on function public.offres_en_cours_triees(text[], text, integer, integer, text, text, text)
  from public, anon;
grant execute on function public.offres_en_cours_triees(text[], text, integer, integer, text, text, text)
  to authenticated, service_role;

-- L'ancienne fonction garde sa signature et ses droits (0115) : elle rappelle
-- la nouvelle, sans tri. Même résultat qu'avant, un seul corps à tenir.
create or replace function public.offres_en_cours(
  les_departements text[]  default null,
  le_secteur       text    default null,
  limite           integer default 50,
  decalage         integer default 0,
  la_recherche     text    default null)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select public.offres_en_cours_triees(les_departements, le_secteur, limite, decalage,
                                       la_recherche, null, null)
$$;

comment on function public.offres_en_cours(text[], text, integer, integer, text) is
  'Une page des offres de France Travail en cours, sans tri choisi : rappelle '
  'offres_en_cours_triees (0131). Réservée aux référents et à '
  'l''administration ; 200 lignes par page au plus.';

revoke all on function public.offres_en_cours(text[], text, integer, integer, text) from public, anon;
grant execute on function public.offres_en_cours(text[], text, integer, integer, text)
  to authenticated, service_role;
