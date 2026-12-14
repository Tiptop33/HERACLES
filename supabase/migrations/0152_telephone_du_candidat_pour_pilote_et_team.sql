-- 0152 — Le téléphone du candidat, pour son pilote et sa Team.
--
-- DEPUIS 0153, qui dirige la commission le voit aussi : la fonction de droit
-- ci-dessous y est redéfinie. Ce qui suit décrit l'état à cette migration.
--
-- Ce que ça change : dans ACCOMPAGNANTS, le téléphone d'un candidat
-- (`profil.telephone`, exigé à l'ouverture de son compte « pour que la
-- commission puisse le joindre ») n'était montré à personne. Il l'est
-- désormais à ceux qui ont à l'appeler, et à eux seuls :
--
--   * le pilote de son département, sur le dossier d'engagement qu'il ouvre
--     (dès avant la validation) et sur le suivi ;
--   * sa Team — son parrain et son coach —, sur le suivi.
--
-- Personne d'autre : ni qui dirige la commission sans être pilote du
-- département ou membre de la Team, ni l'expert seulement sollicité, ni un
-- pilote d'un autre département, ni un autre candidat. Le candidat lui-même
-- garde son numéro sur sa fiche ; ces deux lectures ne le lui renvoient pas.
-- À l'exclusion du candidat, le numéro cesse d'être montré, comme le suivi.
--
-- Pourquoi : l'écran d'ouverture du compte dit au candidat pourquoi on lui
-- demande son numéro. Tant que personne ne le voyait, la raison était fausse,
-- et la donnée collectée pour rien (registre des traitements, § 5 quater).
--
-- Comment : la clé `candidat.telephone` s'ajoute aux deux lectures. Elle est
-- PRÉSENTE (numéro, ou null s'il n'est pas renseigné) pour qui a le droit,
-- ABSENTE pour les autres : l'écran distingue ainsi « pas de numéro » de
-- « pas pour vous ». Le droit se décide ici, dans la base, pas dans la page.

