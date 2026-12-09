-- ---------------------------------------------------------------------------
-- 0125 — le parrain qui est aussi référent retrouve ses dossiers de Bubble
--
-- Ce que ça change : un référent d'HERACLES qui avait présenté des candidats
-- dans Bubble en devient le parrain au sens de la RLS. Il lit leur fiche et
-- la corrige, comme il le fait déjà pour les candidats qu'il présente depuis
-- HERACLES (`presenter_un_candidat`, 0057 puis 0083).
--
-- LA RÈGLE, LA MÊME QUE DANS HERACLES
--
-- Le parrain est reconnu par l'adresse à laquelle il a été invité — dans
-- Bubble, `EMAIL PARRAIN`, saisie par le référent qui a créé la fiche
-- `parrain`, et reprise dans `parrainage.parrain_email` par 0123. Un référent
-- dont la fiche porte cette adresse devient `candidat.parrain_id` ; s'ils
-- sont plusieurs, le plus ancien, comme dans `presenter_un_candidat`.
--
-- CE QUI NE CHANGE PAS
--
-- * Un candidat qui a déjà un parrain dans HERACLES le garde : seule une case
--   vide est remplie. Un parrain retiré à la main reste donc retiré tant que
--   personne ne relance ce rattachement ; il ne l'est pas à chaque
--   déploiement, voir plus bas.
-- * Les dossiers ouverts dans HERACLES ne sont pas touchés : seules les
--   lignes `parrainage` reprises de Bubble (`bubble_id` renseigné) comptent.
-- * Un parrain qui n'a pas de fiche de référent n'obtient rien : ce droit
--   suppose un compte.
--
-- UNE FOIS, PAS À CHAQUE DÉPLOIEMENT
--
-- Le serveur rejoue toutes les migrations à chaque déploiement. Un droit qui
-- se redonnerait seul défairait en silence un retrait décidé par la loge. Le
-- rattachement est donc noté dans `parrainage.parrain_rattache_le` : une ligne
-- déjà rattachée ne l'est plus jamais d'office. La reprise
-- (`reprendre-bubble.sh`, passe 8) l'appelle pour les seules lignes neuves.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. La trace du rattachement
-- ---------------------------------------------------------------------------
alter table public.parrainage add column if not exists parrain_rattache_le timestamptz;

comment on column public.parrainage.parrain_rattache_le is
  'Pour une ligne reprise de Bubble : quand le rattachement du parrain à un '
  'référent a été tenté (0125). Renseignée, la ligne n''est plus jamais '
  'rattachée d''office, même si le parrain a été retiré depuis.';

-- ---------------------------------------------------------------------------
-- 2. Rattacher
-- ---------------------------------------------------------------------------
create or replace function public.rattacher_les_parrains_bubble()
returns table (
  /** Lignes reprises examinées pour la première fois. */
  examinees      bigint,
  /** Candidats dont le parrain est désormais un référent. */
  rattaches      bigint,
  /** Lignes dont le candidat avait déjà un parrain : laissé tel quel. */
  deja_parraines bigint,
  /** Lignes dont l'adresse ne correspond à aucun référent. */
  sans_referent  bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  n_examinees bigint;
  n_rattaches bigint;
  n_deja      bigint;
  n_sans      bigint;
begin
  create temporary table if not exists pg_temp.parrain_a_rattacher (
    parrainage_id uuid,
    candidat_id   uuid,
    referent_id   uuid,
    deja          boolean
  ) on commit drop;
  truncate pg_temp.parrain_a_rattacher;

  insert into pg_temp.parrain_a_rattacher
  select p.id,
         p.candidat_id,
         (select r.id
            from public.referent r
           where r.email is not null
             and p.parrain_email is not null
             and lower(btrim(r.email)) = lower(btrim(p.parrain_email))
           order by r.cree_le, r.id
           limit 1),
         c.parrain_id is not null
    from public.parrainage p
    join public.candidat c on c.id = p.candidat_id
   where p.bubble_id is not null
     and p.parrain_rattache_le is null;

  -- Un candidat présenté par plusieurs fiches `parrain` : la plus ancienne
  -- l'emporte, et une seule.
  with choisi as (
    select distinct on (a.candidat_id) a.candidat_id, a.referent_id
      from pg_temp.parrain_a_rattacher a
      join public.parrainage p on p.id = a.parrainage_id
     where a.referent_id is not null and not a.deja
     order by a.candidat_id, p.cree_le, p.id
  ),
  pose as (
    update public.candidat c
       set parrain_id = choisi.referent_id
      from choisi
     where c.id = choisi.candidat_id
       and c.parrain_id is null
    returning c.id
  )
  select count(*) into n_rattaches from pose;

  update public.parrainage p
     set parrain_rattache_le = now()
    from pg_temp.parrain_a_rattacher a
   where p.id = a.parrainage_id;

  select count(*),
         count(*) filter (where deja),
         count(*) filter (where referent_id is null and not deja)
    into n_examinees, n_deja, n_sans
    from pg_temp.parrain_a_rattacher;

  return query select n_examinees, n_rattaches, n_deja, n_sans;
end;
$$;

comment on function public.rattacher_les_parrains_bubble() is
  'Fait du référent dont l''adresse est celle du parrain de Bubble le parrain '
  'du dossier (RLS), une seule fois par ligne reprise, et seulement si le '
  'candidat n''en a pas. Réservée à l''exploitation.';

revoke all on function public.rattacher_les_parrains_bubble() from public, anon, authenticated;
grant execute on function public.rattacher_les_parrains_bubble() to service_role;

-- ---------------------------------------------------------------------------
-- 3. Une fois, pour les lignes déjà reprises par 0123
--    Les suivantes : celles que la reprise ajoute, au même passage.
-- ---------------------------------------------------------------------------
do $$
begin
  perform public.rattacher_les_parrains_bubble();
end
$$;
