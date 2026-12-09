-- ---------------------------------------------------------------------------
-- 0129 — effacer un parrain, à sa demande
--
-- Ce que ça change : l'administration peut effacer un parrain depuis le
-- tableau des parrains (0127). Son nom, son prénom, son adresse, son
-- téléphone et sa loge quittent HERACLES ; il disparaît du tableau. Les
-- candidats qu'il a présentés restent, avec la date de leur présentation et
-- ce qu'il en avait dit (lien de parenté, urgence…), qui est le dossier du
-- candidat et non le sien.
--
-- POURQUOI
--
-- Un parrain a le droit d'obtenir l'effacement de ses données (RGPD,
-- art. 17). Rien ne le permettait : la table `parrainage` n'est ouverte à
-- personne en écriture, et seule la suppression d'un dossier de candidat
-- emportait les lignes qui le concernent.
--
-- ANONYMISER, PAS SUPPRIMER
--
-- Supprimer les lignes ferait perdre au dossier du candidat la trace de sa
-- présentation, et rendrait leurs droits à des reprises qui les recréeraient.
-- Une ligne qui porte un candidat reste donc, vidée de tout ce qui désigne le
-- parrain — sans adresse, comme un dossier ouvert sans parrain (0060) —, et
-- `parrain_efface_le` dit quand. Une invitation restée sans candidat (en
-- attente, expirée ou remplacée) ne porte que le parrain : elle est
-- supprimée, et son lien cesse de valoir.
--
-- CE QUE BUBBLE RAMÈNERAIT
--
-- Bubble garde ses fiches, et une reprise complète (`reprendre-bubble.sh`)
-- peut encore être rejouée : elle réécrirait la copie brute (`bubble_brut`,
-- type `parrain`), l'adresse du parrain sur la fiche du candidat repris
-- (`candidat.parrain_email`), puis, par `deverser_parrains_bubble()`, les
-- lignes de `parrainage`. Pour qu'un effacement tienne :
--
-- * `parrain_efface` garde l'EMPREINTE de l'adresse effacée (SHA-256 de
--   l'adresse en minuscules) — jamais l'adresse elle-même. C'est le minimum
--   pour reconnaître la personne quand Bubble la renvoie ;
-- * un déclencheur sur `bubble_brut` ne laisse d'une fiche `parrain` effacée
--   que ce qui ne la désigne pas : identifiant, dates, auteur, loge du
--   référent, et la présentation du candidat ;
-- * un déclencheur sur `candidat` vide `parrain_email` d'une fiche reprise de
--   Bubble quand l'adresse est effacée.
--
-- `deverser_parrains_bubble()` lit ces deux sources : il n'a plus rien à
-- écrire du parrain, et n'est pas modifié.
--
-- CE QUI N'EST PAS TOUCHÉ
--
-- * Le COMPTE HERACLES du parrain, s'il en a un : il s'efface à part, dans
--   Administration › Comptes (0113). La fonction dit s'il existe.
-- * Mais le droit de lire les dossiers qu'il a présentés (`candidat.parrain_id`,
--   0057, 0124) lui est retiré : il le tenait de sa qualité de parrain.
-- * Un parrain effacé qui revient de lui-même, invité de nouveau dans
--   HERACLES, est un nouveau parrainage : rien ne l'en empêche. Seules les
--   données venues de Bubble sont filtrées.
--
-- Réservé à l'administration : `effacer_un_parrain()` le vérifie elle-même.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. La trace de l'effacement sur une ligne
--    `parrain_email` est facultative depuis 0060 : rien d'autre à changer.
-- ---------------------------------------------------------------------------
alter table public.parrainage add column if not exists parrain_efface_le timestamptz;

comment on column public.parrainage.parrain_efface_le is
  'Quand le parrain de cette ligne a été effacé à sa demande (0129) : son nom, '
  'son adresse, son téléphone et sa loge ont été retirés.';

