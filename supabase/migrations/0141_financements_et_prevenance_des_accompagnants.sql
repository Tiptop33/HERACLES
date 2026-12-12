-- 0141_financements_et_prevenance_des_accompagnants.sql
-- Fin du lot 3 de la commission ACCOMPAGNANTS (12 décembre 2026).
--
-- Ce que ça change :
--   * `accompagnants.financement` : les subventions de formation et aides
--     que la Team recherche pour le candidat (décision du 10 décembre 2026) :
--     organisme, objet, montants demandé et obtenu, état, dates. La Team les
--     tient ; le candidat et le pilote les lisent ;
--   * `accompagnants_suivi` rend aussi les financements ;
--   * `accompagnants_a_prevenir` : l'adresse et le prénom du frère qui vient
--     d'être désigné dans une Team ou sollicité comme expert, pour que le
--     serveur le prévienne par courriel. Rendue seulement à qui vient de le
--     désigner (pilote) ou de le solliciter (Team), et seulement s'il occupe
--     bien cette place.
--
-- Tout reste dans le schéma `accompagnants`, fermé ; rien d'EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. Les financements
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.financement (
  id                uuid primary key default gen_random_uuid(),
  accompagnement_id uuid not null references accompagnants.accompagnement (id) on delete cascade,
  organisme         text not null check (length(btrim(organisme)) between 1 and 200),
  objet             text check (length(objet) <= 1000),
  montant_demande   numeric(10, 2) check (montant_demande is null or montant_demande >= 0),
  montant_obtenu    numeric(10, 2) check (montant_obtenu is null or montant_obtenu >= 0),
  etat              text not null default 'a_etudier' check (etat in ('a_etudier', 'demande', 'accorde', 'refuse')),
  demande_le        date,
  reponse_le        date,
  cree_par          uuid references public.profil (id) on delete set null,
  cree_le           timestamptz not null default now(),
  maj_le            timestamptz not null default now()
);

create index if not exists financement_accompagnement on accompagnants.financement (accompagnement_id);
alter table accompagnants.financement enable row level security;
revoke all on accompagnants.financement from public, anon, authenticated;

-- Créer (l'id est null) ou modifier un financement. Renvoie son identifiant.
create or replace function public.accompagnants_enregistrer_financement(
  acc uuid, le_financement uuid, l_organisme text, l_objet text,
  le_montant_demande numeric, le_montant_obtenu numeric, l_etat text, demande date, reponse date)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  resultat uuid;
begin
  if not accompagnants.ecrit_le_suivi(auth.uid(), acc) then
    raise exception 'Seule la Team suit les financements.' using errcode = 'insufficient_privilege';
  end if;
  if le_financement is null then
    insert into accompagnants.financement (accompagnement_id, organisme, objet, montant_demande, montant_obtenu,
                                           etat, demande_le, reponse_le, cree_par)
    values (acc, btrim(l_organisme), nullif(btrim(l_objet), ''), le_montant_demande, le_montant_obtenu,
            coalesce(l_etat, 'a_etudier'), demande, reponse, auth.uid())
    returning id into resultat;
  else
    update accompagnants.financement f
       set organisme = btrim(l_organisme), objet = nullif(btrim(l_objet), ''),
           montant_demande = le_montant_demande, montant_obtenu = le_montant_obtenu,
           etat = coalesce(l_etat, f.etat), demande_le = demande, reponse_le = reponse, maj_le = now()
     where f.id = le_financement and f.accompagnement_id = acc
    returning f.id into resultat;
    if resultat is null then
      raise exception 'Financement introuvable.' using errcode = 'no_data_found';
    end if;
  end if;
  return resultat;
end
$$;

create or replace function public.accompagnants_supprimer_financement(acc uuid, le_financement uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not accompagnants.ecrit_le_suivi(auth.uid(), acc) then
    raise exception 'Seule la Team suit les financements.' using errcode = 'insufficient_privilege';
  end if;
  delete from accompagnants.financement f where f.id = le_financement and f.accompagnement_id = acc;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Le suivi, financements compris (même définition qu'en 0140, plus une clé)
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
-- 3. Qui prévenir par courriel
-- ---------------------------------------------------------------------------
-- `place` : 'parrain' ou 'coach' (désignation par le pilote), 'expert' (une
-- sollicitation de la Team, `l_intervention`). Rien pour qui n'a pas fait le
-- geste, ni pour un frère qui n'occupe pas cette place.
create or replace function public.accompagnants_a_prevenir(acc uuid, place text, l_intervention uuid)
returns table (email text, prenom text)
language sql stable security definer set search_path = public as $$
  select u.email::text, p.prenom
    from public.profil p
    join auth.users u on u.id = p.id
   where (place in ('parrain', 'coach')
          and accompagnants.suit_le_dossier(auth.uid(), acc)
          and p.id = (select t.profil_id from accompagnants.team_membre t
                       where t.accompagnement_id = acc and t.role_team = place))
      or (place = 'expert'
          and accompagnants.ecrit_le_suivi(auth.uid(), acc)
          and p.id = (select x.expert_id from accompagnants.intervention_expert x
                       where x.id = l_intervention and x.accompagnement_id = acc and x.etat = 'proposee'))
$$;

-- ---------------------------------------------------------------------------
-- 4. Les droits
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.accompagnants_enregistrer_financement(uuid, uuid, text, text, numeric, numeric, text, date, date)',
    'public.accompagnants_supprimer_financement(uuid, uuid)',
    'public.accompagnants_suivi(uuid)',
    'public.accompagnants_a_prevenir(uuid, text, uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end
$$;
