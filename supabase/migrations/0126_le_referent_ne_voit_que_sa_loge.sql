-- ---------------------------------------------------------------------------
-- 0126 — un référent voit sa loge, et ses propres candidats d'ailleurs
--
-- Ce que ça change : le référent d'un candidat rattaché à une autre loge lit
-- et corrige ce candidat — sa fiche, sa photo, ses documents, son suivi — et
-- rien d'autre de cette loge. Jusqu'ici, suivre un seul candidat d'une autre
-- loge ouvrait cette loge entière : ses autres candidats, ses documents, ses
-- notes de suivi.
--
-- LA SUITE DE 0124
--
-- 0124 a retiré de `loges_visibles()` les loges où l'on n'est que parrain. Le
-- même mécanisme valait pour le référent : la fonction comptait aussi les
-- loges des candidats qu'on suit, et une trentaine de règles s'en servent
-- pour ouvrir le contenu d'une loge. 0124 l'avait laissé, faute de demande ;
-- il est demandé le 9 décembre 2026.
--
-- * `loges_visibles()` ne retient plus que SA loge.
-- * `loges_nommables()` (0124) garde le droit de lire le NOM de la loge d'un
--   candidat qu'on suit ou qu'on a présenté : ce qu'il perd par la première,
--   il le regagne ici, sans plus.
-- * L'accès à SES candidats ne dépendait pas de la loge : la règle
--   `candidat_*_accompagnes` (0006), la fiche, le journal, le CV anonyme, la
--   liste de gauche et la photo (0124) nomment `referent_id` en propre.
--
-- Ce qui se ferme pour lui, dans l'autre loge : ses autres candidats, ses
-- documents de commission, ses chiffres d'accueil, ses demandes en attente,
-- son annuaire — tout ce qui se lit « par loge ».
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. Les loges dont on voit le contenu : la sienne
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
$$;

comment on function public.loges_visibles() is
  'Les loges dont je vois le contenu : la mienne. Suivre ou présenter un '
  'candidat d''une autre loge ouvre ce candidat, pas sa loge (0124, 0126).';

revoke all on function public.loges_visibles() from public, anon;
grant execute on function public.loges_visibles() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Les loges dont on peut lire le nom : la sienne, et celles de ses candidats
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
     and (c.referent_id = public.referent_courant()
       or c.parrain_id  = public.referent_courant())
$$;

comment on function public.loges_nommables() is
  'Les loges dont je peux lire le nom : la mienne, et celles des candidats que '
  'je suis ou que j''ai présentés. Le sens qu''avait loges_visibles() en 0006.';

revoke all on function public.loges_nommables() from public, anon;
grant execute on function public.loges_nommables() to authenticated;
