-- 0144_parrains_des_accompagnants.sql
-- Commission ACCOMPAGNANTS : l'onglet « Parrains » (14 décembre 2026).
--
-- Ce que ça change :
--   * l'invitation porte un téléphone, facultatif. Il passe sur la fiche de
--     la personne (`profil.telephone`) quand elle entre dans la commission,
--     sans écraser un numéro qu'elle aurait déjà donné ; elle le corrige
--     ensuite dans « Mon compte » ;
--   * `accompagnants_inviter()` prend ce téléphone en huitième argument.
--     L'ancienne signature, à sept, reste : elle appelle la nouvelle sans
--     téléphone. L'application en service pendant la mise à jour (les
--     migrations passent avant qu'elle soit reconstruite) continue d'inviter ;
--   * `accompagnants_invitation_a_reprendre()` : ce qu'il faut pour
--     réinviter, téléphone compris. `accompagnants_invitation_annulee()`
--     (0136) en garde le type de retour, que 0136 redéfinit à chaque
--     déploiement : la changer arrêterait le suivant ;
--   * `accompagnants_parrains()` : la liste de l'onglet. Les parrains et les
--     invitations de parrain en attente, avec nom, adresse, téléphone,
--     département, date d'entrée ; pour chacun, les candidats dont il est le
--     parrain dans une Team en suivi, avec la date du dernier échange et
--     l'alerte « pas d'échange depuis un mois » — même règle que le tableau
--     de bord (0142).
--
-- Qui voit quoi : les mêmes yeux que la liste des membres (0134). Qui dirige
-- la commission voit tout ; un pilote, son département ; les autres, rien.
-- Le téléphone d'un parrain n'est montré qu'à eux.
--
-- Tout reste dans le schéma `accompagnants`, fermé ; rien d'EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. Le téléphone de l'invitation
-- ---------------------------------------------------------------------------
alter table accompagnants.invitation
  add column if not exists telephone text check (telephone is null or length(telephone) between 1 and 40);

comment on column accompagnants.invitation.telephone is
  'Facultatif. Recopié sur profil.telephone, s''il est vide, quand la personne entre dans la commission.';

-- Le numéro d'une invitation, mis en forme pour la base : espaces superflus
-- retirés, vide → null. La validation de forme est faite par l'application.
create or replace function accompagnants.telephone_donne(valeur text)
returns text language sql immutable set search_path = public as $$
  select nullif(left(regexp_replace(trim(coalesce(valeur, '')), '\s+', ' ', 'g'), 40), '')
$$;

