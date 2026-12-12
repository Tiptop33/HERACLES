-- Tests de la migration 0132_commissions.sql.
--
-- Ce qu'on éprouve :
--   * tout compte naît avec EMPLOI ;
--   * `mes_commissions` ne rend que les siennes, même à un administrateur ;
--   * la table : chacun lit ses lignes, l'administrateur celles de tous,
--     personne n'écrit depuis l'application ;
--   * `definir_commission` : cocher, décocher, et ses refus ;
--   * sans EMPLOI, `est_admin` et `est_referent_ou_admin` sont faux : un
--     compte ouvert pour SANTÉ seulement ne lit aucune donnée d'EMPLOI ;
--   * rejouer la migration ne rend pas EMPLOI à qui on l'a retirée.

\set ON_ERROR_STOP on
\o /dev/null

\set chef   'cccccccc-0132-0000-0000-00000000000a'
\set ref    'cccccccc-0132-0000-0000-00000000000b'
\set base   'cccccccc-0132-0000-0000-00000000000c'
\set autre  'cccccccc-0132-0000-0000-00000000000d'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'chef',  'chef-0132@example.org',  '{"role":"referent"}'),
  (:'ref',   'ref-0132@example.org',   '{"role":"referent"}'),
  (:'base',  'base-0132@example.org',  '{}'),
  (:'autre', 'autre-0132@example.org', '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'chef';

\echo '— tout compte naît avec EMPLOI'
select public.verifier(
  (select count(*) from public.profil_commission
    where profil_id in (:'chef', :'ref', :'base', :'autre') and commission = 'emploi') = 4,
  'les quatre comptes ont EMPLOI dès leur création');

\echo '— cocher une commission'
select public.definir_commission(:'chef', :'ref', 'sante', true);
select public.definir_commission(:'chef', :'ref', 'sante', true);
select public.verifier(
  (select count(*) from public.profil_commission where profil_id = :'ref') = 2,
  'le référent a EMPLOI et SANTÉ, et cocher deux fois ne double rien');

\echo '— mes_commissions : les siennes, dans l ordre'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0132-0000-0000-00000000000b"}';
  select public.verifier(
    (select array_agg(c::text) from public.mes_commissions() c) = array['emploi', 'sante'],
    'le référent lit EMPLOI puis SANTÉ');
  select public.verifier(
    (select count(*) from public.profil_commission) = 2,
    'par la table, il ne voit que ses deux lignes');
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0132-0000-0000-00000000000a"}';
  select public.verifier(
    (select array_agg(c::text) from public.mes_commissions() c) = array['emploi'],
    'l''administrateur ne lit que les siennes par mes_commissions');
  select public.verifier(
    exists (select 1 from public.profil_commission
             where profil_id = 'cccccccc-0132-0000-0000-00000000000b' and commission = 'sante'),
    'mais par la table, il voit celles des autres comptes');
commit;

\echo '— personne n écrit dans la table depuis l application'
do $$
begin
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0132-0000-0000-00000000000b"}';
  begin
    insert into public.profil_commission (profil_id, commission)
    values ('cccccccc-0132-0000-0000-00000000000b', 'logement');
    raise exception 'ÉCHEC — un référent s''est ouvert une commission';
  exception when insufficient_privilege then
    raise notice '  ok — un référent ne s''ouvre pas une commission';
  end;
  begin
    perform public.definir_commission('cccccccc-0132-0000-0000-00000000000b'::uuid,
      'cccccccc-0132-0000-0000-00000000000b'::uuid, 'logement', true);
    raise exception 'ÉCHEC — definir_commission est appelable depuis le navigateur';
  exception when insufficient_privilege then
    raise notice '  ok — definir_commission n''est pas appelable depuis le navigateur';
  end;
  reset role;
end
$$;

\echo '— sans EMPLOI, plus aucun droit sur les données d EMPLOI'
select public.definir_commission(:'chef', :'ref', 'emploi', false);
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0132-0000-0000-00000000000b"}';
  select public.verifier(not public.est_referent_ou_admin(),
    'un référent ouvert pour SANTÉ seulement n''est plus référent d''EMPLOI');
  select public.verifier(
    (select array_agg(c::text) from public.mes_commissions() c) = array['sante'],
    'il ne lui reste que SANTÉ');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0132-0000-0000-00000000000d"}';
  select public.verifier(public.est_referent_ou_admin(),
    'un référent qui a EMPLOI le reste');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0132-0000-0000-00000000000a"}';
  select public.verifier(public.est_admin(), 'l''administrateur qui a EMPLOI le reste');
commit;

\echo '— les refus'
do $$
begin
  begin
    perform public.definir_commission('cccccccc-0132-0000-0000-00000000000b'::uuid,
      'cccccccc-0132-0000-0000-00000000000d'::uuid, 'sante', true);
    raise exception 'ÉCHEC — un référent a réglé les commissions d''un compte';
  exception when insufficient_privilege then
    raise notice '  ok — réservé aux administrateurs';
  end;

  begin
    perform public.definir_commission('cccccccc-0132-0000-0000-00000000000a'::uuid,
      'cccccccc-0132-0000-0000-00000000000a'::uuid, 'emploi', false);
    raise exception 'ÉCHEC — un administrateur s''est retiré EMPLOI';
  exception when check_violation then
    raise notice '  ok — on ne se retire pas EMPLOI';
  end;

  begin
    perform public.definir_commission('cccccccc-0132-0000-0000-00000000000a'::uuid,
      'cccccccc-0132-0000-0000-00000000000b'::uuid, 'sante', false);
    raise exception 'ÉCHEC — un compte a perdu sa dernière commission';
  exception when restrict_violation then
    raise notice '  ok — un compte garde au moins une commission';
  end;

  begin
    perform public.definir_commission('cccccccc-0132-0000-0000-00000000000a'::uuid,
      'cccccccc-0132-0000-0000-00000000000c'::uuid, 'sante', true);
    raise exception 'ÉCHEC — un compte de base a reçu une commission';
  exception when invalid_parameter_value then
    raise notice '  ok — pas pour un compte de base ni un candidat';
  end;

  begin
    perform public.definir_commission('cccccccc-0132-0000-0000-00000000000a'::uuid,
      'cccccccc-0132-0000-0000-0000000000ff'::uuid, 'sante', true);
    raise exception 'ÉCHEC — un compte inconnu a reçu une commission';
  exception when no_data_found then
    raise notice '  ok — compte inconnu';
  end;
end
$$;

\echo '— rejouer la migration ne rend pas EMPLOI'
\ir ../migrations/0132_commissions.sql
select public.verifier(
  not exists (select 1 from public.profil_commission
               where profil_id = :'ref' and commission = 'emploi'),
  'le référent à qui EMPLOI a été retirée ne la retrouve pas au déploiement suivant');

-- On laisse la base comme on l'a trouvée pour les tests suivants.
select public.definir_commission(:'chef', :'ref', 'emploi', true);
