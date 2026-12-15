-- Tests de la migration 0155_guidage_dans_emploi.sql.
--
--   · Chef   administrateur d'EMPLOI, sans fiche de référent : il guide
--   · Aude   administratrice d'EMPLOI : elle guide, et peut être guidée
--   · Ines   référente, avec sa fiche et une photo
--   · Paul   référent, avec sa fiche
--   · Yann   référent à qui la commission EMPLOI a été retirée
--   · Cé     candidat (compte « chercheur »)
--
-- Ce qu'on éprouve :
--   * la liste : un administrateur voit les frères d'EMPLOI connectés — ni
--     lui-même, ni le candidat, ni qui n'a pas EMPLOI, ni qui n'est pas là ;
--     un référent ne voit personne ; le nom et la photo viennent de la fiche ;
--   * demander : refusé à un référent, refusé pour un absent, refusé quand
--     l'un des deux est déjà pris ;
--   * répondre : seul le frère visé répond ; l'accord laisse sa trace ;
--   * où j'en suis : chacun voit son côté, un tiers ne voit rien ; l'état clos
--     reste lisible vingt secondes ;
--   * arrêter : l'un ou l'autre ; une demande retirée est « annulée » ;
--   * l'expiration : demande sans réponse, guide qui ne regarde plus, frère
--     sans signe de vie, droit disparu d'un côté ou de l'autre ;
--   * la conservation : un jour pour ce qui n'a rien montré, douze mois pour
--     la trace d'un écran regardé ;
--   * la table est fermée au navigateur, anon n'appelle rien, et les
--     fonctions internes ne s'appellent pas du navigateur.
--
-- Les tests partagent une base : les assertions sur la liste ne regardent que
-- les comptes de ce fichier (`cccccccc-0155-…`).

\set ON_ERROR_STOP on
\o /dev/null

\set chef 'cccccccc-0155-0000-0000-00000000000a'
\set aude 'cccccccc-0155-0000-0000-00000000000b'
\set ines 'cccccccc-0155-0000-0000-00000000000c'
\set paul 'cccccccc-0155-0000-0000-00000000000d'
\set yann 'cccccccc-0155-0000-0000-00000000000e'
\set cand 'cccccccc-0155-0000-0000-00000000000f'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'chef', 'chef-0155@example.org', '{"role":"referent"}'),
  (:'aude', 'aude-0155@example.org', '{"role":"referent"}'),
  (:'ines', 'ines-0155@example.org', '{"role":"referent"}'),
  (:'paul', 'paul-0155@example.org', '{"role":"referent"}'),
  (:'yann', 'yann-0155@example.org', '{"role":"referent"}'),
  (:'cand', 'cand-0155@example.org', '{"role":"chercheur"}')
on conflict do nothing;

update public.profil set role = 'admin', prenom = 'Chef', nom = 'Admin' where id = :'chef';
update public.profil set role = 'admin' where id = :'aude';
-- Yann n'a plus EMPLOI : il n'est plus un frère de cet espace.
delete from public.profil_commission where profil_id = :'yann' and commission = 'emploi';

insert into public.loge (bubble_id, nom) values ('loge-0155-agen', 'Agen — 0155') on conflict do nothing;

insert into public.referent (bubble_id, profil_id, nom, prenom, email, loge_id, photo_chemin) values
  ('ref-0155-aude', :'aude', 'Admin', 'Aude', 'aude-0155@example.org',
   (select id from public.loge where bubble_id = 'loge-0155-agen'), null),
  ('ref-0155-ines', :'ines', 'Guidée', 'Ines', 'ines-0155@example.org',
   (select id from public.loge where bubble_id = 'loge-0155-agen'), 'referents/ines-0155.jpg'),
  ('ref-0155-paul', :'paul', 'Tiers', 'Paul', 'paul-0155@example.org',
   (select id from public.loge where bubble_id = 'loge-0155-agen'), null),
  ('ref-0155-yann', :'yann', 'Sans-Emploi', 'Yann', 'yann-0155@example.org',
   (select id from public.loge where bubble_id = 'loge-0155-agen'), null)
on conflict do nothing;

select id as ines_ref from public.referent where bubble_id = 'ref-0155-ines' \gset

delete from public.guidage_emploi;
-- Personne n'est là : ni session, ni signe de vie.
update public.profil set connecte_depuis = null, vu_le = null where id::text like 'cccccccc-0155-%';

\echo '— personne n est connecté : la liste est vide, la demande est refusée'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.verifier(
    (select count(*) from public.emploi_freres_a_guider() where profil_id::text like 'cccccccc-0155-%') = 0,
    'aucun frère connecté');
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
    raise exception 'ÉCHEC — un frère absent a reçu une demande';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
commit;

