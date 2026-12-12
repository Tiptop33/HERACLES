-- 0133_commission_accompagnants.sql
-- La commission ACCOMPAGNANTS ouvre sa première porte : inviter un frère.
--
-- Décision de Ludo, 12 décembre 2026 : les données des ACCOMPAGNANTS ne se
-- mélangent jamais avec celles d'EMPLOI. D'où un schéma à part,
-- `accompagnants`, que rien d'EMPLOI ne lit, et qui ne lit rien d'EMPLOI. Le
-- seul point commun est le compte (`public.profil`) et sa case de commission
-- (`public.profil_commission`, migration 0132).
--
-- Ce que ça change :
--   * schéma `accompagnants`, fermé : ni `anon` ni `authenticated` n'y
--     entrent. Il n'est pas exposé à l'API ; on n'y passe que par les
--     fonctions ci-dessous, qui portent chacune leur contrôle ;
--   * `accompagnants.membre` : le rôle d'un compte DANS la commission
--     (responsable, pilote, parrain, coach, expert, candidat) et son
--     département. Le rôle d'EMPLOI (`profil.role`) n'y joue aucun rôle ;
--   * `accompagnants.invitation` : même principe que `public.invitation`
--     (0009), jeton jamais stocké, seule son empreinte l'est ;
--   * un compte né d'une invitation ACCOMPAGNANTS ne reçoit PAS EMPLOI (un
--     garde devant `profil_commission`, sans toucher aux fonctions de 0132) ;
--   * un frère qui a déjà un compte HERACLES reçoit la commission tout de
--     suite, sans nouveau lien.
--
-- Qui invite qui :
--   * le responsable de la commission, et un administrateur d'HERACLES qui a
--     coché ACCOMPAGNANTS (pour nommer le premier responsable) : tout rôle,
--     tout département ;
--   * un pilote : parrain, coach, expert ou candidat, dans SON département.
--
-- « parrain » et « coach » sont deux rôles distincts (décision de Ludo, 12 décembre
-- 2026). Le parrain de cette commission n'est pas celui d'EMPLOI : autre
-- schéma, autre table, aucun lien entre les deux.

-- ---------------------------------------------------------------------------
-- 1. Le schéma, fermé
-- ---------------------------------------------------------------------------
create schema if not exists accompagnants;
revoke all on schema accompagnants from public, anon, authenticated;
grant usage on schema accompagnants to service_role;

do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                  where t.typname = 'role' and n.nspname = 'accompagnants') then
    create type accompagnants.role as enum ('responsable', 'pilote', 'parrain', 'coach', 'expert', 'candidat');
  end if;
end
$$;

-- Les cinq départements de la province, codes fixés une fois pour toutes.
create or replace function accompagnants.departement_connu(code text)
returns boolean language sql immutable as $$
  select code in ('33', '40', '47', '64pb', '64b')
$$;

-- ---------------------------------------------------------------------------
-- 2. Les membres
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.membre (
  id          uuid primary key default gen_random_uuid(),
  profil_id   uuid not null references public.profil (id) on delete cascade,
  role        accompagnants.role not null,
  -- Vide pour le responsable : il couvre toute la province.
  departement text,
  invite_par  uuid references public.profil (id) on delete set null,
  cree_le     timestamptz not null default now(),
  constraint membre_departement_connu check (departement is null or accompagnants.departement_connu(departement)),
  constraint membre_responsable_sans_departement check ((role = 'responsable') = (departement is null))
);

comment on table accompagnants.membre is
  'Le rôle d''un compte dans la commission ACCOMPAGNANTS. Sans rapport avec profil.role, qui est celui d''EMPLOI.';

create unique index if not exists membre_unique
  on accompagnants.membre (profil_id, role, coalesce(departement, ''));

alter table accompagnants.membre enable row level security;

-- ---------------------------------------------------------------------------
-- 3. Les invitations
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.invitation (
  id              uuid primary key default gen_random_uuid(),
  email           text not null check (email = lower(email)),
  prenom          text check (prenom is null or length(prenom) <= 80),
  nom             text check (nom is null or length(nom) <= 80),
  role            accompagnants.role not null,
  departement     text,
  jeton_empreinte text not null unique,
  invite_par      uuid references public.profil (id) on delete set null,
  profil_id       uuid references public.profil (id) on delete set null,
  etat            text not null default 'envoyee',
  cree_le         timestamptz not null default now(),
  expire_le       timestamptz not null default now() + interval '7 days',
  repondu_le      timestamptz,
  constraint invitation_etat_connu check (etat in ('envoyee', 'acceptee', 'refusee')),
  constraint invitation_departement_connu check (departement is null or accompagnants.departement_connu(departement)),
  constraint invitation_responsable_sans_departement check ((role = 'responsable') = (departement is null))
);

comment on table accompagnants.invitation is
  'Invitation à rejoindre la commission ACCOMPAGNANTS. Seule l''empreinte du jeton est conservée.';

