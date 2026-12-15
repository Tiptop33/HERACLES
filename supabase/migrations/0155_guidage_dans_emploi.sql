-- 0155_guidage_dans_emploi.sql
-- Guider un frère dans EMPLOI en voyant son écran (demande de Ludo,
-- 15 décembre 2026) : la fonction d'ACCOMPAGNANTS (0150), dans la famille
-- « Pilotage » de la colonne de gauche. Un administrateur choisit un frère
-- connecté dans une liste ; le frère accepte, et son écran de l'espace EMPLOI
-- s'affiche chez celui qui le guide, jusqu'à ce que l'un des deux arrête.
--
-- Ce que ça change :
--   * `public.guidage_emploi` : une ligne par demande — qui guide, quel
--     frère, où elle en est (demandée, acceptée, refusée, annulée, terminée,
--     expirée), et le dernier signe de vie de chacun. L'ÉCRAN LUI-MÊME N'EST
--     JAMAIS ÉCRIT EN BASE : il transite par la mémoire du serveur web, le
--     temps d'être relu (`apps/web/src/lib/accompagnants-guidage-relais.ts`,
--     le même relais que pour ACCOMPAGNANTS) ;
--   * les fonctions de l'écran : lister les frères à guider, demander,
--     répondre, arrêter, et savoir où l'on en est.
--
-- Qui guide qui (`public.peut_guider_dans_emploi`) :
--   * un administrateur qui a la commission EMPLOI : tout frère d'EMPLOI ;
--   * un référent : personne. EMPLOI n'a pas de pilote, et un administrateur
--     voit déjà tout ce qu'un référent affiche : le miroir ne lui montre rien
--     de plus que ses droits ;
--   * jamais soi-même, jamais un candidat (il n'est pas un frère).
--
-- Un « frère d'EMPLOI » (`public.est_frere_d_emploi`) : un compte référent ou
-- administrateur qui a la commission EMPLOI — ceux qui travaillent dans
-- l'espace, colonne de gauche comprise.
--
-- « Connecté » : la présence d'EMPLOI, celle de « Aussi en ligne » (0058) —
-- une session ouverte et un signe de vie de moins de deux minutes. Rien de
-- neuf n'est écrit pour le savoir.
--
-- Les garde-fous, ceux de 0150 :
--   * rien ne s'affiche sans l'accord du frère, donné à chaque fois ; une
--     demande sans réponse expire au bout de deux minutes ;
--   * une personne n'est prise que dans un guidage à la fois ;
--   * un guidage accepté s'arrête de lui-même si le guide ne regarde plus
--     depuis 90 secondes, ou si le frère n'a plus donné signe depuis deux
--     minutes — pas de tâche planifiée : chaque appel fait le ménage ;
--   * la trace. EMPLOI n'a pas de journal de commission : c'est la ligne du
--     guidage accepté qui en tient lieu — le guide, le frère, le début, la
--     fin. Elle est gardée douze mois, comme les connexions des référents
--     (0110). Les demandes qui n'ont rien montré (refusées, retirées,
--     expirées sans accord) partent au bout d'un jour.
--
-- Tout passe par les fonctions ; la table est fermée, sans policy : aucun
-- écran ne la lit. Rien n'est lu ni écrit dans ACCOMPAGNANTS.

-- ---------------------------------------------------------------------------
-- 1. La table
-- ---------------------------------------------------------------------------
create table if not exists public.guidage_emploi (
  id          uuid primary key default gen_random_uuid(),
  guide       uuid not null references public.profil (id) on delete cascade,
  frere       uuid not null references public.profil (id) on delete cascade,
  etat        text not null default 'demande',
  demande_le  timestamptz not null default now(),
  accepte_le  timestamptz,
  clos_le     timestamptz,
  clos_par    uuid references public.profil (id) on delete set null,
  vu_guide_le timestamptz not null default now(),
  vu_frere_le timestamptz not null default now(),
  constraint guidage_emploi_etat
    check (etat in ('demande', 'accepte', 'refuse', 'annule', 'termine', 'expire')),
  constraint guidage_emploi_pas_soi check (guide <> frere)
);

