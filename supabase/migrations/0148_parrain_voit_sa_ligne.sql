-- 0148 — Un parrain voit sa propre ligne dans l'onglet « Parrains ».
--
-- Ce que ça change : demande de Ludo du 14 décembre 2026, chaque frère
-- connecté modifie SA fiche (prénom, nom, téléphone, photo, adresse) par un
-- stylo posé sur sa propre ligne. Un parrain n'avait pas l'onglet : il
-- l'a désormais, mais n'y voit que lui — ses propres candidats compris, qu'il
-- connaît déjà. Les autres parrains, leurs téléphones et les invitations
-- restent réservés à qui dirige et au pilote du département (0144).
--
-- Même type de retour que 0144 : `create or replace` suffit, et 0144, rejouée
-- avant à chaque déploiement, ne bute pas dessus.
--
-- La modification de la fiche elle-même ne passe pas par ici : la fiche
-- (`public.profil`) s'écrit déjà par son propriétaire sous RLS (« Mon
-- compte »), et l'adresse par l'authentification, avec confirmation.
--
-- Rien d'EMPLOI n'est lu ni écrit.

create or replace function public.accompagnants_parrains()
returns table (id uuid, nature text, prenom text, nom text, email text, telephone text,
               departement text, depuis timestamptz, candidats jsonb)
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
              and accompagnants.en_suivi(a.id)), '[]'::jsonb)
    from accompagnants.membre m
    join public.profil p on p.id = m.profil_id
    join auth.users u on u.id = m.profil_id, moi
   where m.role = 'parrain'
     and accompagnants.a_la_commission(m.profil_id)
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, m.departement)
          -- 0148 : un parrain voit sa propre ligne, et elle seule.
          or m.profil_id = moi.id)
  union all
  select i.id, 'invitee', i.prenom, i.nom, i.email, i.telephone, i.departement, i.cree_le, '[]'::jsonb
    from accompagnants.invitation i, moi
   where i.role = 'parrain' and i.etat = 'envoyee' and i.expire_le > now()
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, i.departement))
$$;

revoke all on function public.accompagnants_parrains() from public, anon;
grant execute on function public.accompagnants_parrains() to authenticated, service_role;
