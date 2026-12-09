-- ---------------------------------------------------------------------------
-- 0128 — les présentations des parrains qui ont présenté plusieurs candidats
--
-- Ce que ça change : la présentation qu'un parrain de Bubble a faite (lien de
-- parenté, appartenance connue, « peut se dévoiler », urgence et son motif)
-- arrive sur la fiche du bon candidat, y compris quand ce parrain en a
-- présenté plusieurs. Les candidats qui avaient reçu la présentation d'un
-- autre la perdent.
--
-- CE QUE BUBBLE A GARDÉ
--
-- Une fiche `parrain` ne garde qu'une présentation : la dernière. Chaque
-- nouvelle présentation récrivait la fiche, et la précédente est perdue dans
-- Bubble même — elle ne se retrouve nulle part. Relevé du 9 décembre 2026 sur
-- les 12 parrains partagés : la dernière modification de la fiche tombe, à
-- chaque fois, de 0 à 5 minutes avant la création du dernier candidat
-- présenté. C'est lui que la présentation décrit.
--
-- POURQUOI 0123 SE TROMPAIT
--
-- 0123 se fiait à `NUM-CANDIT-PARRAIN`. Ce champ désigne le PREMIER candidat
-- présenté et n'est pas remis à jour : pour deux parrains, il désignait un
-- candidat alors que la présentation était celle d'un autre. Et quand il était
-- vide, 0123 ne donnait la présentation à personne.
--
-- LA RÈGLE
--
-- `candidat_de_la_presentation_bubble()` : le seul candidat du parrain ; s'il
-- en a plusieurs, celui qui a été créé autour de la dernière modification de
-- la fiche (de 2 minutes avant à 15 minutes après, le plus proche) ; à
-- défaut, celui que `NUM-CANDIT-PARRAIN` désigne.
--
-- LA CORRECTION, UNE FOIS
--
-- `revoir_les_presentations_bubble()`, pour chaque ligne reprise par 0123 :
-- * le candidat que 0123 avait désigné à tort perd chaque valeur qui est
--   encore exactement celle de Bubble. Une valeur corrigée depuis reste ;
-- * le bon candidat reçoit la présentation dans ses cases vides.
-- Chaque ligne revue est marquée (`presentation_revue_le`) : une case vidée
-- ensuite ne se remplit plus au déploiement suivant. Les lignes que la
-- reprise ajoute naissent marquées, déjà écrites selon la règle.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. La trace de la revue
-- ---------------------------------------------------------------------------
alter table public.parrainage add column if not exists presentation_revue_le timestamptz;

comment on column public.parrainage.presentation_revue_le is
  'Pour une ligne reprise de Bubble : quand sa présentation a été attribuée '
  'selon la règle de 0128. Renseignée, elle n''est plus revue.';

-- Une trace de la reprise, pas une donnée : elle ne doit pas dater la ligne
-- dans le tableau des parrains (0127). Même chose pour la trace du
-- rattachement (0125). Identique à 0127, à ces deux clés près.
create or replace function public.parrainage_avant_modification()
returns trigger
language plpgsql
as $$
begin
  if (to_jsonb(new) - 'ouvertures' - 'premiere_ouverture_le'
                    - 'derniere_ouverture_le' - 'modifie_le'
                    - 'presentation_revue_le' - 'parrain_rattache_le')
     is distinct from
     (to_jsonb(old) - 'ouvertures' - 'premiere_ouverture_le'
                    - 'derniere_ouverture_le' - 'modifie_le'
                    - 'presentation_revue_le' - 'parrain_rattache_le')
  then
    new.modifie_le := now();
  else
    new.modifie_le := old.modifie_le;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. À quel candidat la présentation d'une fiche `parrain` se rapporte
