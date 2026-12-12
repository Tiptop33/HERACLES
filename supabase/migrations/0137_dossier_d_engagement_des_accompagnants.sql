-- 0137_dossier_d_engagement_des_accompagnants.sql
-- Le dossier d'engagement du candidat ACCOMPAGNANTS et la charte qu'il signe
-- (étape suivante du plan, 12 décembre 2026 ; repris du dossier papier V7).
--
-- Ce que ça change :
--   * `accompagnants.accompagnement` : le suivi d'un candidat — ses parcours
--     (plusieurs à la fois, décision du 10 décembre 2026), son département, et
--     l'état de son dossier : en cours, à valider, validé (« team ») ;
--   * `accompagnants.dossier_engagement` : ce que le candidat remplit en ligne ;
--   * `accompagnants.charte_version` et `accompagnants.signature_charte` : la
--     charte du candidat, version 1 tirée du document V7, et qui l'a signée ;
--   * les fonctions de l'écran : le candidat lit et enregistre son dossier,
--     signe la charte, l'envoie ; le pilote de son département (ou qui dirige
--     la commission) le lit, le valide ou le renvoie avec un motif.
--
-- Tout vit dans le schéma `accompagnants`, fermé : aucune policy, tout passe
-- par les fonctions ci-dessous, qui vérifient qui appelle (auth.uid()) avant
-- d'agir. Rien n'est lu ni écrit dans les tables d'EMPLOI. Le « parrain » et
-- le « candidat » d'ici ne sont pas ceux d'EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. Les types
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                  where n.nspname = 'accompagnants' and t.typname = 'parcours') then
    create type accompagnants.parcours as enum ('rebondir', 'diversifier', 'creer', 'optimiser');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                  where n.nspname = 'accompagnants' and t.typname = 'etat_dossier') then
    -- dossier : le candidat le remplit ; a_valider : envoyé au pilote ;
    -- team : validé, la Team peut se former.
    create type accompagnants.etat_dossier as enum ('dossier', 'a_valider', 'team');
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Les tables
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.accompagnement (
  id           uuid primary key default gen_random_uuid(),
  candidat_id  uuid not null references public.profil (id) on delete cascade,
  departement  text not null check (accompagnants.departement_connu(departement)),
  parcours     accompagnants.parcours[] not null default '{}',
  etat         accompagnants.etat_dossier not null default 'dossier',
  soumis_le    timestamptz,
  valide_le    timestamptz,
  valide_par   uuid references public.profil (id) on delete set null,
  motif_renvoi text check (motif_renvoi is null or length(motif_renvoi) <= 1000),
  cree_le      timestamptz not null default now(),
  maj_le       timestamptz not null default now()
);

comment on table accompagnants.accompagnement is
  'Le suivi d''un candidat de la commission ACCOMPAGNANTS. Sans rapport avec les candidats d''EMPLOI.';

-- Un accompagnement par candidat.
create unique index if not exists accompagnement_un_par_candidat on accompagnants.accompagnement (candidat_id);
create index if not exists accompagnement_departement on accompagnants.accompagnement (departement, etat);

alter table accompagnants.accompagnement enable row level security;