comment on table public.guidage_emploi is
  'Guidage d''un frère d''EMPLOI par un administrateur : la demande, l''accord, la fin. '
  'L''écran partagé n''y est jamais écrit. Un guidage accepté y reste douze mois : c''est la trace de qui a regardé qui.';
comment on column public.guidage_emploi.accepte_le is
  'L''instant de l''accord du frère, ou nul : rien n''a été montré.';

-- Une personne n'est prise que dans un guidage vivant à la fois, de chaque côté.
create unique index if not exists guidage_emploi_un_par_guide
  on public.guidage_emploi (guide) where etat in ('demande', 'accepte');
create unique index if not exists guidage_emploi_un_par_frere
  on public.guidage_emploi (frere) where etat in ('demande', 'accepte');
create index if not exists guidage_emploi_clos_le on public.guidage_emploi (clos_le);

alter table public.guidage_emploi enable row level security;
revoke all on public.guidage_emploi from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Qui est un frère d'EMPLOI, et qui guide qui
-- ---------------------------------------------------------------------------
create or replace function public.est_frere_d_emploi(compte uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profil p
     where p.id = compte and p.role in ('referent', 'admin')
       and exists (select 1 from public.profil_commission c
                    where c.profil_id = p.id and c.commission = 'emploi'))
$$;

comment on function public.est_frere_d_emploi(uuid) is
  'Vrai si ce compte est référent ou administrateur et a la commission EMPLOI : ceux dont l''écran peut être guidé (0155).';

