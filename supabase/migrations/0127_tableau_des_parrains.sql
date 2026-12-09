-- ---------------------------------------------------------------------------
-- 0127 — le tableau des parrains
--
-- Ce que ça change : une entrée « Parrains », dans la famille Suivi, ouvre la
-- liste des parrains et des candidats qu'ils ont présentés, avec ce que la
-- base sait de chacun : quand le parrain a été invité, quand la ligne a bougé
-- pour la dernière fois, combien de fois il a ouvert sa page, s'il a un compte
-- dans HERACLES et — pour l'administration — combien de fois il s'y est
-- connecté.
--
-- DEUX MESURES QUI MANQUAIENT
--
-- * Les ouvertures de la page du parrain. Rien ne les comptait : la page
--   `/parrainage/<jeton>` lisait la ligne sans rien écrire. Trois colonnes
--   les tiennent désormais — le nombre, la première, la dernière. Elles
--   partent de zéro au déploiement : les ouvertures d'avant sont perdues, et
--   Bubble ne les comptait pas. Un compteur, pas un journal : on ne garde ni
--   l'heure de chaque passage, ni l'adresse IP, ni le navigateur.
--
--   Ce compteur compte des ouvertures de page, pas des personnes. L'outil de
--   sécurité d'une messagerie qui « visite » le lien avant le destinataire
--   compte pour une ouverture. L'écran le dit.
--
-- * La date de modification d'un parrainage. La table n'en avait pas.
--   `modifie_le` est posée par un déclencheur, et seulement quand une donnée
--   change vraiment : la reprise de Bubble, qui réécrit les mêmes valeurs à
--   chaque passage, ne la fait pas bouger ; une ouverture de page non plus.
--   L'écran affiche la plus récente des dates connues : celle-ci, la relance,
--   la présentation, la révocation, et pour une ligne reprise le
--   « Modified Date » de la fiche `parrain` de Bubble.
--
-- QUI VOIT QUOI
--
-- `les_parrains()` est la seule lecture, et `parrainage` reste fermée en
-- lecture directe (0057) :
--
-- * l'administration voit tous les parrainages ;
-- * un référent, ceux de sa loge — les mêmes que « Nouveau candidat » lui
--   montre déjà (`parrainages_de_ma_loge`), plus les lignes reprises de
--   Bubble. Le détail d'un candidat (nom, numéro, dates, référent) n'est
--   rendu que s'il voit ce candidat par ailleurs : un dossier passé depuis
--   dans une autre loge reste une ligne, sans nom ;
-- * les connexions à HERACLES d'un parrain qui a un compte viennent du
--   journal des connexions (0110), réservé à l'administration : nulles pour
--   un référent.
--
-- Rejouable : `if not exists`, `create or replace`, `drop … if exists`.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. Les colonnes
-- ---------------------------------------------------------------------------
alter table public.parrainage
  add column if not exists ouvertures              integer not null default 0,
  add column if not exists premiere_ouverture_le   timestamptz,
  add column if not exists derniere_ouverture_le   timestamptz,
  add column if not exists modifie_le              timestamptz;

comment on column public.parrainage.ouvertures is
  'Nombre d''ouvertures de la page du parrain (lien d''invitation ou de '
  'relance), comptées depuis 0127. Un compteur, pas un journal.';
comment on column public.parrainage.premiere_ouverture_le is
  'Première ouverture de la page du parrain, depuis 0127.';
comment on column public.parrainage.derniere_ouverture_le is
  'Dernière ouverture de la page du parrain, depuis 0127.';
comment on column public.parrainage.modifie_le is
  'Dernière modification d''une donnée de la ligne (0127). Nulle tant que '
  'rien n''a changé depuis ; les ouvertures de page ne la font pas bouger.';

-- ---------------------------------------------------------------------------
-- 2. La date de modification se pose toute seule
--    On compare la ligne entière, moins ce qui n'est pas une donnée : le
--    compteur d'ouvertures et la date elle-même.
-- ---------------------------------------------------------------------------
create or replace function public.parrainage_avant_modification()
returns trigger
language plpgsql
as $$
begin
  if (to_jsonb(new) - 'ouvertures' - 'premiere_ouverture_le'
                    - 'derniere_ouverture_le' - 'modifie_le')
     is distinct from
     (to_jsonb(old) - 'ouvertures' - 'premiere_ouverture_le'
                    - 'derniere_ouverture_le' - 'modifie_le')
  then
    new.modifie_le := now();
  else
    new.modifie_le := old.modifie_le;
  end if;
  return new;
end;
$$;

drop trigger if exists parrainage_modifie_le on public.parrainage;
create trigger parrainage_modifie_le
  before update on public.parrainage
  for each row execute function public.parrainage_avant_modification();

-- ---------------------------------------------------------------------------
-- 3. Compter une ouverture
--    Clé service_role seulement, comme `parrainage_par_empreinte` (0057) : le
--    parrain n'a pas de compte, c'est la page qui a calculé l'empreinte de son
--    jeton. Un jeton inconnu ne compte rien et ne dit rien.
-- ---------------------------------------------------------------------------
create or replace function public.noter_l_ouverture_du_parrain(empreinte text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.parrainage p
     set ouvertures            = p.ouvertures + 1,
         premiere_ouverture_le = coalesce(p.premiere_ouverture_le, now()),
         derniere_ouverture_le = now()
   where empreinte is not null
     and (p.jeton_parrain_empreinte = empreinte
          or p.jeton_relance_empreinte = empreinte)
$$;

comment on function public.noter_l_ouverture_du_parrain(text) is
  'Compte une ouverture de la page du parrain, reconnue par l''empreinte de '
  'son jeton (0127). Appelée par la page, sous la clé service_role.';

revoke all on function public.noter_l_ouverture_du_parrain(text) from public, anon, authenticated;
grant execute on function public.noter_l_ouverture_du_parrain(text) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Le tableau
--    Une ligne par parrainage, c'est-à-dire par couple (parrain, candidat) —
--    ou par invitation restée sans candidat. L'écran regroupe par adresse.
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
  envoye_par_nom            text,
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
         nullif(btrim(coalesce(e.prenom, '') || ' ' || coalesce(e.nom, '')), ''),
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
  'l''administration ; sa loge pour un référent, sans les connexions.';

revoke all on function public.les_parrains() from public, anon;
grant execute on function public.les_parrains() to authenticated;
