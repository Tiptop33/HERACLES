-- Tests de la migration 0121_civilite_sur_la_page_du_candidat.sql.
--
-- Une loge, Tarbes-0121, et Nina, candidate reliée à son compte : elle voit
-- sa civilité sur sa page, la choisit, la change, l'efface — et ne peut pas
-- en inventer une.
--
-- Données fabriquées : aucune personne réelle.

\set ON_ERROR_STOP on
\o /dev/null

\set nina   'aaaaaaaa-0121-0000-0000-000000000001'
\set c_nina 'cccccccc-0121-0000-0000-000000000001'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'nina', 'nina0121@example.org', '{"role":"chercheur","nom":"Essai","prenom":"Nina"}')
on conflict do nothing;

insert into public.loge (bubble_id, nom) values ('loge-0121-tarbes', 'Tarbes — 0121')
on conflict (bubble_id) do nothing;
select id as tarbes from public.loge where bubble_id = 'loge-0121-tarbes' \gset

insert into public.candidat (id, loge_id, numero, nom, prenom, email, profil_id) values
  (:'c_nina', :'tarbes', 1211, 'ESSAI', 'Nina', 'nina0121@example.org', :'nina')
on conflict do nothing;

\o
\echo '— Nina choisit sa civilité sur sa page'
begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"' || :'nina' || '"}', true);

  select public.verifier(public.mon_dossier() = :'c_nina'::uuid, 'Nina retrouve son dossier');

  select public.verifier(
    (select (f ? 'civilite') and f ->> 'civilite' is null
       from (select public.ma_fiche_de_candidat() as f) x),
    'sa page rend la civilité, vide tant qu''elle ne l''a pas choisie');

  select public.modifier_ma_fiche_de_candidat('civilite', 'Madame');
  select public.verifier(
    (select public.ma_fiche_de_candidat() ->> 'civilite') = 'Madame',
    'elle choisit Madame');

  select public.modifier_ma_fiche_de_candidat('civilite', ' ');
  select public.verifier(
    (select public.ma_fiche_de_candidat() ->> 'civilite') is null,
    'elle peut la laisser vide');
commit;

\echo '— une civilité inventée est refusée'
do $$
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0121-0000-0000-000000000001"}', true);
  begin
    perform public.modifier_ma_fiche_de_candidat('civilite', 'Mademoiselle');
    raise exception 'ÉCHEC — une civilité inventée a été acceptée';
  exception when check_violation then
    raise notice '  ok — la page refuse une civilité inconnue';
  end;
end
$$;

select public.verifier(
  (select civilite is null from public.candidat where id = :'c_nina'::uuid),
  'le refus n''a rien enregistré');
