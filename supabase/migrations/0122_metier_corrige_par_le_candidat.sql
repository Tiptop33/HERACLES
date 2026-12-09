-- ---------------------------------------------------------------------------
-- 0122 — le métier que le candidat corrige sur sa page se voit partout
--
-- Ce que ça change : quand le candidat change son métier sur sa page,
-- `modifier_ma_fiche_de_candidat` écrit aussi `metier_libelle`, la colonne
-- reprise de Bubble.
--
-- Pourquoi : l'en-tête de la fiche que voient les référents, la liste et les
-- documents de la commission lisent `metier_libelle` avant `emploi_recherche`.
-- Seul le second changeait : la fiche gardait le métier de Bubble. La route
-- de correction des référents fait de même depuis la PR 214.
--
-- Même fonction que 0121, même signature, mêmes droits : seule la branche
-- du métier s'ajoute. Une reprise Bubble rejouée réécrit `metier_libelle`
-- avec ce que porte Bubble, comme les autres champs communs.
-- ---------------------------------------------------------------------------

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
  elsif champ = 'emploi_recherche' then
    -- Le métier tient dans deux colonnes : celle-ci et `metier_libelle`
    -- (reprise de Bubble), que l'en-tête de la fiche, la liste et les
    -- documents lisent en premier. Les deux suivent (0122).
    update public.candidat set emploi_recherche = v, metier_libelle = v where id = dossier;
  else
    execute format('update public.candidat set %I = $1 where id = $2', champ) using v, dossier;
  end if;
end
$$;

revoke all on function public.modifier_ma_fiche_de_candidat(text, text) from public, anon;
grant execute on function public.modifier_ma_fiche_de_candidat(text, text) to authenticated;
