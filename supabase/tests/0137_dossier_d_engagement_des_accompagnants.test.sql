-- Tests de la migration 0137_dossier_d_engagement_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * le candidat ouvre son dossier, l'enregistre, signe la charte, l'envoie
--     seulement complet, et ne le modifie plus une fois envoyé ;
--   * qui n'est pas candidat n'a pas de dossier ; un autre candidat ne lit
--     pas celui d'un autre ;
--   * le pilote de son département le lit, le renvoie (motif obligatoire) ou
--     le valide ; le pilote d'un autre département, non ;
--   * les tables sont fermées au navigateur, et anon n'appelle rien.

\set ON_ERROR_STOP on
\o /dev/null

\set admin   'cccccccc-0137-0000-0000-00000000000a'
\set pilote  'cccccccc-0137-0000-0000-00000000000b'
\set landais 'cccccccc-0137-0000-0000-00000000000c'
\set cand    'cccccccc-0137-0000-0000-00000000000d'
\set autre   'cccccccc-0137-0000-0000-00000000000e'
\set coach   'cccccccc-0137-0000-0000-00000000000f'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',   'admin-0137@example.org',   '{"role":"referent"}'),
  (:'pilote',  'pilote-0137@example.org',  '{"role":"referent"}'),
  (:'landais', 'landais-0137@example.org', '{"role":"referent"}'),
  (:'cand',    'cand-0137@example.org',    '{"role":"referent"}'),
  (:'autre',   'autre-0137@example.org',   '{"role":"referent"}'),
  (:'coach',   'coach-0137@example.org',   '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);
select public.accompagnants_inviter(:'admin', 'pilote-0137@example.org', 'P', 'P', 'pilote', '33', 'e-0137-1');
select public.accompagnants_inviter(:'admin', 'landais-0137@example.org', 'L', 'L', 'pilote', '40', 'e-0137-2');
select public.accompagnants_inviter(:'pilote', 'cand-0137@example.org', 'Cé', 'Candidat', 'candidat', '33', 'e-0137-3');
select public.accompagnants_inviter(:'pilote', 'autre-0137@example.org', 'A', 'A', 'candidat', '33', 'e-0137-4');
select public.accompagnants_inviter(:'pilote', 'coach-0137@example.org', 'Co', 'Co', 'coach', '33', 'e-0137-5');

\echo '— le candidat ouvre son dossier'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0137-0000-0000-00000000000d"}';
  select public.verifier(
    (public.accompagnants_mon_dossier() ->> 'etat') = 'dossier'
      and (public.accompagnants_mon_dossier() ->> 'departement') = '33',
    'un dossier en cours, en Gironde');
  select public.verifier(
    (public.accompagnants_mon_dossier() -> 'charte' ->> 'numero') = '1',
    'la charte version 1 l''accompagne');
  do $$
  begin
    perform public.accompagnants_envoyer_dossier();
    raise exception 'ÉCHEC — un dossier vide est parti';
  exception when check_violation then null;
  end
  $$;
  do $$
  begin
    perform 1 from accompagnants.accompagnement;
    raise exception 'ÉCHEC — la table est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

-- Le CV, exigé à l'envoi depuis 0138 : posé ici directement, le dépôt a ses
-- propres tests (0138).
insert into accompagnants.piece_jointe (accompagnement_id, genre, nom, chemin, format, taille)
select a.id, 'cv', 'CV', a.id::text || '/cv-0137.pdf', 'pdf', 100
  from accompagnants.accompagnement a where a.candidat_id = :'cand'
on conflict do nothing;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0137-0000-0000-00000000000f"}';
  select public.verifier(public.accompagnants_mon_dossier() is null, 'un coach n''a pas de dossier');
  do $$
  begin
    perform public.accompagnants_enregistrer_dossier('{rebondir}', '{}');
    raise exception 'ÉCHEC — un coach a rempli un dossier';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— il remplit, signe, envoie'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0137-0000-0000-00000000000d"}';
  do $$
  begin
    perform public.accompagnants_enregistrer_dossier('{voler}', '{}');
    raise exception 'ÉCHEC — un parcours inconnu est passé';
  exception when invalid_parameter_value then null;
  end
  $$;
  select public.verifier(
    'Rebondir : le métier concerné' = any(public.accompagnants_enregistrer_dossier('{rebondir,creer}',
       '{"lieu_residence":"Bordeaux","activite_a_creer":"Un atelier","projet_resume":"Reprendre","attentes":"Un appui"}')),
    'il manque la question du parcours Rebondir');
  select public.verifier(
    array['Signer la charte'] = public.accompagnants_enregistrer_dossier('{rebondir,creer}',
       '{"metier_rebondir":"Menuisier","date_naissance":"1970-05-04"}'),
    'il ne manque plus que la charte ; les autres champs sont gardés');
  select public.verifier(cardinality(public.accompagnants_signer_charte()) = 0, 'charte signée, rien ne manque');
  select public.accompagnants_envoyer_dossier();
  select public.verifier((public.accompagnants_mon_dossier() ->> 'etat') = 'a_valider', 'envoyé au pilote');
  do $$
  begin
    perform public.accompagnants_enregistrer_dossier('{rebondir}', '{}');
    raise exception 'ÉCHEC — un dossier envoyé a été modifié';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
commit;

select set_config('test.acc', id::text, false) from accompagnants.accompagnement where candidat_id = :'cand';

\echo '— un autre candidat ne lit pas ce dossier'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0137-0000-0000-00000000000e"}';
  select public.verifier(
    (public.accompagnants_mon_dossier() -> 'candidat' ->> 'email') = 'autre-0137@example.org',
    'chacun ne voit que le sien');
  select public.verifier(
    public.accompagnants_dossier_du_candidat(current_setting('test.acc')::uuid) is null,
    'le dossier d''un autre lui reste fermé');
commit;

\echo '— le pilote de l autre département ne voit rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0137-0000-0000-00000000000c"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_dossiers_des_candidats() where email like '%-0137@%'),
    'le pilote des Landes ne voit pas les dossiers de Gironde');
  do $$
  begin
    perform public.accompagnants_valider_dossier(current_setting('test.acc')::uuid);
    raise exception 'ÉCHEC — le pilote des Landes a validé un dossier de Gironde';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— le pilote renvoie, puis valide'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0137-0000-0000-00000000000b"}';
  select public.verifier(
    (select count(*) from public.accompagnants_dossiers_des_candidats() where email like '%-0137@%') = 2,
    'le pilote voit ses deux candidats');
  select public.verifier(
    (public.accompagnants_dossier_du_candidat(current_setting('test.acc')::uuid) -> 'champs' ->> 'metier_rebondir') = 'Menuisier',
    'il lit le dossier');
  do $$
  begin
    perform public.accompagnants_renvoyer_dossier(current_setting('test.acc')::uuid, '  ');
    raise exception 'ÉCHEC — un renvoi sans motif est passé';
  exception when invalid_parameter_value then null;
  end
  $$;
  select public.accompagnants_renvoyer_dossier(current_setting('test.acc')::uuid, 'Précisez le projet');
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0137-0000-0000-00000000000d"}';
  select public.verifier(
    (public.accompagnants_mon_dossier() ->> 'motif_renvoi') = 'Précisez le projet'
      and (public.accompagnants_mon_dossier() ->> 'etat') = 'dossier',
    'le candidat lit le motif et peut corriger');
  select public.accompagnants_enregistrer_dossier('{rebondir,creer}', '{"projet_resume":"Reprendre un atelier"}');
  select public.accompagnants_envoyer_dossier();
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0137-0000-0000-00000000000b"}';
  select public.accompagnants_valider_dossier(current_setting('test.acc')::uuid);
commit;
select public.verifier(
  (select etat = 'team' and valide_par = :'pilote'::uuid and motif_renvoi is null
     from accompagnants.accompagnement where candidat_id = :'cand'),
  'validé par le pilote, motif effacé');

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_mon_dossier();
    raise exception 'ÉCHEC — anon a ouvert un dossier';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\o
\echo '0137 : tout est passé'
