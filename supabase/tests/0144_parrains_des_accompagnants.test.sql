-- Tests de la migration 0144_parrains_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * l'invitation garde le téléphone ; il passe sur la fiche à l'acceptation,
--     ou tout de suite pour un compte déjà ouvert, sans écraser un numéro
--     déjà donné ; l'ancienne signature, sans téléphone, invite toujours ;
--   * réinviter rend le téléphone, aux seuls ayants droit ;
--   * l'onglet « Parrains » : qui dirige voit tous les parrains ; un pilote,
--     ceux de son département ; un parrain, un coach, rien ; anon n'appelle rien ;
--   * chaque parrain porte ses candidats en suivi de ce département, le
--     dernier échange et l'alerte « pas d'échange depuis un mois » ; le
--     candidat exclu n'y est plus ;
--   * les invitations de parrain en attente y figurent ; celles d'un autre
--     rôle, non.

\set ON_ERROR_STOP on
\o /dev/null

\set admin    'cccccccc-0144-0000-0000-00000000000a'
\set pilote   'cccccccc-0144-0000-0000-00000000000b'
\set landais  'cccccccc-0144-0000-0000-00000000000c'
\set parrain  'cccccccc-0144-0000-0000-00000000000d'
\set parrain2 'cccccccc-0144-0000-0000-00000000000e'
\set coach    'cccccccc-0144-0000-0000-00000000000f'
\set cand1    'cccccccc-0144-0000-0000-000000000010'
\set cand2    'cccccccc-0144-0000-0000-000000000011'
\set cand3    'cccccccc-0144-0000-0000-000000000012'
\set nouveau  'cccccccc-0144-0000-0000-000000000013'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',    'admin-0144@example.org',    '{"role":"referent"}'),
  (:'pilote',   'pilote-0144@example.org',   '{"role":"referent"}'),
  (:'landais',  'landais-0144@example.org',  '{"role":"referent"}'),
  (:'parrain',  'parrain-0144@example.org',  '{"role":"referent"}'),
  (:'parrain2', 'parrain2-0144@example.org', '{"role":"referent"}'),
  (:'coach',    'coach-0144@example.org',    '{"role":"referent"}'),
  (:'cand1',    'cand1-0144@example.org',    '{"role":"referent"}'),
  (:'cand2',    'cand2-0144@example.org',    '{"role":"referent"}'),
  (:'cand3',    'cand3-0144@example.org',    '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
-- Les noms des candidats : un compte déjà ouvert garde ceux de sa fiche.
update public.profil set prenom = 'Anne', nom = 'Alpha' where id = :'cand1';
update public.profil set prenom = 'Bob', nom = 'Bravo' where id = :'cand2';
update public.profil set prenom = 'Cleo', nom = 'Charlie' where id = :'cand3';
-- Le second parrain a déjà donné son numéro : l'invitation ne l'écrase pas.
update public.profil set telephone = '05 56 00 00 00' where id = :'parrain2';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);

-- L'ancienne signature, sans téléphone, invite toujours.
select public.accompagnants_inviter(:'admin', 'pilote-0144@example.org', 'P', 'Pilote', 'pilote', '33', 'e-0144-1');
select public.accompagnants_inviter(:'admin', 'landais-0144@example.org', 'L', 'Landais', 'pilote', '40', 'e-0144-2');
-- La nouvelle : comptes déjà ouverts, ils entrent tout de suite.
select public.accompagnants_inviter(:'pilote', 'parrain-0144@example.org', 'Pa', 'Rrain', 'parrain', '33',
                                    'e-0144-3', '  06 12   34 56 78 ');
select public.accompagnants_inviter(:'landais', 'parrain2-0144@example.org', 'Pb', 'Landes', 'parrain', '40',
                                    'e-0144-4', '06 99 99 99 99');
select public.accompagnants_inviter(:'pilote', 'coach-0144@example.org', 'Co', 'Ach', 'coach', '33', 'e-0144-5', '');
select public.accompagnants_inviter(:'pilote', 'cand1-0144@example.org', 'Anne', 'Alpha', 'candidat', '33', 'e-0144-6', null);
select public.accompagnants_inviter(:'pilote', 'cand2-0144@example.org', 'Bob', 'Bravo', 'candidat', '33', 'e-0144-7', null);
select public.accompagnants_inviter(:'pilote', 'cand3-0144@example.org', 'Cleo', 'Charlie', 'candidat', '33', 'e-0144-8', null);
-- Des invitations en attente : un parrain, et un coach qui ne doit pas figurer.
select public.accompagnants_inviter(:'pilote', 'attente-0144@example.org', 'At', 'Tente', 'parrain', '33',
                                    'e-0144-9', '07 11 22 33 44');
