-- Tests de la migration 0146_chat_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * un frère écrit, un autre frère lit, dans l'ordre, avec le nom de
--     l'auteur et « moi » pour ses propres messages ;
--   * l'interrogation régulière (`apres`) ne rend que les messages suivants ;
--   * un candidat ne lit rien et n'écrit rien ; anon n'appelle rien ;
--   * un message vide ou trop long est refusé ; les blancs autour sont ôtés ;
--   * un frère retiré perd l'accès, ses messages restent, sans photo ;
--   * un message de plus de douze mois part au message suivant ;
--   * la table est fermée au navigateur.

\set ON_ERROR_STOP on
\o /dev/null

\set admin  'cccccccc-0146-0000-0000-00000000000a'
\set pilote 'cccccccc-0146-0000-0000-00000000000b'
\set coach  'cccccccc-0146-0000-0000-00000000000c'
\set cand   'cccccccc-0146-0000-0000-00000000000d'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'admin',  'admin-0146@example.org',  '{"role":"referent"}'),
  (:'pilote', 'pilote-0146@example.org', '{"role":"referent"}'),
  (:'coach',  'coach-0146@example.org',  '{"role":"referent"}'),
  (:'cand',   'cand-0146@example.org',   '{"role":"referent"}')
on conflict do nothing;
update public.profil set role = 'admin' where id = :'admin';
update public.profil set prenom = 'Paul', nom = 'Pilote' where id = :'pilote';
update public.profil set prenom = 'Colette', nom = 'Coach' where id = :'coach';
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);
select public.accompagnants_inviter(:'admin', 'pilote-0146@example.org', 'Paul', 'Pilote', 'pilote', '33', 'e-0146-1');
select public.accompagnants_inviter(:'pilote', 'coach-0146@example.org', 'Colette', 'Coach', 'coach', '33', 'e-0146-2');
select public.accompagnants_inviter(:'pilote', 'cand-0146@example.org', 'Cé', 'Candidat', 'candidat', '33', 'e-0146-3');

\echo '— le pilote écrit deux messages'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000b"}';
  select public.verifier(public.accompagnants_ecrire_au_chat('  Bonjour mes frères  ') > 0, 'premier message posté');
  select public.verifier(public.accompagnants_ecrire_au_chat('Réunion jeudi ?') > 0, 'second message posté');
commit;
select public.verifier(
  (select texte from accompagnants.message_du_chat where auteur = :'pilote' order by id limit 1) = 'Bonjour mes frères',
  'les blancs autour du texte sont ôtés');

\echo '— le coach lit, dans l ordre, et répond'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  select public.verifier(
    (select array_agg(c.texte order by c.id) from public.accompagnants_chat() c)
      = array['Bonjour mes frères', 'Réunion jeudi ?'],
    'le coach lit les deux messages, du plus ancien au plus récent');
  select public.verifier(
    (select bool_and(c.prenom = 'Paul' and c.nom = 'Pilote' and not c.moi) from public.accompagnants_chat() c),
    'l''auteur est nommé, et ce n''est pas lui');
  select public.verifier(public.accompagnants_ecrire_au_chat('Jeudi, c''est parfait.') > 0, 'le coach répond');
commit;

\echo '— l interrogation régulière ne rend que la suite'
-- Les repères, lus avant de devenir l'utilisateur : la table lui est fermée.
select max(id) as dernier_du_pilote from accompagnants.message_du_chat where auteur = :'pilote' \gset
select max(id) as dernier from accompagnants.message_du_chat \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000b"}';
  select public.verifier(
    (select array_agg(c.texte) from public.accompagnants_chat(:dernier_du_pilote) c)
      = array['Jeudi, c''est parfait.'],
    'après son dernier message, le pilote ne reçoit que la réponse du coach');
  select public.verifier(not exists (select 1 from public.accompagnants_chat(:dernier)),
    'après le dernier message : rien');
  select public.verifier(
    (select count(*) from public.accompagnants_chat() c where c.moi) = 2,
    'le pilote reconnaît ses deux messages');
commit;

