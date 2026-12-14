-- 0149 — Les onglets « Coachs » et « Experts » de la commission ACCOMPAGNANTS.
--
-- Ce que ça change : demande de Ludo du 14 décembre 2026, le stylo de sa
-- propre fiche « juste avant la corbeille, comme les autres » pour les
-- coachs et les experts. Comme l'onglet « Parrains » (0144, 0148), une liste
-- par rôle :
--
--   * `accompagnants_freres_du_role(le_role)`, pour 'coach' ou 'expert' :
--     les membres de ce rôle et les invitations en attente pour ce rôle,
--     avec nom, adresse, téléphone, département, date d'entrée ; pour chacun,
--     ses candidats en cours :
--       - un coach : ceux dont il est le coach dans une Team en suivi de ce
--         département, avec le dernier rendez-vous de coaching passé ;
--       - un expert : ceux pour qui une intervention lui est proposée ou
--         acceptée, dans ce département, Team en suivi.
--
-- Et la corbeille (décision de Ludo, 14 décembre 2026) : comme pour un
-- parrain (0145), un coach encore dans une Team en suivi, ou un expert dont
-- une intervention est proposée ou acceptée, ne se retire pas.
-- `accompagnants_retirer` est reprise de 0145 avec ces deux cas en plus.
--
-- Qui voit quoi : comme « Parrains ». Qui dirige voit tout ; un pilote, son
-- département ; un coach ou un expert, SA ligne seulement (pour son stylo),
-- sans les invitations ; les autres, rien. Tout reste dans le schéma
-- `accompagnants` ; rien d'EMPLOI.

create or replace function public.accompagnants_freres_du_role(le_role text)
returns table (id uuid, nature text, prenom text, nom text, email text, telephone text,
               departement text, depuis timestamptz, candidats jsonb)
language sql stable security definer set search_path = public as $$
  with moi as (select auth.uid() as id)
  select m.id, 'membre', p.prenom, p.nom, u.email::text, nullif(trim(coalesce(p.telephone, '')), ''),
         m.departement, m.cree_le,
         case le_role
           when 'coach' then coalesce((
             select jsonb_agg(jsonb_build_object(
                      'id', a.id, 'prenom', pc.prenom, 'nom', pc.nom,
                      'dernier_echange', d.dernier, 'sans_echange', false)
                    order by pc.nom, pc.prenom)
               from accompagnants.team_membre t
               join accompagnants.accompagnement a on a.id = t.accompagnement_id
               join public.profil pc on pc.id = a.candidat_id
               cross join lateral (
                 select max(r.prevu_le) as dernier from accompagnants.rendez_vous r
                  where r.accompagnement_id = a.id and r.genre = 'coach' and r.prevu_le <= now()) d
              where t.profil_id = m.profil_id and t.role_team = 'coach'
                and a.departement = m.departement
                and accompagnants.en_suivi(a.id)), '[]'::jsonb)
           else coalesce((
             select jsonb_agg(distinct jsonb_build_object(
                      'id', a.id, 'prenom', pc.prenom, 'nom', pc.nom,
                      'dernier_echange', null, 'sans_echange', false))
               from accompagnants.intervention_expert ie
               join accompagnants.accompagnement a on a.id = ie.accompagnement_id
               join public.profil pc on pc.id = a.candidat_id
              where ie.expert_id = m.profil_id and ie.etat in ('proposee', 'acceptee')
                and a.departement = m.departement
                and accompagnants.en_suivi(a.id)), '[]'::jsonb)
         end
    from accompagnants.membre m
    join public.profil p on p.id = m.profil_id
    join auth.users u on u.id = m.profil_id, moi
   where le_role in ('coach', 'expert')
     and m.role::text = le_role
     and accompagnants.a_la_commission(m.profil_id)
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, m.departement)
          or m.profil_id = moi.id)
  union all
  select i.id, 'invitee', i.prenom, i.nom, i.email, i.telephone, i.departement, i.cree_le, '[]'::jsonb
    from accompagnants.invitation i, moi
   where le_role in ('coach', 'expert')
     and i.role::text = le_role and i.etat = 'envoyee' and i.expire_le > now()
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, i.departement))
$$;

revoke all on function public.accompagnants_freres_du_role(text) from public, anon;
grant execute on function public.accompagnants_freres_du_role(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- La corbeille : coach et expert retenus comme le parrain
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

    -- Le parrain ou le coach d'un candidat en suivi reste tant qu'il n'a pas
    -- été remplacé (0145, étendu au coach en 0149).
    if m.role in ('parrain', 'coach') and exists (
         select 1 from accompagnants.team_membre t
           join accompagnants.accompagnement a on a.id = t.accompagnement_id
          where t.profil_id = m.profil_id and t.role_team = m.role::text
            and a.departement = m.departement
            and accompagnants.en_suivi(a.id)) then
      raise exception 'Ce frère suit encore un candidat : remplacez-le d''abord dans sa Team'
        using errcode = 'object_not_in_prerequisite_state';
    end if;
    -- L'expert, tant qu'une intervention lui est proposée ou acceptée (0149).
    if m.role = 'expert' and exists (
         select 1 from accompagnants.intervention_expert ie
           join accompagnants.accompagnement a on a.id = ie.accompagnement_id
          where ie.expert_id = m.profil_id and ie.etat in ('proposee', 'acceptee')
            and a.departement = m.departement
            and accompagnants.en_suivi(a.id)) then
      raise exception 'Cet expert a encore une intervention en cours'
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
