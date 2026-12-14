-- Tests de la migration 0146_non_lus_du_chat_des_accompagnants.sql.
--
-- Ce qu'on éprouve :
--   * un frère qui n'a rien lu compte les messages des autres, jamais les siens ;
--   * signaler sa lecture remet le compte à zéro ; un nouveau message le relance ;
--   * le repère ne recule pas, et ne dépasse pas le dernier message existant ;
--   * le compte s'arrête à 100 ;
--   * un candidat compte zéro et n'écrit aucun repère ; un frère retiré aussi ;
--   * la table est fermée au navigateur, anon n'appelle rien.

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
select public.definir_commission(:'admin', :'admin', 'accompagnants', true);
select public.accompagnants_inviter(:'admin', 'pilote-0146@example.org', 'Paul', 'Pilote', 'pilote', '33', 'e-0146-1');
select public.accompagnants_inviter(:'pilote', 'coach-0146@example.org', 'Colette', 'Coach', 'coach', '33', 'e-0146-2');
select public.accompagnants_inviter(:'pilote', 'cand-0146@example.org', 'Cé', 'Candidat', 'candidat', '33', 'e-0146-3');

-- Le fil des tests précédents est vidé : on compte à partir de rien.
delete from accompagnants.message_du_chat;
delete from accompagnants.lecture_du_chat;

\echo '— le pilote écrit deux messages : le coach en a deux à lire, le pilote aucun'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000b"}';
  select public.accompagnants_ecrire_au_chat('Premier');
  select public.accompagnants_ecrire_au_chat('Second');
  select public.verifier(public.accompagnants_chat_non_lus() = 0, 'ses propres messages ne comptent pas');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  select public.verifier(public.accompagnants_chat_non_lus() = 2, 'le coach, qui n''a rien lu, en compte deux');
commit;

\echo '— le coach ouvre le chat : plus rien à lire ; un nouveau message relance le compte'
select max(id) as dernier from accompagnants.message_du_chat \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  select public.accompagnants_chat_lu(:dernier);
  select public.verifier(public.accompagnants_chat_non_lus() = 0, 'tout est lu');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000a"}';
  select public.accompagnants_ecrire_au_chat('Troisième, de l''administrateur');
  select public.verifier(public.accompagnants_chat_non_lus() = 2,
    'l''administrateur n''a pas lu les deux du pilote ; le sien ne compte pas');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  select public.verifier(public.accompagnants_chat_non_lus() = 1, 'le coach a un nouveau message à lire');
commit;

\echo '— le repère ne recule pas et ne dépasse pas le dernier message'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  select public.accompagnants_chat_lu(0);
  select public.verifier(public.accompagnants_chat_non_lus() = 1, 'un repère plus ancien ne fait pas revenir les messages lus');
  select public.accompagnants_chat_lu(null);
  select public.accompagnants_chat_lu(-5);
  select public.verifier(public.accompagnants_chat_non_lus() = 1, 'un repère absent ou négatif ne change rien');
  select public.accompagnants_chat_lu(9000000000000);
  select public.verifier(public.accompagnants_chat_non_lus() = 0, 'un repère trop grand vaut « tout lu »…');
commit;
select public.verifier(
  (select dernier_lu from accompagnants.lecture_du_chat where profil_id = :'coach')
    = (select max(id) from accompagnants.message_du_chat),
  '… mais il est ramené au dernier message existant');
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000b"}';
  select public.accompagnants_ecrire_au_chat('Quatrième');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  select public.verifier(public.accompagnants_chat_non_lus() = 1,
    'le message écrit ensuite est bien à lire : le repère n''avait pas pris d''avance');
commit;

\echo '— la table est fermée au navigateur'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  do $$
  begin
    perform 1 from accompagnants.lecture_du_chat;
    raise exception 'ÉCHEC — la table des lectures est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    update accompagnants.lecture_du_chat set dernier_lu = 0;
    raise exception 'ÉCHEC — la table des lectures est modifiable du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— le candidat : zéro, et aucun repère écrit'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000d"}';
  select public.verifier(public.accompagnants_chat_non_lus() = 0, 'le candidat ne compte rien');
  select public.accompagnants_chat_lu(1);
commit;
select public.verifier(
  not exists (select 1 from accompagnants.lecture_du_chat where profil_id = :'cand'),
  'le candidat ne laisse aucun repère de lecture');

\echo '— anon n appelle rien'
begin;
  set local role anon;
  do $$
  begin
    perform public.accompagnants_chat_non_lus();
    raise exception 'ÉCHEC — anon a compté les non lus';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.accompagnants_chat_lu(1);
    raise exception 'ÉCHEC — anon a signalé une lecture';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

\echo '— le compte s arrête à 100'
do $$
begin
  for i in 1..130 loop
    insert into accompagnants.message_du_chat (auteur, texte)
      values ('cccccccc-0146-0000-0000-00000000000b', 'n° ' || i);
  end loop;
end
$$;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  select public.verifier(public.accompagnants_chat_non_lus() = 100, '131 messages à lire : le compte rend 100');
commit;

\echo '— le coach retiré ne compte plus rien'
select public.accompagnants_retirer(:'pilote', (select id from accompagnants.membre where profil_id = :'coach'));
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0146-0000-0000-00000000000c"}';
  select public.verifier(public.accompagnants_chat_non_lus() = 0, 'retiré : zéro');
commit;

\o
\echo '0146 : tout est passé'
