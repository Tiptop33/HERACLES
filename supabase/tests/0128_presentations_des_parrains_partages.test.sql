-- Tests de la migration 0128_presentations_des_parrains_partages.sql.
--
-- Loge Eauze-0128. Deux parrains de Bubble qui ont présenté plusieurs
-- candidats, comme on en a relevé douze :
--
--   * Pat a présenté Ana (2025), Ben puis Col (le même jour, 2026). Sa fiche
--     a été modifiée pour la dernière fois une minute avant la création de
--     Col : la présentation est celle de Col. NUM-CANDIT-PARRAIN désigne
--     Ana, et 0123 lui avait donc donné la présentation de Col.
--   * Quy a présenté Dia et Eli, longtemps après la dernière modification de
--     sa fiche, qui ne désigne personne : impossible de dire de qui elle
--     parle, personne ne la reçoit.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

-- Le test de 0123 rejoue 0123 seule (#218), ce qui remet en place sa version
-- de `deverser_parrains_bubble()`. Sur le serveur, toutes les migrations se
-- rejouent dans l'ordre et 0128 passe après : la rejouer ici rend cet état.
\ir ../migrations/0128_presentations_des_parrains_partages.sql

\set c_ana 'cccccccc-0128-0000-0000-000000000001'
\set c_ben 'cccccccc-0128-0000-0000-000000000002'
\set c_col 'cccccccc-0128-0000-0000-000000000003'
\set c_dia 'cccccccc-0128-0000-0000-000000000004'
\set c_eli 'cccccccc-0128-0000-0000-000000000005'
\set c_fay 'cccccccc-0128-0000-0000-000000000006'

insert into public.loge (bubble_id, nom) values ('loge-0128-eauze', 'Eauze — 0128')
on conflict (bubble_id) do nothing;
select id as eauze from public.loge where bubble_id = 'loge-0128-eauze' \gset

insert into public.candidat (id, bubble_id, loge_id, numero, nom, prenom, parrain_bubble_id, cree_le) values
  (:'c_ana', 'cand-0128-ana', :'eauze', 1271, 'ANA', 'Ana', 'par-0128-pat', '2025-03-01 10:00+00'),
  (:'c_ben', 'cand-0128-ben', :'eauze', 1272, 'BEN', 'Ben', 'par-0128-pat', '2026-04-27 07:40+00'),
  (:'c_col', 'cand-0128-col', :'eauze', 1273, 'COL', 'Col', 'par-0128-pat', '2026-04-27 08:58+00'),
  (:'c_dia', 'cand-0128-dia', :'eauze', 1274, 'DIA', 'Dia', 'par-0128-quy', '2025-12-02 14:52+00'),
  (:'c_eli', 'cand-0128-eli', :'eauze', 1275, 'ELI', 'Eli', 'par-0128-quy', '2025-12-10 16:10+00'),
  (:'c_fay', 'cand-0128-fay', :'eauze', 1276, 'FAY', 'Fay', 'par-0128-sol', '2026-01-05 09:00+00')
on conflict do nothing;

insert into public.bubble_brut (type_bubble, bubble_id, donnees) values
  ('parrain', 'par-0128-pat', '{"_id":"par-0128-pat","NOM":"PAT","EMAIL PARRAIN":"pat0127@example.org",
     "NUM-CANDIT-PARRAIN":"cand-0128-ana",
     "Created Date":"2025-02-28T10:00:00.000Z","Modified Date":"2026-04-27T08:57:00.000Z",
     "CM":"Oui","DEVOILER":"Non","URGENCE":5,"URGENCE MOTIVE":"Loyer impayé","LIEN PARENTE":"Voisin"}'),
  ('parrain', 'par-0128-quy', '{"_id":"par-0128-quy","NOM":"QUY","EMAIL PARRAIN":"quy0127@example.org",
     "Created Date":"2025-11-26T10:00:00.000Z","Modified Date":"2026-01-06T10:00:00.000Z",
     "URGENCE":3,"LIEN PARENTE":"Ami"}'),
  ('parrain', 'par-0128-sol', '{"_id":"par-0128-sol","NOM":"SOL","EMAIL PARRAIN":"sol0127@example.org",
     "Created Date":"2026-01-04T10:00:00.000Z","Modified Date":"2026-03-01T10:00:00.000Z",
     "URGENCE":2}')
on conflict (type_bubble, bubble_id) do update set donnees = excluded.donnees;

-- L'état que 0123 a laissé sur le serveur : des lignes reprises, non revues,
-- et la présentation de Col posée chez Ana — dont un référent a corrigé
-- depuis le motif.
insert into public.parrainage (loge_id, candidat_id, parrain_email, presente_le, bubble_id)
values
  (:'eauze', :'c_ana', 'pat0127@example.org', now(), 'par-0128-pat'),
  (:'eauze', :'c_ben', 'pat0127@example.org', now(), 'par-0128-pat'),
  (:'eauze', :'c_col', 'pat0127@example.org', now(), 'par-0128-pat'),
  (:'eauze', :'c_dia', 'quy0127@example.org', now(), 'par-0128-quy'),
  (:'eauze', :'c_eli', 'quy0127@example.org', now(), 'par-0128-quy')
on conflict do nothing;

update public.candidat
   set connait_appartenance = 'Oui', peut_se_devoiler = 'Non', urgence = 5,
       urgence_motif = 'Motif corrigé par le référent', lien_parente = 'Voisin'
 where id = :'c_ana'::uuid;

\o
\echo '— À quel candidat la présentation se rapporte'
select public.verifier(
  public.candidat_de_la_presentation_bubble('par-0128-pat') = :'c_col'::uuid,
  'Pat : Col, créé une minute après la dernière modification — et non Ana, que la fiche désigne');
select public.verifier(
  public.candidat_de_la_presentation_bubble('par-0128-quy') is null,
  'Quy : aucun candidat créé autour de la modification, aucun désigné — personne');
select public.verifier(
  public.candidat_de_la_presentation_bubble('par-0128-sol') = :'c_fay'::uuid,
  'Sol : son seul candidat, quelle que soit la date');

\echo '— La revue de ce que 0123 a écrit'
select * from public.revoir_les_presentations_bubble() \gset r_
select public.verifier(:r_completes >= 1 and :r_retires >= 1, 'une présentation donnée, une retirée');

select public.verifier(
  (select connait_appartenance = 'Oui' and peut_se_devoiler = 'Non' and urgence = 5
          and urgence_motif = 'Loyer impayé' and lien_parente = 'Voisin'
     from public.candidat where id = :'c_col'::uuid),
  'Col reçoit la présentation qui le décrit');
select public.verifier(
  (select connait_appartenance is null and peut_se_devoiler is null and urgence is null
          and lien_parente is null
     from public.candidat where id = :'c_ana'::uuid),
  'Ana perd ce qui n''était pas à elle');
select public.verifier(
  (select urgence_motif = 'Motif corrigé par le référent' from public.candidat where id = :'c_ana'::uuid),
  'mais garde le motif qu''un référent a corrigé');
select public.verifier(
  (select urgence is null and lien_parente is null from public.candidat where id = :'c_ben'::uuid),
  'Ben : rien — sa présentation a été écrasée dans Bubble');
select public.verifier(
  (select count(*) from public.candidat
    where id in (:'c_dia'::uuid, :'c_eli'::uuid) and urgence is not null) = 0,
  'Dia et Eli : rien, faute de pouvoir dire de qui parle la fiche');

select public.verifier(
  (select count(*) from public.parrainage
    where bubble_id = 'par-0128-pat' and modifie_le is not null) = 0,
  'la revue ne date pas les lignes dans le tableau des parrains');

\echo '— Une fois seulement'
update public.candidat set urgence = null where id = :'c_col'::uuid;
select * from public.revoir_les_presentations_bubble() \gset r2_
select public.verifier(:r2_revues = 0, 'second passage : rien à revoir');
select public.verifier(
  (select urgence is null from public.candidat where id = :'c_col'::uuid),
  'une case vidée ensuite ne se remplit pas');

\echo '— La reprise suit la règle'
select public.deverser_parrains_bubble();
select public.verifier(
  (select urgence = 2 and presentation_revue_le is not null
     from public.candidat c join public.parrainage p on p.candidat_id = c.id
    where c.id = :'c_fay'::uuid),
  'Fay, reprise maintenant : sa présentation, et une ligne déjà marquée revue');
select * from public.revoir_les_presentations_bubble() \gset r3_
select public.verifier(:r3_revues = 0, 'la ligne neuve n''est pas revue une seconde fois');

\echo '— Fermé'
select public.verifier(
  not has_function_privilege('authenticated', 'public.revoir_les_presentations_bubble()', 'execute')
  and not has_function_privilege('authenticated', 'public.candidat_de_la_presentation_bubble(text)', 'execute'),
  'ni un référent ni un visiteur ne les appelle');

\echo '— Rejouer 0060, 0123 et 0128 sur une base qui porte ces lignes'
\o /dev/null
\ir ../migrations/0060_candidat_sans_parrain.sql
\ir ../migrations/0123_parrains_repris_de_bubble.sql
\ir ../migrations/0128_presentations_des_parrains_partages.sql
\o
select public.verifier(
  (select urgence is null from public.candidat where id = :'c_ana'::uuid)
  and (select urgence is null from public.candidat where id = :'c_col'::uuid),
  'après le rejeu : rien n''est revenu, ni chez Ana ni chez Col');
