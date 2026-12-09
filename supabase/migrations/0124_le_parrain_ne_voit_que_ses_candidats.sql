-- ---------------------------------------------------------------------------
-- 0124 — un parrain voit les candidats qu'il a présentés, pas toute leur loge
--
-- Ce que ça change : un référent qui a présenté un candidat d'une autre loge
-- lit et corrige la fiche de ce candidat, son journal, ses documents —
-- et rien d'autre de cette loge. Jusqu'ici, ce seul parrainage lui ouvrait
-- la loge entière : tous ses candidats, ses notes de suivi, ses documents.
--
-- D'OÙ VENAIT L'ÉCART
--
-- `loges_visibles()` (0006) était écrite pour une seule chose : « les loges
-- qu'elle a le droit de NOMMER » — afficher le nom de la loge d'un candidat
-- qu'on accompagne. Les migrations suivantes (0011 à 0120, une trentaine) s'en
-- sont servies comme de la liste des loges dont on voit le CONTENU. Le
-- parrain d'un seul candidat y était compté comme membre de sa loge.
--
-- L'écart restait discret tant que le parrain d'un dossier ouvert dans
-- HERACLES était le plus souvent de la même loge. Il ne l'est plus : 0125
-- rattache les parrains repris de Bubble, qui présentent des candidats de
-- toutes les loges. Il fallait le fermer avant.
--
-- LA CORRECTION
--
-- * `loges_visibles()` ne compte plus les loges où l'on n'est que parrain :
--   la sienne, et celles des candidats dont on est le RÉFÉRENT. Toutes les
--   règles qui s'appuient sur elle se resserrent d'un coup, sans les réécrire.
-- * `loges_nommables()` reprend l'ancien sens, pour la seule règle qui
--   l'avait : lire le nom de la loge (`loge_lecture_sienne`). Le parrain voit
--   toujours dans quelle loge est son candidat.
-- * Les accès du parrain à SES candidats ne passaient pas par cette fonction :
--   la règle `candidat_*_accompagnes` (0006), la fiche (`fiche_candidat`,
--   0120), le journal (`suivi_du_candidat`, 0021) et les fonctions qui en
--   découlent nomment `parrain_id` en propre. Ils restent ouverts.
--
-- Ce que ça ne change pas : le référent d'un candidat d'une autre loge garde
-- la vue de cette loge. C'est le même mécanisme, mais l'écart est petit (un
-- référent suit les candidats de sa loge) et n'a pas été demandé : il reste
-- signalé dans le registre des traitements.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. Les loges dont on voit le contenu
-- ---------------------------------------------------------------------------
create or replace function public.loges_visibles()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select r.loge_id
    from public.referent r
   where r.profil_id = auth.uid() and r.loge_id is not null
  union
  select c.loge_id
    from public.candidat c
   where c.loge_id is not null
     and c.referent_id = public.referent_courant()
$$;

comment on function public.loges_visibles() is
  'Les loges dont je vois le contenu : la mienne, et celles des candidats dont '
  'je suis le référent. Être parrain d''un candidat n''ouvre pas sa loge (0124).';

revoke all on function public.loges_visibles() from public, anon;
grant execute on function public.loges_visibles() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Les loges dont on peut lire le nom
-- ---------------------------------------------------------------------------
create or replace function public.loges_nommables()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select l from public.loges_visibles() l
  union
  select c.loge_id
    from public.candidat c
   where c.loge_id is not null
     and c.parrain_id = public.referent_courant()
$$;

comment on function public.loges_nommables() is
  'Les loges dont je peux lire le nom : celles que je vois, et celles des '
  'candidats que j''ai présentés. Le sens qu''avait loges_visibles() en 0006.';

revoke all on function public.loges_nommables() from public, anon;
grant execute on function public.loges_nommables() to authenticated;

drop policy if exists loge_lecture_sienne on public.loge;
create policy loge_lecture_sienne on public.loge
  for select
  to authenticated
  using (id in (select * from public.loges_nommables()));

-- ---------------------------------------------------------------------------
-- 3. La liste de gauche : la loge qu'on voit, plus ses propres candidats
--    Identique à 0062, à deux lignes près. Le parrain d'un candidat d'une
--    autre loge le trouvait dans la liste parce qu'il voyait toute sa loge ;
--    il l'y trouve désormais parce que c'est le sien, et lui seul.
-- ---------------------------------------------------------------------------
create or replace function public.candidats_de_la_loge()
returns table (
  id                uuid,
  numero            integer,
  nom               text,
  prenom            text,
  age               integer,
  metier            text,
  ville             text,
  cloture           text,
  archive           text,
  loge_id           uuid,
  loge_nom          text,
  referent_nom      text,
  a_une_photo       boolean,
  c_est_mon_suivi   boolean,
  sans_referent     boolean,
  famille           text,
  supprimable       boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with droit as (
    select public.est_admin() as admin,
           public.puis_je_supprimer_des_candidats() as titre,
           public.ma_loge() as loge
  )
  select c.id, c.numero, c.nom, c.prenom, c.age,
         coalesce(nullif(btrim(c.metier_libelle), ''), c.emploi_recherche),
         c.ville,
         c.cloture, c.archive,
         c.loge_id, l.nom,
         nullif(btrim(coalesce(r.prenom, '') || ' ' || coalesce(r.nom, '')), ''),
         c.photo_chemin is not null,
         coalesce(
           c.referent_id = public.referent_courant()
             or c.parrain_id = public.referent_courant(),
           false),
         c.referent_id is null,
         public.famille_de_recherche(c.type_emploi),
         -- Exactement les conditions de `supprimer_un_candidat`, dans le même
         -- ordre : ce que la liste promet, la fonction le tient.
         c.bubble_id is null
           and c.profil_id is null
           and d.titre
           and (d.admin or c.loge_id = d.loge)
    from public.candidat c
    cross join droit d
    left join public.loge l     on l.id = c.loge_id
    left join public.referent r on r.id = c.referent_id
   where d.admin
      or (c.loge_id is not null and c.loge_id in (select public.loges_visibles()))
      -- 0124 : ses propres candidats, où qu'ils soient — et non plus leur loge.
      or c.referent_id = public.referent_courant()
      or c.parrain_id  = public.referent_courant()
   order by public.rang_de_la_famille(public.famille_de_recherche(c.type_emploi)),
            c.numero asc nulls last, c.nom nulls last, c.prenom nulls last
$$;

revoke all on function public.candidats_de_la_loge() from public, anon;
grant execute on function public.candidats_de_la_loge() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. La photo suit la liste
--    Identique à 0019, avec les mêmes deux lignes : la photo d'un candidat
--    qu'on a présenté s'affiche toujours, celle de ses voisins de loge non.
-- ---------------------------------------------------------------------------
create or replace function public.chemin_photo_candidat(candidat uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select c.photo_chemin
    from public.candidat c
   where c.id = candidat
     and c.photo_chemin is not null
     and (public.est_admin()
       or (c.loge_id is not null and c.loge_id in (select public.loges_visibles()))
       or c.referent_id = public.referent_courant()
       or c.parrain_id  = public.referent_courant())
$$;

revoke all on function public.chemin_photo_candidat(uuid) from public, anon;
grant execute on function public.chemin_photo_candidat(uuid) to authenticated;