-- ---------------------------------------------------------------------------
-- 2. Les adresses effacées, par leur seule empreinte
-- ---------------------------------------------------------------------------
create table if not exists public.parrain_efface (
  empreinte  text primary key check (empreinte ~ '^[0-9a-f]{64}$'),
  efface_le  timestamptz not null default now(),
  -- Le compte de l'administrateur qui a effacé. Pas de clé étrangère : la
  -- trace doit survivre à l'effacement de ce compte.
  efface_par uuid
);

comment on table public.parrain_efface is
  'Les parrains effacés à leur demande (0129), reconnus par l''empreinte SHA-256 '
  'de leur adresse — jamais l''adresse. Sert à ce qu''une reprise de Bubble ne '
  'les ramène pas.';

alter table public.parrain_efface enable row level security;
revoke all on public.parrain_efface from public, anon, authenticated;
grant all on public.parrain_efface to service_role;

-- L'empreinte d'une adresse, comparée comme la base compare les parrains
-- (minuscules, sans espaces autour). Nulle pour une adresse vide.
create or replace function public.empreinte_d_adresse(adresse text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
           when nullif(btrim(adresse), '') is null then null
           else encode(sha256(convert_to(lower(btrim(adresse)), 'UTF8')), 'hex')
         end
$$;

create or replace function public.adresse_de_parrain_effacee(adresse text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.parrain_efface e
     where e.empreinte = public.empreinte_d_adresse(adresse))
$$;

revoke all on function public.adresse_de_parrain_effacee(text) from public, anon, authenticated;
grant execute on function public.adresse_de_parrain_effacee(text) to service_role;

-- ---------------------------------------------------------------------------
-- 3. La copie brute de Bubble ne garde rien d'un parrain effacé
--    Liste blanche plutôt que noire : un champ de Bubble qu'on ne connaît pas
--    encore ne doit pas faire revenir la personne.
-- ---------------------------------------------------------------------------
create or replace function public.bubble_brut_sans_parrain_efface()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.type_bubble = 'parrain'
     and public.adresse_de_parrain_effacee(new.donnees->>'EMAIL PARRAIN') then
    new.donnees := coalesce(
      (select jsonb_object_agg(k, v)
         from jsonb_each(new.donnees) as t(k, v)
        where k in ('_id', 'Created Date', 'Modified Date', 'Created By',
                    'LOGE REFERENT PARRAIN', 'NUM-CANDIT-PARRAIN',
                    'CM', 'DEVOILER', 'URGENCE', 'URGENCE MOTIVE', 'LIEN PARENTE')),
      '{}'::jsonb) || '{"efface": true}'::jsonb;
  end if;
  return new;
end
$$;

drop trigger if exists bubble_brut_parrain_efface on public.bubble_brut;
create trigger bubble_brut_parrain_efface
  before insert or update on public.bubble_brut
  for each row execute function public.bubble_brut_sans_parrain_efface();

-- ---------------------------------------------------------------------------
-- 4. Ni la fiche d'un candidat repris
-- ---------------------------------------------------------------------------
create or replace function public.candidat_sans_parrain_efface()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.bubble_id is not null
     and new.parrain_email is not null
     and public.adresse_de_parrain_effacee(new.parrain_email) then
    new.parrain_email := null;
  end if;
  return new;
end
$$;

drop trigger if exists candidat_parrain_efface on public.candidat;
create trigger candidat_parrain_efface
  before insert or update of parrain_email on public.candidat
  for each row execute function public.candidat_sans_parrain_efface();

-- ---------------------------------------------------------------------------
-- 5. Le déclencheur qui fige le parrain du dossier le laisse retirer
--    Celui de 0063, à une ligne près : `parrain_id` reste figé pour toute
--    session, sauf sous le drapeau que seule `effacer_un_parrain()` pose.
-- ---------------------------------------------------------------------------
create or replace function public.candidat_avant_modification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    if coalesce(current_setting('heracles.designation_referent', true), '') <> 'oui' then
      new.referent_id        := old.referent_id;
      new.referent_choisi_le := old.referent_choisi_le;
    end if;
    if coalesce(current_setting('heracles.effacement_parrain', true), '') <> 'oui' then
      new.parrain_id := old.parrain_id;
    end if;
    new.loge_id     := old.loge_id;
    new.numero      := old.numero;
    new.profil_id   := old.profil_id;
    new.bubble_id   := old.bubble_id;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Le geste
--    Le parrain est désigné par l'une de ses lignes, et non par son adresse :
--    une adresse ne doit pas voyager dans une URL ni dans un journal.
--    Toutes les lignes qui portent la même adresse partent ensemble, dans
--    toutes les loges : c'est la personne qu'on efface.
-- ---------------------------------------------------------------------------
drop function if exists public.effacer_un_parrain(uuid);

create function public.effacer_un_parrain(ligne uuid)
returns table (
  /** Lignes de parrainage anonymisées : elles portent un candidat. */
  lignes       integer,
  /** Invitations sans candidat, supprimées. */
  invitations  integer,
  /** Le parrain a un compte HERACLES, qui reste à effacer à part. */
  a_un_compte  boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  propre    text;
  n_lignes  integer;
  n_invit   integer;
  compte    boolean;
begin
  if not public.est_admin() then
    raise exception 'Seule l''administration peut effacer un parrain'
      using errcode = 'insufficient_privilege';
  end if;

  select lower(btrim(p.parrain_email)) into propre
    from public.parrainage p
   where p.id = ligne;

  if propre is null or propre = '' then
    raise exception 'Parrain introuvable' using errcode = 'no_data_found';
  end if;

  insert into public.parrain_efface (empreinte, efface_par)
  values (public.empreinte_d_adresse(propre), auth.uid())
  on conflict (empreinte) do nothing;

  -- Les invitations restées sans candidat : rien d'autre que le parrain.
  delete from public.parrainage p
   where lower(btrim(p.parrain_email)) = propre
     and p.candidat_id is null;
  get diagnostics n_invit = row_count;

  -- Les présentations : le candidat reste, le parrain part.
  update public.parrainage p
     set parrain_email       = null,
         parrain_nom         = null,
         parrain_prenom      = null,
         parrain_telephone   = null,
         parrain_loge        = null,
         parrain_efface_le   = now(),
         -- Plus rien à rattacher à un compte (0125).
         parrain_rattache_le = coalesce(p.parrain_rattache_le, now())
   where lower(btrim(p.parrain_email)) = propre;
  get diagnostics n_lignes = row_count;

  -- L'adresse recopiée sur la fiche des candidats.
  update public.candidat c
     set parrain_email = null
   where lower(btrim(c.parrain_email)) = propre;

  -- Le droit de lire ces dossiers venait de sa qualité de parrain. Le
  -- drapeau ne vaut que pour cette transaction.
  perform set_config('heracles.effacement_parrain', 'oui', true);
  update public.candidat c
     set parrain_id = null
   where c.parrain_id in (
     select r.id from public.referent r
      where r.email is not null and lower(btrim(r.email)) = propre);
  perform set_config('heracles.effacement_parrain', '', true);

  -- La copie brute : le déclencheur de la section 3 la vide en la réécrivant.
  update public.bubble_brut b
     set donnees = b.donnees
   where b.type_bubble = 'parrain'
     and lower(btrim(b.donnees->>'EMAIL PARRAIN')) = propre;

  select exists (
    select 1 from public.referent r
     where r.email is not null and lower(btrim(r.email)) = propre)
    into compte;

  return query select n_lignes, n_invit, compte;
end
$$;

comment on function public.effacer_un_parrain(uuid) is
  'Efface le parrain d''une ligne de parrainage, à sa demande (0129) : ses '
  'présentations sont anonymisées, ses invitations sans candidat supprimées, l''empreinte de son adresse est gardée pour que '
  'Bubble ne le ramène pas. Réservé à l''administration.';

revoke all on function public.effacer_un_parrain(uuid) from public, anon;
grant execute on function public.effacer_un_parrain(uuid) to authenticated;
