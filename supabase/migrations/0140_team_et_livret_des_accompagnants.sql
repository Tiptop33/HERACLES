-- 0140_team_et_livret_des_accompagnants.sql
-- Lot 3 de la commission ACCOMPAGNANTS : la Team du candidat et le livret de
-- suivi (repris du « Livret de l'Accompagnant » papier), 12 décembre 2026.
--
-- Ce que ça change :
--   * `accompagnants.team_membre` : une fois le dossier validé (état « team »),
--     le pilote du département (ou qui dirige la commission) désigne le
--     parrain et le coach du candidat, parmi les frères de ce rôle dans le
--     département ;
--   * `accompagnants.livret` : problématique, résumé des attentes, objectif,
--     orientation stratégique. La Team l'écrit ; le candidat n'écrit que le
--     résumé de ses attentes ;
--   * `accompagnants.action` : le plan d'actions (libellé, qui, échéance, état) ;
--   * `accompagnants.rendez_vous` : les rencontres (parrain, coach, point Team,
--     expert), avec leur compte rendu ;
--   * `accompagnants.intervention_expert` : la Team sollicite un expert de la
--     commission sur un objectif ; l'expert accepte ou refuse, donne ses
--     conseils, clôt.
--
-- Qui lit le suivi : le candidat, sa Team, le pilote du département, qui
-- dirige la commission. L'expert ne voit que ses interventions (objet,
-- candidat), jamais le livret. Qui écrit : la Team (parrain, coach) ; le
-- candidat, son résumé d'attentes ; l'expert, ses réponses.
--
-- Tout vit dans le schéma `accompagnants`, fermé (RLS sans policy) ; tout passe
-- par les fonctions ci-dessous, qui vérifient auth.uid(). Rien d'EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. Les tables
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.team_membre (
  accompagnement_id uuid not null references accompagnants.accompagnement (id) on delete cascade,
  role_team         text not null check (role_team in ('parrain', 'coach')),
  profil_id         uuid not null references public.profil (id) on delete cascade,
  designe_par       uuid references public.profil (id) on delete set null,
  designe_le        timestamptz not null default now(),
  primary key (accompagnement_id, role_team)
);

create index if not exists team_membre_profil on accompagnants.team_membre (profil_id);

create table if not exists accompagnants.livret (
  accompagnement_id       uuid primary key references accompagnants.accompagnement (id) on delete cascade,
  problematique           text check (length(problematique) <= 4000),
  resume_attentes         text check (length(resume_attentes) <= 4000),
  objectif                text check (length(objectif) <= 4000),
  orientation_strategique text check (length(orientation_strategique) <= 4000),
  maj_par                 uuid references public.profil (id) on delete set null,
  maj_le                  timestamptz not null default now()
);

create table if not exists accompagnants.action (
  id                uuid primary key default gen_random_uuid(),
  accompagnement_id uuid not null references accompagnants.accompagnement (id) on delete cascade,
  libelle           text not null check (length(btrim(libelle)) between 1 and 300),
  -- Qui la mène : le candidat, son parrain ou son coach.
  qui               text not null default 'candidat' check (qui in ('candidat', 'parrain', 'coach')),
  echeance          date,
  etat              text not null default 'a_faire' check (etat in ('a_faire', 'en_cours', 'faite', 'abandonnee')),
  cree_par          uuid references public.profil (id) on delete set null,
  cree_le           timestamptz not null default now(),
  maj_le            timestamptz not null default now()
);

create index if not exists action_accompagnement on accompagnants.action (accompagnement_id);

create table if not exists accompagnants.rendez_vous (
  id                uuid primary key default gen_random_uuid(),
  accompagnement_id uuid not null references accompagnants.accompagnement (id) on delete cascade,
  -- parrain : l'échange mensuel ; coach : séance ; team : le point trimestriel.
  genre             text not null check (genre in ('parrain', 'coach', 'team')),
  prevu_le          timestamptz not null,
  lieu              text check (length(lieu) <= 300),
  compte_rendu      text check (length(compte_rendu) <= 4000),
  cree_par          uuid references public.profil (id) on delete set null,
  cree_le           timestamptz not null default now(),
  maj_le            timestamptz not null default now()
);

create index if not exists rendez_vous_accompagnement on accompagnants.rendez_vous (accompagnement_id, prevu_le);

