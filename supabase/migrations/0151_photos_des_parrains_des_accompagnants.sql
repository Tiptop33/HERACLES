-- 0151_photos_des_parrains_des_accompagnants.sql
-- Commission ACCOMPAGNANTS : la photo des parrains dans l'onglet « Parrains »
-- (demande de Ludo, 14 décembre 2026), en liste comme en petites cartes.
--
-- Ce que ça change :
--   * `accompagnants_parrains_avec_photo()` : la liste de l'onglet (0144,
--     0148), avec deux colonnes de plus — le compte du parrain (`profil_id`),
--     qui est la clé de sa photo, et `a_photo`. L'écran pose la photo dans la
--     liste et dans les cartes ; sans photo, les initiales ;
--   * `accompagnants_parrains()` (0144, 0148) reste, avec le même type de
--     retour : 0144 et 0148 la redéfinissent à chaque déploiement, et changer
--     ce type arrêterait le suivant. Elle s'appuie désormais sur la nouvelle —
--     une seule règle d'accès à tenir. L'application en service pendant la
--     mise à jour (les migrations passent avant qu'elle soit reconstruite)
--     continue de lire la liste.
--
-- À QUI REPREND CETTE RÈGLE PLUS TARD : l'écran lit
-- `accompagnants_parrains_avec_photo()`. C'est elle qu'on redéfinit pour
-- changer qui voit quoi, ou ce que dit une ligne ; redéfinir
-- `accompagnants_parrains()` seule ne changerait plus rien à l'écran.
--
-- Qui voit quoi : rien ne change. Les mêmes yeux que 0144 et 0148 — qui dirige
-- la commission voit tout ; un pilote, son département ; un parrain, sa propre
-- ligne et elle seule ; les autres, rien.
-- La photo elle-même reste servie par `accompagnants_chemin_de_photo()`
-- (0139) : d'un frère à un autre frère. `a_photo` suit exactement cette
-- règle, pour ne jamais annoncer une photo que la route refuserait.
--
-- Aucune table nouvelle, aucune donnée nouvelle : la photo existe depuis
-- 0139, et ceux qui voient l'onglet la voient déjà parmi les frères
-- connectés. Tout reste dans le schéma `accompagnants`, fermé ; rien d'EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. La liste de l'onglet « Parrains », avec la photo
--    Même corps que 0148 (celui de 0144, plus la ligne du parrain lui-même),
--    qui reste la référence pour les candidats, le dernier échange et
--    l'alerte. Une ligne par parrain et par département : `profil_id` n'y est
--    donc pas unique — un frère peut être parrain dans deux départements. Une
--    invitation en attente n'a ni compte ni photo.
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_parrains_avec_photo()
returns table (id uuid, nature text, prenom text, nom text, email text, telephone text,
               departement text, depuis timestamptz, candidats jsonb,
               profil_id uuid, a_photo boolean)
language sql stable security definer set search_path = public as $$
  with moi as (select auth.uid() as id)
  select m.id, 'membre', p.prenom, p.nom, u.email::text, nullif(trim(coalesce(p.telephone, '')), ''),
         m.departement, m.cree_le,
         coalesce((
           select jsonb_agg(jsonb_build_object(
                    'id', a.id,
                    'prenom', pc.prenom,
                    'nom', pc.nom,
                    'dernier_echange', d.dernier,
                    'sans_echange', a.valide_le < now() - interval '30 days'
                                    and coalesce(d.dernier, a.valide_le) < now() - interval '30 days')
                  order by pc.nom, pc.prenom)
             from accompagnants.team_membre t
             join accompagnants.accompagnement a on a.id = t.accompagnement_id
             join public.profil pc on pc.id = a.candidat_id
             cross join lateral (
               select max(r.prevu_le) as dernier from accompagnants.rendez_vous r
                where r.accompagnement_id = a.id and r.genre = 'parrain' and r.prevu_le <= now()) d
            where t.profil_id = m.profil_id and t.role_team = 'parrain'
              and a.departement = m.departement
              and accompagnants.en_suivi(a.id)), '[]'::jsonb),
         m.profil_id,
         -- La règle de `accompagnants_chemin_de_photo()` (0139), mot pour mot.
         coalesce(exists (select 1 from accompagnants.photo ph where ph.profil_id = m.profil_id)
                  and accompagnants.est_frere(moi.id)
                  and accompagnants.est_frere(m.profil_id), false)
    from accompagnants.membre m
    join public.profil p on p.id = m.profil_id
    join auth.users u on u.id = m.profil_id, moi
   where m.role = 'parrain'
     and accompagnants.a_la_commission(m.profil_id)
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, m.departement)
          -- 0148 : un parrain voit sa propre ligne, et elle seule.
          or m.profil_id = moi.id)
  union all
  select i.id, 'invitee', i.prenom, i.nom, i.email, i.telephone, i.departement, i.cree_le, '[]'::jsonb,
         null::uuid, false
    from accompagnants.invitation i, moi
   where i.role = 'parrain' and i.etat = 'envoyee' and i.expire_le > now()
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, i.departement))
$$;

revoke all on function public.accompagnants_parrains_avec_photo() from public, anon;
grant execute on function public.accompagnants_parrains_avec_photo() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. L'ancienne liste s'appuie sur la nouvelle
--    Même signature et même type de retour que 0144 et 0148 : ses neuf
--    colonnes.
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_parrains()
returns table (id uuid, nature text, prenom text, nom text, email text, telephone text,
               departement text, depuis timestamptz, candidats jsonb)
language sql stable security definer set search_path = public as $$
  select p.id, p.nature, p.prenom, p.nom, p.email, p.telephone, p.departement, p.depuis, p.candidats
    from public.accompagnants_parrains_avec_photo() p
$$;

revoke all on function public.accompagnants_parrains() from public, anon;
grant execute on function public.accompagnants_parrains() to authenticated, service_role;