-- Tout le monde ouvre sa session ; Paul a donné son dernier signe il y a trois minutes.
update public.profil set connecte_depuis = now() - interval '10 minutes', vu_le = now()
 where id::text like 'cccccccc-0155-%';
update public.profil set vu_le = now() - interval '3 minutes' where id = :'paul';

\echo '— la liste : les frères d EMPLOI qui sont là, pour l administrateur seulement'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.verifier(
    (select array_agg(profil_id::text order by profil_id::text) from public.emploi_freres_a_guider()
      where profil_id::text like 'cccccccc-0155-%')
      = array['cccccccc-0155-0000-0000-00000000000b', 'cccccccc-0155-0000-0000-00000000000c'],
    'Chef voit Aude et Ines — ni lui-même, ni Paul (muet), ni Yann (sans EMPLOI), ni le candidat');
  select set_config('test.ines_ref', :'ines_ref', true);
  select public.verifier(
    (select prenom = 'Ines' and nom = 'Guidée' and a_photo and not occupe
            and referent_id = current_setting('test.ines_ref')::uuid
       from public.emploi_freres_a_guider() where profil_id = 'cccccccc-0155-0000-0000-00000000000c'),
    'le nom et la photo d Ines viennent de sa fiche de référente');
  select public.verifier(
    (select not a_photo from public.emploi_freres_a_guider() where profil_id = 'cccccccc-0155-0000-0000-00000000000b'),
    'Aude n a pas de photo');
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000d');
    raise exception 'ÉCHEC — un frère sans signe de vie a reçu une demande';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000e');
    raise exception 'ÉCHEC — un compte sans EMPLOI a reçu une demande';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000f');
    raise exception 'ÉCHEC — un candidat a reçu une demande';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000a');
    raise exception 'ÉCHEC — l administrateur a demandé son propre écran';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
-- Paul revient devant son écran.
update public.profil set vu_le = now() where id = :'paul';

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.verifier((select count(*) from public.emploi_freres_a_guider()) = 0, 'une référente ne guide personne');
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000d');
    raise exception 'ÉCHEC — une référente a demandé l écran d un référent';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000a');
    raise exception 'ÉCHEC — une référente a demandé l écran d un administrateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000f"}';
  select public.verifier((select count(*) from public.emploi_freres_a_guider()) = 0, 'un candidat ne voit aucune liste');
  select public.verifier((select count(*) from public.emploi_guidage()) = 0, 'un candidat n a aucun guidage');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000e"}';
  select public.verifier((select count(*) from public.emploi_freres_a_guider()) = 0, 'sans EMPLOI : aucune liste');
  select public.verifier((select count(*) from public.emploi_guidage()) = 0, 'sans EMPLOI : aucun guidage');
commit;

\echo '— Chef demande l écran d Ines : chacun voit son côté, un tiers rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
  select public.verifier(
    (select cote = 'guide' and etat = 'demande' and prenom = 'Ines' and a_photo
            and autre = 'cccccccc-0155-0000-0000-00000000000c'
       from public.emploi_guidage(true)),
    'Chef se voit guide d une demande faite à Ines');
commit;
select id as guidage from public.guidage_emploi where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.verifier(
    (select cote = 'frere' and etat = 'demande' and prenom = 'Chef' and nom = 'Admin' and not a_photo
       from public.emploi_guidage()),
    'Ines voit la demande de Chef — son nom vient du compte, faute de fiche');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000b"}';
  select public.verifier((select count(*) from public.emploi_guidage()) = 0, 'Aude ne voit pas le guidage des autres');
  select public.verifier(
    (select occupe from public.emploi_freres_a_guider() where profil_id = 'cccccccc-0155-0000-0000-00000000000c'),
    'pour Aude, Ines est déjà prise');
  select public.verifier(
    (select occupe from public.emploi_freres_a_guider() where profil_id = 'cccccccc-0155-0000-0000-00000000000a'),
    'pour Aude, Chef est déjà pris : il guide');
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
    raise exception 'ÉCHEC — deux guides pour un même frère';
  exception when unique_violation then null;
  end
  $$;
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000a');
    raise exception 'ÉCHEC — un guide déjà pris a été demandé comme frère';
  exception when unique_violation then null;
  end
  $$;
commit;

\echo '— seul le frère visé répond ; son accord laisse la trace'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select set_config('test.guidage', :'guidage', true);
  do $$
  begin
    perform public.emploi_repondre_guidage(current_setting('test.guidage')::uuid, true);
    raise exception 'ÉCHEC — le guide a accepté à la place du frère';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
select public.verifier(
  (select accepte_le is null from public.guidage_emploi where id = :'guidage'),
  'avant l accord : aucune trace d écran regardé');
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.verifier(public.emploi_repondre_guidage(:'guidage', true) = 'accepte', 'Ines accepte');
  select set_config('test.guidage', :'guidage', true);
  do $$
  begin
    perform public.emploi_repondre_guidage(current_setting('test.guidage')::uuid, false);
    raise exception 'ÉCHEC — une demande déjà acceptée a reçu une seconde réponse';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