create unique index if not exists invitation_acc_en_attente_unique
  on accompagnants.invitation (email) where etat = 'envoyee';

alter table accompagnants.invitation enable row level security;

grant all on all tables in schema accompagnants to service_role;

-- ---------------------------------------------------------------------------
-- 4. Les droits dans la commission
-- ---------------------------------------------------------------------------
-- A-t-il la commission cochée ? Sans elle, aucun rôle ne vaut.
create or replace function accompagnants.a_la_commission(compte uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profil_commission c
                  where c.profil_id = compte and c.commission = 'accompagnants')
$$;

-- Responsable, ou administrateur d'HERACLES qui a coché ACCOMPAGNANTS.
create or replace function accompagnants.dirige(compte uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select accompagnants.a_la_commission(compte)
     and (exists (select 1 from accompagnants.membre m where m.profil_id = compte and m.role = 'responsable')
          or exists (select 1 from public.profil p where p.id = compte and p.role = 'admin'))
$$;

create or replace function accompagnants.pilote_de(compte uuid, dep text)
returns boolean language sql stable security definer set search_path = public as $$
  select accompagnants.a_la_commission(compte)
     and exists (select 1 from accompagnants.membre m
                  where m.profil_id = compte and m.role = 'pilote' and m.departement = dep)
$$;

create or replace function accompagnants.peut_inviter(compte uuid, role_vise accompagnants.role, dep text)
returns boolean language sql stable security definer set search_path = public as $$
  select accompagnants.dirige(compte)
      or (role_vise in ('parrain', 'coach', 'expert', 'candidat') and accompagnants.pilote_de(compte, dep))
$$;

-- Donne la commission et le rôle. Interne : appelée par les fonctions ci-dessous.
create or replace function accompagnants.faire_entrer(
  compte uuid, role_vise accompagnants.role, dep text, emetteur uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.profil_commission (profil_id, commission)
  values (compte, 'accompagnants') on conflict do nothing;
  insert into accompagnants.membre (profil_id, role, departement, invite_par)
  values (compte, role_vise, dep, emetteur)
  on conflict (profil_id, role, coalesce(departement, '')) do nothing;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Inviter
--    Appelée sous service_role, après contrôle de la session, comme
--    `emettre_invitation` (0009). Le contrôle du droit est refait ici.
--    Renvoie `compte` non vide quand le frère avait déjà un compte : il est
--    alors entré tout de suite, et aucun lien n'est à envoyer.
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

  select u.id into existant from auth.users u where lower(u.email) = courriel limit 1;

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

-- Lire une invitation depuis son jeton : ce que l'écran affiche, rien de plus.
create or replace function public.accompagnants_invitation_par_empreinte(empreinte text)
returns table (id uuid, email text, prenom text, nom text, role accompagnants.role, departement text,
               invite_par_nom text, valable boolean, motif text)
language sql stable security definer set search_path = public as $$
  select i.id, i.email, i.prenom, i.nom, i.role, i.departement,
         nullif(trim(coalesce(p.prenom, '') || ' ' || coalesce(p.nom, '')), ''),
         i.etat = 'envoyee' and i.expire_le > now(),
         case when i.etat = 'acceptee' then 'deja_acceptee'
              when i.etat = 'refusee' then 'revoquee'
              when i.expire_le <= now() then 'expiree' end
    from accompagnants.invitation i
    left join public.profil p on p.id = i.invite_par
   where i.jeton_empreinte = empreinte
$$;

-- Accepter : le compte (créé par Supabase à l'envoi du lien) entre dans la
-- commission avec le rôle de l'invitation. Rien n'est touché dans EMPLOI.
create or replace function public.accompagnants_accepter_invitation(
  empreinte text, compte uuid, prenom_donne text, nom_donne text)
returns void language plpgsql security definer set search_path = public as $$
declare
  invit accompagnants.invitation%rowtype;
begin
  select * into invit from accompagnants.invitation where jeton_empreinte = empreinte for update;
  if invit.id is null then
    raise exception 'Invitation inconnue' using errcode = 'no_data_found';
  end if;
  if invit.etat <> 'envoyee' or invit.expire_le <= now() then
    raise exception 'Invitation caduque' using errcode = 'invalid_parameter_value';
  end if;
  if not exists (select 1 from auth.users u where u.id = compte and lower(u.email) = invit.email) then
    raise exception 'Cette invitation ne vaut pas pour ce compte' using errcode = 'insufficient_privilege';
  end if;

  update public.profil
     set prenom = coalesce(nullif(trim(prenom_donne), ''), prenom),
         nom = coalesce(nullif(trim(nom_donne), ''), nom)
   where id = compte;

  perform accompagnants.faire_entrer(compte, invit.role, invit.departement, invit.invite_par);

  update accompagnants.invitation set etat = 'acceptee', repondu_le = now(), profil_id = compte
   where id = invit.id;
end
$$;

create or replace function public.accompagnants_refuser_invitation(empreinte text)
returns void language sql security definer set search_path = public as $$
  update accompagnants.invitation set etat = 'refusee', repondu_le = now()
   where jeton_empreinte = empreinte and etat = 'envoyee'
$$;

-- ---------------------------------------------------------------------------
-- 6. Ce que lit l'écran de la commission, pour la personne connectée
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_mes_roles()
returns table (role accompagnants.role, departement text, dirige boolean)
language sql stable security definer set search_path = public as $$
  select m.role, m.departement, accompagnants.dirige(auth.uid())
    from accompagnants.membre m
   where m.profil_id = auth.uid() and accompagnants.a_la_commission(auth.uid())
  union all
  -- L'administrateur sans rôle dans la commission dirige quand même (premier responsable à nommer).
  select null, null, true
   where accompagnants.dirige(auth.uid())
     and not exists (select 1 from accompagnants.membre m where m.profil_id = auth.uid())
$$;

-- Les membres et les invitations en attente que la personne connectée peut voir :
-- tout, pour qui dirige ; son département, pour un pilote ; rien sinon.
create or replace function public.accompagnants_membres()
returns table (prenom text, nom text, email text, role accompagnants.role, departement text,
               etat text, depuis timestamptz)
language sql stable security definer set search_path = public as $$
  with moi as (select auth.uid() as id)
  select p.prenom, p.nom, u.email::text, m.role, m.departement, 'membre', m.cree_le
    from accompagnants.membre m
    join public.profil p on p.id = m.profil_id
    join auth.users u on u.id = m.profil_id, moi
   where accompagnants.a_la_commission(m.profil_id)
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, m.departement))
  union all
  select i.prenom, i.nom, i.email, i.role, i.departement, 'invitee', i.cree_le
    from accompagnants.invitation i, moi
   where i.etat = 'envoyee' and i.expire_le > now()
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, i.departement))
  order by 7 desc
