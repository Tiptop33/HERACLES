-- ---------------------------------------------------------------------------
-- 0130 — le tableau des parrains, filtré par référent et par loge
--
-- Ce que ça change : sur Suivi › Parrains, un menu « Référent » ne garde que
-- les lignes d'un référent — « Moi » en tête —, et, pour l'administration,
-- un menu « Loge » celles d'une loge : la loge du dossier, où l'invitation
-- est partie. Une ligne est celle d'un
-- référent s'il a invité le parrain, ou s'il est le référent du candidat
-- présenté : une invitation sans réponse n'a pas encore de candidat, donc
-- pas de référent, et c'est justement elle qu'il faut relancer.
--
-- `les_parrains()` (0127) ne rendait que les NOMS de ces deux personnes.
-- Comparer des noms tromperait au premier homonyme ou au premier nom
-- corrigé : elle rend aussi leurs identifiants, `envoye_par_id` et
-- `candidat_referent_id`, et celui de la loge du dossier, `loge_id`.
--
-- Ce que chacun voit ne change pas : trois identifiants internes de plus, sur
-- des lignes qu'il voyait déjà, et `candidat_referent_id` reste vide quand le
-- candidat n'est pas visible, comme son nom. Le corps de la fonction est
-- celui de 0127, à ces trois colonnes près.
--
-- Rejouable : le type de retour change, la fonction est supprimée puis
-- recréée — 0127, rejouée avant, la recrée sous son ancienne forme.
-- ---------------------------------------------------------------------------

drop function if exists public.les_parrains();

create function public.les_parrains()
returns table (
  parrainage_id             uuid,
  parrain_email             text,
  parrain_nom               text,
  parrain_prenom            text,
  parrain_telephone         text,
  parrain_loge              text,
  loge_nom                  text,
  loge_id                   uuid,
  envoye_par_nom            text,
  envoye_par_id             uuid,
  repris_de_bubble          boolean,
  cree_le                   timestamptz,
  modifie_le                timestamptz,
  relance_le                timestamptz,
  presente_le               timestamptz,
  ouvertures                integer,
  premiere_ouverture_le     timestamptz,
  derniere_ouverture_le     timestamptz,
  etat                      text,
  candidat_id               uuid,
  candidat_numero           integer,
  candidat_nom              text,
  candidat_prenom           text,
  candidat_cree_le          timestamptz,
  candidat_maj_le           timestamptz,
  candidature_completee_le  timestamptz,
  candidat_referent_nom     text,
  candidat_referent_id      uuid,
  candidat_cloture          text,
  a_un_compte               boolean,
  connexions                integer,
  derniere_connexion        timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  with droit as (
    select public.est_admin() as admin,
           public.ma_loge() as loge,
           public.referent_courant() as moi
  )
  select p.id,
         p.parrain_email,
         p.parrain_nom,
         p.parrain_prenom,
         p.parrain_telephone,
         p.parrain_loge,
         l.nom,
         l.id,
         nullif(btrim(coalesce(e.prenom, '') || ' ' || coalesce(e.nom, '')), ''),
         e.id,
         p.bubble_id is not null,
         p.cree_le,
         greatest(p.cree_le, p.relance_le, p.presente_le, p.revoque_le, p.modifie_le,
                  (select case when b.donnees->>'Modified Date' ~ '^\d{4}-\d{2}-\d{2}'
                               then (b.donnees->>'Modified Date')::timestamptz end
                     from public.bubble_brut b
                    where b.type_bubble = 'parrain' and b.bubble_id = p.bubble_id)),
         p.relance_le,
         p.presente_le,
         p.ouvertures,
         p.premiere_ouverture_le,
         p.derniere_ouverture_le,
         case
           when p.bubble_id is not null                               then 'repris'
           when p.revoque_le is not null                              then 'revoque'
           when p.presente_le is null and p.parrain_expire_le <= now() then 'expire'
           when p.presente_le is null                                 then 'attente_parrain'
           when c.candidature_completee_le is not null                then 'complete'
           when p.candidat_expire_le <= now()                         then 'expire'
           else 'attente_candidat'
         end,
         -- Le candidat, seulement s'il est visible par ailleurs.
         c.id, c.numero, c.nom, c.prenom, c.cree_le, c.maj_le,
         c.candidature_completee_le,
         nullif(btrim(coalesce(rc.prenom, '') || ' ' || coalesce(rc.nom, '')), ''),
         rc.id,
         c.cloture,
         compte.id is not null,
         case when d.admin then coalesce(cx.nombre, 0) end,
         case when d.admin then cx.derniere end
    from public.parrainage p
    cross join droit d
    join public.loge l on l.id = p.loge_id
    left join public.referent e on e.id = p.envoye_par
    left join public.candidat c
           on c.id = p.candidat_id
          and (d.admin
               or c.loge_id = d.loge
               or c.referent_id = d.moi
               or c.parrain_id = d.moi)
    left join public.referent rc on rc.id = c.referent_id
    -- Le compte du parrain : la fiche de référent qui porte son adresse — la
    -- plus ancienne, comme `presenter_un_candidat` et 0125.
    left join lateral (
      select r.id
        from public.referent r
       where r.email is not null
         and lower(btrim(r.email)) = lower(btrim(p.parrain_email))
       order by r.cree_le, r.id
       limit 1
    ) compte on true
    left join lateral (
      select count(*)::integer as nombre, max(x.debut) as derniere
        from public.connexion_referent x
       where d.admin and x.referent_id = compte.id
    ) cx on true
   where d.admin or (d.loge is not null and p.loge_id = d.loge)
   order by lower(btrim(p.parrain_email)), p.cree_le desc, p.id
$$;

comment on function public.les_parrains() is
  'Le tableau des parrains (0127) : une ligne par parrainage. Tout pour '
  'l''administration ; sa loge pour un référent, sans les connexions. Depuis '
  '0130, les identifiants de la loge du dossier, de l''auteur de l''invitation '
  'et du référent du candidat, pour les filtres par loge et par référent.';

revoke all on function public.les_parrains() from public, anon;
grant execute on function public.les_parrains() to authenticated;
