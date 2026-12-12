-- 0139_freres_connectes_des_accompagnants.sql
-- Les frères connectés, en photo sous le logo du menu de la commission
-- ACCOMPAGNANTS (demande de Ludo, 12 décembre 2026), et la photo de chaque
-- frère, propre à la commission.
--
-- Ce que ça change :
--   * `accompagnants.presence` : le dernier signe de vie de chaque frère dans
--     l'espace de la commission. L'écran en envoie un par minute tant qu'il
--     est ouvert ; est « connecté » qui en a donné un depuis moins de deux
--     minutes ;
--   * `accompagnants.photo` : la photo d'un frère, rangée dans le seau privé
--     `accompagnants` (0138). Elle n'emprunte rien à EMPLOI : ni la photo du
--     référent, ni le seau `documents` ;
--   * les fonctions de l'écran : signaler sa présence et lire les connectés,
--     poser ou retirer sa photo, savoir où lire celle d'un frère.
--
-- Qui voit quoi : seuls les frères (responsable, pilote, parrain, coach,
-- expert) voient la liste, et elle ne contient qu'eux. Un candidat n'y figure
-- pas et ne la voit pas (choix prudent du 12 décembre 2026, soumis à Ludo).
-- Tout passe par les fonctions ; les tables sont fermées.

-- ---------------------------------------------------------------------------
-- 1. Les tables
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.presence (
  profil_id uuid primary key references public.profil (id) on delete cascade,
  vu_le     timestamptz not null default now()
);

comment on table accompagnants.presence is
  'Dernier signe de vie d''un frère dans l''espace ACCOMPAGNANTS. Sert seulement à la liste des connectés.';

create table if not exists accompagnants.photo (
  profil_id uuid primary key references public.profil (id) on delete cascade,
  chemin    text not null check (chemin like 'photos/' || profil_id::text || '.%'),
  maj_le    timestamptz not null default now()
);

comment on table accompagnants.photo is
  'Photo d''un frère dans la commission ACCOMPAGNANTS (seau « accompagnants »). Sans rapport avec la photo d''EMPLOI.';

alter table accompagnants.presence enable row level security;
alter table accompagnants.photo enable row level security;
revoke all on accompagnants.presence, accompagnants.photo from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Qui est un frère : membre de la commission avec un autre rôle que
--    candidat, ou administrateur d'HERACLES qui la dirige (case cochée)
-- ---------------------------------------------------------------------------
create or replace function accompagnants.est_frere(compte uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select accompagnants.a_la_commission(compte)
     and (exists (select 1 from accompagnants.membre m where m.profil_id = compte and m.role <> 'candidat')
          or accompagnants.dirige(compte))
$$;

revoke all on function accompagnants.est_frere(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Signaler sa présence et lire les connectés, en un appel
-- ---------------------------------------------------------------------------
-- Pour qui n'est pas un frère : rien n'est écrit, rien n'est rendu.
create or replace function public.accompagnants_freres_connectes()
returns table (profil_id uuid, prenom text, nom text, a_photo boolean, moi boolean)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    return;
  end if;
  insert into accompagnants.presence (profil_id, vu_le) values (auth.uid(), now())
  on conflict on constraint presence_pkey do update set vu_le = excluded.vu_le;

  return query
    select p.id, p.prenom, p.nom,
           exists (select 1 from accompagnants.photo ph where ph.profil_id = p.id),
           p.id = auth.uid()
      from accompagnants.presence pr
      join public.profil p on p.id = pr.profil_id
     where pr.vu_le > now() - interval '2 minutes'
       and accompagnants.est_frere(p.id)
     order by (p.id = auth.uid()) desc, p.prenom, p.nom;
end
$$;

-- ---------------------------------------------------------------------------
-- 4. La photo
-- ---------------------------------------------------------------------------
-- Où lire la photo d'un frère : seulement pour un autre frère (ou lui-même).
create or replace function public.accompagnants_chemin_de_photo(le_frere uuid)
returns text language sql stable security definer set search_path = public as $$
  select ph.chemin from accompagnants.photo ph
   where ph.profil_id = le_frere
     and accompagnants.est_frere(auth.uid())
     and accompagnants.est_frere(le_frere)
$$;

-- Poser sa photo, que le serveur vient de déposer. Renvoie l'ancien chemin,
-- à retirer du seau s'il diffère.
create or replace function public.accompagnants_poser_ma_photo(le_chemin text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  ancien text;
begin
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    raise exception 'Seuls les frères de la commission posent une photo.' using errcode = 'insufficient_privilege';
  end if;
  if le_chemin is null or le_chemin !~ ('^photos/' || auth.uid()::text || '\.(jpg|png|webp)$') then
    raise exception 'Chemin refusé.' using errcode = 'insufficient_privilege';
  end if;
  select ph.chemin into ancien from accompagnants.photo ph where ph.profil_id = auth.uid();
  insert into accompagnants.photo (profil_id, chemin) values (auth.uid(), le_chemin)
  on conflict on constraint photo_pkey do update set chemin = excluded.chemin, maj_le = now();
  return ancien;
end
$$;

-- Retirer sa photo. Renvoie le chemin à vider.
create or replace function public.accompagnants_retirer_ma_photo()
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  ancien text;
begin
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    raise exception 'Seuls les frères de la commission retirent une photo.' using errcode = 'insufficient_privilege';
  end if;
  delete from accompagnants.photo ph where ph.profil_id = auth.uid() returning ph.chemin into ancien;
  return ancien;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Les droits : rien pour anon, l'écran pour authenticated
-- ---------------------------------------------------------------------------
revoke all on function public.accompagnants_freres_connectes(), public.accompagnants_chemin_de_photo(uuid),
  public.accompagnants_poser_ma_photo(text), public.accompagnants_retirer_ma_photo()
  from public, anon;

grant execute on function public.accompagnants_freres_connectes(), public.accompagnants_chemin_de_photo(uuid),
  public.accompagnants_poser_ma_photo(text), public.accompagnants_retirer_ma_photo()
  to authenticated, service_role;
