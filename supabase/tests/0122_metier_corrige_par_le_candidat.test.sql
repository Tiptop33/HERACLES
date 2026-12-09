-- Tests de la migration 0122_metier_corrige_par_le_candidat.sql.
--
-- Une loge, Pau-0122, et Léo, candidat relié à son compte, dont la fiche
-- porte encore le métier repris de Bubble : quand il change son métier sur
-- sa page, les deux colonnes suivent ; quand il l'efface, les deux se vident.
-- Les autres champs ne touchent pas au métier.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set leo   'aaaaaaaa-0122-0000-0000-000000000001'
\set c_leo 'cccccccc-0122-0000-0000-000000000001'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'leo', 'leo0122@example.org', '{"role":"chercheur","nom":"Essai","prenom":"Léo"}')
on conflict do nothing;

insert into public.loge (bubble_id, nom) values ('loge-0122-pau', 'Pau — 0122')
on conflict (bubble_id) do nothing;
select id as pau from public.loge where bubble_id = 'loge-0122-pau' \gset

insert into public.candidat (id, loge_id, numero, nom, prenom, email, profil_id,
                             emploi_recherche, metier_libelle) values
  (:'c_leo', :'pau', 1221, 'ESSAI', 'Léo', 'leo0122@example.org', :'leo',
   null, 'Maçon (Bubble)')
on conflict do nothing;

\o
\echo '— Léo change son métier sur sa page'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'leo' || '"}', true);

  select public.modifier_ma_fiche_de_candidat('ville', 'Pau');
  select public.modifier_ma_fiche_de_candidat('emploi_recherche', '  Électricien  ');
commit;

select public.verifier(
  (select emploi_recherche = 'Électricien' and metier_libelle = 'Électricien'
     from public.candidat where id = :'c_leo'::uuid),
  'le métier saisi remplace aussi celui repris de Bubble');

begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'leo' || '"}', true);
  select public.modifier_ma_fiche_de_candidat('ville', 'Lescar');
commit;

select public.verifier(
  (select metier_libelle = 'Électricien' and ville = 'Lescar'
     from public.candidat where id = :'c_leo'::uuid),
  'un autre champ ne touche pas au métier');

begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'leo' || '"}', true);
  select public.modifier_ma_fiche_de_candidat('emploi_recherche', ' ');
commit;

select public.verifier(
  (select emploi_recherche is null and metier_libelle is null
     from public.candidat where id = :'c_leo'::uuid),
  'effacé, le métier l''est dans les deux colonnes');

\echo '— un métier trop long est refusé, et rien ne change'
do $$
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0122-0000-0000-000000000001"}', true);
  begin
    perform public.modifier_ma_fiche_de_candidat('emploi_recherche', repeat('x', 201));
    raise exception 'ÉCHEC — un métier de 201 caractères a été accepté';
  exception when check_violation then
    raise notice '  ok — la page refuse un métier trop long';
  end;
end
$$;

select public.verifier(
  (select metier_libelle is null from public.candidat where id = :'c_leo'::uuid),
  'le refus n''a rien enregistré');