\echo '— l administrateur qui a la case est un frère'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000a"}';
  select public.verifier((select count(*) from public.accompagnants_chat()) = 3, 'l''administrateur lit le chat');
commit;

\echo '— les refus'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000b"}';
  do $$
  begin
    perform public.accompagnants_ecrire_au_chat('   ');
    raise exception 'ÉCHEC — un message vide est passé';
  exception when check_violation then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_ecrire_au_chat(repeat('a', 2001));
    raise exception 'ÉCHEC — un message de 2 001 caractères est passé';
  exception when check_violation then null;
  end
  $$;
  select public.verifier(public.accompagnants_ecrire_au_chat(repeat('a', 2000)) > 0, '2 000 caractères passent');
  do $$
  begin
    perform 1 from accompagnants.message_du_chat;
    raise exception 'ÉCHEC — la table du chat est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    insert into accompagnants.message_du_chat (auteur, texte)
      values ('cccccccc-0146-0000-0000-00000000000c', 'au nom du coach');
    raise exception 'ÉCHEC — la table du chat est écrite depuis le navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— le candidat ne lit rien et n écrit rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000d"}';
  select public.verifier(not exists (select 1 from public.accompagnants_chat()), 'le chat reste vide pour un candidat');
  do $$
  begin
    perform public.accompagnants_ecrire_au_chat('Bonjour');
    raise exception 'ÉCHEC — un candidat a écrit au chat';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_chat();
    raise exception 'ÉCHEC — anon a lu le chat';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_ecrire_au_chat('Bonjour');
    raise exception 'ÉCHEC — anon a écrit au chat';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— le coach a une photo ; retiré, il perd l accès, ses messages restent sans photo'
insert into accompagnants.photo (profil_id, chemin) values (:'coach', 'photos/' || :'coach' || '.jpg')
on conflict do nothing;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000b"}';
  select public.verifier(
    (select bool_and(c.a_photo) from public.accompagnants_chat() c
      where c.auteur = 'cccccccc-0146-0000-0000-00000000000c'),
    'la photo du coach est annoncée tant qu''il est frère');
commit;
select public.accompagnants_retirer(:'pilote', (select id from accompagnants.membre where profil_id = :'coach'));
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  select public.verifier(not exists (select 1 from public.accompagnants_chat()), 'le coach retiré ne lit plus rien');
  do $$
  begin
    perform public.accompagnants_ecrire_au_chat('Encore là ?');
    raise exception 'ÉCHEC — un frère retiré a écrit au chat';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000b"}';
  select public.verifier(
    exists (select 1 from public.accompagnants_chat() c
             where c.texte = 'Jeudi, c''est parfait.' and c.prenom = 'Colette' and not c.a_photo),
    'le message du coach retiré reste, sous son nom, sans photo');
commit;

\echo '— douze mois : le vieux message part au message suivant'
update accompagnants.message_du_chat set ecrit_le = now() - interval '13 months'
 where auteur = :'pilote' and texte = 'Bonjour mes frères';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000a"}';
  select public.verifier(public.accompagnants_ecrire_au_chat('Bienvenue') > 0, 'nouveau message');
  select public.verifier(
    not exists (select 1 from public.accompagnants_chat() c where c.texte = 'Bonjour mes frères'),
    'le message de treize mois a été supprimé');
  select public.verifier(
    exists (select 1 from public.accompagnants_chat() c where c.texte = 'Réunion jeudi ?'),
    'les messages récents restent');
commit;

\echo '— cent messages au plus à l ouverture, les plus récents'
do $$
begin
  for i in 1..120 loop
    insert into accompagnants.message_du_chat (auteur, texte)
      values ('cccccccc-0146-0000-0000-00000000000b', 'n° ' || i);
  end loop;
end
$$;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000a"}';
  select public.verifier((select count(*) from public.accompagnants_chat()) = 100, 'cent messages');
  select public.verifier(
    (select array_agg(t) from (select c.texte as t from public.accompagnants_chat() c order by c.id desc limit 2) x)
      = array['n° 120', 'n° 119'],
    'les plus récents, le dernier en bas');
commit;

\o
\echo '0146 : tout est passé'
