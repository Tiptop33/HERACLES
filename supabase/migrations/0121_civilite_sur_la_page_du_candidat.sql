-- ---------------------------------------------------------------------------
-- 0121 — le candidat tient sa civilité sur sa page
--
-- Ce que ça change : la civilité (0120 — Madame, Monsieur, ou vide) paraît
-- sur la page du candidat, en tête du bloc « Identité et contact », et il la
-- change lui-même, comme ses autres champs. Elle accorde « Inscrit » /
-- « Inscrite » sur l'en-tête de la fiche que voient les référents.
--
--   · `ma_fiche_de_candidat` la rend ;
--   · `modifier_ma_fiche_de_candidat` l'accepte, Madame ou Monsieur ou vide.
--     La contrainte de 0120 le revérifie sur la table.
--
-- Mêmes fonctions que 0105, mêmes types de retour, mêmes droits : seules la
-- clé rendue et la ligne de contrôle s'ajoutent.
-- ---------------------------------------------------------------------------

create or replace function public.ma_fiche_de_candidat()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
           'id', c.id,
           'numero', c.numero,
           'civilite', c.civilite,
           'prenom', c.prenom,
           'nom', c.nom,
           'email', c.email,
           'telephone', c.telephone,
           'age', c.age,
           'situation_familiale', c.situation_familiale,
           'adresse', c.adresse,
           'code_postal', c.code_postal,
           'ville', c.ville,
           'type_emploi', c.type_emploi,
           'emploi_recherche', c.emploi_recherche,
           'definition_emploi', c.definition_emploi,
           'mobilite_geographique', c.mobilite_geographique,
           'debut_stage', to_char(c.debut_stage, 'YYYY-MM-DD'),
           'fin_stage', to_char(c.fin_stage, 'YYYY-MM-DD'),
           'permis_vl', c.permis_vl,
           'permis_moto', c.permis_moto,
           'permis_pl', c.permis_pl,
           'vehicule', c.vehicule,
           'formations', c.formations,
           'experiences', c.experiences,
           'competences', c.competences,
           'informatique', c.informatique,
           'savoir_etre', c.savoir_etre,
           'centres_interet', c.centres_interet,
           'a_une_photo', c.photo_chemin is not null,
           'referent', nullif(btrim(coalesce(r.prenom, '') || ' ' || coalesce(r.nom, '')), ''),
           'secteurs', public.liste_des_secteurs_du_candidat(c.id))
    from public.candidat c
    left join public.referent r on r.id = c.referent_id
   where c.id = public.mon_dossier()
$$;

comment on function public.ma_fiche_de_candidat() is
  'La fiche du candidat connecté, réduite à ce qu''il saisit lui-même (0105). '
  'Rien de l''accompagnement : ni appartenance, ni urgence, ni appréciation. '
  'Depuis 0121, la civilité.';

create or replace function public.modifier_ma_fiche_de_candidat(champ text, valeur text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  dossier uuid := public.mon_dossier();
  v       text := nullif(btrim(coalesce(valeur, '')), '');
  ok      boolean;
  debut   date;
  fin     date;
begin
  if dossier is null then
    raise exception 'Aucun dossier pour ce compte' using errcode = 'insufficient_privilege';
  end if;

  ok := case champ
    when 'civilite'              then v is null or v in ('Madame', 'Monsieur')
    when 'prenom'                then v is not null and char_length(v) <= 120
    when 'nom'                   then v is not null and char_length(v) <= 120
    when 'telephone'             then v is not null and char_length(v) <= 40
    when 'age'                   then v is null or case when v ~ '^[0-9]{1,2}$' then v::integer between 14 and 99 else false end
    when 'situation_familiale'   then v is null or v in ('Célibataire', 'Pacsé', 'Marié', 'Veuf', 'Divorcé')
    when 'adresse'               then v is null or char_length(v) <= 300
    when 'code_postal'           then v is null or v ~ '^[0-9A-Za-z -]{3,10}$'
    when 'ville'                 then v is null or char_length(v) <= 120
    when 'type_emploi'           then v is null or v in ('emploi', 'changement d''Emploi', 'stage en alternance', 'stage')
    when 'emploi_recherche'      then v is null or char_length(v) <= 200
    when 'definition_emploi'     then v is null or char_length(v) <= 2000
    when 'mobilite_geographique' then v is null or v in ('Agglomération', 'Départementale', 'Régionale', 'France', 'International')
    when 'debut_stage'           then v is null or v ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    when 'fin_stage'             then v is null or v ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    when 'permis_vl'             then v is null or v in ('Oui', 'Non')
    when 'permis_moto'           then v is null or v in ('Oui', 'Non')
    when 'permis_pl'             then v is null or v in ('Oui', 'Non')
    when 'vehicule'              then v is null or v in ('Oui', 'Non')
    when 'formations'            then v is null or char_length(v) <= 5000
    when 'experiences'           then v is null or char_length(v) <= 5000
    when 'competences'           then v is null or char_length(v) <= 3000
    when 'informatique'          then v is null or char_length(v) <= 2000
    when 'savoir_etre'           then v is null or char_length(v) <= 2000
    when 'centres_interet'       then v is null or char_length(v) <= 2000
  end;

  -- Un champ hors de la liste n'est pas « invalide » : il n'existe pas ici.
  if ok is null then
    raise exception 'Champ inconnu : %', champ using errcode = 'invalid_parameter_value';
  end if;
  -- Un jour qui a la forme d'une date sans en être une : le 30 février.
  if ok and v is not null and champ in ('debut_stage', 'fin_stage') then
    begin
      ok := to_char(v::date, 'YYYY-MM-DD') = v;
    exception when others then
      ok := false;
    end;
  end if;
  if not ok then
    raise exception 'Valeur refusée pour %', champ using errcode = 'check_violation';
  end if;

  if champ = 'age' then
    update public.candidat set age = v::integer where id = dossier;
  elsif champ in ('debut_stage', 'fin_stage') then
    execute format('update public.candidat set %I = $1::date where id = $2', champ) using v, dossier;
    select c.debut_stage::date, c.fin_stage::date into debut, fin from public.candidat c where c.id = dossier;
    if debut is not null and fin is not null and fin < debut then
      raise exception 'La fin du stage précède son début' using errcode = 'check_violation';
    end if;
  else
    execute format('update public.candidat set %I = $1 where id = $2', champ) using v, dossier;
  end if;
end
$$;

revoke all on function public.ma_fiche_de_candidat() from public, anon;
revoke all on function public.modifier_ma_fiche_de_candidat(text, text) from public, anon;
grant execute on function public.ma_fiche_de_candidat() to authenticated;
grant execute on function public.modifier_ma_fiche_de_candidat(text, text) to authenticated;