-- ---------------------------------------------------------------------------
-- 1. Qui voit le téléphone du candidat
-- ---------------------------------------------------------------------------
create or replace function accompagnants.voit_le_telephone_du_candidat(compte uuid, acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select not accompagnants.est_exclu(acc)
     and exists (select 1 from accompagnants.accompagnement a
                  where a.id = acc
                    and (accompagnants.pilote_de(compte, a.departement)
                         or (a.etat = 'team' and accompagnants.dans_la_team(compte, acc))))
$$;

-- Le numéro tel qu'on le montre : null s'il est vide ou fait d'espaces.
create or replace function accompagnants.telephone_du_candidat(acc uuid)
returns text language sql stable security definer set search_path = public as $$
  select nullif(trim(coalesce(p.telephone, '')), '')
    from accompagnants.accompagnement a join public.profil p on p.id = a.candidat_id
   where a.id = acc
$$;

revoke all on function accompagnants.voit_le_telephone_du_candidat(uuid, uuid),
  accompagnants.telephone_du_candidat(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Le suivi (même définition qu'en 0141, plus le téléphone pour qui y a droit)
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_suivi(acc uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  moi uuid := auth.uid();
  lecteur boolean := accompagnants.lit_le_suivi(moi, acc);
  expert boolean := accompagnants.est_expert(moi)
                    and exists (select 1 from accompagnants.intervention_expert x
                                 where x.accompagnement_id = acc and x.expert_id = moi);
  candidat jsonb;
begin
  if moi is null or not accompagnants.en_suivi(acc) or not (lecteur or expert) then
    return null;
  end if;

  select jsonb_build_object('prenom', p.prenom, 'nom', p.nom, 'departement', a.departement,
                            'parcours', to_jsonb(a.parcours), 'valide_le', a.valide_le)
    into candidat
    from accompagnants.accompagnement a join public.profil p on p.id = a.candidat_id
   where a.id = acc;

  -- L'expert qui n'est que sollicité ne voit que ses interventions.
  if not lecteur then
    return jsonb_build_object(
      'id', acc,
      'candidat', candidat,
      'droits', jsonb_build_object('lire', false, 'ecrire', false, 'former', false, 'candidat', false, 'expert', true),
      'interventions', coalesce((select jsonb_agg(accompagnants.intervention_json(x) order by x.cree_le desc)
                                   from accompagnants.intervention_expert x
                                  where x.accompagnement_id = acc and x.expert_id = moi), '[]'::jsonb));
  end if;

  -- Le téléphone : le pilote du département et la Team, personne d'autre.
  -- Après la sortie de l'expert seulement sollicité, qui ne l'a donc jamais.
  if accompagnants.voit_le_telephone_du_candidat(moi, acc) then
    candidat := candidat || jsonb_build_object('telephone', accompagnants.telephone_du_candidat(acc));
  end if;

  return jsonb_build_object(
    'id', acc,
    'candidat', candidat,
    'droits', jsonb_build_object(
      'lire', true,
      'ecrire', accompagnants.ecrit_le_suivi(moi, acc),
      'former', accompagnants.suit_le_dossier(moi, acc),
      'candidat', accompagnants.est_candidat_de(moi, acc),
      'expert', expert),
    'team', coalesce((select jsonb_agg(jsonb_build_object('role', t.role_team, 'profil_id', t.profil_id,
                                                          'prenom', p.prenom, 'nom', p.nom) order by t.role_team desc)
                        from accompagnants.team_membre t join public.profil p on p.id = t.profil_id
                       where t.accompagnement_id = acc), '[]'::jsonb),
    'livret', coalesce((select to_jsonb(l) - 'accompagnement_id' - 'maj_par'
                          from accompagnants.livret l where l.accompagnement_id = acc), '{}'::jsonb),
    'actions', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'libelle', x.libelle, 'qui', x.qui,
                                                             'echeance', x.echeance, 'etat', x.etat)
                                          order by (x.etat in ('faite', 'abandonnee')), x.echeance nulls last, x.cree_le)
                           from accompagnants.action x where x.accompagnement_id = acc), '[]'::jsonb),
    'rendez_vous', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'genre', r.genre, 'prevu_le', r.prevu_le,
                                                                 'lieu', r.lieu, 'compte_rendu', r.compte_rendu)
                                              order by r.prevu_le desc)
                               from accompagnants.rendez_vous r where r.accompagnement_id = acc), '[]'::jsonb),
    'interventions', coalesce((select jsonb_agg(accompagnants.intervention_json(x) order by x.cree_le desc)
                                 from accompagnants.intervention_expert x where x.accompagnement_id = acc), '[]'::jsonb),
    'financements', coalesce((select jsonb_agg(jsonb_build_object(
                                 'id', f.id, 'organisme', f.organisme, 'objet', f.objet,
                                 'montant_demande', f.montant_demande, 'montant_obtenu', f.montant_obtenu,
                                 'etat', f.etat, 'demande_le', f.demande_le, 'reponse_le', f.reponse_le)
                               order by f.cree_le desc)
                                from accompagnants.financement f where f.accompagnement_id = acc), '[]'::jsonb));
end
$$;

-- ---------------------------------------------------------------------------
-- 3. Le dossier d'engagement qu'ouvre le pilote (0137), plus le téléphone
-- ---------------------------------------------------------------------------
-- `dossier_complet()` reste tel quel : c'est aussi ce que le candidat relit de
-- son propre dossier, et le numéro n'y a pas sa place. Il ne s'ajoute qu'ici,
-- à la lecture du pilote ; qui dirige la commission lit le dossier sans lui.
create or replace function public.accompagnants_dossier_du_candidat(acc uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  moi uuid := auth.uid();
  dossier jsonb;
begin
  if not accompagnants.suit_le_dossier(moi, acc) then return null; end if;
  dossier := accompagnants.dossier_complet(acc);
  if dossier is not null and accompagnants.voit_le_telephone_du_candidat(moi, acc) then
    -- `jsonb_set` rend null si la valeur l'est : un numéro absent s'écrit `null` en JSON.
    dossier := jsonb_set(dossier, '{candidat,telephone}',
                         coalesce(to_jsonb(accompagnants.telephone_du_candidat(acc)), 'null'::jsonb));
  end if;
  return dossier;
end
$$;

-- ---------------------------------------------------------------------------
-- 4. Les droits
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.accompagnants_suivi(uuid)',
    'public.accompagnants_dossier_du_candidat(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end
$$;
