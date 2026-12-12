-- 0134_retirer_un_membre_des_accompagnants.sql
-- Retirer un frère de la commission ACCOMPAGNANTS, depuis le cadre « Membres
-- de la commission » (demande de Ludo, 12 décembre 2026).
--
-- Ce que ça change :
--   * `accompagnants_membres_et_invitations()` : la liste de l'écran, avec
--     l'identifiant de chaque ligne et ce que la personne connectée peut en
--     faire. Nouvelle fonction plutôt que de changer celle de 0133 : le
--     serveur rejoue toutes les migrations à chaque mise en ligne, et 0133
--     recréerait l'ancienne forme par-dessus la nouvelle (incident du 7 août) ;
--   * `accompagnants_retirer()` : retire un rôle, ou annule une invitation en
--     attente. Quand le frère n'a plus aucun rôle dans la commission, seule sa
--     case ACCOMPAGNANTS est retirée : son compte et ses autres commissions
--     (EMPLOI…) ne sont pas touchés.
--
-- Qui retire qui : les mêmes règles que pour inviter (0133). Qui dirige
-- retire tout le monde ; un pilote, les parrains, coachs, experts et
-- candidats de son département. Personne ne se retire soi-même : on
-- s'enfermerait dehors.

-- ---------------------------------------------------------------------------
-- 1. Le droit de retirer une ligne
-- ---------------------------------------------------------------------------
create or replace function accompagnants.peut_retirer(
  compte uuid, cible_profil uuid, role_cible accompagnants.role, dep text)
returns boolean language sql stable security definer set search_path = public as $$
  select compte is distinct from cible_profil
     and accompagnants.peut_inviter(compte, role_cible, dep)
$$;

revoke all on function accompagnants.peut_retirer(uuid, uuid, accompagnants.role, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. La liste de l'écran
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_membres_et_invitations()
returns table (id uuid, nature text, prenom text, nom text, email text, role accompagnants.role,
               departement text, depuis timestamptz, c_est_moi boolean, retirable boolean)
language sql stable security definer set search_path = public as $$
  with moi as (select auth.uid() as id)
  select m.id, 'membre', p.prenom, p.nom, u.email::text, m.role, m.departement, m.cree_le,
         m.profil_id = moi.id,
         accompagnants.peut_retirer(moi.id, m.profil_id, m.role, m.departement)
    from accompagnants.membre m
    join public.profil p on p.id = m.profil_id
    join auth.users u on u.id = m.profil_id, moi
   where accompagnants.a_la_commission(m.profil_id)
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, m.departement))
  union all
  select i.id, 'invitee', i.prenom, i.nom, i.email, i.role, i.departement, i.cree_le,
         false,
         accompagnants.peut_retirer(moi.id, null, i.role, i.departement)
    from accompagnants.invitation i, moi
   where i.etat = 'envoyee' and i.expire_le > now()
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, i.departement))
  order by 8 desc
$$;

revoke all on function public.accompagnants_membres_et_invitations() from public, anon;
grant execute on function public.accompagnants_membres_et_invitations() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Retirer
--    Appelée sous service_role, après contrôle de la session. `cible` est
--    l'identifiant d'une ligne de membre ou d'une invitation en attente.
--    Renvoie ce qui a été fait : 'membre' ou 'invitation'.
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