select public.accompagnants_inviter(:'pilote', 'coach-attente-0144@example.org', 'Ca', 'Attente', 'coach', '33',
                                    'e-0144-10', '07 00 00 00 00');

\echo '— le téléphone de l invitation'
select public.verifier(
  (select telephone from public.profil where id = :'parrain') = '06 12 34 56 78',
  'compte ouvert : le téléphone, nettoyé, passe sur la fiche');
select public.verifier(
  (select telephone from public.profil where id = :'parrain2') = '05 56 00 00 00',
  'un numéro déjà donné n''est pas écrasé');
select public.verifier(
  (select telephone from public.profil where id = :'coach') is null,
  'une case vide reste vide');
select public.verifier(
  (select telephone from accompagnants.invitation where jeton_empreinte = 'e-0144-9') = '07 11 22 33 44',
  'l''invitation en attente garde son téléphone');
do $$
begin
  insert into accompagnants.invitation (email, role, departement, jeton_empreinte, telephone)
  values ('long-0144@example.org', 'parrain', '33', 'e-0144-x', repeat('1', 41));
  raise exception 'ÉCHEC — un téléphone de 41 caractères est passé';
exception when check_violation then null;
end
$$;

\echo '— l acceptation recopie le téléphone'
select public.accompagnants_inviter(:'pilote', 'nouveau-0144@example.org', 'No', 'Veau', 'parrain', '33',
                                    'e-0144-11', '06 55 44 33 22');
insert into auth.users (id, email, raw_user_meta_data) values (:'nouveau', 'nouveau-0144@example.org', '{}')
on conflict do nothing;
select public.accompagnants_accepter_invitation('e-0144-11', :'nouveau', 'No', 'Veau');
select public.verifier(
  (select telephone from public.profil where id = :'nouveau') = '06 55 44 33 22',
  'le téléphone de l''invitation est sur la fiche après l''acceptation');

\echo '— réinviter rend le téléphone'
select public.accompagnants_retirer(:'pilote',
  (select id from accompagnants.invitation where jeton_empreinte = 'e-0144-10'));
select public.verifier(
  (select r.telephone from public.accompagnants_invitation_a_reprendre(:'pilote',
     (select id from accompagnants.invitation where jeton_empreinte = 'e-0144-10')) r) = '07 00 00 00 00',
  'le pilote retrouve le téléphone de l''invitation annulée');
select public.verifier(
  (select r.email from public.accompagnants_invitation_annulee(:'pilote',
     (select id from accompagnants.invitation where jeton_empreinte = 'e-0144-10')) r) = 'coach-attente-0144@example.org',
  'l''ancienne lecture, sans téléphone, répond toujours');
do $$
begin
  perform public.accompagnants_invitation_a_reprendre('cccccccc-0144-0000-0000-00000000000c',
    (select id from accompagnants.invitation where jeton_empreinte = 'e-0144-10'));
  raise exception 'ÉCHEC — le pilote des Landes a repris une invitation de Gironde';
exception when insufficient_privilege then null;
end
$$;

-- Trois candidats en suivi en Gironde, Team avec le parrain :
--   cand1 validé il y a 60 jours, échange avec le parrain il y a 10 jours ;
--   cand2 validé il y a 60 jours, dernier échange il y a 45 jours → alerte ;
--   cand3 validé il y a 60 jours, puis exclu → hors de la liste.
insert into accompagnants.accompagnement (candidat_id, departement, etat, soumis_le, valide_le)
select c, '33', 'team', now() - interval '70 days', now() - interval '60 days'
  from unnest(array[:'cand1', :'cand2', :'cand3']::uuid[]) c
on conflict do nothing;
insert into accompagnants.team_membre (accompagnement_id, role_team, profil_id)
select a.id, 'parrain', :'parrain' from accompagnants.accompagnement a
 where a.candidat_id in (:'cand1', :'cand2', :'cand3')
on conflict do nothing;
insert into accompagnants.rendez_vous (accompagnement_id, genre, prevu_le)
select a.id, 'parrain', now() - interval '10 days' from accompagnants.accompagnement a where a.candidat_id = :'cand1';
insert into accompagnants.rendez_vous (accompagnement_id, genre, prevu_le)
select a.id, 'parrain', now() - interval '45 days' from accompagnants.accompagnement a where a.candidat_id = :'cand2';
-- Un rendez-vous à venir ne compte pas comme un échange.
insert into accompagnants.rendez_vous (accompagnement_id, genre, prevu_le)
select a.id, 'parrain', now() + interval '3 days' from accompagnants.accompagnement a where a.candidat_id = :'cand2';
insert into accompagnants.exclusion (accompagnement_id, motif, propose_par, decision, reunion_le)
select a.id, 'Absent', :'pilote', 'exclu', current_date from accompagnants.accompagnement a where a.candidat_id = :'cand3';

