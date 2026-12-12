-- Tests de la migration 0138_cv_et_lettre_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * sans CV, le dossier ne part pas ; le CV joint, il part ;
--   * un nouveau dépôt remplace l'ancien et rend son chemin ; la base refuse
--     un chemin hors du dossier et une pièce inconnue ;
--   * le candidat ouvre sa pièce ; un autre candidat, non ; le pilote du
--     département, oui ; celui d'un autre département, non ;
--   * dossier envoyé : plus de dépôt ni de retrait ;
--   * la table est fermée au navigateur, et anon n'appelle rien.

\set ON_ERROR_STOP on
\o /dev/null

\set admin   'cccccccc-0138-0000-0000-00000000000a'
\set pilote  'cccccccc-0138-0000-0000-00000000000b'
\set landais 'cccccccc-0138-0000-0000-00000000000c'
\set cand    'cccccccc-0138-0000-0000-00000000000d'
\set autre   'cccccccc-0138-0000-0000-00000000000e'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',   'admin-0138@example.org',   '{"role":"referent"}'),
  (:'pilote',  'pilote-0138@example.org',  '{"role":"referent"}'),
  (:'landais', 'landais-0138@example.org', '{"role":"referent"}'),
  (:'cand',    'cand-0138@example.org',    '{"role":"referent"}'),
  (:'autre',   'autre-0138@example.org',   '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);
select public.accompagnants_inviter(:'admin', 'pilote-0138@example.org', 'P', 'P', 'pilote', '33', 'e-0138-1');
select public.accompagnants_inviter(:'admin', 'landais-0138@example.org', 'L', 'L', 'pilote', '40', 'e-0138-2');
select public.accompagnants_inviter(:'pilote', 'cand-0138@example.org', 'C', 'C', 'candidat', '33', 'e-0138-3');
select public.accompagnants_inviter(:'pilote', 'autre-0138@example.org', 'A', 'A', 'candidat', '33', 'e-0138-4');

\echo '— sans CV, le dossier ne part pas'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0138-0000-0000-00000000000d"}';
  select public.accompagnants_enregistrer_dossier('{rebondir}',
    '{"metier_rebondir":"Menuisier","lieu_residence":"Bordeaux","projet_resume":"Reprendre","attentes":"Un appui"}');
  select public.verifier(
    array['Joindre votre CV'] = public.accompagnants_signer_charte(),
    'il ne manque plus que le CV');
  do $$
  begin
    perform public.accompagnants_envoyer_dossier();
    raise exception 'ÉCHEC — un dossier sans CV est parti';
  exception when check_violation then null;
  end
  $$;
commit;

select set_config('test.acc', id::text, false) from accompagnants.accompagnement where candidat_id = :'cand';

\echo '— le candidat dépose, remplace, et la base garde le chemin dans le dossier'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0138-0000-0000-00000000000d"}';
  select public.verifier(
    public.accompagnants_mon_dossier_pour_depot() = current_setting('test.acc')::uuid,
    'le dossier où déposer est le sien');
  do $$
  begin
    perform public.accompagnants_deposer_piece('cv', 'CV', 'ailleurs/x.pdf', 'pdf', 100);
    raise exception 'ÉCHEC — un chemin hors du dossier est passé';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_deposer_piece('photo', 'X', current_setting('test.acc') || '/x.jpg', 'jpg', 100);
    raise exception 'ÉCHEC — une pièce inconnue est passée';
  exception when invalid_parameter_value then null;
  end
  $$;
  select public.verifier(
    (public.accompagnants_deposer_piece('cv', 'Mon CV', current_setting('test.acc') || '/a.pdf', 'pdf', 100)
      ->> 'ancien') is null,
    'premier CV : rien à remplacer');
  select public.verifier(
    (public.accompagnants_deposer_piece('cv', 'Mon CV 2', current_setting('test.acc') || '/b.pdf', 'pdf', 200)
      ->> 'ancien') = current_setting('test.acc') || '/a.pdf',
    'second CV : l''ancien chemin revient, pour le retirer du seau');
  select public.accompagnants_deposer_piece('lettre', 'Lettre', current_setting('test.acc') || '/c.pdf', 'pdf', 50);
  select public.verifier(
    jsonb_array_length(public.accompagnants_mon_dossier() -> 'pieces') = 2
      and cardinality(public.accompagnants_signer_charte()) = 0,
    'un CV et une lettre ; plus rien ne manque');
  select public.verifier(
    not (public.accompagnants_mon_dossier() -> 'pieces' -> 0 ? 'chemin'),
    'le chemin ne sort pas vers l''écran');
  select public.verifier(
    (select p.nom from public.accompagnants_piece_a_ouvrir(
       ((public.accompagnants_mon_dossier() -> 'pieces' -> 0 ->> 'id'))::uuid) p) = 'Mon CV 2',
    'le candidat ouvre son CV');
  do $$
  begin
    perform 1 from accompagnants.piece_jointe;
    raise exception 'ÉCHEC — la table est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

select set_config('test.piece', id::text, false) from accompagnants.piece_jointe
 where accompagnement_id = current_setting('test.acc')::uuid and genre = 'cv';
select set_config('test.lettre', id::text, false) from accompagnants.piece_jointe
 where accompagnement_id = current_setting('test.acc')::uuid and genre = 'lettre';

\echo '— le candidat retire sa lettre'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0138-0000-0000-00000000000d"}';
  select public.verifier(
    public.accompagnants_retirer_piece(current_setting('test.lettre')::uuid) = current_setting('test.acc') || '/c.pdf',
    'le retrait rend le chemin à vider');
  select public.accompagnants_envoyer_dossier();
  do $$
  begin
    perform public.accompagnants_deposer_piece('lettre', 'L', current_setting('test.acc') || '/d.pdf', 'pdf', 50);
    raise exception 'ÉCHEC — un dépôt dans un dossier envoyé est passé';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
commit;

\echo '— un autre candidat, le pilote, le pilote d un autre département'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0138-0000-0000-00000000000e"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_piece_a_ouvrir(current_setting('test.piece')::uuid)),
    'un autre candidat n''ouvre pas le CV');
  do $$
  begin
    perform public.accompagnants_retirer_piece(current_setting('test.piece')::uuid);
    raise exception 'ÉCHEC — un autre candidat a retiré le CV';
  exception when no_data_found then null;
  end
  $$;
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0138-0000-0000-00000000000b"}';
  select public.verifier(
    exists (select 1 from public.accompagnants_piece_a_ouvrir(current_setting('test.piece')::uuid)),
    'le pilote de Gironde ouvre le CV');
  select public.verifier(
    jsonb_array_length(public.accompagnants_dossier_du_candidat(current_setting('test.acc')::uuid) -> 'pieces') = 1,
    'il voit la pièce dans le dossier');
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0138-0000-0000-00000000000c"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_piece_a_ouvrir(current_setting('test.piece')::uuid)),
    'le pilote des Landes n''ouvre pas le CV');
commit;

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_piece_a_ouvrir(current_setting('test.piece')::uuid);
    raise exception 'ÉCHEC — anon a ouvert une pièce';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\o
\echo '0138 : tout est passé'