create table if not exists accompagnants.dossier_engagement (
  accompagnement_id        uuid primary key references accompagnants.accompagnement (id) on delete cascade,
  lieu_residence           text,
  -- Facultatifs (minimisation : le candidat ne les donne que s'il le juge utile).
  date_naissance           date,
  situation_familiale      text,
  enfants                  text,
  revenus_actuels          text,
  -- Une question par parcours coché.
  metier_rebondir          text,
  metier_recherche         text,
  activite_a_creer         text,
  difficulte_rencontree    text,
  employeur_actuel         text,
  anciennete               text,
  france_travail_depuis    date,
  fin_droits_le            date,
  projet_resume            text,
  talents                  text,
  aime_derniere_experience text,
  besoins_immediats        text,
  attentes                 text,
  maj_le                   timestamptz not null default now()
);

alter table accompagnants.dossier_engagement enable row level security;

create table if not exists accompagnants.charte_version (
  id         uuid primary key default gen_random_uuid(),
  cible      text not null check (cible in ('candidat')),
  numero     int not null check (numero > 0),
  texte      text not null,
  publiee_le timestamptz not null default now(),
  unique (cible, numero)
);

alter table accompagnants.charte_version enable row level security;

create table if not exists accompagnants.signature_charte (
  id                uuid primary key default gen_random_uuid(),
  profil_id         uuid not null references public.profil (id) on delete cascade,
  accompagnement_id uuid not null references accompagnants.accompagnement (id) on delete cascade,
  charte_version_id uuid not null references accompagnants.charte_version (id),
  signe_le          timestamptz not null default now(),
  unique (profil_id, accompagnement_id, charte_version_id)
);

alter table accompagnants.signature_charte enable row level security;

revoke all on accompagnants.accompagnement, accompagnants.dossier_engagement,
              accompagnants.charte_version, accompagnants.signature_charte
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. La charte du candidat, version 1 : texte du document « Les Accompagnants V7 »
-- ---------------------------------------------------------------------------
insert into accompagnants.charte_version (cible, numero, texte)
values ('candidat', 1, $charte$La Team des Accompagnants (parrain, coach, expert) apporte un soutien professionnel et bénévole. En contrepartie, le candidat a des devoirs.

Le frère candidat, sensible aux efforts fournis par les différents acteurs de sa Team, s'engage :

- à être disponible, assidu et ponctuel à tous les rendez-vous qui lui seront proposés ;
- à apporter une transparence totale sur sa situation, pour créer un climat de confiance réciproque ;
- si l'expert concerné est un frère (ce ne sera pas toujours le cas), à ne jamais le dévoiler auprès des contacts qui lui seront présentés ;
- à formaliser avec son parrain un projet professionnel réaliste et réalisable, afin qu'il soit validé par la Team d'accompagnants qui lui est dédiée ;
- à valider avec son coach le parcours qui mènera à ce projet ;
- à reformuler, avec l'expert spécialisé dans l'univers recherché, les conseils acquis auprès de son parrain et de son coach ;
- à garder confidentiels tous ces travaux, comme s'y engage aussi la Team ;
- à être présent à toutes les réunions intermédiaires qui feront le point sur l'avancement ;
- à remplir son livret d'accompagnement avec pertinence et ponctualité.

La Team a un rôle de conseil et d'accompagnement, sans obligation de résultat : le candidat reste seul maître de ses futures performances.

Tout frère qui bénéficie de la commission « Les Accompagnants » et de sa Team dédiée s'engage à respecter cette charte. Son non-respect entraînera son exclusion.$charte$)
on conflict (cible, numero) do nothing;

-- ---------------------------------------------------------------------------
-- 4. Fonctions internes
-- ---------------------------------------------------------------------------
create or replace function accompagnants.charte_en_vigueur()
returns accompagnants.charte_version language sql stable security definer set search_path = public as $$
  select * from accompagnants.charte_version where cible = 'candidat' order by numero desc limit 1
$$;

create or replace function accompagnants.charte_signee(acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from accompagnants.signature_charte s
      join accompagnants.accompagnement a on a.id = s.accompagnement_id
     where s.accompagnement_id = acc and s.profil_id = a.candidat_id
       and s.charte_version_id = (accompagnants.charte_en_vigueur()).id)
$$;

-- L'accompagnement du candidat connecté, créé à sa première visite. Seul un
-- membre de la commission avec le rôle de candidat en a un.
create or replace function accompagnants.mon_accompagnement(compte uuid)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  acc uuid;
  dep text;
begin
  select a.id into acc from accompagnants.accompagnement a where a.candidat_id = compte;
  if acc is not null then return acc; end if;

  select m.departement into dep from accompagnants.membre m
   where m.profil_id = compte and m.role = 'candidat' and accompagnants.a_la_commission(compte)
   order by m.cree_le limit 1;
  if dep is null then return null; end if;

  insert into accompagnants.accompagnement (candidat_id, departement) values (compte, dep)
  on conflict (candidat_id) do nothing returning id into acc;
  if acc is null then
    select a.id into acc from accompagnants.accompagnement a where a.candidat_id = compte;
  end if;
  insert into accompagnants.dossier_engagement (accompagnement_id) values (acc) on conflict do nothing;
  return acc;
end
$$;

-- Est-il candidat, encore dans la commission, de cet accompagnement ?
create or replace function accompagnants.est_candidat_de(compte uuid, acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from accompagnants.accompagnement a
                  where a.id = acc and a.candidat_id = compte)
     and exists (select 1 from accompagnants.membre m where m.profil_id = compte and m.role = 'candidat')
     and accompagnants.a_la_commission(compte)
$$;

-- Le pilote du département de l'accompagnement, ou qui dirige la commission.
create or replace function accompagnants.suit_le_dossier(compte uuid, acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from accompagnants.accompagnement a
                  where a.id = acc
                    and (accompagnants.dirige(compte) or accompagnants.pilote_de(compte, a.departement)))
$$;

-- Ce qui manque encore avant l'envoi. Liste vide : le dossier peut partir.
-- Même règles que l'écran, pour que la base reste seule juge.
create or replace function accompagnants.manques(acc uuid)
returns text[] language plpgsql stable security definer set search_path = public as $$
declare
  a accompagnants.accompagnement%rowtype;
  d accompagnants.dossier_engagement%rowtype;
  m text[] := '{}';
begin
  select * into a from accompagnants.accompagnement where id = acc;
  select * into d from accompagnants.dossier_engagement where accompagnement_id = acc;
  if cardinality(a.parcours) = 0 then m := m || 'Choisir au moins un parcours'::text; end if;
  if 'rebondir'    = any(a.parcours) and d.metier_rebondir is null       then m := m || 'Rebondir : le métier concerné'::text; end if;
  if 'diversifier' = any(a.parcours) and d.metier_recherche is null      then m := m || 'Se diversifier : le métier recherché'::text; end if;
  if 'creer'       = any(a.parcours) and d.activite_a_creer is null      then m := m || 'Créer : l''activité envisagée'::text; end if;
  if 'optimiser'   = any(a.parcours) and d.difficulte_rencontree is null then m := m || 'Optimiser : la difficulté rencontrée'::text; end if;
  if d.lieu_residence is null then m := m || 'Lieu de résidence'::text; end if;
  if d.projet_resume  is null then m := m || 'Le projet en quelques mots'::text; end if;
  if d.attentes       is null then m := m || 'Vos attentes'::text; end if;
  if not accompagnants.charte_signee(acc) then m := m || 'Signer la charte'::text; end if;
  return m;
end
$$;

-- Le dossier complet, tel que l'écran l'affiche.
create or replace function accompagnants.dossier_complet(acc uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', a.id,
    'etat', a.etat,
    'departement', a.departement,
    'parcours', to_jsonb(a.parcours),
    'soumis_le', a.soumis_le,
    'valide_le', a.valide_le,
    'motif_renvoi', a.motif_renvoi,
    'candidat', jsonb_build_object('prenom', p.prenom, 'nom', p.nom, 'email', u.email),
    'champs', to_jsonb(d) - 'accompagnement_id' - 'maj_le',
    'charte', jsonb_build_object('numero', (accompagnants.charte_en_vigueur()).numero,
                                 'texte', (accompagnants.charte_en_vigueur()).texte),
    'charte_signee', accompagnants.charte_signee(a.id),
    'manques', to_jsonb(accompagnants.manques(a.id)))
    from accompagnants.accompagnement a
    join accompagnants.dossier_engagement d on d.accompagnement_id = a.id
    join public.profil p on p.id = a.candidat_id
    join auth.users u on u.id = a.candidat_id
   where a.id = acc
$$;

revoke all on function accompagnants.charte_en_vigueur(), accompagnants.charte_signee(uuid),
  accompagnants.mon_accompagnement(uuid), accompagnants.est_candidat_de(uuid, uuid),
  accompagnants.suit_le_dossier(uuid, uuid), accompagnants.manques(uuid), accompagnants.dossier_complet(uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Le candidat
-- ---------------------------------------------------------------------------
-- Son dossier, créé à la première visite. Vide (null) pour qui n'est pas candidat.
create or replace function public.accompagnants_mon_dossier()
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  acc uuid := accompagnants.mon_accompagnement(auth.uid());
begin
  if acc is null or not accompagnants.est_candidat_de(auth.uid(), acc) then return null; end if;
  return accompagnants.dossier_complet(acc);
end
$$;

-- Enregistrer le brouillon. `champs` : seules les colonnes du dossier sont
-- lues ; une clé absente garde sa valeur, une valeur vide l'efface. Renvoie
-- ce qui manque encore.
create or replace function public.accompagnants_enregistrer_dossier(parcours_choisis text[], champs jsonb)
returns text[] language plpgsql volatile security definer set search_path = public as $$
declare
  acc uuid := accompagnants.mon_accompagnement(auth.uid());
  etat_actuel accompagnants.etat_dossier;
  d accompagnants.dossier_engagement%rowtype;
  choisis accompagnants.parcours[];
begin
  if acc is null or not accompagnants.est_candidat_de(auth.uid(), acc) then
    raise exception 'Seul le candidat remplit son dossier.' using errcode = 'insufficient_privilege';
  end if;
  select a.etat into etat_actuel from accompagnants.accompagnement a where a.id = acc for update;
  if etat_actuel <> 'dossier' then
    raise exception 'Ce dossier n''est plus modifiable.' using errcode = 'object_not_in_prerequisite_state';
  end if;

  begin
    select coalesce(array_agg(distinct x::accompagnants.parcours order by x::accompagnants.parcours), '{}')
      into choisis from unnest(coalesce(parcours_choisis, '{}')) x;
  exception when invalid_text_representation then
    raise exception 'Parcours inconnu.' using errcode = 'invalid_parameter_value';
  end;

  champs := coalesce(champs, '{}'::jsonb);
  d := jsonb_populate_record(null::accompagnants.dossier_engagement, champs);

  update accompagnants.dossier_engagement set
    lieu_residence = case when champs ? 'lieu_residence' then nullif(btrim(d.lieu_residence), '') else lieu_residence end,
    date_naissance = case when champs ? 'date_naissance' then d.date_naissance else date_naissance end,
    situation_familiale = case when champs ? 'situation_familiale' then nullif(btrim(d.situation_familiale), '') else situation_familiale end,
    enfants = case when champs ? 'enfants' then nullif(btrim(d.enfants), '') else enfants end,
    revenus_actuels = case when champs ? 'revenus_actuels' then nullif(btrim(d.revenus_actuels), '') else revenus_actuels end,
    metier_rebondir = case when champs ? 'metier_rebondir' then nullif(btrim(d.metier_rebondir), '') else metier_rebondir end,
    metier_recherche = case when champs ? 'metier_recherche' then nullif(btrim(d.metier_recherche), '') else metier_recherche end,
    activite_a_creer = case when champs ? 'activite_a_creer' then nullif(btrim(d.activite_a_creer), '') else activite_a_creer end,
    difficulte_rencontree = case when champs ? 'difficulte_rencontree' then nullif(btrim(d.difficulte_rencontree), '') else difficulte_rencontree end,
    employeur_actuel = case when champs ? 'employeur_actuel' then nullif(btrim(d.employeur_actuel), '') else employeur_actuel end,
    anciennete = case when champs ? 'anciennete' then nullif(btrim(d.anciennete), '') else anciennete end,
    france_travail_depuis = case when champs ? 'france_travail_depuis' then d.france_travail_depuis else france_travail_depuis end,
    fin_droits_le = case when champs ? 'fin_droits_le' then d.fin_droits_le else fin_droits_le end,
    projet_resume = case when champs ? 'projet_resume' then nullif(btrim(d.projet_resume), '') else projet_resume end,
    talents = case when champs ? 'talents' then nullif(btrim(d.talents), '') else talents end,
    aime_derniere_experience = case when champs ? 'aime_derniere_experience' then nullif(btrim(d.aime_derniere_experience), '') else aime_derniere_experience end,
    besoins_immediats = case when champs ? 'besoins_immediats' then nullif(btrim(d.besoins_immediats), '') else besoins_immediats end,
    attentes = case when champs ? 'attentes' then nullif(btrim(d.attentes), '') else attentes end,
    maj_le = now()
  where accompagnement_id = acc;

  update accompagnants.accompagnement set parcours = choisis, maj_le = now() where id = acc;
  return accompagnants.manques(acc);
end
$$;

-- Signer la charte en vigueur. Renvoie ce qui manque encore.
create or replace function public.accompagnants_signer_charte()
returns text[] language plpgsql volatile security definer set search_path = public as $$
declare
  acc uuid := accompagnants.mon_accompagnement(auth.uid());
begin
  if acc is null or not accompagnants.est_candidat_de(auth.uid(), acc) then
    raise exception 'Seul le candidat signe sa charte.' using errcode = 'insufficient_privilege';
  end if;
  insert into accompagnants.signature_charte (profil_id, accompagnement_id, charte_version_id)
  values (auth.uid(), acc, (accompagnants.charte_en_vigueur()).id)
  on conflict do nothing;
  return accompagnants.manques(acc);
end
$$;

-- Envoyer le dossier au pilote : seulement complet, et seulement en cours.
create or replace function public.accompagnants_envoyer_dossier()
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  acc uuid := accompagnants.mon_accompagnement(auth.uid());
  manque text[];
begin
  if acc is null or not accompagnants.est_candidat_de(auth.uid(), acc) then
    raise exception 'Seul le candidat envoie son dossier.' using errcode = 'insufficient_privilege';
  end if;
  if (select a.etat from accompagnants.accompagnement a where a.id = acc for update) <> 'dossier' then
    raise exception 'Ce dossier ne peut pas être envoyé dans son état actuel.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  manque := accompagnants.manques(acc);
  if cardinality(manque) > 0 then
    raise exception 'Dossier incomplet : %', array_to_string(manque, ', ') using errcode = 'check_violation';
  end if;
  -- Le motif d'un renvoi précédent reste lisible du pilote ; il part à la validation.
  update accompagnants.accompagnement set etat = 'a_valider', soumis_le = now(), maj_le = now() where id = acc;
end
$$;

-- ---------------------------------------------------------------------------
-- 6. Le pilote (ou qui dirige la commission)
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_dossiers_des_candidats()
returns table (id uuid, prenom text, nom text, email text, departement text,
               etat accompagnants.etat_dossier, parcours accompagnants.parcours[],
               soumis_le timestamptz, maj_le timestamptz)
language sql stable security definer set search_path = public as $$
  select a.id, p.prenom, p.nom, u.email::text, a.departement, a.etat, a.parcours, a.soumis_le, a.maj_le
    from accompagnants.accompagnement a
    join public.profil p on p.id = a.candidat_id
    join auth.users u on u.id = a.candidat_id
   where accompagnants.suit_le_dossier(auth.uid(), a.id)
   order by (a.etat = 'a_valider') desc, coalesce(a.soumis_le, a.maj_le) desc
$$;

create or replace function public.accompagnants_dossier_du_candidat(acc uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not accompagnants.suit_le_dossier(auth.uid(), acc) then return null; end if;
  return accompagnants.dossier_complet(acc);
end
$$;

create or replace function public.accompagnants_valider_dossier(acc uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not accompagnants.suit_le_dossier(auth.uid(), acc) then
    raise exception 'Seul le pilote du département valide ce dossier.' using errcode = 'insufficient_privilege';
  end if;
  if (select a.etat from accompagnants.accompagnement a where a.id = acc for update) <> 'a_valider' then
    raise exception 'Ce dossier n''attend pas de validation.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  update accompagnants.accompagnement
     set etat = 'team', valide_le = now(), valide_par = auth.uid(), motif_renvoi = null, maj_le = now()
   where id = acc;
end
$$;

create or replace function public.accompagnants_renvoyer_dossier(acc uuid, motif text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  raison text := nullif(btrim(motif), '');
begin
  if not accompagnants.suit_le_dossier(auth.uid(), acc) then
    raise exception 'Seul le pilote du département renvoie ce dossier.' using errcode = 'insufficient_privilege';
  end if;
  if raison is null or length(raison) > 1000 then
    raise exception 'Le motif du renvoi est obligatoire (1 000 caractères au plus).' using errcode = 'invalid_parameter_value';
  end if;
  if (select a.etat from accompagnants.accompagnement a where a.id = acc for update) <> 'a_valider' then
    raise exception 'Ce dossier n''attend pas de validation.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  update accompagnants.accompagnement
     set etat = 'dossier', soumis_le = null, motif_renvoi = raison, maj_le = now()
   where id = acc;
end
$$;

-- ---------------------------------------------------------------------------
-- 7. Les droits : rien pour anon, l'écran pour authenticated
-- ---------------------------------------------------------------------------
revoke all on function public.accompagnants_mon_dossier(), public.accompagnants_enregistrer_dossier(text[], jsonb),
  public.accompagnants_signer_charte(), public.accompagnants_envoyer_dossier(),
  public.accompagnants_dossiers_des_candidats(), public.accompagnants_dossier_du_candidat(uuid),
  public.accompagnants_valider_dossier(uuid), public.accompagnants_renvoyer_dossier(uuid, text)
  from public, anon;

grant execute on function public.accompagnants_mon_dossier(), public.accompagnants_enregistrer_dossier(text[], jsonb),
  public.accompagnants_signer_charte(), public.accompagnants_envoyer_dossier(),
  public.accompagnants_dossiers_des_candidats(), public.accompagnants_dossier_du_candidat(uuid),
  public.accompagnants_valider_dossier(uuid), public.accompagnants_renvoyer_dossier(uuid, text)
  to authenticated, service_role;
