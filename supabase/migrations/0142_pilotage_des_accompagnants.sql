-- 0142_pilotage_des_accompagnants.sql
-- Lot 4 de la commission ACCOMPAGNANTS : le pilotage (12 décembre 2026).
--
-- Ce que ça change :
--   * `accompagnants_tableau_de_bord()` : pour le pilote, les candidats de son
--     département ; pour qui dirige la commission, tous. Une ligne par
--     candidat : état, Team, dernier échange avec le parrain, dernier point de
--     la Team, actions en retard, experts sans réponse, et les alertes qui en
--     découlent (engagements du candidat : un échange avec le parrain par
--     mois, un point de la Team tous les trois mois) ;
--   * les relances : le pilote relance par courriel le parrain, le coach ou le
--     candidat d'un accompagnement qu'il suit. La base ne lui rend que
--     l'adresse de celui qu'il relance (`accompagnants_a_relancer`) ;
--   * l'exclusion : le pilote la propose avec un motif ; la commission la
--     décide en réunion, et qui la dirige enregistre la décision (exclu ou
--     maintenu) avec la date de la réunion (décision du 10 décembre 2026).
--     Un candidat exclu sort du suivi : plus personne n'y lit ni n'y écrit ;
--   * `accompagnants.journal` : qui a fait quoi, quand, sur quel candidat —
--     validation et renvoi de dossier, Team formée, exclusion proposée et
--     décidée, relances. Lu par qui dirige la commission seulement.
--
-- Tout reste dans le schéma `accompagnants`, fermé ; rien d'EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. Le journal
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.journal (
  id                bigint generated always as identity primary key,
  quand             timestamptz not null default now(),
  qui               uuid references public.profil (id) on delete set null,
  geste             text not null check (length(geste) between 1 and 60),
  accompagnement_id uuid references accompagnants.accompagnement (id) on delete set null,
  detail            jsonb not null default '{}'::jsonb
);

create index if not exists journal_quand on accompagnants.journal (quand desc);
alter table accompagnants.journal enable row level security;
revoke all on accompagnants.journal from public, anon, authenticated;

create or replace function accompagnants.journaliser(le_geste text, acc uuid, le_detail jsonb)
returns void language sql volatile security definer set search_path = public as $$
  insert into accompagnants.journal (qui, geste, accompagnement_id, detail)
  values (auth.uid(), le_geste, acc, coalesce(le_detail, '{}'::jsonb))
$$;

revoke all on function accompagnants.journaliser(text, uuid, jsonb) from public, anon, authenticated;

-- L'état d'un dossier qui change : envoi, validation, renvoi.
create or replace function accompagnants.journal_accompagnement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.etat is distinct from old.etat then
    perform accompagnants.journaliser(
      case
        when new.etat = 'a_valider' then 'dossier envoyé'
        when new.etat = 'team' then 'dossier validé'
        when new.etat = 'dossier' then 'dossier renvoyé'
        else 'dossier : ' || new.etat::text
      end,
      new.id,
      case when new.etat = 'dossier' and new.motif_renvoi is not null
           then jsonb_build_object('motif', new.motif_renvoi) else '{}'::jsonb end);
  end if;
  return new;
end
$$;

drop trigger if exists journal_accompagnement on accompagnants.accompagnement;
create trigger journal_accompagnement after update on accompagnants.accompagnement
  for each row execute function accompagnants.journal_accompagnement();

-- La Team qui se forme ou change.
create or replace function accompagnants.journal_team()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    perform accompagnants.journaliser(old.role_team || ' retiré', old.accompagnement_id,
                                      jsonb_build_object('frere', old.profil_id));
    return old;
  end if;
  if tg_op = 'INSERT' or new.profil_id is distinct from old.profil_id then
    perform accompagnants.journaliser(new.role_team || ' désigné', new.accompagnement_id,
                                      jsonb_build_object('frere', new.profil_id));
  end if;
  return new;
end
$$;

drop trigger if exists journal_team on accompagnants.team_membre;
create trigger journal_team after insert or update or delete on accompagnants.team_membre
  for each row execute function accompagnants.journal_team();

revoke all on function accompagnants.journal_accompagnement(), accompagnants.journal_team()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. L'exclusion
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.exclusion (
  id                uuid primary key default gen_random_uuid(),
  accompagnement_id uuid not null references accompagnants.accompagnement (id) on delete cascade,
  motif             text not null check (length(btrim(motif)) between 1 and 2000),
  propose_par       uuid references public.profil (id) on delete set null,
  propose_le        timestamptz not null default now(),
  -- null : en attente de la commission ; 'exclu' ou 'maintenu' : décidé.
  decision          text check (decision in ('exclu', 'maintenu')),
  reunion_le        date,
  enregistre_par    uuid references public.profil (id) on delete set null,
  enregistre_le     timestamptz,
  constraint exclusion_decision_complete check ((decision is null) = (reunion_le is null))
);

