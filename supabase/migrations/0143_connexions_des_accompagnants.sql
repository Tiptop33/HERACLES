-- 0143_connexions_des_accompagnants.sql
-- L'historique des connexions des intervenants de la commission ACCOMPAGNANTS
-- (demande de Ludo, 12 décembre 2026) : pour chaque connexion, le jour,
-- l'heure et la durée ; à l'écran, le cumul par mois et par an.
--
-- Ce que ça change :
--   * `accompagnants.connexion` : une ligne par connexion d'un frère à
--     l'espace de la commission (début, fin). Elle naît et s'allonge avec le
--     signe de vie que l'écran envoie chaque minute (0139) : un signe de vie
--     moins de trois minutes après le précédent prolonge la connexion, sinon
--     il en ouvre une nouvelle. La durée est donc celle où l'espace est resté
--     ouvert et visible, à la minute près ;
--   * `accompagnants_freres_connectes()` est redéfinie pour tenir ce registre ;
--   * `accompagnants_connexions()` : l'historique, pour qui dirige la
--     commission (responsable, administrateur qui a la case) seulement.
--
-- Seuls les frères sont inscrits (pas les candidats), comme pour la liste
-- des connectés. Rien n'est lu ni écrit dans EMPLOI.

create table if not exists accompagnants.connexion (
  id        bigint generated always as identity primary key,
  profil_id uuid not null references public.profil (id) on delete cascade,
  debut     timestamptz not null default now(),
  fin       timestamptz not null default now(),
  constraint connexion_dans_l_ordre check (fin >= debut)
);

create index if not exists connexion_par_frere on accompagnants.connexion (profil_id, fin desc);

comment on table accompagnants.connexion is
  'Connexions d''un frère à l''espace ACCOMPAGNANTS (début, fin), tenues par le signe de vie de chaque minute.';

alter table accompagnants.connexion enable row level security;
revoke all on accompagnants.connexion from public, anon, authenticated;

-- Le signe de vie : présence (0139), et désormais la connexion en cours.
create or replace function public.accompagnants_freres_connectes()
returns table (profil_id uuid, prenom text, nom text, a_photo boolean, moi boolean)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  en_cours bigint;
begin
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    return;
  end if;
  insert into accompagnants.presence (profil_id, vu_le) values (auth.uid(), now())
  on conflict on constraint presence_pkey do update set vu_le = excluded.vu_le;

  select c.id into en_cours
    from accompagnants.connexion c
   where c.profil_id = auth.uid() and c.fin > now() - interval '3 minutes'
   order by c.fin desc
   limit 1;
  if en_cours is null then
    insert into accompagnants.connexion (profil_id) values (auth.uid());
  else
    update accompagnants.connexion set fin = greatest(fin, now()) where id = en_cours;
  end if;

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

-- L'historique, pour qui dirige seulement ; vide pour les autres.
create or replace function public.accompagnants_connexions()
returns table (profil_id uuid, prenom text, nom text, debut timestamptz, fin timestamptz)
language sql stable security definer set search_path = public as $$
  select c.profil_id, p.prenom, p.nom, c.debut, c.fin
    from accompagnants.connexion c
    join public.profil p on p.id = c.profil_id
   where accompagnants.dirige(auth.uid())
   order by p.prenom, p.nom, c.profil_id, c.debut desc
$$;

revoke all on function public.accompagnants_freres_connectes() from public, anon;
revoke all on function public.accompagnants_connexions() from public, anon;
grant execute on function public.accompagnants_freres_connectes() to authenticated, service_role;
grant execute on function public.accompagnants_connexions() to authenticated, service_role;
