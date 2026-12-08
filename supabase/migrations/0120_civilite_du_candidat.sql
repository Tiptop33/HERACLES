-- ---------------------------------------------------------------------------
-- 0120 — la civilité du candidat
--
-- Ce que ça change : l'en-tête de la fiche dit, après le numéro, depuis quand
-- le candidat est inscrit — « Inscrit le 3 mars 2026 » ou « Inscrite le … ».
-- Pour accorder, il faut savoir : ni HERACLES ni Bubble ne portaient le genre
-- du candidat. Décision du 8 décembre 2026 : une civilité, Madame ou Monsieur,
-- plutôt que la deviner d'après le prénom (Camille, Dominique, Claude…).
--
--   1. la colonne `candidat.civilite`, facultative : vide, l'écran écrit
--      « Inscrit·e ». Rien n'est déduit pour les fiches existantes ;
--   2. `fiche_candidat` la rend, en dernière colonne. Même lecture, mêmes
--      droits que 0104 ;
--   3. `completer_sa_candidature` l'enregistre quand le candidat la donne
--      par son lien. Laissée vide, elle ne défait pas celle de la fiche.
--
-- Le référent, le parrain et l'administration la corrigent par la table,
-- donc par la RLS de 0006 et 0104 : aucun droit nouveau. La reprise de Bubble
-- ne la touche pas — elle ne met à jour que les colonnes que Bubble renseigne.
--
-- La date d'inscription est `cree_le` : la « Created Date » de Bubble pour les
-- fiches reprises, la création du dossier pour les autres.
-- ---------------------------------------------------------------------------

-- 1. La colonne -----------------------------------------------------------------
alter table public.candidat add column if not exists civilite text;

alter table public.candidat drop constraint if exists candidat_civilite_valeurs;
alter table public.candidat add constraint candidat_civilite_valeurs
  check (civilite is null or civilite in ('Madame', 'Monsieur'));

comment on column public.candidat.civilite is
  'Madame ou Monsieur, ou vide (0120). Accorde « Inscrit » / « Inscrite » sur '
  'l''en-tête de la fiche. Absente de Bubble : la reprise ne la touche pas.';

-- 2. La fiche -------------------------------------------------------------------
-- Le type de retour change : `create or replace` le refuse, d'où le `drop`.
drop function if exists public.fiche_candidat(uuid);
create function public.fiche_candidat(candidat uuid)
returns table (
  id                       uuid,
  numero                   integer,
  bubble_id                text,

  nom                      text,
  prenom                   text,
  email                    text,
  telephone                text,
  age                      integer,
  situation_familiale      text,
  ville                    text,
  code_postal              text,
  adresse                  text,

  type_emploi              text,
  emploi_recherche         text,
  mobilite_geographique    text,
  debut_stage              timestamptz,
  secteur_activite_libelle text,
  metier_libelle           text,

  formations               text,
  experiences              text,
  competences              text,
  savoir_etre              text,
  informatique             text,
  permis_vl                text,
  vehicule                 text,

  appreciation             text,
  cloture                  text,
  archive                  text,
  referent_nom             text,
  parrain_nom              text,
  loge_nom                 text,

  cv_chemin                text,
  cv_url                   text,
  cv_anonyme_chemin        text,
  cv_anonyme_url           text,
  lettre_motivation_chemin text,
  lettre_motivation_url    text,
  a_une_photo              boolean,

  cree_le                  timestamptz,
  maj_le                   timestamptz,

  modifiable               boolean,

  -- 0057 : le reste de la fiche Bubble, et la présentation par le parrain.
  a_un_referent            boolean,
  definition_emploi        text,
  fin_stage                timestamptz,
  permis_moto              text,
  permis_pl                text,
  centres_interet          text,
  parrain_email            text,
  parrain_presentateur     text,
  parrain_telephone        text,
  parrain_loge             text,
  lien_parente             text,
  connait_appartenance     text,
  peut_se_devoiler         text,
  urgence                  smallint,
  urgence_motif            text,
  presente_le              timestamptz,
  candidature_completee_le timestamptz,
  loge_id                  uuid,

  -- 0120 : Madame ou Monsieur, pour accorder « Inscrit » ou « Inscrite ».
  civilite                 text
)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.numero, c.bubble_id,
         c.nom, c.prenom, c.email, c.telephone, c.age, c.situation_familiale,
         c.ville, c.code_postal, c.adresse,
         c.type_emploi, c.emploi_recherche, c.mobilite_geographique,
         c.debut_stage, c.secteur_activite_libelle, c.metier_libelle,
         c.formations, c.experiences, c.competences, c.savoir_etre,
         c.informatique, c.permis_vl, c.vehicule,
         c.appreciation, c.cloture, c.archive,
         nullif(btrim(coalesce(r.prenom, '') || ' ' || coalesce(r.nom, '')), ''),
         nullif(btrim(coalesce(p.prenom, '') || ' ' || coalesce(p.nom, '')), ''),
         l.nom,
         c.cv_chemin, c.cv_url,
         c.cv_anonyme_chemin, c.cv_anonyme_url,
         c.lettre_motivation_chemin, c.lettre_motivation_url,
         c.photo_chemin is not null,
         c.cree_le, c.maj_le,
         -- 0104 : l'administration corrige aussi la fiche.
         coalesce(
           public.est_admin()
             or c.referent_id = public.referent_courant()
             or c.parrain_id = public.referent_courant(),
           false),
         c.referent_id is not null,
         c.definition_emploi, c.fin_stage, c.permis_moto, c.permis_pl,
         c.centres_interet, c.parrain_email,
         nullif(btrim(coalesce(pa.parrain_prenom, '') || ' ' || coalesce(pa.parrain_nom, '')), ''),
         pa.parrain_telephone, pa.parrain_loge,
         c.lien_parente, c.connait_appartenance, c.peut_se_devoiler,
         c.urgence, c.urgence_motif,
         pa.presente_le, c.candidature_completee_le,
         c.loge_id,
         c.civilite
    from public.candidat c
    left join public.referent r on r.id = c.referent_id
    left join public.referent p on p.id = c.parrain_id
    left join public.loge     l on l.id = c.loge_id
    left join lateral (
      select x.parrain_nom, x.parrain_prenom, x.parrain_telephone, x.parrain_loge, x.presente_le
        from public.parrainage x
       where x.candidat_id = c.id
       order by x.presente_le desc nulls last
       limit 1
    ) pa on true
   where c.id = candidat
     and (public.est_admin()
       or c.referent_id = public.referent_courant()
       or c.parrain_id  = public.referent_courant()
       or (c.loge_id is not null and c.loge_id in (select public.loges_visibles())))
