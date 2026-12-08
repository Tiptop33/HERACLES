-- Tests de la migration 0120_civilite_du_candidat.sql.
--
-- Une loge, Pau-0120 ; Rémi y est référent. Trois dossiers :
--
--   · Léa   complète sa fiche par son lien et choisit « Madame » ;
--   · Sam   complète la sienne sans civilité, puis Rémi la renseigne ;
--   · Max   donne une civilité inventée : refusée.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set remi 'cccccccc-0120-0000-0000-000000000009'
\set lea  'cccccccc-0120-0000-0000-000000000001'
\set sam  'cccccccc-0120-0000-0000-000000000002'
\set max  'cccccccc-0120-0000-0000-000000000003'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'remi', 'remi0120@example.org', '{"role":"referent"}')
on conflict (id) do nothing;

insert into public.loge (bubble_id, nom) values ('loge-0120-pau', 'Pau — 0120')
on conflict (bubble_id) do nothing;
select id as pau from public.loge where bubble_id = 'loge-0120-pau' \gset

insert into public.referent (bubble_id, profil_id, nom, prenom, loge_id) values
  ('ref-0120-remi', :'remi', 'REMI', 'Rémi', :'pau'::uuid)
on conflict (bubble_id) do nothing;
select id as r_remi from public.referent where bubble_id = 'ref-0120-remi' \gset

insert into public.candidat (id, loge_id, referent_id, numero, nom, prenom, email) values
  (:'lea', :'pau', :'r_remi', 1201, 'LEA', 'Léa', 'lea0120@example.org'),
  (:'sam', :'pau', :'r_remi', 1202, 'SAM', 'Sam', 'sam0120@example.org'),
  (:'max', :'pau', :'r_remi', 1203, 'MAX', 'Max', 'max0120@example.org')
on conflict do nothing;

insert into public.parrainage (loge_id, candidat_id, jeton_candidat_empreinte, candidat_expire_le) values
  (:'pau', :'lea', repeat('c', 63) || '1', now() + interval '30 days'),
  (:'pau', :'sam', repeat('c', 63) || '2', now() + interval '30 days'),
  (:'pau', :'max', repeat('c', 63) || '3', now() + interval '30 days');

\o
-- ---------------------------------------------------------------------------
\echo '— la colonne : vide par défaut, Madame ou Monsieur sinon'
-- ---------------------------------------------------------------------------
select public.verifier(
  (select civilite is null from public.candidat where id = :'lea'::uuid),
  'une fiche sans civilité reste vide : rien n''est deviné');

do $$
begin
  begin
    update public.candidat set civilite = 'Mademoiselle'
     where id = 'cccccccc-0120-0000-0000-000000000003';
    raise exception 'ÉCHEC — une civilité inventée a été enregistrée';
  exception when check_violation then
    raise notice '  ok — la table refuse une autre valeur';
  end;
end
$$;

-- ---------------------------------------------------------------------------
\echo '— le lien de candidature enregistre la civilité donnée'
-- ---------------------------------------------------------------------------
begin;
  set local role service_role;
  select public.completer_sa_candidature(repeat('c', 63) || '1',
    '{"civilite":"Madame","nom":"Essai","prenom":"Léa","telephone":"0612345678"}'::jsonb,
    null);
commit;

select public.verifier(
  (select civilite from public.candidat where id = :'lea'::uuid) = 'Madame',
  'la civilité choisie par le candidat est enregistrée');

do $$
begin
  set local role service_role;
  begin
    perform public.completer_sa_candidature(repeat('c', 63) || '3',
      '{"civilite":"Docteur","nom":"Essai","prenom":"Max","telephone":"0612345678"}'::jsonb, null);
    raise exception 'ÉCHEC — une civilité inventée a été acceptée par le lien';
  exception when check_violation then
    raise notice '  ok — le lien refuse une civilité inconnue';
  end;
end
$$;

select public.verifier(
  (select candidature_completee_le is null from public.candidat where id = :'max'::uuid),
  'le refus n''a rien enregistré');

-- ---------------------------------------------------------------------------
\echo '— sans civilité donnée, celle de la fiche reste ; le référent la corrige'
-- ---------------------------------------------------------------------------
update public.candidat set civilite = 'Monsieur' where id = :'sam'::uuid;

begin;
  set local role service_role;
  select public.completer_sa_candidature(repeat('c', 63) || '2',
    '{"civilite":"","nom":"Essai","prenom":"Sam","telephone":"0612345678"}'::jsonb, null);
commit;

select public.verifier(
  (select civilite from public.candidat where id = :'sam'::uuid) = 'Monsieur',
  'une civilité laissée vide ne défait pas celle de la fiche');

begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'remi' || '"}', true);

  with corrige as (
    update public.candidat set civilite = 'Madame' where id = :'sam'::uuid returning id)
  select public.verifier((select count(*) from corrige) = 1,
    'le référent corrige la civilité, par la RLS existante');

  select public.verifier(
    (select f.civilite = 'Madame' and f.cree_le is not null and f.numero = 1202
       from public.fiche_candidat(:'sam'::uuid) f),
    'fiche_candidat rend la civilité, le numéro et la date d''inscription');
commit;

-- ---------------------------------------------------------------------------
\echo '— fiche_candidat garde ses droits : anon ne l''appelle pas'
-- ---------------------------------------------------------------------------
select public.verifier(
  not has_function_privilege('anon', 'public.fiche_candidat(uuid)', 'execute'),
  'anon n''exécute pas fiche_candidat');
select public.verifier(
  has_function_privilege('authenticated', 'public.fiche_candidat(uuid)', 'execute'),
  'authenticated exécute fiche_candidat');
