-- Tests de la migration 0135_freres_retires_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * retirer garde la trace du rôle, qui apparaît dans la liste des retirés ;
--   * réactiver rend le rôle, la case ACCOMPAGNANTS et la date d'entrée ;
--   * effacer supprime la trace, et dit si le compte n'a plus rien nulle part ;
--   * un compte qui a EMPLOI n'est jamais « seul » ;
--   * les mêmes droits que pour retirer ; rien n'est appelable du navigateur.

\set ON_ERROR_STOP on
\o /dev/null

\set admin   'cccccccc-0135-0000-0000-00000000000a'
\set pilote  'cccccccc-0135-0000-0000-00000000000b'
\set frere   'cccccccc-0135-0000-0000-00000000000c'
\set landais 'cccccccc-0135-0000-0000-00000000000d'
\set seul    'cccccccc-0135-0000-0000-00000000000e'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',   'admin-0135@example.org',   '{"role":"referent"}'),
  (:'pilote',  'pilote-0135@example.org',  '{"role":"referent"}'),
  (:'frere',   'frere-0135@example.org',   '{"role":"referent"}'),
  (:'landais', 'landais-0135@example.org', '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

select public.accompagnants_inviter(:'admin', 'pilote-0135@example.org', 'P', 'P', 'pilote', '33', 'e-0135-1');
select public.accompagnants_inviter(:'admin', 'frere-0135@example.org', 'F', 'F', 'parrain', '33', 'e-0135-2');
select public.accompagnants_inviter(:'admin', 'landais-0135@example.org', 'L', 'L', 'candidat', '40', 'e-0135-3');
-- Un frère sans compte : il n'aura que les Accompagnants.
select public.accompagnants_inviter(:'pilote', 'seul-0135@example.org', 'S', 'S', 'candidat', '33', 'e-0135-4');
insert into auth.users (id, email, raw_user_meta_data) values (:'seul', 'seul-0135@example.org', '{}')
on conflict do nothing;
select public.accompagnants_accepter_invitation('e-0135-4', :'seul', 'Sam', 'Seul');

-- Une date d'entrée ancienne, pour vérifier qu'elle revient à la réactivation.
update accompagnants.membre set cree_le = '2026-01-15' where profil_id = :'frere';

\echo '— retirer garde la trace'
select public.accompagnants_retirer(:'pilote', (select id from accompagnants.membre where profil_id = :'frere'));
select public.accompagnants_retirer(:'pilote', (select id from accompagnants.membre where profil_id = :'seul'));
select public.accompagnants_retirer(:'admin', (select id from accompagnants.membre where profil_id = :'landais'));
select public.verifier(
  (select count(*) from accompagnants.membre_retire where profil_id in (:'frere', :'seul', :'landais')) = 3,
  'trois rôles retirés, trois traces');

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0135-0000-0000-00000000000b"}';
  select public.verifier(
    (select count(*) from public.accompagnants_retires() where email like '%-0135@%') = 2,
    'le pilote de Gironde voit ses deux retirés, pas le candidat des Landes');
  select public.verifier(
    (select bool_and(gerable) from public.accompagnants_retires() where email like '%-0135@%'),
    'et peut les gérer');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0135-0000-0000-00000000000c"}';
  select public.verifier(
    (select count(*) from public.accompagnants_retires()) = 0,
    'un frère retiré ne voit rien');
  do $$
  begin
    perform 1 from accompagnants.membre_retire;
    raise exception 'ÉCHEC — la table des retirés est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— les refus'
do $$
begin
  perform public.accompagnants_reactiver('cccccccc-0135-0000-0000-00000000000b',
    (select id from accompagnants.membre_retire where profil_id = 'cccccccc-0135-0000-0000-00000000000d'));
  raise exception 'ÉCHEC — le pilote de Gironde a réactivé un candidat des Landes';
exception when insufficient_privilege then null;
end
$$;
do $$
begin
  perform public.accompagnants_effacer('cccccccc-0135-0000-0000-00000000000b',
    (select id from accompagnants.membre_retire where profil_id = 'cccccccc-0135-0000-0000-00000000000d'));
  raise exception 'ÉCHEC — le pilote de Gironde a effacé un candidat des Landes';
exception when insufficient_privilege then null;
end
$$;
do $$
begin
  perform public.accompagnants_reactiver('cccccccc-0135-0000-0000-00000000000b', gen_random_uuid());
  raise exception 'ÉCHEC — réactiver une ligne inconnue';
exception when no_data_found then null;
end
$$;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0135-0000-0000-00000000000a"}';
  do $$
  begin
    perform public.accompagnants_reactiver('cccccccc-0135-0000-0000-00000000000a', gen_random_uuid());
    raise exception 'ÉCHEC — réactiver est appelable depuis le navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_effacer('cccccccc-0135-0000-0000-00000000000a', gen_random_uuid());
    raise exception 'ÉCHEC — effacer est appelable depuis le navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— réactiver'
select public.verifier(
  public.accompagnants_reactiver(:'pilote', (select id from accompagnants.membre_retire where profil_id = :'frere'))
    = :'frere'::uuid,
  'le pilote réactive le parrain');
select public.verifier(
  (select role = 'parrain' and departement = '33' and cree_le::date = '2026-01-15'
     from accompagnants.membre where profil_id = :'frere'),
  'il retrouve son rôle, son département et sa date d''entrée');
select public.verifier(
  exists (select 1 from public.profil_commission where profil_id = :'frere' and commission = 'accompagnants'),
  'et la case ACCOMPAGNANTS');
select public.verifier(
  not exists (select 1 from accompagnants.membre_retire where profil_id = :'frere'),
  'il quitte la liste des retirés');

\echo '— effacer'
select public.verifier(
  (select compte_seul from public.accompagnants_effacer(:'admin',
     (select id from accompagnants.membre_retire where profil_id = :'landais'))) = false,
  'un compte qui a EMPLOI n''est jamais seul');
select public.verifier(
  exists (select 1 from public.profil_commission where profil_id = :'landais' and commission = 'emploi'),
  'il garde EMPLOI');
select public.verifier(
  (select compte = :'seul'::uuid and compte_seul from public.accompagnants_effacer(:'pilote',
     (select id from accompagnants.membre_retire where profil_id = :'seul'))),
  'un compte qui n''avait que les Accompagnants est seul');
select public.verifier(
  not exists (select 1 from accompagnants.membre_retire where profil_id in (:'seul', :'landais')),
  'les traces sont effacées');

\echo '— retirer deux fois le même rôle ne double pas la trace'
select public.accompagnants_retirer(:'pilote', (select id from accompagnants.membre where profil_id = :'frere'));
select public.accompagnants_inviter(:'pilote', 'frere-0135@example.org', 'F', 'F', 'parrain', '33', 'e-0135-5');
select public.accompagnants_retirer(:'pilote', (select id from accompagnants.membre where profil_id = :'frere'));
select public.verifier(
  (select count(*) from accompagnants.membre_retire where profil_id = :'frere') = 1,
  'une seule trace');

\o
\echo '0135 : tout est passé'