commit;
select public.verifier(
  (select guide = :'chef' and frere = :'ines' and accepte_le > now() - interval '5 seconds'
     from public.guidage_emploi where id = :'guidage'),
  'la trace : Chef a regardé l écran d Ines, à l instant');

\echo '— le signe de vie du guide ne part que s il regarde'
update public.guidage_emploi set vu_guide_le = now() - interval '60 seconds', vu_frere_le = now() - interval '60 seconds'
 where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.verifier((select etat = 'accepte' from public.emploi_guidage()), 'le guidage vit encore');
commit;
select public.verifier(
  (select vu_guide_le < now() - interval '50 seconds' and vu_frere_le < now() - interval '50 seconds'
     from public.guidage_emploi where id = :'guidage'),
  'un guide qui ne regarde pas ne donne aucun signe de vie, et ne touche pas à celui du frère');
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.emploi_guidage(true);
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.emploi_guidage();
commit;
select public.verifier(
  (select vu_guide_le > now() - interval '5 seconds' and vu_frere_le > now() - interval '5 seconds'
     from public.guidage_emploi where id = :'guidage'),
  'le guide qui regarde et le frère donnent chacun le leur');

\echo '— le frère arrête : terminé, lisible vingt secondes, puis plus rien'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.verifier(public.emploi_terminer_guidage(), 'Ines arrête');
  select public.verifier(not public.emploi_terminer_guidage(), 'rien à arrêter une seconde fois');
  select public.verifier(
    (select etat = 'termine' and clos_par_moi from public.emploi_guidage()),
    'Ines lit « terminé », par elle');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.verifier(
    (select etat = 'termine' and not clos_par_moi from public.emploi_guidage(true)),
    'Chef lit « terminé », par l autre');
commit;
update public.guidage_emploi set clos_le = now() - interval '30 seconds' where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.verifier((select count(*) from public.emploi_guidage(true)) = 0, 'trente secondes après, plus rien');
commit;

\echo '— une demande que le guide retire est annulée ; que le frère écarte, refusée'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
  select public.verifier(public.emploi_terminer_guidage(), 'Chef retire sa demande');
commit;
select public.verifier(
  (select etat = 'annule' and accepte_le is null from public.guidage_emploi order by demande_le desc, clos_le desc limit 1),
  'la demande retirée est « annulée », sans trace d écran regardé');
update public.guidage_emploi set clos_le = now() - interval '30 seconds';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
commit;
select id as guidage from public.guidage_emploi where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.verifier(public.emploi_repondre_guidage(:'guidage', false) = 'refuse', 'Ines refuse');
commit;
select public.verifier(
  (select count(*) from public.guidage_emploi where accepte_le is not null) = 1,
  'un refus n ajoute aucune trace : il n y a toujours qu un écran regardé');
update public.guidage_emploi set clos_le = now() - interval '30 seconds';

\echo '— l expiration : demande sans réponse, guide parti, frère muet'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
commit;
select id as guidage from public.guidage_emploi where etat = 'demande' \gset
update public.guidage_emploi set demande_le = now() - interval '3 minutes' where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.verifier(
    (select etat = 'expire' and not clos_par_moi from public.emploi_guidage()),
    'la demande restée sans réponse a expiré');
  select set_config('test.guidage', :'guidage', true);
  do $$
  begin
    perform public.emploi_repondre_guidage(current_setting('test.guidage')::uuid, true);
    raise exception 'ÉCHEC — une demande expirée a été acceptée';
  exception when object_not_in_prerequisite_state then null;
  end
  $$;
commit;
update public.guidage_emploi set clos_le = now() - interval '30 seconds';

-- Un guidage accepté, puis le guide cesse de regarder.
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
commit;
select id as guidage from public.guidage_emploi where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.emploi_repondre_guidage(:'guidage', true);
commit;
update public.guidage_emploi set vu_guide_le = now() - interval '100 seconds' where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.verifier((select etat = 'expire' from public.emploi_guidage()),
    'le guide ne regarde plus depuis 100 secondes : le guidage s éteint');
commit;
update public.guidage_emploi set clos_le = now() - interval '30 seconds';

-- Un guidage accepté, puis le frère ne donne plus signe.
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
commit;
select id as guidage from public.guidage_emploi where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.emploi_repondre_guidage(:'guidage', true);
commit;
update public.guidage_emploi set vu_frere_le = now() - interval '3 minutes' where id = :'guidage';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.verifier((select etat = 'expire' from public.emploi_guidage(true)),
    'le frère est muet depuis trois minutes : le guidage s éteint');
