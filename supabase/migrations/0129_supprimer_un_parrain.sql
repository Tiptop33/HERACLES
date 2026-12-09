-- ---------------------------------------------------------------------------
-- 0129 — supprimer un parrain
--
-- Ce que ça change : une corbeille, devant le nom du parrain dans le tableau
-- des parrains (0127), supprime ce parrain — c'est-à-dire toutes les lignes
-- de parrainage que le tableau montre sous lui : ses invitations, ses liens,
-- et le lien qui le rattache aux candidats qu'il a présentés. Demande du
-- 9 décembre 2026.
--
-- CE QUI RESTE
--
-- Les fiches des candidats qu'il a présentés. Elles appartiennent au suivi,
-- pas au parrain : leur présentation (lien de parenté, urgence…), déjà
-- recopiée sur la fiche, reste où elle est. Un compte HERACLES que le parrain
-- aurait par ailleurs reste aussi : il vit dans `auth.users`, hors de portée
-- d'une fonction SQL. Il perd seulement ce que ses parrainages lui ouvraient.
--
-- QUI
--
-- Les mêmes que pour supprimer un candidat (0062) : l'administrateur, et les
-- titres du collège rangés dans `titre_qui_efface` (Vénérable Maître,
-- Secrétaire). Et seulement ce que le tableau leur montre : la fonction ne
-- supprime que des lignes que `les_parrains()` rend à la session — tout pour
-- l'administration, sa loge pour un référent. La règle de visibilité n'est
-- écrite qu'une fois, et la suppression ne peut pas être plus large qu'elle.
--
-- La fonction reçoit les lignes que l'écran affichait, pas une adresse : on
-- supprime ce qu'on a vu et confirmé. Une invitation arrivée entre-temps
-- reste, et le tableau la montre au rechargement.
--
-- LES PARRAINS VENUS DE BUBBLE NE REVIENNENT PAS
--
-- La reprise complète (`deverser_parrains_bubble()`, 0123 puis 0128) écrit
-- chaque couple (fiche parrain, candidat) par `on conflict … do update` : une
-- ligne supprimée reviendrait telle quelle à la reprise suivante. Chaque
-- couple supprimé est donc noté dans `parrainage_supprime`, et un
-- déclencheur écarte, à l'insertion, toute ligne reprise qui s'y trouve. Le
-- déclencheur plutôt qu'une réécriture de la reprise : il tient pour tout
-- écrivain présent et à venir, et la reprise reste celle de 0128.
--
-- Rejouable : `if not exists`, `create or replace`, `drop … if exists`.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. Les couples de Bubble supprimés
--    Aucune donnée personnelle : deux identifiants et une date.
-- ---------------------------------------------------------------------------
create table if not exists public.parrainage_supprime (
  bubble_id     text not null,
  candidat_id   uuid not null,
  supprime_le   timestamptz not null default now(),
  primary key (bubble_id, candidat_id)
);

comment on table public.parrainage_supprime is
  'Les couples (fiche parrain de Bubble, candidat) supprimés depuis le tableau '
  'des parrains (0129) : la reprise de Bubble ne les recrée pas.';

alter table public.parrainage_supprime enable row level security;
-- Aucune policy : seules les fonctions `security definer` ci-dessous y touchent.
revoke all on table public.parrainage_supprime from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. La reprise ne recrée pas ce qu'on a supprimé
--    `before insert` qui rend `null` : la ligne n'est pas écrite, sans
--    erreur. Le `do update` de la reprise ne s'applique qu'à une ligne qui
--    existe ; supprimée, elle n'existe plus, et l'insertion passe par ici.
-- ---------------------------------------------------------------------------
create or replace function public.parrainage_ecarter_le_supprime()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.bubble_id is not null and new.candidat_id is not null and exists (
       select 1 from public.parrainage_supprime s
        where s.bubble_id = new.bubble_id and s.candidat_id = new.candidat_id)
  then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists parrainage_ecarter_le_supprime on public.parrainage;
create trigger parrainage_ecarter_le_supprime
  before insert on public.parrainage
  for each row execute function public.parrainage_ecarter_le_supprime();

-- ---------------------------------------------------------------------------
-- 3. Le droit, pour la session en cours
--    Le même que pour les candidats : un seul registre dit qui, dans une
--    loge, fait un geste qui ne se défait pas.
-- ---------------------------------------------------------------------------
create or replace function public.puis_je_supprimer_des_parrains()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.puis_je_supprimer_des_candidats()
$$;

comment on function public.puis_je_supprimer_des_parrains() is
  'Vrai si la session peut supprimer un parrain : administrateur, ou titre du '
  'collège rangé dans titre_qui_efface (0129). L''écran s''en sert pour montrer '
  'la corbeille ; supprimer_un_parrain le redemande.';

revoke all on function public.puis_je_supprimer_des_parrains() from public, anon;
grant execute on function public.puis_je_supprimer_des_parrains() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Le geste
--
--   'supprime'    — c'est fait ; `lignes` dit combien
--   'introuvable' — aucune des lignes n'est visible de cette session, ou
--                   elles sont déjà supprimées
--
-- Le manque de droit lève, comme pour les candidats : une porte fermée.
-- ---------------------------------------------------------------------------
drop function if exists public.supprimer_un_parrain(uuid[]);

create function public.supprimer_un_parrain(cibles uuid[])
returns table (issue text, lignes integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if not public.puis_je_supprimer_des_parrains() then
    raise exception 'Ce compte ne peut pas supprimer de parrain'
      using errcode = 'insufficient_privilege';
  end if;

  -- Ce que le tableau montre à cette session, et rien d'autre.
  create temporary table if not exists pg_temp.parrain_a_supprimer (
    id uuid primary key
  ) on commit drop;
  truncate pg_temp.parrain_a_supprimer;

  insert into pg_temp.parrain_a_supprimer
  select distinct v.parrainage_id
    from public.les_parrains() v
   where v.parrainage_id = any (coalesce(cibles, array[]::uuid[]));

  -- Les couples venus de Bubble : notés avant de partir.
  insert into public.parrainage_supprime (bubble_id, candidat_id)
  select p.bubble_id, p.candidat_id
    from public.parrainage p
    join pg_temp.parrain_a_supprimer a on a.id = p.id
   where p.bubble_id is not null and p.candidat_id is not null
  on conflict do nothing;

  delete from public.parrainage p
   using pg_temp.parrain_a_supprimer a
   where p.id = a.id;
  get diagnostics n = row_count;

  if n = 0 then
    return query select 'introuvable'::text, 0;
  else
    return query select 'supprime'::text, n;
  end if;
end
$$;

comment on function public.supprimer_un_parrain(uuid[]) is
  'Supprime les lignes de parrainage données, parmi celles que les_parrains() '
  'montre à la session (0129). Les fiches des candidats restent. Les couples '
  'repris de Bubble sont notés pour que la reprise ne les recrée pas.';

revoke all on function public.supprimer_un_parrain(uuid[]) from public, anon;
grant execute on function public.supprimer_un_parrain(uuid[]) to authenticated;
