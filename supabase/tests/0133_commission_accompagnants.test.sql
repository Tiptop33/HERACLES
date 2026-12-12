-- Tests de la migration 0133_commission_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * qui peut inviter qui : l'administrateur qui a ACCOMPAGNANTS, le
--     responsable, le pilote dans son seul département, et les refus ;
--   * un frère sans compte : invitation en attente, puis acceptation ; son
--     compte n'a PAS EMPLOI ;
--   * un frère qui a déjà un compte : il entre tout de suite, garde EMPLOI ;
--   * le schéma `accompagnants` est fermé au navigateur ;
--   * ce que lit l'écran : ses rôles, et les membres qu'on a le droit de voir.

\set ON_ERROR_STOP on
\o /dev/null

\set admin    'cccccccc-0133-0000-0000-00000000000a'
\set ref      'cccccccc-0133-0000-0000-00000000000b'
\set pilote   'cccccccc-0133-0000-0000-00000000000c'
\set nouveau  'cccccccc-0133-0000-0000-00000000000d'
\set adminemp 'cccccccc-0133-0000-0000-00000000000e'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',    'admin-0133@example.org',    '{"role":"referent"}'),
  (:'ref',      'ref-0133@example.org',      '{"role":"referent"}'),
  (:'pilote',   'pilote-0133@example.org',   '{"role":"referent"}'),
  (:'adminemp', 'adminemp-0133@example.org', '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id in (:'admin', :'adminemp');
update public.profil set prenom = 'Paul', nom = 'Pilote' where id = :'pilote';
-- L'administrateur ouvre ACCOMPAGNANTS ; l'autre administrateur reste en EMPLOI seul.
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

\echo '— un administrateur sans ACCOMPAGNANTS n invite personne'
do $$
begin
  perform public.accompagnants_inviter('cccccccc-0133-0000-0000-00000000000e', 'x-0133@example.org', 'X', 'Y',
                                       'responsable', null, 'empreinte-0133-0');
  raise exception 'ÉCHEC — un administrateur d''EMPLOI seul a invité dans ACCOMPAGNANTS';
exception when insufficient_privilege then null;
end
$$;

\echo '— l administrateur nomme un pilote de Gironde qui a déjà un compte'
select public.verifier(
  (select compte from public.accompagnants_inviter(:'admin', ' Pilote-0133@Example.org ', 'Paul', 'Pilote',
                                                   'pilote', '33', 'empreinte-0133-1')) = :'pilote',
  'le compte existant est reconnu, sans tenir compte de la casse');
select public.verifier(
  exists (select 1 from accompagnants.membre where profil_id = :'pilote' and role = 'pilote' and departement = '33'),
  'il est pilote de Gironde tout de suite');
select public.verifier(
  (select array_agg(commission::text order by commission) from public.profil_commission where profil_id = :'pilote')
    = array['emploi', 'accompagnants'],
  'il garde EMPLOI et reçoit ACCOMPAGNANTS');

\echo '— le pilote invite un candidat en Gironde, pas dans les Landes, pas un pilote'
select public.verifier(
  (select compte from public.accompagnants_inviter(:'pilote', 'nouveau-0133@example.org', 'Noé', 'Neuf',
                                                   'candidat', '33', 'empreinte-0133-2')) is null,
  'un frère sans compte : une invitation en attente');
do $$
begin
  perform public.accompagnants_inviter('cccccccc-0133-0000-0000-00000000000c', 'y-0133@example.org', null, null,
                                       'candidat', '40', 'empreinte-0133-3');
  raise exception 'ÉCHEC — un pilote a invité hors de son département';
exception when insufficient_privilege then null;
end
$$;
do $$
begin
  perform public.accompagnants_inviter('cccccccc-0133-0000-0000-00000000000c', 'y-0133@example.org', null, null,
                                       'pilote', '33', 'empreinte-0133-4');
  raise exception 'ÉCHEC — un pilote a nommé un pilote';
exception when insufficient_privilege then null;
end
$$;
do $$
begin
  perform public.accompagnants_inviter('cccccccc-0133-0000-0000-00000000000b', 'y-0133@example.org', null, null,
                                       'candidat', '33', 'empreinte-0133-5');
  raise exception 'ÉCHEC — un référent d''EMPLOI a invité dans ACCOMPAGNANTS';
exception when insufficient_privilege then null;
end
$$;
do $$
begin
  perform public.accompagnants_inviter('cccccccc-0133-0000-0000-00000000000a', 'pas une adresse', null, null,
                                       'candidat', '33', 'empreinte-0133-6');
  raise exception 'ÉCHEC — une adresse invalide est passée';
exception when invalid_parameter_value then null;
end
$$;

\echo '— parrain et coach sont deux rôles, que le pilote donne dans son département'
select public.verifier(
  (select compte from public.accompagnants_inviter(:'pilote', 'coach-0133@example.org', 'Céline', 'Coach',
                                                   'coach', '33', 'empreinte-0133-8')) is null
  and (select compte from public.accompagnants_inviter(:'pilote', 'parrain-0133@example.org', 'Pierre', 'Parrain',
                                                   'parrain', '33', 'empreinte-0133-9')) is null,
  'le pilote invite un coach et un parrain');

\echo '— le lien : lu, puis accepté ; le compte n a pas EMPLOI'
select public.verifier(
  (select valable and role = 'candidat' and departement = '33' and invite_par_nom = 'Paul Pilote'
     from public.accompagnants_invitation_par_empreinte('empreinte-0133-2')),
  'l''invitation se lit par son empreinte');
-- Supabase crée le compte en envoyant le lien.
insert into auth.users (id, email, raw_user_meta_data) values (:'nouveau', 'nouveau-0133@example.org', '{}');
select public.verifier(
  not exists (select 1 from public.profil_commission where profil_id = :'nouveau' and commission = 'emploi'),
  'un compte né d''une invitation ACCOMPAGNANTS ne reçoit pas EMPLOI');
do $$
begin
  perform public.accompagnants_accepter_invitation('empreinte-0133-2', 'cccccccc-0133-0000-0000-00000000000b', 'A', 'B');
  raise exception 'ÉCHEC — l''invitation a servi à un autre compte';
exception when insufficient_privilege then null;
end
$$;
select public.accompagnants_accepter_invitation('empreinte-0133-2', :'nouveau', 'Noé', 'Neuf');
select public.verifier(
  (select array_agg(commission::text) from public.profil_commission where profil_id = :'nouveau') = array['accompagnants'],
  'le candidat n''ouvre que ACCOMPAGNANTS');
select public.verifier(
  (select motif from public.accompagnants_invitation_par_empreinte('empreinte-0133-2')) = 'deja_acceptee',
  'le lien ne sert qu''une fois');
do $$
begin
  perform public.accompagnants_accepter_invitation('empreinte-0133-2', 'cccccccc-0133-0000-0000-00000000000d', 'A', 'B');
  raise exception 'ÉCHEC — une invitation a été acceptée deux fois';
exception when invalid_parameter_value then null;
end
$$;

\echo '— le navigateur n entre pas dans le schéma'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0133-0000-0000-00000000000a"}';
  do $$
  begin
    perform 1 from accompagnants.membre;
    raise exception 'ÉCHEC — la table des membres se lit depuis le navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_inviter('cccccccc-0133-0000-0000-00000000000a', 'z-0133@example.org', null, null,
                                         'candidat', '33', 'empreinte-0133-7');
    raise exception 'ÉCHEC — inviter est appelable depuis le navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— ce que lit l écran'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0133-0000-0000-00000000000c"}';
  select public.verifier(
    (select count(*) from public.accompagnants_mes_roles() where role = 'pilote' and departement = '33' and not dirige) = 1,
    'le pilote lit son rôle');
  select public.verifier(
    (select count(*) from public.accompagnants_membres()) = 4,
    'le pilote voit son département : lui-même, le candidat, et les invitations du coach et du parrain');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0133-0000-0000-00000000000a"}';
  select public.verifier(
    (select bool_and(dirige) from public.accompagnants_mes_roles()),
    'l''administrateur qui a ACCOMPAGNANTS dirige');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0133-0000-0000-00000000000b"}';
  select public.verifier(
    (select count(*) from public.accompagnants_membres()) = 0 and (select count(*) from public.accompagnants_mes_roles()) = 0,
    'un référent d''EMPLOI ne voit rien de la commission');
commit;
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_membres();
    raise exception 'ÉCHEC — anon lit les membres';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— un compte EMPLOI ordinaire reçoit toujours EMPLOI'
insert into auth.users (id, email, raw_user_meta_data) values ('cccccccc-0133-0000-0000-0000000000ff', 'emploi-0133@example.org', '{}');
select public.verifier(
  exists (select 1 from public.profil_commission where profil_id = 'cccccccc-0133-0000-0000-0000000000ff' and commission = 'emploi'),
  'rien ne change pour EMPLOI');
