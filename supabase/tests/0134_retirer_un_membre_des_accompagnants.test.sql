-- Tests de la migration 0134_retirer_un_membre_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * qui dirige retire ; un pilote, dans son département et pas un pilote ;
--     personne ne se retire soi-même ;
--   * retirer le dernier rôle retire la seule case ACCOMPAGNANTS : le compte
--     et EMPLOI restent ;
--   * un frère qui garde un autre rôle garde la commission ;
--   * annuler une invitation en attente ;
--   * la liste de l'écran dit ce qui est retirable.

\set ON_ERROR_STOP on
\o /dev/null

\set admin   'cccccccc-0134-0000-0000-00000000000a'
\set pilote  'cccccccc-0134-0000-0000-00000000000b'
\set frere   'cccccccc-0134-0000-0000-00000000000c'
\set landais 'cccccccc-0134-0000-0000-00000000000d'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',   'admin-0134@example.org',   '{"role":"referent"}'),
  (:'pilote',  'pilote-0134@example.org',  '{"role":"referent"}'),
  (:'frere',   'frere-0134@example.org',   '{"role":"referent"}'),
  (:'landais', 'landais-0134@example.org', '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

-- Comptes existants : ils entrent tout de suite, et gardent EMPLOI.
select public.accompagnants_inviter(:'admin', 'pilote-0134@example.org', 'P', 'P', 'pilote', '33', 'e-0134-1');
select public.accompagnants_inviter(:'admin', 'frere-0134@example.org', 'F', 'F', 'parrain', '33', 'e-0134-2');
select public.accompagnants_inviter(:'admin', 'frere-0134@example.org', 'F', 'F', 'coach', '33', 'e-0134-3');
select public.accompagnants_inviter(:'admin', 'landais-0134@example.org', 'L', 'L', 'candidat', '40', 'e-0134-4');
-- Une invitation en attente, en Gironde.
select public.accompagnants_inviter(:'pilote', 'attente-0134@example.org', 'A', 'A', 'expert', '33', 'e-0134-5');

\echo '— la liste dit ce qui est retirable'
-- La base est commune aux fichiers de test : on ne compte que les lignes de celui-ci.
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0134-0000-0000-00000000000b"}';
  select public.verifier(
    (select count(*) from public.accompagnants_membres_et_invitations() where email like '%-0134@%') = 4,
    'le pilote voit sa Gironde : lui, le parrain, le coach, l''invitation en attente');
  select public.verifier(
    (select bool_and(not retirable) from public.accompagnants_membres_et_invitations() where c_est_moi),
    'sa propre ligne n''est pas retirable');
  select public.verifier(
    (select bool_and(retirable) from public.accompagnants_membres_et_invitations() where not c_est_moi and email like '%-0134@%'),
    'le reste l''est');
commit;

\echo '— les refus'
do $$
begin
  perform public.accompagnants_retirer('cccccccc-0134-0000-0000-00000000000b',
    (select id from accompagnants.membre where profil_id = 'cccccccc-0134-0000-0000-00000000000b'));
  raise exception 'ÉCHEC — le pilote s''est retiré lui-même';
exception when check_violation then null;
end
$$;
do $$
begin
  perform public.accompagnants_retirer('cccccccc-0134-0000-0000-00000000000b',
    (select id from accompagnants.membre where profil_id = 'cccccccc-0134-0000-0000-00000000000d'));
  raise exception 'ÉCHEC — le pilote de Gironde a retiré un candidat des Landes';
exception when insufficient_privilege then null;
end
$$;
do $$
begin
  perform public.accompagnants_retirer('cccccccc-0134-0000-0000-00000000000c',
    (select id from accompagnants.membre where profil_id = 'cccccccc-0134-0000-0000-00000000000b'));
  raise exception 'ÉCHEC — un parrain a retiré son pilote';
exception when insufficient_privilege then null;
end
$$;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0134-0000-0000-00000000000a"}';
  do $$
  begin
    perform public.accompagnants_retirer('cccccccc-0134-0000-0000-00000000000a', gen_random_uuid());
    raise exception 'ÉCHEC — retirer est appelable depuis le navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— un rôle de moins : la commission reste tant qu il en garde un'
select public.verifier(
  public.accompagnants_retirer(:'pilote',
    (select id from accompagnants.membre where profil_id = :'frere' and role = 'coach')) = 'membre',
  'le pilote retire le coach');
select public.verifier(
  exists (select 1 from public.profil_commission where profil_id = :'frere' and commission = 'accompagnants'),
  'parrain encore : il garde la commission');

\echo '— le dernier rôle : la case ACCOMPAGNANTS part, et elle seule'
select public.accompagnants_retirer(:'pilote',
  (select id from accompagnants.membre where profil_id = :'frere' and role = 'parrain'));
select public.verifier(
  (select array_agg(commission::text) from public.profil_commission where profil_id = :'frere') = array['emploi'],
  'il garde EMPLOI, perd ACCOMPAGNANTS');
select public.verifier(
  exists (select 1 from public.profil where id = :'frere'),
  'son compte reste');

\echo '— annuler une invitation en attente'
select public.verifier(
  public.accompagnants_retirer(:'pilote',
    (select id from accompagnants.invitation where email = 'attente-0134@example.org' and etat = 'envoyee')) = 'invitation',
  'le pilote annule l''invitation');
select public.verifier(
  (select motif from public.accompagnants_invitation_par_empreinte('e-0134-5')) = 'revoquee',
  'son lien ne vaut plus');

\echo '— qui dirige retire hors de tout département'
select public.accompagnants_retirer(:'admin', (select id from accompagnants.membre where profil_id = :'landais'));
select public.verifier(
  not exists (select 1 from accompagnants.membre where profil_id = :'landais'),
  'l''administrateur qui a la commission retire le candidat des Landes');