$$;

-- ---------------------------------------------------------------------------
-- 7. Droits d'exécution
-- ---------------------------------------------------------------------------
revoke all on all functions in schema accompagnants from public, anon, authenticated;

revoke all on function public.accompagnants_inviter(uuid, text, text, text, accompagnants.role, text, text) from public, anon, authenticated;
revoke all on function public.accompagnants_invitation_par_empreinte(text) from public, anon, authenticated;
revoke all on function public.accompagnants_accepter_invitation(text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.accompagnants_refuser_invitation(text) from public, anon, authenticated;
grant execute on function public.accompagnants_inviter(uuid, text, text, text, accompagnants.role, text, text) to service_role;
grant execute on function public.accompagnants_invitation_par_empreinte(text) to service_role;
grant execute on function public.accompagnants_accepter_invitation(text, uuid, text, text) to service_role;
grant execute on function public.accompagnants_refuser_invitation(text) to service_role;

revoke all on function public.accompagnants_mes_roles() from public, anon;
revoke all on function public.accompagnants_membres() from public, anon;
grant execute on function public.accompagnants_mes_roles() to authenticated, service_role;
grant execute on function public.accompagnants_membres() to authenticated, service_role;
-- Le type des colonnes rendues doit être lisible par qui appelle.
grant usage on schema accompagnants to authenticated;
grant usage on type accompagnants.role to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Un compte né d'une invitation ACCOMPAGNANTS ne reçoit pas EMPLOI
--    `donner_emploi_au_nouveau_compte` (0132) reste telle quelle : on ne
--    redéfinit pas une fonction d'une autre migration, que son propre test
--    rejoue. Un garde se place devant l'insertion, et n'écarte EMPLOI que
--    dans un seul cas : le compte naît dans cette transaction même (création
--    par Supabase à l'envoi du lien), une invitation ACCOMPAGNANTS l'attend,
--    et aucune invitation EMPLOI ne l'attend. Cocher EMPLOI plus tard, dans
--    Admin › Comptes, n'est jamais empêché.
-- ---------------------------------------------------------------------------
create or replace function accompagnants.garder_emploi_a_la_naissance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  courriel text;
begin
  if new.commission <> 'emploi' then return new; end if;
  if not exists (select 1 from public.profil p where p.id = new.profil_id and p.cree_le = now()) then
    return new;
  end if;
  select lower(u.email) into courriel from auth.users u where u.id = new.profil_id;
  if courriel is not null
     and exists (select 1 from accompagnants.invitation i where i.email = courriel and i.etat = 'envoyee')
     and not exists (select 1 from public.invitation i where lower(i.email) = courriel and i.etat = 'envoyee') then
    return null;
  end if;
  return new;
end;
$$;

revoke all on function accompagnants.garder_emploi_a_la_naissance() from public, anon, authenticated;

drop trigger if exists garder_emploi_a_la_naissance on public.profil_commission;
create trigger garder_emploi_a_la_naissance
  before insert on public.profil_commission
  for each row execute function accompagnants.garder_emploi_a_la_naissance();
