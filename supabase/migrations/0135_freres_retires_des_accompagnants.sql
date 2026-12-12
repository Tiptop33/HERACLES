-- 0135_freres_retires_des_accompagnants.sql
-- Les frères retirés de la commission ACCOMPAGNANTS, gardés en mémoire pour
-- être réactivés ou effacés (demande de Ludo, 12 décembre 2026).
--
-- Ce que ça change :
--   * `accompagnants.membre_retire` : la trace d'un rôle retiré (qui, quel
--     rôle, quel département, quand, par qui). Jusqu'ici, retirer effaçait le
--     rôle sans laisser de trace : on ne pouvait ni le rendre, ni l'effacer ;
--   * `accompagnants_retirer()` (0134) garde désormais cette trace. Elle est
--     redéfinie ici avec la même signature et le même type de retour : le
--     rejeu de 0134 puis de 0135 à chaque mise en ligne laisse donc toujours
--     cette version-ci ;
--   * `accompagnants_retires()` : la liste de l'écran, sous les membres ;
--   * `accompagnants_reactiver()` : rend au frère le rôle qu'il avait ;
--   * `accompagnants_effacer()` : efface la trace pour de bon. Elle dit si le
--     compte n'a plus rien nulle part (aucune commission, aucun rôle d'EMPLOI) :
--     c'est la route, et elle seule, qui décide alors du sort du compte.
--
-- Rien n'est lu ni écrit dans les tables d'EMPLOI. Les droits sont ceux de
-- 0134 : qui peut retirer un rôle peut le rendre ou en effacer la trace.

-- ---------------------------------------------------------------------------
-- 1. La trace des rôles retirés
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.membre_retire (
  id          uuid primary key default gen_random_uuid(),
  profil_id   uuid not null references public.profil (id) on delete cascade,
  role        accompagnants.role not null,
  departement text,
  -- Quand il était entré, et qui l'avait fait entrer : rendus tels quels à la
  -- réactivation, pour que « Membre depuis » ne mente pas.
  entre_le    timestamptz,
  retire_par  uuid references public.profil (id) on delete set null,
  retire_le   timestamptz not null default now(),
  constraint membre_retire_departement_connu
    check (departement is null or accompagnants.departement_connu(departement)),
  constraint membre_retire_responsable_sans_departement check ((role = 'responsable') = (departement is null))
);

comment on table accompagnants.membre_retire is
  'Un rôle retiré de la commission ACCOMPAGNANTS, en attente d''être rendu ou effacé.';

-- Un même rôle n'est gardé qu'une fois : le retirer deux fois rafraîchit la date.
create unique index if not exists membre_retire_unique
  on accompagnants.membre_retire (profil_id, role, coalesce(departement, ''));