revoke all on function accompagnants.telephone_donne(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Inviter, avec le téléphone
--    Mêmes contrôles que 0136, qui reste la référence pour tout le reste.
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_inviter(
  emetteur uuid, adresse text, prenom_donne text, nom_donne text,
  role_vise accompagnants.role, dep text, empreinte text, telephone_donne text)
returns table (invitation_id uuid, compte uuid)
language plpgsql security definer set search_path = public as $$
declare
  courriel text := lower(trim(coalesce(adresse, '')));
  tel text := accompagnants.telephone_donne(telephone_donne);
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

  -- Un compte n'existe vraiment qu'une fois ouvert (0136).
  select u.id into existant from auth.users u
   where lower(u.email) = courriel and u.email_confirmed_at is not null
   limit 1;

  -- L'invitation en attente pour cette adresse laisse la place à la nouvelle.
  update accompagnants.invitation set etat = 'refusee', repondu_le = now()
   where email = courriel and etat = 'envoyee';

  insert into accompagnants.invitation
    (email, prenom, nom, role, departement, jeton_empreinte, invite_par, profil_id, etat, repondu_le, telephone)
  values
    (courriel, nullif(trim(prenom_donne), ''), nullif(trim(nom_donne), ''), role_vise, dep, empreinte, emetteur,
     existant, case when existant is null then 'envoyee' else 'acceptee' end,
     case when existant is null then null else now() end, tel)
  returning id into nouvelle;

  if existant is not null then
    perform accompagnants.faire_entrer(existant, role_vise, dep, emetteur);
    -- Le numéro qu'il a donné lui-même prime : on ne remplit qu'une case vide.
    if tel is not null then
      update public.profil set telephone = tel
       where id = existant and nullif(trim(coalesce(telephone, '')), '') is null;
    end if;
  end if;

  return query select nouvelle, existant;
end
$$;

revoke all on function public.accompagnants_inviter(uuid, text, text, text, accompagnants.role, text, text, text)
  from public, anon, authenticated;
grant execute on function public.accompagnants_inviter(uuid, text, text, text, accompagnants.role, text, text, text)
  to service_role;

-- L'ancienne signature : sans téléphone. Même type de retour que 0133-0136,
-- qui la redéfinissent à chaque déploiement avant d'arriver ici.
create or replace function public.accompagnants_inviter(
  emetteur uuid, adresse text, prenom_donne text, nom_donne text,
  role_vise accompagnants.role, dep text, empreinte text)
returns table (invitation_id uuid, compte uuid)
language sql security definer set search_path = public as $$
  select * from public.accompagnants_inviter(
    emetteur, adresse, prenom_donne, nom_donne, role_vise, dep, empreinte, null::text)
$$;

revoke all on function public.accompagnants_inviter(uuid, text, text, text, accompagnants.role, text, text)
  from public, anon, authenticated;
grant execute on function public.accompagnants_inviter(uuid, text, text, text, accompagnants.role, text, text)
  to service_role;

-- ---------------------------------------------------------------------------
-- 3. Accepter : le téléphone de l'invitation passe sur la fiche
--    Même signature et même corps que 0133, plus le téléphone.
-- ---------------------------------------------------------------------------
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
         nom = coalesce(nullif(trim(nom_donne), ''), nom),
         telephone = coalesce(nullif(trim(coalesce(telephone, '')), ''), invit.telephone)
   where id = compte;

  perform accompagnants.faire_entrer(compte, invit.role, invit.departement, invit.invite_par);

  update accompagnants.invitation set etat = 'acceptee', repondu_le = now(), profil_id = compte
   where id = invit.id;
end
$$;

revoke all on function public.accompagnants_accepter_invitation(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.accompagnants_accepter_invitation(text, uuid, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Réinviter : ce qu'il faut, téléphone compris
--    Appelée sous service_role, après contrôle de la session. Mêmes contrôles
--    que `accompagnants_invitation_annulee` (0136).
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_invitation_a_reprendre(emetteur uuid, cible uuid)
returns table (email text, prenom text, nom text, role accompagnants.role, departement text, telephone text)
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
  return query select i.email, i.prenom, i.nom, i.role, i.departement, i.telephone;
end
$$;

revoke all on function public.accompagnants_invitation_a_reprendre(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accompagnants_invitation_a_reprendre(uuid, uuid) to service_role;

-- L'ancienne, sans téléphone, s'appuie désormais sur la nouvelle.
create or replace function public.accompagnants_invitation_annulee(emetteur uuid, cible uuid)
returns table (email text, prenom text, nom text, role accompagnants.role, departement text)
language sql stable security definer set search_path = public as $$
  select r.email, r.prenom, r.nom, r.role, r.departement
    from public.accompagnants_invitation_a_reprendre(emetteur, cible) r
$$;

revoke all on function public.accompagnants_invitation_annulee(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accompagnants_invitation_annulee(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 5. La liste de l'onglet « Parrains »
--    Une ligne par parrain et par département (un frère peut être parrain
--    dans deux départements), puis une par invitation de parrain en attente.
--    `candidats` : ceux dont il est le parrain dans une Team en suivi de ce
--    département — l'exclu n'y est plus. L'ordre d'affichage est fait par
--    l'application.
-- ---------------------------------------------------------------------------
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
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, m.departement))
  union all
  select i.id, 'invitee', i.prenom, i.nom, i.email, i.telephone, i.departement, i.cree_le, '[]'::jsonb
    from accompagnants.invitation i, moi
   where i.role = 'parrain' and i.etat = 'envoyee' and i.expire_le > now()
     and (accompagnants.dirige(moi.id) or accompagnants.pilote_de(moi.id, i.departement))
$$;

revoke all on function public.accompagnants_parrains() from public, anon;
grant execute on function public.accompagnants_parrains() to authenticated, service_role;
