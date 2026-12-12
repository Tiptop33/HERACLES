-- 0136_invitations_annulees_des_accompagnants.sql
-- Une invitation annulée par la corbeille rejoint la liste des frères retirés
-- (signalement de Ludo, 12 décembre 2026 : « je n'ai pas le frère retiré dans
-- la liste »).
--
-- Ce qui se passait : la corbeille d'une ligne « Invité le … » annulait
-- l'invitation (0134), et 0135 ne gardait la trace que des MEMBRES retirés.
-- Un frère qui n'avait pas encore ouvert son lien disparaissait donc de
-- l'écran, sans pouvoir être réinvité d'un geste ni effacé.
--
-- Ce que ça change :
--   * `accompagnants.invitation` gagne `annulee_par` et `annulee_le` : une
--     annulation par la corbeille se distingue enfin d'un refus du frère ou
--     d'une invitation remplacée ;
--   * `accompagnants_retirer()` les renseigne (même signature qu'en 0134 et
--     0135 : le rejeu laisse toujours cette version-ci) ;
--   * `accompagnants_retires_et_annulees()` : la liste de l'écran, membres
--     retirés et invitations annulées ensemble. Nouvelle fonction : changer le
--     type de retour de celle de 0135 casserait le rejeu ;
--   * `accompagnants_invitation_annulee()` : ce qu'il faut pour réinviter ;
--   * `accompagnants_effacer_invitation()` : efface l'invitation annulée, et dit
--     si le compte que Supabase avait créé pour elle ne sert plus à rien ;
--   * `accompagnants_inviter()` (0133) ne compte plus comme « compte existant »
--     un compte jamais ouvert : réinviter un frère dont le premier lien n'a pas
--     servi lui renvoie un lien, au lieu de le faire entrer sans mot de passe.
--
-- Rien n'est lu ni écrit dans les tables d'EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. La trace de l'annulation
-- ---------------------------------------------------------------------------
alter table accompagnants.invitation
  add column if not exists annulee_par uuid references public.profil (id) on delete set null,
  add column if not exists annulee_le  timestamptz;

-- ---------------------------------------------------------------------------
-- 2. Retirer : comme 0135, en datant l'annulation d'une invitation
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

-- ---------------------------------------------------------------------------
-- 3. Inviter : comme 0133, un compte jamais ouvert n'est pas un compte
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_inviter(
  emetteur uuid, adresse text, prenom_donne text, nom_donne text,
  role_vise accompagnants.role, dep text, empreinte text)
returns table (invitation_id uuid, compte uuid)
language plpgsql security definer set search_path = public as $$
declare
  courriel text := lower(trim(coalesce(adresse, '')));
  existant uuid;
  nouvelle uuid;
begin
  if role_vise is null then
    raise exception 'Rôle requis' using errcode = 'invalid_parameter_value';
  end if;
  if role_vise = 'responsable' then dep := null;
  elsif dep is null or not accompagnants.departement_connu(dep) then
    raise exception 'Département requis' using errcode = 'invalid_parameter_value';
  end if;
  if not accompagnants.peut_inviter(emetteur, role_vise, dep) then
    raise exception 'Vous ne pouvez pas inviter avec ce rôle dans ce département'
      using errcode = 'insufficient_privilege';
  end if;
  if courriel !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Adresse email invalide' using errcode = 'invalid_parameter_value';
  end if;

  -- Un compte n'existe vraiment qu'une fois ouvert : celui que Supabase crée en
  -- envoyant un lien reste sans mot de passe tant que le lien n'a pas servi.
  -- Le faire « entrer tout de suite » le laisserait à la porte ; c'est un
  -- nouveau lien qu'il lui faut (même règle qu'EMPLOI, 0111).
  select u.id into existant from auth.users u
   where lower(u.email) = courriel and u.email_confirmed_at is not null
   limit 1;

  -- L'invitation en attente pour cette adresse laisse la place à la nouvelle.
  update accompagnants.invitation set etat = 'refusee', repondu_le = now()
   where email = courriel and etat = 'envoyee';

  insert into accompagnants.invitation
    (email, prenom, nom, role, departement, jeton_empreinte, invite_par, profil_id, etat, repondu_le)
  values
    (courriel, nullif(trim(prenom_donne), ''), nullif(trim(nom_donne), ''), role_vise, dep, empreinte, emetteur,
     existant, case when existant is null then 'envoyee' else 'acceptee' end,
     case when existant is null then null else now() end)
  returning id into nouvelle;

  if existant is not null then
    perform accompagnants.faire_entrer(existant, role_vise, dep, emetteur);
  end if;

  return query select nouvelle, existant;
