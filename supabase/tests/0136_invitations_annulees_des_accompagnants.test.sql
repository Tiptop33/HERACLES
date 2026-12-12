-- Tests de la migration 0136_invitations_annulees_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * une invitation annulée par la corbeille apparaît dans la liste des
--     retirés, avec les membres retirés ; un refus du frère, non ;
--   * réinviter : les données de l'invitation, aux seuls ayants droit ;
--   * réinviter un frère dont le compte n'a jamais été ouvert renvoie un lien
--     au lieu de le faire entrer sans mot de passe ;
--   * effacer l'invitation, et le compte jamais ouvert qui ne sert à rien.

\set ON_ERROR_STOP on
\o /dev/null

\set admin   'cccccccc-0136-0000-0000-00000000000a'
\set pilote  'cccccccc-0136-0000-0000-00000000000b'
\set dormant 'cccccccc-0136-0000-0000-00000000000c'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',  'admin-0136@example.org',  '{"role":"referent"}'),
  (:'pilote', 'pilote-0136@example.org', '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);
select public.accompagnants_inviter(:'admin', 'pilote-0136@example.org', 'P', 'P', 'pilote', '33', 'e-0136-1');

-- Une invitation en Gironde ; Supabase crée le compte en envoyant le lien,
-- compte jamais ouvert (pas de confirmation).
select public.accompagnants_inviter(:'pilote', 'dormant-0136@example.org', 'Dan', 'Dormant', 'coach', '33', 'e-0136-2');
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
values (:'dormant', 'dormant-0136@example.org', '{}', null) on conflict do nothing;
-- Une autre, que le frère refuse lui-même.
select public.accompagnants_inviter(:'pilote', 'refus-0136@example.org', 'R', 'R', 'expert', '33', 'e-0136-3');
select public.accompagnants_refuser_invitation('e-0136-3');

\echo '— la corbeille sur une invitation : elle passe dans les retirés'
select public.verifier(
  public.accompagnants_retirer(:'pilote',
    (select id from accompagnants.invitation where email = 'dormant-0136@example.org' and etat = 'envoyee'))
    = 'invitation',
  'le pilote annule l''invitation');

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0136-0000-0000-00000000000b"}';
  select public.verifier(
    (select count(*) from public.accompagnants_retires_et_annulees()
      where email = 'dormant-0136@example.org' and nature = 'invitee' and gerable) = 1,
    'l''invitation annulée est dans la liste, gérable par le pilote');
  select public.verifier(
    not exists (select 1 from public.accompagnants_retires_et_annulees() where email = 'refus-0136@example.org'),
    'un refus du frère n''y est pas');
commit;

\echo '— réinviter : les données, aux seuls ayants droit'
do $$
begin
  perform public.accompagnants_invitation_annulee('cccccccc-0136-0000-0000-00000000000c',
    (select id from accompagnants.invitation where email = 'dormant-0136@example.org'));
  raise exception 'ÉCHEC — un frère sans droit lit une invitation annulée';
exception when insufficient_privilege then null;
end
$$;
select public.verifier(
  (select role = 'coach' and departement = '33' and prenom = 'Dan'
     from public.accompagnants_invitation_annulee(:'pilote',
       (select id from accompagnants.invitation where email = 'dormant-0136@example.org'))),
  'le pilote retrouve rôle, département et prénom');

\echo '— un compte jamais ouvert reçoit un nouveau lien'
select public.verifier(
  (select compte is null from public.accompagnants_inviter(:'pilote', 'dormant-0136@example.org', 'Dan', 'Dormant',
     'coach', '33', 'e-0136-4')),
  'pas d''entrée sans mot de passe : une invitation en attente');
select public.verifier(
  not exists (select 1 from accompagnants.membre where profil_id = :'dormant'),
  'il n''est pas membre tant qu''il n''a pas ouvert son lien');
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0136-0000-0000-00000000000b"}';
  select public.verifier(
    not exists (select 1 from public.accompagnants_retires_et_annulees() where email = 'dormant-0136@example.org'),
    'la nouvelle invitation fait sortir l''ancienne de la liste');
commit;

\echo '— effacer'
-- On annule la nouvelle, puis on l'efface.
select public.accompagnants_retirer(:'pilote',
  (select id from accompagnants.invitation where jeton_empreinte = 'e-0136-4'));
do $$
begin
  perform public.accompagnants_effacer_invitation('cccccccc-0136-0000-0000-00000000000c',
    (select id from accompagnants.invitation where jeton_empreinte = 'e-0136-4'));
  raise exception 'ÉCHEC — un frère sans droit efface une invitation';
exception when insufficient_privilege then null;
end
$$;
select public.verifier(
  (select compte = :'dormant'::uuid and compte_seul
     from public.accompagnants_effacer_invitation(:'pilote',
       (select id from accompagnants.invitation where jeton_empreinte = 'e-0136-4'))),
  'le compte jamais ouvert ne sert à rien : il peut partir');
select public.verifier(
  not exists (select 1 from accompagnants.invitation where jeton_empreinte = 'e-0136-4'),
  'l''invitation est effacée');

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0136-0000-0000-00000000000a"}';
  do $$
  begin
    perform public.accompagnants_effacer_invitation('cccccccc-0136-0000-0000-00000000000a', gen_random_uuid());
    raise exception 'ÉCHEC — effacer une invitation est appelable depuis le navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\o
\echo '0136 : tout est passé'
