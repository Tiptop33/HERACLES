-- 0148_guidage_des_accompagnants.sql
-- Guider un frère de la commission ACCOMPAGNANTS en voyant son écran (demande
-- de Ludo, 14 décembre 2026) : qui dirige la commission, ou un pilote, choisit
-- un frère connecté dans une liste ; le frère accepte, et son écran de
-- l'espace ACCOMPAGNANTS s'affiche chez celui qui le guide, jusqu'à ce que
-- l'un des deux arrête.
--
-- Ce que ça change :
--   * `accompagnants.guidage` : une ligne par demande — qui guide, quel frère,
--     où elle en est (demandée, acceptée, refusée, annulée, terminée,
--     expirée), et le dernier signe de vie de chacun. L'ÉCRAN LUI-MÊME N'EST
--     JAMAIS ÉCRIT EN BASE : il transite par la mémoire du serveur web, le
--     temps d'être relu (`apps/web/src/lib/accompagnants-guidage-relais.ts`) ;
--   * les fonctions de l'écran : lister les frères à guider, demander,
--     répondre, arrêter, et savoir où l'on en est.
--
-- Qui guide qui (`accompagnants.peut_guider`) :
--   * qui dirige la commission (responsable, administrateur qui a la case) :
--     tout frère ;
--   * un pilote : les frères de son département seulement — ceux dont il voit
--     déjà les candidats ;
--   * jamais soi-même, jamais un candidat (il n'est pas un frère).
--
-- Les garde-fous :
--   * rien ne s'affiche sans l'accord du frère, donné à chaque fois ; une
--     demande sans réponse expire au bout de deux minutes ;
--   * une personne n'est prise que dans un guidage à la fois ;
--   * un guidage accepté s'arrête de lui-même si le guide ne regarde plus
--     depuis 90 secondes, ou si le frère n'a plus donné signe depuis deux
--     minutes — pas de tâche planifiée : chaque appel fait le ménage ;
--   * chaque guidage accepté est inscrit au journal de la commission (0142) ;
--   * les lignes closes depuis plus d'un jour sont supprimées à la demande
--     suivante : la trace durable est celle du journal.
--
-- Tout passe par les fonctions ; la table est fermée. Rien n'est lu ni écrit
-- dans EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. La table
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.guidage (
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
  constraint guidage_etat check (etat in ('demande', 'accepte', 'refuse', 'annule', 'termine', 'expire')),
  constraint guidage_pas_soi check (guide <> frere)
);

comment on table accompagnants.guidage is
  'Guidage d''un frère par qui dirige ou pilote : la demande, l''accord, la fin. L''écran partagé n''y est jamais écrit.';

-- Une personne n'est prise que dans un guidage vivant à la fois, de chaque côté.
create unique index if not exists guidage_un_par_guide
  on accompagnants.guidage (guide) where etat in ('demande', 'accepte');
create unique index if not exists guidage_un_par_frere
  on accompagnants.guidage (frere) where etat in ('demande', 'accepte');
create index if not exists guidage_clos_le on accompagnants.guidage (clos_le);

alter table accompagnants.guidage enable row level security;
revoke all on accompagnants.guidage from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Qui guide qui
-- ---------------------------------------------------------------------------
create or replace function accompagnants.peut_guider(le_guide uuid, le_frere uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select le_guide is not null and le_frere is not null and le_guide <> le_frere
     and accompagnants.est_frere(le_frere)
     and (accompagnants.dirige(le_guide)
          or exists (select 1 from accompagnants.membre m
                      where m.profil_id = le_frere
                        and m.role <> 'candidat'
                        and m.departement is not null
                        and accompagnants.pilote_de(le_guide, m.departement)))
$$;

-- Le ménage, fait par chaque appel : les demandes sans réponse, les guidages
-- que l'un des deux a quittés sans le dire, ceux dont le droit a disparu
-- (frère retiré, pilote qui ne l'est plus).
create or replace function accompagnants.clore_guidages_perimes()
returns void language sql volatile security definer set search_path = public as $$
  update accompagnants.guidage g
     set etat = 'expire', clos_le = now()
   where g.etat in ('demande', 'accepte')
     and ((g.etat = 'demande' and g.demande_le < now() - interval '2 minutes')
          or (g.etat = 'accepte' and (g.vu_guide_le < now() - interval '90 seconds'
                                      or g.vu_frere_le < now() - interval '2 minutes'))
          or not accompagnants.peut_guider(g.guide, g.frere))
$$;

revoke all on function accompagnants.peut_guider(uuid, uuid), accompagnants.clore_guidages_perimes()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. La liste : les frères connectés que je peux guider
-- ---------------------------------------------------------------------------
-- `occupe` : le frère est déjà pris dans un guidage (avec quelqu'un d'autre).
-- Pour qui ne peut guider personne : rien.
create or replace function public.accompagnants_freres_a_guider()
returns table (profil_id uuid, prenom text, nom text, a_photo boolean, occupe boolean)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    return;
  end if;
  perform accompagnants.clore_guidages_perimes();

  return query
    select p.id, p.prenom, p.nom,
           exists (select 1 from accompagnants.photo ph where ph.profil_id = p.id),
           exists (select 1 from accompagnants.guidage g
                    where g.etat in ('demande', 'accepte')
                      and (g.frere = p.id or g.guide = p.id)
                      and g.guide <> auth.uid())
      from accompagnants.presence pr
      join public.profil p on p.id = pr.profil_id
     where pr.vu_le > now() - interval '2 minutes'
       and accompagnants.peut_guider(auth.uid(), p.id)
     order by p.prenom, p.nom;
end
$$;

-- ---------------------------------------------------------------------------
-- 4. Demander à voir l'écran d'un frère
-- ---------------------------------------------------------------------------
-- Renvoie l'identifiant du guidage. Refus :
--   * 42501 : je ne peux pas guider ce frère ;
--   * 55000 : il n'est pas connecté ;
--   * 23505 : lui ou moi sommes déjà pris dans un guidage.
create or replace function public.accompagnants_demander_guidage(le_frere uuid)
returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  nouveau uuid;
begin
  if auth.uid() is null or not accompagnants.peut_guider(auth.uid(), le_frere) then
    raise exception 'Vous ne pouvez pas guider ce frère.' using errcode = 'insufficient_privilege';
  end if;
  perform accompagnants.clore_guidages_perimes();

  if not exists (select 1 from accompagnants.presence pr
                  where pr.profil_id = le_frere and pr.vu_le > now() - interval '2 minutes') then
    raise exception 'Ce frère n''est pas connecté.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  if exists (select 1 from accompagnants.guidage g
              where g.etat in ('demande', 'accepte')
                and (g.guide in (auth.uid(), le_frere) or g.frere in (auth.uid(), le_frere))) then
    raise exception 'Un guidage est déjà en cours.' using errcode = 'unique_violation';
  end if;

  -- La durée de conservation : un jour après la fin.
  delete from accompagnants.guidage g where g.clos_le < now() - interval '1 day';

  insert into accompagnants.guidage (guide, frere) values (auth.uid(), le_frere)
  returning guidage.id into nouveau;
  return nouveau;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Répondre : le frère accepte ou refuse
-- ---------------------------------------------------------------------------
-- Renvoie le nouvel état. Seul le frère à qui la demande est faite répond, et
-- seulement tant qu'elle attend (55000 sinon). L'accord est inscrit au
-- journal, au nom de celui qui guide.
create or replace function public.accompagnants_repondre_guidage(le_guidage uuid, accepte boolean)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  ligne accompagnants.guidage;
begin
  if auth.uid() is null then
    raise exception 'Session requise.' using errcode = 'insufficient_privilege';
  end if;
  perform accompagnants.clore_guidages_perimes();

  select * into ligne from accompagnants.guidage g
   where g.id = le_guidage and g.frere = auth.uid() for update;
  if not found then
    raise exception 'Cette demande ne vous est pas adressée.' using errcode = 'insufficient_privilege';
  end if;
  if ligne.etat <> 'demande' then
    raise exception 'Cette demande n''attend plus de réponse.' using errcode = 'object_not_in_prerequisite_state';
  end if;

  if coalesce(accepte, false) then
    update accompagnants.guidage g
       set etat = 'accepte', accepte_le = now(), vu_guide_le = now(), vu_frere_le = now()
     where g.id = le_guidage;
    insert into accompagnants.journal (qui, geste, detail)
    values (ligne.guide, 'écran d''un frère regardé', jsonb_build_object('frere', ligne.frere));
    return 'accepte';
  end if;

  update accompagnants.guidage g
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
create or replace function public.accompagnants_terminer_guidage()
returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  touche int;
begin
  if auth.uid() is null then
    return false;
  end if;
  update accompagnants.guidage g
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
-- seulement quand il regarde (`je_regarde`) — l'écran du guide le dit quand
-- l'onglet « Guider un frère » est ouvert. Un guide parti ailleurs laisse
-- donc le guidage s'éteindre, au lieu de le tenir ouvert sans le voir.
create or replace function public.accompagnants_guidage(je_regarde boolean default false)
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
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    return;
  end if;

  update accompagnants.guidage g
     set vu_frere_le = case when g.frere = auth.uid() then now() else g.vu_frere_le end,
         vu_guide_le = case when g.guide = auth.uid() and coalesce(je_regarde, false) then now()
                            else g.vu_guide_le end
   where g.etat = 'accepte'
     and (g.frere = auth.uid() or (g.guide = auth.uid() and coalesce(je_regarde, false)));
  perform accompagnants.clore_guidages_perimes();

  return query
    select g.id,
           case when g.guide = auth.uid() then 'guide' else 'frere' end,
           g.etat,
           g.clos_par is not distinct from auth.uid() and g.clos_par is not null,
           p.id, p.prenom, p.nom,
           exists (select 1 from accompagnants.photo ph where ph.profil_id = p.id)
             and accompagnants.est_frere(p.id)
      from accompagnants.guidage g
      join public.profil p on p.id = case when g.guide = auth.uid() then g.frere else g.guide end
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
    'public.accompagnants_freres_a_guider()',
    'public.accompagnants_demander_guidage(uuid)',
    'public.accompagnants_repondre_guidage(uuid, boolean)',
    'public.accompagnants_terminer_guidage()',
    'public.accompagnants_guidage(boolean)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end
$$;