-- ---------------------------------------------------------------------------
create or replace function public.candidat_de_la_presentation_bubble(fiche_parrain text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  with fiche as (
    select b.donnees as d,
           nullif(b.donnees->>'Modified Date', '')::timestamptz as modifiee_le
      from public.bubble_brut b
     where b.type_bubble = 'parrain' and b.bubble_id = fiche_parrain
  ),
  candidats as (
    select c.id, c.bubble_id, c.cree_le
      from public.candidat c
     where c.parrain_bubble_id = fiche_parrain
  )
  select case
    when (select count(*) from candidats) = 1 then (select id from candidats)
    else coalesce(
      -- Créé autour de la dernière modification de la fiche.
      (select c.id
         from candidats c, fiche f
        where c.cree_le between f.modifiee_le - interval '2 minutes'
                            and f.modifiee_le + interval '15 minutes'
        order by abs(extract(epoch from c.cree_le - f.modifiee_le)), c.id
        limit 1),
      -- À défaut, celui que la fiche désigne.
      (select c.id
         from candidats c, fiche f
        where c.bubble_id = nullif(btrim(f.d->>'NUM-CANDIT-PARRAIN'), '')
        limit 1))
  end
$$;

comment on function public.candidat_de_la_presentation_bubble(text) is
  'Le candidat que décrit la présentation d''une fiche `parrain` de Bubble : '
  'le seul du parrain, ou celui créé autour de la dernière modification de la '
  'fiche, ou celui qu''elle désigne. Null si rien ne permet de le dire.';

revoke all on function public.candidat_de_la_presentation_bubble(text) from public, anon, authenticated;
grant execute on function public.candidat_de_la_presentation_bubble(text) to service_role;

-- ---------------------------------------------------------------------------
-- 3. La reprise suit la nouvelle règle
--    Identique à 0123, à deux endroits près : le choix du candidat qui reçoit
--    la présentation, et la ligne neuve marquée comme revue.
-- ---------------------------------------------------------------------------
create or replace function public.deverser_parrains_bubble()
returns table (
  /** Fiches `parrain` présentes dans bubble_brut. */
  fiches                    bigint,
  /** Lignes de parrainage écrites — créées ou rafraîchies. */
  deverses                  bigint,
  /** Parmi elles, celles qui n'existaient pas. */
  crees                     bigint,
  /** Candidats dont la présentation a été complétée. */
  presentations             bigint,
  /** Candidats laissés de côté : un parrainage HERACLES les couvre déjà. */
  deja_dans_heracles        bigint,
  /** Candidats laissés de côté : ni leur fiche ni le parrain ne donnent de loge. */
  sans_loge                 bigint,
  /** Candidats dont le PARRAIN-candidat ne désigne aucune fiche `parrain`. */
  sans_fiche                bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  n_fiches     bigint;
  n_ecrits     bigint;
  n_crees      bigint;
  n_present    bigint;
  n_heracles   bigint;
  n_sans_loge  bigint;
  n_sans_fiche bigint;
begin
  select count(*) into n_fiches
    from public.bubble_brut b where b.type_bubble = 'parrain';

  -- Les couples (fiche parrain, candidat), et ce qu'il faut pour les écrire.
  create temporary table if not exists pg_temp.parrain_repris (
    bubble_id       text,
    candidat_id     uuid,
    loge_id         uuid,
    d               jsonb,
    sa_presentation boolean
  ) on commit drop;
  truncate pg_temp.parrain_repris;

  insert into pg_temp.parrain_repris
  select b.bubble_id,
         c.id,
         coalesce(c.loge_id, lr.id),
         b.donnees,
         -- La présentation : au candidat que les dates désignent (0128).
         c.id is not distinct from public.candidat_de_la_presentation_bubble(b.bubble_id)
    from public.bubble_brut b
    join public.candidat c on c.parrain_bubble_id = b.bubble_id
    left join public.loge lr on lr.bubble_id = b.donnees->>'LOGE REFERENT PARRAIN'
   where b.type_bubble = 'parrain'
     -- Un parrainage saisi dans HERACLES l'emporte.
     and not exists (
       select 1 from public.parrainage x
        where x.candidat_id = c.id and x.bubble_id is null);

  with posee as (
    insert into public.parrainage as p
      (loge_id, envoye_par, parrain_email, parrain_nom, parrain_prenom,
       parrain_telephone, parrain_loge, presente_le, candidat_id, cree_le,
       bubble_id, presentation_revue_le)
    select r.loge_id,
           u.id,
           coalesce(nullif(lower(btrim(r.d->>'EMAIL PARRAIN')), ''),
                    nullif(lower(btrim(c.parrain_email)), '')),
           nullif(btrim(r.d->>'NOM'), ''),
           nullif(btrim(r.d->>'PRENOM'), ''),
           public.telephone_de_bubble(r.d->>'TELEPHONE'),
           coalesce(nullif(btrim(ldr.nom), ''),
                    nullif(btrim(lb.donnees->>'NOM_LOGES'), '')),
           coalesce(c.cree_le, (r.d->>'Created Date')::timestamptz, now()),
           r.candidat_id,
           coalesce((r.d->>'Created Date')::timestamptz, now()),
           r.bubble_id,
           -- Écrite d'emblée selon la règle de 0128 : rien à revoir.
           now()
      from pg_temp.parrain_repris r
      join public.candidat c on c.id = r.candidat_id
      left join public.referent u on u.bubble_id = r.d->>'Created By'
      left join public.loge_du_reseau ldr on ldr.bubble_id = r.d->>'LOGE PARRAIN'
      left join public.bubble_brut lb
             on lb.type_bubble = 'loges' and lb.bubble_id = r.d->>'LOGE PARRAIN'
     where r.loge_id is not null
    on conflict (bubble_id, candidat_id) where bubble_id is not null do update
       set parrain_email     = excluded.parrain_email,
           parrain_nom       = excluded.parrain_nom,
           parrain_prenom    = excluded.parrain_prenom,
           parrain_telephone = excluded.parrain_telephone,
           parrain_loge      = excluded.parrain_loge,
           envoye_par        = coalesce(excluded.envoye_par, p.envoye_par)
    returning p.candidat_id, p.bubble_id, (xmax = 0) as neuve
  ),
  -- La présentation, et l'adresse du parrain si la fiche ne l'avait pas :
  -- seulement à la création de la ligne, et seulement dans les cases vides.
  presentee as (
    update public.candidat c
       set lien_parente         = coalesce(c.lien_parente,
                                    case when r.sa_presentation
                                         then nullif(btrim(r.d->>'LIEN PARENTE'), '') end),
           connait_appartenance = coalesce(c.connait_appartenance,
                                    case when r.sa_presentation
                                          and btrim(r.d->>'CM') in ('Oui', 'Non')
                                         then btrim(r.d->>'CM') end),
           peut_se_devoiler     = coalesce(c.peut_se_devoiler,
                                    case when r.sa_presentation
                                          and btrim(r.d->>'DEVOILER') in ('Oui', 'Non')
                                         then btrim(r.d->>'DEVOILER') end),
           urgence              = coalesce(c.urgence,
                                    case when r.sa_presentation
                                          and btrim(r.d->>'URGENCE') ~ '^[0-5](\.0+)?$'
                                         then round((r.d->>'URGENCE')::numeric)::smallint end),
           urgence_motif        = coalesce(c.urgence_motif,
                                    case when r.sa_presentation
                                         then nullif(btrim(r.d->>'URGENCE MOTIVE'), '') end),
           parrain_email        = coalesce(c.parrain_email,
                                    nullif(lower(btrim(r.d->>'EMAIL PARRAIN')), ''))
      from posee
      join pg_temp.parrain_repris r
        on r.candidat_id = posee.candidat_id and r.bubble_id = posee.bubble_id
     where c.id = posee.candidat_id
       and posee.neuve
    returning c.id
  )
  select (select count(*) from posee),
         (select count(*) from posee where neuve),
         (select count(*) from presentee)
    into n_ecrits, n_crees, n_present;

  select count(*) into n_heracles
    from public.candidat c
    join public.bubble_brut b on b.type_bubble = 'parrain' and b.bubble_id = c.parrain_bubble_id
   where exists (select 1 from public.parrainage x
                  where x.candidat_id = c.id and x.bubble_id is null);

  select count(*) into n_sans_loge
    from pg_temp.parrain_repris r where r.loge_id is null;

  select count(*) into n_sans_fiche
    from public.candidat c
   where c.parrain_bubble_id is not null
     and not exists (select 1 from public.bubble_brut b
                      where b.type_bubble = 'parrain' and b.bubble_id = c.parrain_bubble_id);

  return query select n_fiches, n_ecrits, n_crees, n_present,
                      n_heracles, n_sans_loge, n_sans_fiche;
end;
$$;

revoke all on function public.deverser_parrains_bubble() from public, anon, authenticated;
grant execute on function public.deverser_parrains_bubble() to service_role;

-- ---------------------------------------------------------------------------
-- 4. Revoir, une fois, ce que 0123 a écrit
-- ---------------------------------------------------------------------------
create or replace function public.revoir_les_presentations_bubble()
returns table (
  /** Lignes reprises revues pour la première fois. */
  revues     bigint,
  /** Candidats qui reçoivent la présentation qui les décrit. */
  completes  bigint,
  /** Candidats qui perdent une présentation qui n'était pas la leur. */
  retires    bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  n_revues    bigint;
  n_completes bigint;
  n_retires   bigint;
begin
  create temporary table if not exists pg_temp.presentation_a_revoir (
    parrainage_id uuid,
    candidat_id   uuid,
    d             jsonb,
    la_sienne     boolean,
    donnee_a_tort boolean
  ) on commit drop;
  truncate pg_temp.presentation_a_revoir;

  insert into pg_temp.presentation_a_revoir
  select p.id, p.candidat_id, b.donnees,
         p.candidat_id is not distinct from public.candidat_de_la_presentation_bubble(p.bubble_id),
         -- Ce que la règle de 0123 donnait : au candidat que désigne
         -- NUM-CANDIT-PARRAIN.
         coalesce(c.bubble_id = nullif(btrim(b.donnees->>'NUM-CANDIT-PARRAIN'), ''), false)
    from public.parrainage p
    join public.candidat c on c.id = p.candidat_id
    join public.bubble_brut b on b.type_bubble = 'parrain' and b.bubble_id = p.bubble_id
   where p.bubble_id is not null
     and p.presentation_revue_le is null;

  -- Retirer d'abord ce qui n'était pas à lui — seulement les valeurs qui
  -- n'ont pas bougé depuis.
  with retire as (
    update public.candidat c
       set lien_parente = case when c.lien_parente = nullif(btrim(a.d->>'LIEN PARENTE'), '')
                               then null else c.lien_parente end,
           connait_appartenance = case when c.connait_appartenance = btrim(a.d->>'CM')
                                       then null else c.connait_appartenance end,
           peut_se_devoiler = case when c.peut_se_devoiler = btrim(a.d->>'DEVOILER')
                                   then null else c.peut_se_devoiler end,
           urgence = case when btrim(a.d->>'URGENCE') ~ '^[0-5](\.0+)?$'
                           and c.urgence = round((a.d->>'URGENCE')::numeric)::smallint
                          then null else c.urgence end,
           urgence_motif = case when c.urgence_motif = nullif(btrim(a.d->>'URGENCE MOTIVE'), '')
                                then null else c.urgence_motif end
      from pg_temp.presentation_a_revoir a
     where c.id = a.candidat_id
       and a.donnee_a_tort and not a.la_sienne
       and (c.lien_parente = nullif(btrim(a.d->>'LIEN PARENTE'), '')
         or c.connait_appartenance = btrim(a.d->>'CM')
         or c.peut_se_devoiler = btrim(a.d->>'DEVOILER')
         or (btrim(a.d->>'URGENCE') ~ '^[0-5](\.0+)?$'
             and c.urgence = round((a.d->>'URGENCE')::numeric)::smallint)
         or c.urgence_motif = nullif(btrim(a.d->>'URGENCE MOTIVE'), ''))
    returning c.id
  )
  select count(*) into n_retires from retire;

  -- Puis donner au bon candidat, dans ses cases vides.
  with complete as (
    update public.candidat c
       set lien_parente         = coalesce(c.lien_parente, nullif(btrim(a.d->>'LIEN PARENTE'), '')),
           connait_appartenance = coalesce(c.connait_appartenance,
                                    case when btrim(a.d->>'CM') in ('Oui', 'Non')
                                         then btrim(a.d->>'CM') end),
           peut_se_devoiler     = coalesce(c.peut_se_devoiler,
                                    case when btrim(a.d->>'DEVOILER') in ('Oui', 'Non')
                                         then btrim(a.d->>'DEVOILER') end),
           urgence              = coalesce(c.urgence,
                                    case when btrim(a.d->>'URGENCE') ~ '^[0-5](\.0+)?$'
                                         then round((a.d->>'URGENCE')::numeric)::smallint end),
           urgence_motif        = coalesce(c.urgence_motif, nullif(btrim(a.d->>'URGENCE MOTIVE'), ''))
      from pg_temp.presentation_a_revoir a
     where c.id = a.candidat_id
       and a.la_sienne
       and (c.lien_parente is null and nullif(btrim(a.d->>'LIEN PARENTE'), '') is not null
         or c.connait_appartenance is null and btrim(a.d->>'CM') in ('Oui', 'Non')
         or c.peut_se_devoiler is null and btrim(a.d->>'DEVOILER') in ('Oui', 'Non')
         or c.urgence is null and btrim(a.d->>'URGENCE') ~ '^[0-5](\.0+)?$'
         or c.urgence_motif is null and nullif(btrim(a.d->>'URGENCE MOTIVE'), '') is not null)
    returning c.id
  )
  select count(*) into n_completes from complete;

  update public.parrainage p
     set presentation_revue_le = now()
    from pg_temp.presentation_a_revoir a
   where p.id = a.parrainage_id;

  select count(*) into n_revues from pg_temp.presentation_a_revoir;

  return query select n_revues, n_completes, n_retires;
end;
$$;

comment on function public.revoir_les_presentations_bubble() is
  'Attribue, une fois par ligne reprise, la présentation d''un parrain de '
  'Bubble au candidat qu''elle décrit, et la retire à celui qui l''avait '
  'reçue à tort par 0123. Réservée à l''exploitation.';

revoke all on function public.revoir_les_presentations_bubble() from public, anon, authenticated;
grant execute on function public.revoir_les_presentations_bubble() to service_role;

-- ---------------------------------------------------------------------------
-- 5. Une fois, pour les lignes déjà reprises
-- ---------------------------------------------------------------------------
do $$
begin
  perform public.revoir_les_presentations_bubble();
end
$$;