commit;
update public.guidage_emploi set clos_le = now() - interval '30 seconds';

\echo '— le droit disparaît : EMPLOI retirée au frère, puis le guide qui n est plus administrateur'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
commit;
select id as guidage from public.guidage_emploi where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.emploi_repondre_guidage(:'guidage', true);
commit;
delete from public.profil_commission where profil_id = :'ines' and commission = 'emploi';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.verifier((select etat = 'expire' from public.emploi_guidage(true)),
    'Ines n a plus EMPLOI : le guidage s éteint');
  select public.verifier(
    (select count(*) from public.emploi_freres_a_guider() where profil_id = 'cccccccc-0155-0000-0000-00000000000c') = 0,
    'et elle n est plus dans la liste de Chef');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000c"}';
  select public.verifier((select count(*) from public.emploi_guidage()) = 0, 'sans EMPLOI : plus aucun guidage lisible');
commit;
insert into public.profil_commission (profil_id, commission) values (:'ines', 'emploi') on conflict do nothing;
update public.guidage_emploi set clos_le = now() - interval '30 seconds';

-- Aude guide Paul, puis redevient référente : elle ne guide plus personne.
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000b"}';
  select public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000d');
commit;
select id as guidage from public.guidage_emploi where etat = 'demande' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000d"}';
  select public.emploi_repondre_guidage(:'guidage', true);
commit;
update public.profil set role = 'referent' where id = :'aude';
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000d"}';
  select public.verifier((select etat = 'expire' from public.emploi_guidage()),
    'Aude n est plus administratrice : le guidage s éteint');
commit;
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000b"}';
  select public.verifier((select count(*) from public.emploi_freres_a_guider()) = 0, 'et sa liste est vide');
commit;
update public.profil set role = 'admin' where id = :'aude';

\echo '— la conservation : un jour sans accord, douze mois pour un écran regardé'
-- Trois guidages acceptés au fil du test, et des demandes sans suite.
update public.guidage_emploi set clos_le = now() - interval '2 days';
update public.guidage_emploi set clos_le = now() - interval '13 months'
 where id = (select id from public.guidage_emploi where accepte_le is not null order by demande_le limit 1);
select count(*) as traces from public.guidage_emploi
 where accepte_le is not null and clos_le > now() - interval '12 months' \gset
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  select public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000b');
commit;
select public.verifier(
  (select count(*) from public.guidage_emploi where accepte_le is null and etat not in ('demande', 'accepte')) = 0,
  'les demandes sans accord closes depuis plus d un jour sont parties');
select public.verifier(
  (select count(*) from public.guidage_emploi where accepte_le is not null) = :traces and :traces >= 3,
  'les écrans regardés depuis moins de douze mois restent ; celui de treize mois est parti');

\echo '— la table est fermée au navigateur, anon n appelle rien, les fonctions internes non plus'
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"cccccccc-0155-0000-0000-00000000000a"}';
  do $$
  begin
    perform 1 from public.guidage_emploi;
    raise exception 'ÉCHEC — la table des guidages est lisible du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.peut_guider_dans_emploi('cccccccc-0155-0000-0000-00000000000a', 'cccccccc-0155-0000-0000-00000000000c');
    raise exception 'ÉCHEC — peut_guider_dans_emploi s appelle du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.est_la_dans_emploi('cccccccc-0155-0000-0000-00000000000c');
    raise exception 'ÉCHEC — est_la_dans_emploi s appelle du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.clore_guidages_d_emploi_perimes();
    raise exception 'ÉCHEC — le ménage s appelle du navigateur';
  exception when insufficient_privilege then null;
  end
  $$;
commit;
begin;
  set local role anon;
  do $$
  begin
    perform public.emploi_guidage();
    raise exception 'ÉCHEC — anon a lu un guidage';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.emploi_freres_a_guider();
    raise exception 'ÉCHEC — anon a lu la liste des frères à guider';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.emploi_demander_guidage('cccccccc-0155-0000-0000-00000000000c');
    raise exception 'ÉCHEC — anon a demandé un écran';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.emploi_repondre_guidage('cccccccc-0155-0000-0000-00000000000c', true);
    raise exception 'ÉCHEC — anon a répondu à une demande';
  exception when insufficient_privilege then null;
  end
  $$;
  do $$
  begin
    perform public.emploi_terminer_guidage();
    raise exception 'ÉCHEC — anon a arrêté un guidage';
  exception when insufficient_privilege then null;
  end
  $$;
commit;

-- Rien ne reste derrière ce test : ni guidage, ni présence.
delete from public.guidage_emploi;
update public.profil set connecte_depuis = null, vu_le = null where id::text like 'cccccccc-0155-%';

\o
\echo '0155 : tout est passé'
