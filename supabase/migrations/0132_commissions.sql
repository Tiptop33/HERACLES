-- 0132_commissions.sql
-- HERACLES s'ouvre à six commissions : EMPLOI — la seule en service —, SANTÉ,
-- JURIDIQUE, LOGEMENT, AIDANTS, ACCOMPAGNANTS. AIDANTS et ACCOMPAGNANTS sont
-- deux commissions indépendantes. Un même compte, donc une même
-- adresse, peut en ouvrir plusieurs.
--
-- Décisions prises le 12 décembre 2026 :
--   * des cases à cocher par compte, et le même rôle dans toutes ses
--     commissions — pas de rôle par commission ;
--   * un compte ne voit que ses commissions ; les autres lui sont masquées.
--
-- Ce que ça change :
--   * `commission` (type) et `profil_commission` (table) : une ligne par
--     compte et par commission ouverte ;
--   * tout compte existant reçoit EMPLOI, une seule fois, à la création de la
--     table ; tout nouveau compte la reçoit à sa naissance. Personne ne perd
--     donc l'accès qu'il avait ;
--   * `mes_commissions()` : ce que lit l'application pour aiguiller après la
--     connexion ;
--   * `definir_commission()` : l'administrateur coche ou décoche, depuis
--     Admin › Comptes ; appelée sous service_role, elle refait le contrôle ;
--   * `est_admin()` et `est_referent_ou_admin()` exigent désormais la
--     commission EMPLOI : ce sont elles qui ouvrent les données d'EMPLOI dans
--     les policies. Un compte ouvert pour SANTÉ seulement ne lit donc aucune
--     fiche de candidat, même en interrogeant la base sans passer par l'écran.
--
-- Attention au mot : dans EMPLOI, « commission » désigne aussi la réunion
-- mensuelle (compte rendu, affiche). Ici, c'est l'un des six domaines.

-- ---------------------------------------------------------------------------
-- 1. Le type
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'commission') then
    create type public.commission as enum
      ('emploi', 'sante', 'juridique', 'logement', 'aidants', 'accompagnants');
  end if;
end
$$;

-- Une base qui aurait reçu le type à cinq valeurs — AIDANTS et ACCOMPAGNANTS
-- n'en faisaient qu'une dans la première écriture — reçoit la sixième.
alter type public.commission add value if not exists 'aidants' before 'accompagnants';

-- ---------------------------------------------------------------------------
-- 2. La table, et EMPLOI pour tous les comptes déjà là
--    Le serveur rejoue toutes les migrations à chaque déploiement : la
--    distribution d'EMPLOI ne se fait donc qu'à la création de la table, sans
--    quoi elle rendrait EMPLOI à qui l'administration l'a retirée.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.profil_commission') is null then
    create table public.profil_commission (
      profil_id  uuid not null references public.profil (id) on delete cascade,
      commission public.commission not null,
      cree_le    timestamptz not null default now(),
      primary key (profil_id, commission)
    );

    insert into public.profil_commission (profil_id, commission)
    select p.id, 'emploi' from public.profil p
    on conflict do nothing;
  end if;
end
$$;

comment on table public.profil_commission is
  'Les commissions qu''un compte peut ouvrir : une ligne par compte et par commission.';

alter table public.profil_commission enable row level security;

-- ---------------------------------------------------------------------------
-- 3. Les droits d'EMPLOI passent par la commission EMPLOI
--    Mêmes fonctions qu'en 0010 et 0080, une condition de plus. Définies avant
--    la policy de la section 5, qui s'en sert.
-- ---------------------------------------------------------------------------
create or replace function public.est_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profil p
     where p.id = auth.uid() and p.role = 'admin'
       and exists (select 1 from public.profil_commission c
                    where c.profil_id = p.id and c.commission = 'emploi'))
$$;

comment on function public.est_admin() is
  'Vrai si la personne connectée est administrateur et a la commission EMPLOI. Sert aux policies de l''écran d''administration.';

revoke all on function public.est_admin() from public, anon;
grant execute on function public.est_admin() to authenticated, service_role;

create or replace function public.est_referent_ou_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profil p
     where p.id = auth.uid() and p.role in ('referent', 'admin')
       and exists (select 1 from public.profil_commission c
                    where c.profil_id = p.id and c.commission = 'emploi'))
$$;

comment on function public.est_referent_ou_admin() is
  'Vrai si la personne connectée est référent ou administrateur et a la commission EMPLOI. Sert aux '
  'policies des écrans de l''espace de travail, fermés aux comptes chercheur.';