create table if not exists accompagnants.intervention_expert (
  id                uuid primary key default gen_random_uuid(),
  accompagnement_id uuid not null references accompagnants.accompagnement (id) on delete cascade,
  expert_id         uuid not null references public.profil (id) on delete cascade,
  demande_par       uuid references public.profil (id) on delete set null,
  objectif          text not null check (length(btrim(objectif)) between 1 and 1000),
  etat              text not null default 'proposee' check (etat in ('proposee', 'acceptee', 'refusee', 'faite')),
  conseils          text check (length(conseils) <= 4000),
  rdv_le            date,
  cree_le           timestamptz not null default now(),
  maj_le            timestamptz not null default now(),
  constraint intervention_conseils_avant_cloture check (etat <> 'faite' or length(btrim(coalesce(conseils, ''))) > 0)
);

create index if not exists intervention_expert_expert on accompagnants.intervention_expert (expert_id, etat);
create index if not exists intervention_expert_accompagnement on accompagnants.intervention_expert (accompagnement_id);

alter table accompagnants.team_membre enable row level security;
alter table accompagnants.livret enable row level security;
alter table accompagnants.action enable row level security;
alter table accompagnants.rendez_vous enable row level security;
alter table accompagnants.intervention_expert enable row level security;
revoke all on accompagnants.team_membre, accompagnants.livret, accompagnants.action,
              accompagnants.rendez_vous, accompagnants.intervention_expert
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Les droits
-- ---------------------------------------------------------------------------
-- Est-il dans la Team (parrain ou coach) de cet accompagnement, et encore dans la commission ?
create or replace function accompagnants.dans_la_team(compte uuid, acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select accompagnants.a_la_commission(compte)
     and exists (select 1 from accompagnants.team_membre t where t.accompagnement_id = acc and t.profil_id = compte)
$$;

-- Le suivi n'existe qu'une fois le dossier validé.
create or replace function accompagnants.en_suivi(acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from accompagnants.accompagnement a where a.id = acc and a.etat = 'team')
$$;

-- Qui lit le livret, le plan d'actions, les rendez-vous, toutes les interventions.
create or replace function accompagnants.lit_le_suivi(compte uuid, acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select accompagnants.en_suivi(acc)
     and (accompagnants.est_candidat_de(compte, acc)
          or accompagnants.dans_la_team(compte, acc)
          or accompagnants.suit_le_dossier(compte, acc))
$$;

-- Qui écrit le suivi : la Team.
create or replace function accompagnants.ecrit_le_suivi(compte uuid, acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select accompagnants.en_suivi(acc) and accompagnants.dans_la_team(compte, acc)
$$;

-- Peut-il être désigné à ce rôle pour cet accompagnement : un frère de ce
-- rôle, dans la commission, du même département.
create or replace function accompagnants.designable(compte uuid, acc uuid, role_team text)
returns boolean language sql stable security definer set search_path = public as $$
  select accompagnants.a_la_commission(compte)
     and exists (select 1 from accompagnants.membre m
                   join accompagnants.accompagnement a on a.id = acc
                  where m.profil_id = compte and m.role::text = role_team and m.departement = a.departement)
$$;

-- Un expert de la commission (toute la province).
create or replace function accompagnants.est_expert(compte uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select accompagnants.a_la_commission(compte)
     and exists (select 1 from accompagnants.membre m where m.profil_id = compte and m.role = 'expert')
$$;

revoke all on function accompagnants.dans_la_team(uuid, uuid), accompagnants.en_suivi(uuid),
  accompagnants.lit_le_suivi(uuid, uuid), accompagnants.ecrit_le_suivi(uuid, uuid),
  accompagnants.designable(uuid, uuid, text), accompagnants.est_expert(uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Les accompagnements que je suis (onglet « Accompagnements »)
-- ---------------------------------------------------------------------------
-- Une ligne par accompagnement en suivi où j'ai une place : dans la Team, comme
-- pilote ou responsable, ou comme expert sollicité (même refusé, l'expert ne
-- voit que l'objet). `relation` dit laquelle, la plus proche d'abord.
create or replace function public.accompagnants_mes_accompagnements()
returns table (id uuid, prenom text, nom text, departement text, parcours accompagnants.parcours[],
               relation text, parrain text, coach text, valide_le timestamptz)
language sql stable security definer set search_path = public as $$
  with moi as (select auth.uid() as uid)
  select a.id, p.prenom, p.nom, a.departement, a.parcours,
         case
           when exists (select 1 from accompagnants.team_membre t
                         where t.accompagnement_id = a.id and t.profil_id = moi.uid and t.role_team = 'parrain')
             then 'parrain'
           when exists (select 1 from accompagnants.team_membre t
                         where t.accompagnement_id = a.id and t.profil_id = moi.uid and t.role_team = 'coach')
             then 'coach'
           when accompagnants.suit_le_dossier(moi.uid, a.id) then 'pilote'
           else 'expert'
         end,
         (select concat_ws(' ', pp.prenom, pp.nom) from accompagnants.team_membre t join public.profil pp on pp.id = t.profil_id
           where t.accompagnement_id = a.id and t.role_team = 'parrain'),
         (select concat_ws(' ', pc.prenom, pc.nom) from accompagnants.team_membre t join public.profil pc on pc.id = t.profil_id
           where t.accompagnement_id = a.id and t.role_team = 'coach'),
         a.valide_le
    from accompagnants.accompagnement a
    join public.profil p on p.id = a.candidat_id
    cross join moi
   where a.etat = 'team'
     and (accompagnants.dans_la_team(moi.uid, a.id)
          or accompagnants.suit_le_dossier(moi.uid, a.id)
          or (accompagnants.est_expert(moi.uid)
              and exists (select 1 from accompagnants.intervention_expert x
                           where x.accompagnement_id = a.id and x.expert_id = moi.uid)))
   order by a.valide_le desc nulls last
$$;

-- ---------------------------------------------------------------------------
-- 4. Le suivi complet d'un accompagnement, tel que l'écran l'affiche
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
                                 from accompagnants.intervention_expert x where x.accompagnement_id = acc), '[]'::jsonb));
end
$$;

-- Une intervention, avec le nom de l'expert.
create or replace function accompagnants.intervention_json(x accompagnants.intervention_expert)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', x.id, 'expert_id', x.expert_id,
                            'expert', (select concat_ws(' ', p.prenom, p.nom) from public.profil p where p.id = x.expert_id),
                            'objectif', x.objectif, 'etat', x.etat, 'conseils', x.conseils, 'rdv_le', x.rdv_le,
                            'cree_le', x.cree_le)
$$;

revoke all on function accompagnants.intervention_json(accompagnants.intervention_expert) from public, anon, authenticated;

-- Le suivi du candidat connecté (onglet « Ma Team »), ou null.
create or replace function public.accompagnants_mon_suivi()
returns jsonb language sql stable security definer set search_path = public as $$
  select public.accompagnants_suivi(a.id)
    from accompagnants.accompagnement a
   where a.candidat_id = auth.uid() and a.etat = 'team'
$$;

-- ---------------------------------------------------------------------------
-- 5. Former la Team (pilote du département, ou qui dirige la commission)
-- ---------------------------------------------------------------------------
-- Les frères qu'on peut désigner ou solliciter pour cet accompagnement.
create or replace function public.accompagnants_designables(acc uuid)
returns table (profil_id uuid, prenom text, nom text, role text)
language sql stable security definer set search_path = public as $$
  select distinct p.id, p.prenom, p.nom, m.role::text
    from accompagnants.membre m
    join public.profil p on p.id = m.profil_id
    join accompagnants.accompagnement a on a.id = acc
   where accompagnants.en_suivi(acc)
     and accompagnants.a_la_commission(m.profil_id)
     and ((m.role in ('parrain', 'coach') and m.departement = a.departement
           and accompagnants.suit_le_dossier(auth.uid(), acc))
          or (m.role = 'expert'
              and (accompagnants.suit_le_dossier(auth.uid(), acc) or accompagnants.dans_la_team(auth.uid(), acc))))
   order by m.role::text, p.nom, p.prenom
$$;

-- Désigner (ou remplacer) le parrain ou le coach ; `le_frere` null retire.
create or replace function public.accompagnants_designer(acc uuid, le_role text, le_frere uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not accompagnants.suit_le_dossier(auth.uid(), acc) then
    raise exception 'Seul le pilote du département forme la Team.' using errcode = 'insufficient_privilege';
  end if;
  if not accompagnants.en_suivi(acc) then
    raise exception 'La Team se forme une fois le dossier validé.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  if le_role not in ('parrain', 'coach') then
    raise exception 'Rôle inconnu.' using errcode = 'invalid_parameter_value';
  end if;
  if le_frere is null then
    delete from accompagnants.team_membre t where t.accompagnement_id = acc and t.role_team = le_role;
    return;
  end if;
  if not accompagnants.designable(le_frere, acc, le_role) then
    raise exception 'Ce frère ne peut pas être désigné à ce rôle pour ce candidat.' using errcode = 'invalid_parameter_value';
  end if;
  insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id, designe_par)
  values (acc, le_role, le_frere, auth.uid())
  on conflict (accompagnement_id, role_team)
  do update set profil_id = excluded.profil_id, designe_par = excluded.designe_par, designe_le = now();
end
$$;

-- ---------------------------------------------------------------------------
-- 6. Le livret
-- ---------------------------------------------------------------------------
-- La Team écrit les quatre rubriques ; le candidat, son résumé d'attentes.
-- Une clé absente garde sa valeur, une valeur vide l'efface.
create or replace function public.accompagnants_enregistrer_livret(acc uuid, champs jsonb)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  moi uuid := auth.uid();
  team boolean := accompagnants.ecrit_le_suivi(moi, acc);
  candidat boolean := accompagnants.en_suivi(acc) and accompagnants.est_candidat_de(moi, acc);
  cle text;
begin
  if not (team or candidat) then
    raise exception 'Seule la Team écrit le livret.' using errcode = 'insufficient_privilege';
  end if;
  for cle in select jsonb_object_keys(coalesce(champs, '{}'::jsonb)) loop
    if cle not in ('problematique', 'resume_attentes', 'objectif', 'orientation_strategique') then
      raise exception 'Rubrique inconnue : %', cle using errcode = 'invalid_parameter_value';
    end if;
    if not team and cle <> 'resume_attentes' then
      raise exception 'Le candidat n''écrit que le résumé de ses attentes.' using errcode = 'insufficient_privilege';
    end if;
  end loop;

  insert into accompagnants.livret (accompagnement_id) values (acc) on conflict do nothing;
  update accompagnants.livret l set
    problematique = case when champs ? 'problematique' then nullif(btrim(champs ->> 'problematique'), '') else l.problematique end,
    resume_attentes = case when champs ? 'resume_attentes' then nullif(btrim(champs ->> 'resume_attentes'), '') else l.resume_attentes end,
    objectif = case when champs ? 'objectif' then nullif(btrim(champs ->> 'objectif'), '') else l.objectif end,
    orientation_strategique = case when champs ? 'orientation_strategique'
                                   then nullif(btrim(champs ->> 'orientation_strategique'), '') else l.orientation_strategique end,
    maj_par = moi, maj_le = now()
   where l.accompagnement_id = acc;
end
$$;

-- ---------------------------------------------------------------------------
-- 7. Le plan d'actions et les rendez-vous (la Team)
-- ---------------------------------------------------------------------------
-- Créer (l'id est null) ou modifier une action. Renvoie son identifiant.
create or replace function public.accompagnants_enregistrer_action(
  acc uuid, l_action uuid, le_libelle text, le_qui text, l_echeance date, l_etat text)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  resultat uuid;
begin
  if not accompagnants.ecrit_le_suivi(auth.uid(), acc) then
    raise exception 'Seule la Team tient le plan d''actions.' using errcode = 'insufficient_privilege';
  end if;
  if l_action is null then
    insert into accompagnants.action (accompagnement_id, libelle, qui, echeance, etat, cree_par)
    values (acc, btrim(le_libelle), coalesce(le_qui, 'candidat'), l_echeance, coalesce(l_etat, 'a_faire'), auth.uid())
    returning id into resultat;
  else
    update accompagnants.action x
       set libelle = btrim(le_libelle), qui = coalesce(le_qui, x.qui), echeance = l_echeance,
           etat = coalesce(l_etat, x.etat), maj_le = now()
     where x.id = l_action and x.accompagnement_id = acc
    returning x.id into resultat;
    if resultat is null then
      raise exception 'Action introuvable.' using errcode = 'no_data_found';
    end if;
  end if;
  return resultat;
end
$$;

create or replace function public.accompagnants_supprimer_action(acc uuid, l_action uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not accompagnants.ecrit_le_suivi(auth.uid(), acc) then
    raise exception 'Seule la Team tient le plan d''actions.' using errcode = 'insufficient_privilege';
  end if;
  delete from accompagnants.action x where x.id = l_action and x.accompagnement_id = acc;
end
$$;

create or replace function public.accompagnants_enregistrer_rendez_vous(
  acc uuid, le_rdv uuid, le_genre text, le_moment timestamptz, le_lieu text, le_compte_rendu text)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  resultat uuid;
begin
  if not accompagnants.ecrit_le_suivi(auth.uid(), acc) then
    raise exception 'Seule la Team note les rendez-vous.' using errcode = 'insufficient_privilege';
  end if;
  if le_rdv is null then
    insert into accompagnants.rendez_vous (accompagnement_id, genre, prevu_le, lieu, compte_rendu, cree_par)
    values (acc, le_genre, le_moment, nullif(btrim(le_lieu), ''), nullif(btrim(le_compte_rendu), ''), auth.uid())
    returning id into resultat;
  else
    update accompagnants.rendez_vous r
       set genre = le_genre, prevu_le = le_moment, lieu = nullif(btrim(le_lieu), ''),
           compte_rendu = nullif(btrim(le_compte_rendu), ''), maj_le = now()
     where r.id = le_rdv and r.accompagnement_id = acc
    returning r.id into resultat;
    if resultat is null then
      raise exception 'Rendez-vous introuvable.' using errcode = 'no_data_found';
    end if;
  end if;
  return resultat;
end
$$;

create or replace function public.accompagnants_supprimer_rendez_vous(acc uuid, le_rdv uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not accompagnants.ecrit_le_suivi(auth.uid(), acc) then
    raise exception 'Seule la Team note les rendez-vous.' using errcode = 'insufficient_privilege';
  end if;
  delete from accompagnants.rendez_vous r where r.id = le_rdv and r.accompagnement_id = acc;
end
$$;

-- ---------------------------------------------------------------------------
-- 8. Les experts
-- ---------------------------------------------------------------------------
-- La Team sollicite un expert de la commission sur un objectif.
create or replace function public.accompagnants_solliciter_expert(acc uuid, l_expert uuid, l_objectif text)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  resultat uuid;
begin
  if not accompagnants.ecrit_le_suivi(auth.uid(), acc) then
    raise exception 'Seule la Team sollicite un expert.' using errcode = 'insufficient_privilege';
  end if;
  if not accompagnants.est_expert(l_expert) then
    raise exception 'Ce frère n''est pas expert de la commission.' using errcode = 'invalid_parameter_value';
  end if;
  insert into accompagnants.intervention_expert (accompagnement_id, expert_id, demande_par, objectif)
  values (acc, l_expert, auth.uid(), btrim(l_objectif))
  returning id into resultat;
  return resultat;
end
$$;

-- L'expert répond : accepte, refuse, conseille, clôt (conseils obligatoires).
-- Une intervention refusée ou faite ne se rouvre pas.
create or replace function public.accompagnants_repondre_intervention(
  l_intervention uuid, l_etat text, les_conseils text, le_rdv date)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  x accompagnants.intervention_expert%rowtype;
begin
  select * into x from accompagnants.intervention_expert i where i.id = l_intervention for update;
  if x.id is null or x.expert_id <> auth.uid() or not accompagnants.est_expert(auth.uid())
     or not accompagnants.en_suivi(x.accompagnement_id) then
    raise exception 'Seul l''expert sollicité répond.' using errcode = 'insufficient_privilege';
  end if;
  if x.etat in ('refusee', 'faite') then
    raise exception 'Cette intervention est close.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  if l_etat not in ('acceptee', 'refusee', 'faite') then
    raise exception 'Réponse inconnue.' using errcode = 'invalid_parameter_value';
  end if;
  update accompagnants.intervention_expert i
     set etat = l_etat, conseils = nullif(btrim(les_conseils), ''), rdv_le = le_rdv, maj_le = now()
   where i.id = l_intervention;
end
$$;

-- La Team retire une sollicitation restée sans réponse.
create or replace function public.accompagnants_retirer_intervention(acc uuid, l_intervention uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not accompagnants.ecrit_le_suivi(auth.uid(), acc) then
    raise exception 'Seule la Team retire une sollicitation.' using errcode = 'insufficient_privilege';
  end if;
  delete from accompagnants.intervention_expert i
   where i.id = l_intervention and i.accompagnement_id = acc and i.etat = 'proposee';
end
$$;

-- ---------------------------------------------------------------------------
-- 9. Les droits : rien pour anon, l'écran pour authenticated
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.accompagnants_mes_accompagnements()',
    'public.accompagnants_suivi(uuid)',
    'public.accompagnants_mon_suivi()',
    'public.accompagnants_designables(uuid)',
    'public.accompagnants_designer(uuid, text, uuid)',
    'public.accompagnants_enregistrer_livret(uuid, jsonb)',
    'public.accompagnants_enregistrer_action(uuid, uuid, text, text, date, text)',
    'public.accompagnants_supprimer_action(uuid, uuid)',
    'public.accompagnants_enregistrer_rendez_vous(uuid, uuid, text, timestamptz, text, text)',
    'public.accompagnants_supprimer_rendez_vous(uuid, uuid)',
    'public.accompagnants_solliciter_expert(uuid, uuid, text)',
    'public.accompagnants_repondre_intervention(uuid, text, text, date)',
    'public.accompagnants_retirer_intervention(uuid, uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end
$$;