$$;

comment on function public.fiche_candidat(uuid) is
  'La fiche telle que le poste de travail (maquette 1c) l''affiche, pour les '
  'candidats de ses loges. Lecture seule : modifier passe par la table, donc '
  'par la RLS de 0006 et 0104, ouverte au référent, au parrain et à '
  'l''administration ; `modifiable` le dit. Depuis 0057, elle rend aussi la '
  'présentation par le parrain et le reste de la fiche Bubble ; depuis 0120, '
  'la civilité.';

revoke all on function public.fiche_candidat(uuid) from public, anon;
grant execute on function public.fiche_candidat(uuid) to authenticated;


-- 3. Le lien de candidature ------------------------------------------------------
create or replace function public.completer_sa_candidature(
  empreinte text,
  fiche     jsonb,
  cv        text,
  lettre    text default null,
  photo     text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  le_parrainage public.parrainage%rowtype;
  le_candidat   public.candidat%rowtype;
  le_type       text;
  l_age         integer;
  la_civilite   text;
begin
  if fiche is null or jsonb_typeof(fiche) <> 'object' then
    raise exception 'Fiche illisible' using errcode = 'check_violation';
  end if;

  select * into le_parrainage
    from public.parrainage p
   where empreinte is not null and p.jeton_candidat_empreinte = empreinte
     for update;

  if not found or le_parrainage.revoque_le is not null
     or le_parrainage.candidat_expire_le <= now() then
    raise exception 'Ce lien ne vaut plus' using errcode = 'invalid_authorization_specification';
  end if;

  select * into le_candidat from public.candidat c where c.id = le_parrainage.candidat_id for update;
  if not found or le_candidat.candidature_completee_le is not null then
    raise exception 'Ce lien ne vaut plus' using errcode = 'invalid_authorization_specification';
  end if;

  -- Le CV et la lettre sont facultatifs ; donnés, ils ne peuvent porter que
  -- le nom que la route leur a fixé.
  if cv is not null
     and cv !~ ('^candidat/cv/' || le_candidat.id || '\.(pdf|doc|docx|odt|rtf|jpg|png|webp)$') then
    raise exception 'CV mal rangé' using errcode = 'check_violation';
  end if;

  if lettre is not null
     and lettre !~ ('^candidat/lettre/' || le_candidat.id || '\.(pdf|doc|docx|odt|rtf|jpg|png|webp)$') then
    raise exception 'Lettre mal rangée' using errcode = 'check_violation';
  end if;

  -- La photo tirée du CV : une image, sous le seul nom que la route lui fixe.
  if photo is not null
     and photo !~ ('^candidat/photo/' || le_candidat.id || '\.(jpg|png|webp)$') then
    raise exception 'Photo mal rangée' using errcode = 'check_violation';
  end if;

  -- Les quatre champs obligatoires. L'adresse électronique peut rester celle
  -- de l'invitation : elle n'est jamais vide.
  if nullif(btrim(fiche ->> 'nom'), '') is null
     or nullif(btrim(fiche ->> 'prenom'), '') is null
     or nullif(btrim(fiche ->> 'telephone'), '') is null then
    raise exception 'Le nom, le prénom et le téléphone sont obligatoires' using errcode = 'check_violation';
  end if;

  if coalesce(nullif(btrim(fiche ->> 'email'), ''), le_candidat.email) is null then
    raise exception 'L''adresse électronique est obligatoire' using errcode = 'check_violation';
  end if;

  le_type := nullif(btrim(fiche ->> 'type_emploi'), '');
  if le_type is not null and not (le_type = any (public.types_de_recherche())) then
    raise exception 'Type de recherche inconnu' using errcode = 'check_violation';
  end if;

  begin
    l_age := nullif(btrim(fiche ->> 'age'), '')::integer;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'Âge illisible' using errcode = 'check_violation';
  end;

  if l_age is not null and (l_age < 14 or l_age > 99) then
    raise exception 'Âge hors bornes' using errcode = 'check_violation';
  end if;

  -- 0120 : facultative. Laissée vide, celle que la fiche portait reste.
  la_civilite := nullif(btrim(fiche ->> 'civilite'), '');
  if la_civilite is not null and la_civilite not in ('Madame', 'Monsieur') then
    raise exception 'Civilité inconnue' using errcode = 'check_violation';
  end if;

  update public.candidat
     set civilite                 = coalesce(la_civilite, civilite),
         nom                      = upper(btrim(fiche ->> 'nom')),
         prenom                   = btrim(fiche ->> 'prenom'),
         email                    = coalesce(lower(nullif(btrim(fiche ->> 'email'), '')), email),
         telephone                = btrim(fiche ->> 'telephone'),
         age                      = l_age,
         situation_familiale      = nullif(btrim(fiche ->> 'situation_familiale'), ''),
         adresse                  = nullif(btrim(fiche ->> 'adresse'), ''),
         ville                    = nullif(btrim(fiche ->> 'ville'), ''),
         code_postal              = nullif(btrim(fiche ->> 'code_postal'), ''),
         -- Laissé vide, le type que le parrain avait choisi reste en place.
         type_emploi              = coalesce(le_type, type_emploi),
         emploi_recherche         = nullif(btrim(fiche ->> 'emploi_recherche'), ''),
         definition_emploi        = nullif(btrim(fiche ->> 'definition_emploi'), ''),
         mobilite_geographique    = nullif(btrim(fiche ->> 'mobilite_geographique'), ''),
         debut_stage              = nullif(btrim(fiche ->> 'debut_stage'), '')::date,
         fin_stage                = nullif(btrim(fiche ->> 'fin_stage'), '')::date,
         permis_vl                = nullif(btrim(fiche ->> 'permis_vl'), ''),
         permis_moto              = nullif(btrim(fiche ->> 'permis_moto'), ''),
         permis_pl                = nullif(btrim(fiche ->> 'permis_pl'), ''),
         vehicule                 = nullif(btrim(fiche ->> 'vehicule'), ''),
         formations               = nullif(btrim(fiche ->> 'formations'), ''),
         experiences              = nullif(btrim(fiche ->> 'experiences'), ''),
         competences              = nullif(btrim(fiche ->> 'competences'), ''),
         informatique             = nullif(btrim(fiche ->> 'informatique'), ''),
         savoir_etre              = nullif(btrim(fiche ->> 'savoir_etre'), ''),
         centres_interet          = nullif(btrim(fiche ->> 'centres_interet'), ''),
         cv_chemin                = cv,
         lettre_motivation_chemin = lettre,
         -- Sans photo envoyée, celle du dossier (reprise de Bubble) reste.
         photo_chemin             = coalesce(photo, photo_chemin),
         candidature_completee_le = now(),
         maj_le                   = now()
   where id = le_candidat.id;

  return le_candidat.id;
end;
$$;

comment on function public.completer_sa_candidature(text, jsonb, text, text, text) is
  'Le candidat complète sa fiche par son lien. Obligatoires : nom, prénom, '
  'téléphone, et l''adresse électronique (celle de l''invitation par défaut). '
  'Le reste est facultatif (0065) ; la photo tirée du CV aussi (0066), '
  'et la civilité (0120).';

revoke all on function public.completer_sa_candidature(text, jsonb, text, text, text) from public, anon, authenticated;
grant execute on function public.completer_sa_candidature(text, jsonb, text, text, text) to service_role;