revoke all on function public.est_referent_ou_admin() from public, anon;
grant execute on function public.est_referent_ou_admin() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Tout nouveau compte naît avec EMPLOI
--    C'est la seule commission en service : un compte invité aujourd'hui
--    l'est pour elle. Les autres se cochent ensuite dans Admin › Comptes.
-- ---------------------------------------------------------------------------
create or replace function public.donner_emploi_au_nouveau_compte()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profil_commission (profil_id, commission)
  values (new.id, 'emploi')
  on conflict do nothing;
  return new;
end;
$$;

revoke all on function public.donner_emploi_au_nouveau_compte() from public, anon, authenticated;

drop trigger if exists donner_emploi_au_nouveau_compte on public.profil;
create trigger donner_emploi_au_nouveau_compte
  after insert on public.profil
  for each row execute function public.donner_emploi_au_nouveau_compte();

-- ---------------------------------------------------------------------------
-- 5. Lire : ses propres commissions ; l'administrateur, celles de tous
--    Aucune écriture depuis l'application : cocher passe par
--    `definir_commission`, qui porte les refus.
-- ---------------------------------------------------------------------------
grant select on public.profil_commission to authenticated;

drop policy if exists profil_commission_lecture on public.profil_commission;
create policy profil_commission_lecture on public.profil_commission
  for select
  to authenticated
  using (profil_id = auth.uid() or (select public.est_admin()));

-- L'administrateur lit les commissions de tous par la table : l'application ne
-- doit donc pas s'y fier pour « les miennes ». Cette fonction ne rend que
-- celles de la personne connectée, dans l'ordre du type.
create or replace function public.mes_commissions()
returns setof public.commission
language sql
stable
security definer
set search_path = public
as $$
  select c.commission from public.profil_commission c
   where c.profil_id = auth.uid()
   order by c.commission
$$;

comment on function public.mes_commissions() is
  'Les commissions que la personne connectée peut ouvrir. Sert à l''aiguillage après la connexion.';

revoke all on function public.mes_commissions() from public, anon;
grant execute on function public.mes_commissions() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Cocher ou décocher une commission d'un compte
--    Appelée sous service_role, après contrôle de la session, comme
--    `modifier_compte` (0109). Refus :
--      * qui n'est pas administrateur ;
--      * le compte d'un candidat ou un compte de base : les commissions sont
--        celles des accompagnants ;
--      * se retirer EMPLOI à soi-même : l'écran des comptes y vit, on
--        s'enfermerait dehors ;
--      * retirer la dernière commission : le compte n'ouvrirait plus rien.
-- ---------------------------------------------------------------------------
create or replace function public.definir_commission(
  emetteur uuid,
  cible uuid,
  laquelle public.commission,
  ouverte boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  compte public.profil%rowtype;
begin
  if not exists (select 1 from public.profil where id = emetteur and role = 'admin') then
    raise exception 'Seul un administrateur peut régler les commissions d''un compte'
      using errcode = 'insufficient_privilege';
  end if;

  if laquelle is null or ouverte is null then
    raise exception 'Commission requise' using errcode = 'invalid_parameter_value';
  end if;

  select * into compte from public.profil where id = cible for update;
  if compte.id is null then
    raise exception 'Compte inconnu' using errcode = 'no_data_found';
  end if;

  if compte.role = 'chercheur' then
    raise exception 'Les commissions ne se règlent que pour un référent ou un administrateur'
      using errcode = 'invalid_parameter_value';
  end if;

  if ouverte then
    insert into public.profil_commission (profil_id, commission)
    values (compte.id, laquelle)
    on conflict do nothing;
    return;
  end if;

  if compte.id = emetteur and laquelle = 'emploi' then
    raise exception 'On ne se retire pas la commission EMPLOI' using errcode = 'check_violation';
  end if;

  if not exists (select 1 from public.profil_commission c
                  where c.profil_id = compte.id and c.commission <> laquelle) then
    raise exception 'Un compte garde au moins une commission' using errcode = 'restrict_violation';
  end if;

  delete from public.profil_commission c
   where c.profil_id = compte.id and c.commission = laquelle;
end;
$$;

comment on function public.definir_commission(uuid, uuid, public.commission, boolean) is
  'Ouvre ou ferme une commission à un compte. Réservé aux administrateurs ; appelée sous service_role.';

revoke all on function public.definir_commission(uuid, uuid, public.commission, boolean)
  from public, anon, authenticated;
grant execute on function public.definir_commission(uuid, uuid, public.commission, boolean)
  to service_role;