\echo '— qui dirige voit tous les parrains'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0144-0000-0000-00000000000a"}';
  select public.verifier(
    (select count(*) from public.accompagnants_parrains() p where p.email like '%-0144@example.org') = 4,
    'trois parrains et une invitation en attente, et rien d''autre');
  select public.verifier(
    not exists (select 1 from public.accompagnants_parrains() p where p.email like 'coach%-0144@example.org'),
    'ni coach ni invitation de coach');
  select public.verifier(
    exists (select 1 from public.accompagnants_parrains() p
             where p.email = 'parrain2-0144@example.org' and p.departement = '40'
               and p.telephone = '05 56 00 00 00' and p.nature = 'membre'),
    'le parrain des Landes, avec le numéro de sa fiche');
  select public.verifier(
    exists (select 1 from public.accompagnants_parrains() p
             where p.email = 'attente-0144@example.org' and p.nature = 'invitee'
               and p.telephone = '07 11 22 33 44' and p.candidats = '[]'::jsonb),
    'l''invitation en attente, avec son téléphone');
commit;

\echo '— le pilote voit son département, avec les candidats'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0144-0000-0000-00000000000b"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_parrains() p where p.departement <> '33'),
    'le pilote de Gironde ne voit que la Gironde');
  select public.verifier(
    (select jsonb_array_length(p.candidats) from public.accompagnants_parrains() p
      where p.email = 'parrain-0144@example.org') = 2,
    'deux candidats en suivi ; l''exclu n''y est plus');
  select public.verifier(
    (select (c ->> 'sans_echange')::boolean from public.accompagnants_parrains() p,
            jsonb_array_elements(p.candidats) c
      where p.email = 'parrain-0144@example.org' and c ->> 'nom' = 'Bravo'),
    'pas d''échange depuis 45 jours : l''alerte est levée');
  select public.verifier(
    (select not (c ->> 'sans_echange')::boolean
            and (c ->> 'dernier_echange')::timestamptz < now() - interval '9 days'
       from public.accompagnants_parrains() p, jsonb_array_elements(p.candidats) c
      where p.email = 'parrain-0144@example.org' and c ->> 'nom' = 'Alpha'),
    'un échange il y a 10 jours : pas d''alerte, et sa date');
  select public.verifier(
    (select c ->> 'nom' from public.accompagnants_parrains() p, jsonb_array_elements(p.candidats) with ordinality as x(c, n)
      where p.email = 'parrain-0144@example.org' and n = 1) = 'Alpha',
    'les candidats sont rangés par nom');
  select public.verifier(
    (select p.telephone from public.accompagnants_parrains() p where p.email = 'nouveau-0144@example.org') = '06 55 44 33 22',
    'le parrain qui vient d''accepter, avec son téléphone');
commit;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0144-0000-0000-00000000000c"}';
  select public.verifier(
    (select count(*) from public.accompagnants_parrains() p where p.email like '%-0144@example.org') = 1
      and exists (select 1 from public.accompagnants_parrains() p where p.email = 'parrain2-0144@example.org'),
    'le pilote des Landes ne voit que le parrain des Landes');
commit;

\echo '— les autres ne voient rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0144-0000-0000-00000000000d"}';
  -- Depuis 0146, il y voit sa propre ligne, et elle seule.
  select public.verifier(
    (select count(*) from public.accompagnants_parrains()) = 1
      and exists (select 1 from public.accompagnants_parrains() p where p.email = 'parrain-0144@example.org'),
    'le parrain ne voit que sa propre ligne');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0144-0000-0000-00000000000f"}';
  select public.verifier(not exists (select 1 from public.accompagnants_parrains()),
    'le coach ne voit pas la liste');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0144-0000-0000-000000000010"}';
  select public.verifier(not exists (select 1 from public.accompagnants_parrains()),
    'le candidat ne voit pas la liste');
  do $$
  begin
    perform public.accompagnants_invitation_a_reprendre('cccccccc-0144-0000-0000-00000000000a',
      '00000000-0000-0000-0000-000000000000');
    raise exception 'ÉCHEC — le navigateur a appelé la reprise d''invitation';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_inviter('cccccccc-0144-0000-0000-00000000000a', 'x-0144@example.org',
      'X', 'X', 'parrain', '33', 'e-0144-y', null);
    raise exception 'ÉCHEC — le navigateur a invité';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform accompagnants.telephone_donne('06');
    raise exception 'ÉCHEC — le navigateur a appelé une fonction interne';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_parrains();
    raise exception 'ÉCHEC — anon a lu la liste des parrains';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\o
\echo '0144 : tout est passé'