-- Une seule proposition en attente à la fois par candidat.
create unique index if not exists exclusion_une_en_attente
  on accompagnants.exclusion (accompagnement_id) where decision is null;

alter table accompagnants.exclusion enable row level security;
revoke all on accompagnants.exclusion from public, anon, authenticated;

create or replace function accompagnants.est_exclu(acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from accompagnants.exclusion e where e.accompagnement_id = acc and e.decision = 'exclu')
$$;

-- Le suivi n'existe qu'une fois le dossier validé, et cesse à l'exclusion.
create or replace function accompagnants.en_suivi(acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from accompagnants.accompagnement a where a.id = acc and a.etat = 'team')
     and not accompagnants.est_exclu(acc)
$$;

revoke all on function accompagnants.est_exclu(uuid), accompagnants.en_suivi(uuid) from public, anon, authenticated;

-- Le pilote (ou qui dirige) propose l'exclusion d'un candidat en suivi.
create or replace function public.accompagnants_proposer_exclusion(acc uuid, le_motif text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not accompagnants.suit_le_dossier(auth.uid(), acc) then
    raise exception 'Seul le pilote du département propose une exclusion.' using errcode = 'insufficient_privilege';
  end if;
  if not accompagnants.en_suivi(acc) then
    raise exception 'Ce candidat n''est pas en suivi.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  if nullif(btrim(le_motif), '') is null or length(btrim(le_motif)) > 2000 then
    raise exception 'Le motif est obligatoire (2 000 caractères au plus).' using errcode = 'invalid_parameter_value';
  end if;
  if exists (select 1 from accompagnants.exclusion e where e.accompagnement_id = acc and e.decision is null) then
    raise exception 'Une proposition attend déjà la commission.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  insert into accompagnants.exclusion (accompagnement_id, motif, propose_par) values (acc, btrim(le_motif), auth.uid());
  perform accompagnants.journaliser('exclusion proposée', acc, jsonb_build_object('motif', btrim(le_motif)));
end
$$;

-- Qui dirige la commission enregistre la décision prise en réunion.
create or replace function public.accompagnants_decider_exclusion(acc uuid, la_decision text, la_reunion date)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  e uuid;
begin
  if not accompagnants.dirige(auth.uid()) then
    raise exception 'Seul le responsable de la commission enregistre la décision.' using errcode = 'insufficient_privilege';
  end if;
  if la_decision not in ('exclu', 'maintenu') or la_reunion is null or la_reunion > current_date then
    raise exception 'Décision ou date de réunion invalide.' using errcode = 'invalid_parameter_value';
  end if;
  select x.id into e from accompagnants.exclusion x
   where x.accompagnement_id = acc and x.decision is null for update;
  if e is null then
    raise exception 'Aucune proposition n''attend la commission.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  update accompagnants.exclusion
     set decision = la_decision, reunion_le = la_reunion, enregistre_par = auth.uid(), enregistre_le = now()
   where id = e;
  perform accompagnants.journaliser(case la_decision when 'exclu' then 'candidat exclu' else 'candidat maintenu' end,
                                    acc, jsonb_build_object('reunion', la_reunion));
end
$$;

-- ---------------------------------------------------------------------------
-- 3. Le tableau de bord
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_tableau_de_bord()
returns table (
  id uuid, prenom text, nom text, departement text, etat text,
  parrain text, coach text,
  soumis_le timestamptz, valide_le timestamptz,
  dernier_echange_parrain timestamptz, dernier_point_team timestamptz, prochain_rendez_vous timestamptz,
  actions_ouvertes int, actions_en_retard int, experts_sans_reponse int,
  exclusion_motif text, exclusion_propose_le timestamptz,
  alertes text[])
language sql stable security definer set search_path = public as $$
  with base as (
    select a.*, p.prenom, p.nom,
           (select concat_ws(' ', pp.prenom, pp.nom) from accompagnants.team_membre t
              join public.profil pp on pp.id = t.profil_id
             where t.accompagnement_id = a.id and t.role_team = 'parrain') as parrain,
           (select concat_ws(' ', pc.prenom, pc.nom) from accompagnants.team_membre t
              join public.profil pc on pc.id = t.profil_id
             where t.accompagnement_id = a.id and t.role_team = 'coach') as coach,
           (select max(r.prevu_le) from accompagnants.rendez_vous r
             where r.accompagnement_id = a.id and r.genre = 'parrain' and r.prevu_le <= now()) as dernier_parrain,
           (select max(r.prevu_le) from accompagnants.rendez_vous r
             where r.accompagnement_id = a.id and r.genre = 'team' and r.prevu_le <= now()) as dernier_team,
           (select min(r.prevu_le) from accompagnants.rendez_vous r
             where r.accompagnement_id = a.id and r.prevu_le > now()) as prochain,
           (select count(*)::int from accompagnants.action x
             where x.accompagnement_id = a.id and x.etat in ('a_faire', 'en_cours')) as ouvertes,
           (select count(*)::int from accompagnants.action x
             where x.accompagnement_id = a.id and x.etat in ('a_faire', 'en_cours') and x.echeance < current_date) as retard,
           (select count(*)::int from accompagnants.intervention_expert x
             where x.accompagnement_id = a.id and x.etat = 'proposee' and x.cree_le < now() - interval '14 days') as experts,
           ex.motif as ex_motif, ex.propose_le as ex_le,
           accompagnants.est_exclu(a.id) as exclu
      from accompagnants.accompagnement a
      join public.profil p on p.id = a.candidat_id
      left join accompagnants.exclusion ex on ex.accompagnement_id = a.id and ex.decision is null
     where accompagnants.suit_le_dossier(auth.uid(), a.id)
  )
  select b.id, b.prenom, b.nom, b.departement,
         case when b.exclu then 'exclu' else b.etat::text end,
         b.parrain, b.coach, b.soumis_le, b.valide_le,
         b.dernier_parrain, b.dernier_team, b.prochain,
         b.ouvertes, b.retard, b.experts, b.ex_motif, b.ex_le,
         array_remove(array[
           case when b.etat = 'a_valider' and b.soumis_le < now() - interval '7 days' then 'dossier_en_attente' end,
           case when b.etat = 'team' and not b.exclu and (b.parrain is null or b.coach is null) then 'team_incomplete' end,
           case when b.etat = 'team' and not b.exclu and b.valide_le < now() - interval '30 days'
                 and coalesce(b.dernier_parrain, b.valide_le) < now() - interval '30 days' then 'echange_parrain' end,
           case when b.etat = 'team' and not b.exclu and b.valide_le < now() - interval '90 days'
                 and coalesce(b.dernier_team, b.valide_le) < now() - interval '90 days' then 'point_team' end,
           case when b.retard > 0 and not b.exclu then 'actions_en_retard' end,
           case when b.experts > 0 and not b.exclu then 'expert_sans_reponse' end,
           case when b.ex_motif is not null then 'exclusion_proposee' end
         ]::text[], null)
    from base b
   order by cardinality(array_remove(array[b.ex_motif], null)) desc, b.departement, b.nom, b.prenom
$$;

-- ---------------------------------------------------------------------------
-- 4. Les relances
-- ---------------------------------------------------------------------------
-- L'adresse de celui que le pilote relance : 'parrain', 'coach' ou
-- 'candidat' d'un accompagnement en suivi qu'il suit. Le geste est journalisé.
create or replace function public.accompagnants_a_relancer(acc uuid, qui text)
returns table (email text, prenom text)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  cible uuid;
begin
  if not accompagnants.suit_le_dossier(auth.uid(), acc) or not accompagnants.en_suivi(acc) then
    raise exception 'Seul le pilote du département relance.' using errcode = 'insufficient_privilege';
  end if;
  if qui = 'candidat' then
    select a.candidat_id into cible from accompagnants.accompagnement a where a.id = acc;
  elsif qui in ('parrain', 'coach') then
    select t.profil_id into cible from accompagnants.team_membre t where t.accompagnement_id = acc and t.role_team = qui;
  else
    raise exception 'Relance inconnue.' using errcode = 'invalid_parameter_value';
  end if;
  if cible is null then
    raise exception 'Personne à relancer.' using errcode = 'no_data_found';
  end if;
  perform accompagnants.journaliser('relance du ' || qui, acc, '{}'::jsonb);
  return query select u.email::text, p.prenom from public.profil p join auth.users u on u.id = p.id where p.id = cible;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Le journal, pour qui dirige la commission
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_journal(combien int)
returns table (quand timestamptz, qui text, geste text, candidat text, detail jsonb)
language sql stable security definer set search_path = public as $$
  select j.quand,
         (select concat_ws(' ', p.prenom, p.nom) from public.profil p where p.id = j.qui),
         j.geste,
         (select concat_ws(' ', pc.prenom, pc.nom) from accompagnants.accompagnement a
            join public.profil pc on pc.id = a.candidat_id where a.id = j.accompagnement_id),
         -- L'identifiant d'un frère devient son nom.
         case when j.detail ? 'frere'
              then (j.detail - 'frere') || jsonb_build_object('frere',
                     (select concat_ws(' ', pf.prenom, pf.nom) from public.profil pf
                       where pf.id = (j.detail ->> 'frere')::uuid))
              else j.detail end
    from accompagnants.journal j
   where accompagnants.dirige(auth.uid())
   order by j.quand desc, j.id desc
   limit least(greatest(coalesce(combien, 200), 1), 1000)
$$;

-- ---------------------------------------------------------------------------
-- 6. Les droits
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.accompagnants_proposer_exclusion(uuid, text)',
    'public.accompagnants_decider_exclusion(uuid, text, date)',
    'public.accompagnants_tableau_de_bord()',
    'public.accompagnants_a_relancer(uuid, text)',
    'public.accompagnants_journal(int)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end
$$;
