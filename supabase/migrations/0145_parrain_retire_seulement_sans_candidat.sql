-- 0145 — Un parrain ne quitte la commission qu'une fois sans candidat.
--
-- Ce que ça change : l'onglet « Parrains » reçoit une corbeille par ligne
-- (demande de Ludo du 14 décembre 2026). Ludo a tranché le cas du parrain
-- encore désigné dans une Team : la suppression est REFUSÉE tant qu'il est le
-- parrain d'un candidat en suivi dans ce département. Le pilote le remplace
-- d'abord dans chaque Team, puis le retire.
--
-- Pourquoi dans la base : le retrait part aussi de l'onglet « Inviter un
-- Frère ». Sans ce verrou, la Team garderait un parrain qui n'a plus accès à
-- la commission — un parrain fantôme, invisible du candidat comme du pilote.
--
-- La règle suit celle de l'onglet (0144) : Team en suivi (dossier validé,
-- candidat non exclu), même département que le rôle retiré. Un candidat exclu
-- ne retient personne. Seul le rôle « parrain » est concerné.
--
-- Erreur levée : `object_not_in_prerequisite_state` (55000). Tout le reste de
-- `accompagnants_retirer` est repris tel quel de 0136.
--
-- Tout reste dans le schéma `accompagnants` ; rien d'EMPLOI.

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

    -- Le parrain d'un candidat en suivi reste tant qu'il n'a pas été remplacé.
    if m.role = 'parrain' and exists (
         select 1 from accompagnants.team_membre t
           join accompagnants.accompagnement a on a.id = t.accompagnement_id
          where t.profil_id = m.profil_id and t.role_team = 'parrain'
            and a.departement = m.departement
            and accompagnants.en_suivi(a.id)) then
      raise exception 'Ce parrain suit encore un candidat : remplacez-le d''abord dans sa Team'
        using errcode = 'object_not_in_prerequisite_state';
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
    update accompagnants.invitation
       set etat = 'refusee', repondu_le = now(), annulee_par = emetteur, annulee_le = now()
     where id = i.id;
    return 'invitation';
  end if;

  raise exception 'Membre introuvable' using errcode = 'no_data_found';
end
$$;
revoke all on function public.accompagnants_retirer(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accompagnants_retirer(uuid, uuid) to service_role;