alter table accompagnants.membre_retire enable row level security;
-- Aucune policy : tout passe par les fonctions ci-dessous.
revoke all on accompagnants.membre_retire from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Retirer : comme 0134, en gardant la trace
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_retirer(emetteur uuid, cible uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare
  m accompagnants.membre%rowtype;
  i accompagnants.invitation%rowtype;
begin
  select * into m from accompagnants.membre where id = cible for update;
  if m.id is not null then
    if m.profil_id = emetteur then
      raise exception 'On ne se retire pas soi-même de la commission' using errcode = 'check_violation';
    end if;
    if not accompagnants.peut_retirer(emetteur, m.profil_id, m.role, m.departement) then
      raise exception 'Vous ne pouvez pas retirer ce membre' using errcode = 'insufficient_privilege';
    end if;

    insert into accompagnants.membre_retire (profil_id, role, departement, entre_le, retire_par)
    values (m.profil_id, m.role, m.departement, m.cree_le, emetteur)
    on conflict (profil_id, role, coalesce(departement, ''))
    do update set retire_le = now(), retire_par = excluded.retire_par, entre_le = excluded.entre_le;

    delete from accompagnants.membre where id = m.id;

    -- Plus aucun rôle dans la commission : la case ACCOMPAGNANTS part, et elle
    -- seule. Le compte et ses autres commissions restent.
    if not exists (select 1 from accompagnants.membre where profil_id = m.profil_id) then
      delete from public.profil_commission
       where profil_id = m.profil_id and commission = 'accompagnants';
    end if;
    return 'membre';
  end if;

  select * into i from accompagnants.invitation where id = cible and etat = 'envoyee' for update;
  if i.id is not null then
    if not accompagnants.peut_retirer(emetteur, null, i.role, i.departement) then
      raise exception 'Vous ne pouvez pas annuler cette invitation' using errcode = 'insufficient_privilege';
    end if;
    update accompagnants.invitation set etat = 'refusee', repondu_le = now() where id = i.id;
    return 'invitation';
  end if;

  raise exception 'Membre introuvable' using errcode = 'no_data_found';
end
$$;

revoke all on function public.accompagnants_retirer(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accompagnants_retirer(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 3. La liste des frères retirés
--    Mêmes yeux que la liste des membres : qui dirige voit tout, un pilote
--    son département. Un rôle rendu entre-temps par une nouvelle invitation
--    n'y figure plus.
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_retires()
returns table (id uuid, prenom text, nom text, email text, role accompagnants.role,
               departement text, retire_le timestamptz, gerable boolean)
language sql stable security definer set search_path = public as $$
  with moi as (select auth.uid() as id)
  select r.id, p.prenom, p.nom, u.email::text, r.role, r.departement, r.retire_le,
         accompagnants.peut_retirer(moi.id, r.profil_id, r.role, r.departement)
    from accompagnants.membre_retire r
    join public.profil p on p.id = r.profil_id
    join auth.users u on u.id = r.profil_id, moi
   where (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, r.departement))
     and not exists (
       select 1 from accompagnants.membre m
        where m.profil_id = r.profil_id and m.role = r.role
          and coalesce(m.departement, '') = coalesce(r.departement, ''))
  order by r.retire_le desc
$$;

revoke all on function public.accompagnants_retires() from public, anon;
grant execute on function public.accompagnants_retires() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Réactiver
--    Appelée sous service_role, après contrôle de la session. Le frère
--    retrouve le rôle et le département qu'il avait, et la case
--    ACCOMPAGNANTS. Renvoie le compte réactivé.
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_reactiver(emetteur uuid, cible uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  r accompagnants.membre_retire%rowtype;
begin
  select * into r from accompagnants.membre_retire where id = cible for update;
  if r.id is null then
    raise exception 'Frère retiré introuvable' using errcode = 'no_data_found';
  end if;
  if not accompagnants.peut_retirer(emetteur, r.profil_id, r.role, r.departement) then
    raise exception 'Vous ne pouvez pas réactiver ce frère' using errcode = 'insufficient_privilege';
  end if;

  perform accompagnants.faire_entrer(r.profil_id, r.role, r.departement, emetteur);
  -- Il redevient membre depuis la date de sa première entrée.
  update accompagnants.membre set cree_le = coalesce(r.entre_le, cree_le)
   where profil_id = r.profil_id and role = r.role
     and coalesce(departement, '') = coalesce(r.departement, '');
  delete from accompagnants.membre_retire where id = r.id;
  return r.profil_id;
end
$$;

revoke all on function public.accompagnants_reactiver(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accompagnants_reactiver(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Effacer définitivement
--    Appelée sous service_role, après contrôle de la session. Efface la trace
--    du rôle retiré. Renvoie `compte_seul` vrai quand le compte n'a plus rien
--    nulle part : aucun rôle ni trace dans la commission, aucune commission
--    cochée, et pas de rôle d'EMPLOI (référent, administrateur). Seul un tel
--    compte peut, ensuite, être supprimé par la route.
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_effacer(emetteur uuid, cible uuid)
returns table (compte uuid, compte_seul boolean)
language plpgsql security definer set search_path = public as $$
declare
  r accompagnants.membre_retire%rowtype;
begin
  select * into r from accompagnants.membre_retire where id = cible for update;
  if r.id is null then
    raise exception 'Frère retiré introuvable' using errcode = 'no_data_found';
  end if;
  if not accompagnants.peut_retirer(emetteur, r.profil_id, r.role, r.departement) then
    raise exception 'Vous ne pouvez pas effacer ce frère' using errcode = 'insufficient_privilege';
  end if;

  delete from accompagnants.membre_retire where id = r.id;

  return query
  select r.profil_id,
         exists (select 1 from public.profil p where p.id = r.profil_id and p.role = 'chercheur')
     and not exists (select 1 from public.profil_commission c where c.profil_id = r.profil_id)
     and not exists (select 1 from accompagnants.membre m where m.profil_id = r.profil_id)
     and not exists (select 1 from accompagnants.membre_retire x where x.profil_id = r.profil_id);
end
$$;

revoke all on function public.accompagnants_effacer(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accompagnants_effacer(uuid, uuid) to service_role;