create or replace function public.peut_guider_dans_emploi(le_guide uuid, le_frere uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select le_guide is not null and le_frere is not null and le_guide <> le_frere
     and public.est_frere_d_emploi(le_frere)
     and exists (
       select 1 from public.profil p
        where p.id = le_guide and p.role = 'admin'
          and exists (select 1 from public.profil_commission c
                       where c.profil_id = p.id and c.commission = 'emploi'))
$$;

comment on function public.peut_guider_dans_emploi(uuid, uuid) is
  'Vrai si le premier peut voir l''écran du second dans EMPLOI : un administrateur d''EMPLOI, tout frère d''EMPLOI, jamais soi-même.';

-- Là, au sens d'EMPLOI (0058) : une session ouverte, et un signe de vie de
-- moins de deux minutes — à défaut de passage, l'ouverture de la session.
create or replace function public.est_la_dans_emploi(compte uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profil p
     where p.id = compte
       and p.connecte_depuis is not null
       and coalesce(p.vu_le, p.connecte_depuis) > now() - interval '2 minutes')
$$;

-- Le ménage, fait par chaque appel : les demandes sans réponse, les guidages
-- que l'un des deux a quittés sans le dire, ceux dont le droit a disparu
-- (commission EMPLOI retirée, administrateur qui ne l'est plus).
create or replace function public.clore_guidages_d_emploi_perimes()
returns void language sql volatile security definer set search_path = public as $$
  update public.guidage_emploi g
     set etat = 'expire', clos_le = now()
   where g.etat in ('demande', 'accepte')
     and ((g.etat = 'demande' and g.demande_le < now() - interval '2 minutes')
          or (g.etat = 'accepte' and (g.vu_guide_le < now() - interval '90 seconds'
                                      or g.vu_frere_le < now() - interval '2 minutes'))
          or not public.peut_guider_dans_emploi(g.guide, g.frere))
$$;

-- Ces quatre-là ne sont appelées que par les fonctions ci-dessous.
revoke all on function public.est_frere_d_emploi(uuid), public.peut_guider_dans_emploi(uuid, uuid),
  public.est_la_dans_emploi(uuid), public.clore_guidages_d_emploi_perimes()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. La liste : les frères connectés que je peux guider
-- ---------------------------------------------------------------------------
-- Le nom est celui de la fiche de référent ; à défaut, celui du compte (un
-- administrateur sans fiche). `referent_id` : la fiche, pour sa photo
-- (`/espace/referents/<id>/photo`, 0015). `occupe` : le frère est déjà pris
-- dans un guidage, avec quelqu'un d'autre. Pour qui ne guide personne : rien.
create or replace function public.emploi_freres_a_guider()
returns table (profil_id uuid, prenom text, nom text, a_photo boolean, occupe boolean, referent_id uuid)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null or not public.est_frere_d_emploi(auth.uid()) then
    return;
  end if;
  perform public.clore_guidages_d_emploi_perimes();

  return query
    select p.id,
           coalesce(r.prenom, p.prenom),
           coalesce(r.nom, p.nom),
           r.photo_chemin is not null,
           exists (select 1 from public.guidage_emploi g
                    where g.etat in ('demande', 'accepte')
                      and (g.frere = p.id or g.guide = p.id)
                      and g.guide <> auth.uid()),
           r.id
      from public.profil p
      -- Au plus une fiche par compte (`referent_profil_unique`, 0006).
      left join public.referent r on r.profil_id = p.id
     where public.peut_guider_dans_emploi(auth.uid(), p.id)
       and public.est_la_dans_emploi(p.id)
     order by 2, 3;
end
$$;

-- ---------------------------------------------------------------------------
-- 4. Demander à voir l'écran d'un frère
-- ---------------------------------------------------------------------------
-- Renvoie l'identifiant du guidage. Refus :
--   * 42501 : je ne peux pas guider ce frère ;
--   * 55000 : il n'est pas connecté ;
--   * 23505 : lui ou moi sommes déjà pris dans un guidage.
create or replace function public.emploi_demander_guidage(le_frere uuid)
returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  nouveau uuid;
begin
  if auth.uid() is null or not public.peut_guider_dans_emploi(auth.uid(), le_frere) then
    raise exception 'Vous ne pouvez pas guider ce frère.' using errcode = 'insufficient_privilege';
  end if;
  perform public.clore_guidages_d_emploi_perimes();

  if not public.est_la_dans_emploi(le_frere) then
    raise exception 'Ce frère n''est pas connecté.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  if exists (select 1 from public.guidage_emploi g
              where g.etat in ('demande', 'accepte')
                and (g.guide in (auth.uid(), le_frere) or g.frere in (auth.uid(), le_frere))) then
    raise exception 'Un guidage est déjà en cours.' using errcode = 'unique_violation';
  end if;

  -- La durée de conservation : un jour pour ce qui n'a rien montré, douze
  -- mois pour la trace d'un écran regardé.
  delete from public.guidage_emploi g
   where (g.accepte_le is null and g.clos_le < now() - interval '1 day')
      or g.clos_le < now() - interval '12 months';

  insert into public.guidage_emploi (guide, frere) values (auth.uid(), le_frere)
  returning guidage_emploi.id into nouveau;
  return nouveau;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Répondre : le frère accepte ou refuse
-- ---------------------------------------------------------------------------
-- Renvoie le nouvel état. Seul le frère à qui la demande est faite répond, et
-- seulement tant qu'elle attend (55000 sinon). `accepte_le` est la trace : la
-- ligne dit qui a regardé l'écran de qui, et quand.
create or replace function public.emploi_repondre_guidage(le_guidage uuid, accepte boolean)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  ligne public.guidage_emploi;
begin
  if auth.uid() is null then
    raise exception 'Session requise.' using errcode = 'insufficient_privilege';
  end if;
  perform public.clore_guidages_d_emploi_perimes();

  select * into ligne from public.guidage_emploi g
   where g.id = le_guidage and g.frere = auth.uid() for update;
  if not found then
    raise exception 'Cette demande ne vous est pas adressée.' using errcode = 'insufficient_privilege';
  end if;
  if ligne.etat <> 'demande' then
    raise exception 'Cette demande n''attend plus de réponse.' using errcode = 'object_not_in_prerequisite_state';
  end if;

  if coalesce(accepte, false) then
    update public.guidage_emploi g
       set etat = 'accepte', accepte_le = now(), vu_guide_le = now(), vu_frere_le = now()
     where g.id = le_guidage;
    return 'accepte';
  end if;

  update public.guidage_emploi g
     set etat = 'refuse', clos_le = now(), clos_par = auth.uid()
   where g.id = le_guidage;
  return 'refuse';
end
$$;

-- ---------------------------------------------------------------------------
-- 6. Arrêter : l'un ou l'autre, à tout moment
-- ---------------------------------------------------------------------------
-- Une demande que le guide retire est « annulée » ; que le frère écarte,
-- « refusée » ; un guidage accepté est « terminé ». Vrai si quelque chose a
-- été arrêté.
create or replace function public.emploi_terminer_guidage()
returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  touche int;
begin
  if auth.uid() is null then
    return false;
  end if;
  update public.guidage_emploi g
     set etat = case when g.etat = 'accepte' then 'termine'
                     when g.guide = auth.uid() then 'annule'
                     else 'refuse' end,
         clos_le = now(),
         clos_par = auth.uid()
   where g.etat in ('demande', 'accepte')
     and (g.guide = auth.uid() or g.frere = auth.uid());
  get diagnostics touche = row_count;
  return touche > 0;
end
$$;

-- ---------------------------------------------------------------------------
-- 7. Où j'en suis — et mon signe de vie
-- ---------------------------------------------------------------------------
-- Rend au plus une ligne : mon guidage vivant, de quelque côté que je sois ;
-- à défaut, celui qui vient de se clore (vingt secondes), pour que l'écran
-- dise pourquoi il s'est arrêté.
--
-- Le signe de vie : celui du frère part à chaque appel ; celui du guide,
-- seulement quand il regarde (`je_regarde`) — l'écran « Guider un frère » le
-- dit quand il est ouvert. Un guide parti ailleurs laisse donc le guidage
-- s'éteindre, au lieu de le tenir ouvert sans le voir.
create or replace function public.emploi_guidage(je_regarde boolean default false)
returns table (
  id uuid,
  cote text,
  etat text,
  clos_par_moi boolean,
  autre uuid,
  prenom text,
  nom text,
  a_photo boolean
)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null or not public.est_frere_d_emploi(auth.uid()) then
    return;
  end if;

  update public.guidage_emploi g
     set vu_frere_le = case when g.frere = auth.uid() then now() else g.vu_frere_le end,
         vu_guide_le = case when g.guide = auth.uid() and coalesce(je_regarde, false) then now()
                            else g.vu_guide_le end
   where g.etat = 'accepte'
     and (g.frere = auth.uid() or (g.guide = auth.uid() and coalesce(je_regarde, false)));
  perform public.clore_guidages_d_emploi_perimes();

  return query
    select g.id,
           case when g.guide = auth.uid() then 'guide' else 'frere' end,
           g.etat,
           g.clos_par is not distinct from auth.uid() and g.clos_par is not null,
           p.id,
           coalesce(r.prenom, p.prenom),
           coalesce(r.nom, p.nom),
           coalesce(r.photo_chemin is not null, false)
      from public.guidage_emploi g
      join public.profil p on p.id = case when g.guide = auth.uid() then g.frere else g.guide end
      left join public.referent r on r.profil_id = p.id
     where (g.guide = auth.uid() or g.frere = auth.uid())
       and (g.etat in ('demande', 'accepte') or g.clos_le > now() - interval '20 seconds')
     order by (g.etat in ('demande', 'accepte')) desc, g.demande_le desc
     limit 1;
end
$$;

-- ---------------------------------------------------------------------------
-- 8. Les droits : rien pour anon, l'écran pour authenticated
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.emploi_freres_a_guider()',
    'public.emploi_demander_guidage(uuid)',
    'public.emploi_repondre_guidage(uuid, boolean)',
    'public.emploi_terminer_guidage()',
    'public.emploi_guidage(boolean)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end
$$;