end
$$;

revoke all on function public.accompagnants_inviter(uuid, text, text, text, accompagnants.role, text, text)
  from public, anon, authenticated;
grant execute on function public.accompagnants_inviter(uuid, text, text, text, accompagnants.role, text, text)
  to service_role;

-- ---------------------------------------------------------------------------
-- 4. La liste de l'écran : membres retirés et invitations annulées
--    Mêmes yeux que la liste des membres. Une invitation annulée disparaît
--    de la liste dès qu'une nouvelle invitation, ou un compte ouvert, a pris
--    le relais pour cette adresse.
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_retires_et_annulees()
returns table (id uuid, nature text, prenom text, nom text, email text, role accompagnants.role,
               departement text, retire_le timestamptz, gerable boolean)
language sql stable security definer set search_path = public as $$
  with moi as (select auth.uid() as id)
  select r.id, 'membre', r.prenom, r.nom, r.email, r.role, r.departement, r.retire_le, r.gerable
    from public.accompagnants_retires() r
  union all
  select i.id, 'invitee', i.prenom, i.nom, i.email, i.role, i.departement, i.annulee_le,
         accompagnants.peut_retirer(moi.id, null, i.role, i.departement)
    from accompagnants.invitation i, moi
   where i.etat = 'refusee' and i.annulee_le is not null
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, i.departement))
     and not exists (
       select 1 from accompagnants.invitation j
        where j.email = i.email and j.cree_le > i.cree_le and j.etat in ('envoyee', 'acceptee'))
  order by 8 desc
$$;

revoke all on function public.accompagnants_retires_et_annulees() from public, anon;
grant execute on function public.accompagnants_retires_et_annulees() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Ce qu'il faut pour réinviter
--    Appelée sous service_role, après contrôle de la session. Ne rend une
--    invitation annulée qu'à qui aurait pu l'annuler. La route réinvite
--    ensuite par le chemin ordinaire (accompagnants_inviter), qui refait tous
--    les contrôles, puis efface l'ancienne.
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_invitation_annulee(emetteur uuid, cible uuid)
returns table (email text, prenom text, nom text, role accompagnants.role, departement text)
language plpgsql stable security definer set search_path = public as $$
declare
  i accompagnants.invitation%rowtype;
begin
  select * into i from accompagnants.invitation
   where id = cible and etat = 'refusee' and annulee_le is not null;
  if i.id is null then
    raise exception 'Invitation annulée introuvable' using errcode = 'no_data_found';
  end if;
  if not accompagnants.peut_retirer(emetteur, null, i.role, i.departement) then
    raise exception 'Vous ne pouvez pas réinviter ce frère' using errcode = 'insufficient_privilege';
  end if;
  return query select i.email, i.prenom, i.nom, i.role, i.departement;
end
$$;

revoke all on function public.accompagnants_invitation_annulee(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accompagnants_invitation_annulee(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 6. Effacer une invitation annulée
--    Appelée sous service_role, après contrôle de la session. Supabase avait
--    créé un compte en envoyant le lien : `compte_seul` dit s'il n'a plus rien
--    nulle part (même définition qu'en 0135), et c'est la route qui le
--    supprime alors.
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_effacer_invitation(emetteur uuid, cible uuid)
returns table (compte uuid, compte_seul boolean)
language plpgsql security definer set search_path = public as $$
declare
  i accompagnants.invitation%rowtype;
  c uuid;
begin
  select * into i from accompagnants.invitation
   where id = cible and etat = 'refusee' and annulee_le is not null for update;
  if i.id is null then
    raise exception 'Invitation annulée introuvable' using errcode = 'no_data_found';
  end if;
  if not accompagnants.peut_retirer(emetteur, null, i.role, i.departement) then
    raise exception 'Vous ne pouvez pas effacer cette invitation' using errcode = 'insufficient_privilege';
  end if;

  delete from accompagnants.invitation where id = i.id;

  select u.id into c from auth.users u where lower(u.email) = i.email limit 1;
  return query
  select c,
         c is not null
     and c is distinct from emetteur
     and exists (select 1 from public.profil p where p.id = c and p.role = 'chercheur')
     and not exists (select 1 from public.profil_commission pc where pc.profil_id = c)
     and not exists (select 1 from accompagnants.membre m where m.profil_id = c)
     and not exists (select 1 from accompagnants.membre_retire x where x.profil_id = c)
     and not exists (select 1 from accompagnants.invitation j where j.email = i.email and j.etat = 'envoyee');
end
$$;

revoke all on function public.accompagnants_effacer_invitation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accompagnants_effacer_invitation(uuid, uuid) to service_role;
