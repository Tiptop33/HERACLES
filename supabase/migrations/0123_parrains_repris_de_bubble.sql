-- ---------------------------------------------------------------------------
-- 0123 — les parrains de Bubble, sur la fiche des candidats repris
--
-- Ce que ça change : la fiche d'un candidat venu de Bubble montre enfin qui
-- l'a présenté — le nom du parrain, son téléphone, sa loge — et, quand Bubble
-- les a gardés, le lien de parenté, l'appartenance connue, « peut se
-- dévoiler » et l'urgence. Jusqu'ici, seule l'adresse du parrain apparaissait.
--
-- POURQUOI ILS MANQUAIENT
--
-- Dans Bubble, `PARRAIN-candidat` pointe vers un type à part, `parrain` — une
-- fiche par présentation, 102 en tout. La reprise le cherchait parmi les
-- référents (type `user`) et n'y trouvait rien : « 104 sans correspondance »
-- à chaque passage. Les fiches `parrain`, elles, sont recopiées telles quelles
-- dans `bubble_brut` depuis le 7 août. Rien n'est perdu : il reste à les
-- déplier, et Bubble n'a pas à répondre pour cela.
--
-- OÙ ELLES VONT
--
-- Dans `parrainage` (0057), la table qui porte déjà le type PARRAIN pour les
-- dossiers ouverts dans HERACLES : la fiche du candidat (0104, 0120) y lit le
-- parrain qui l'a présenté. Une ligne par couple (fiche `parrain`, candidat) :
-- un même parrain a pu présenter plusieurs candidats — 12 l'ont fait.
--
-- Correspondance des champs Bubble :
--
--   NOM, PRENOM            → parrain_nom, parrain_prenom
--   EMAIL PARRAIN          → parrain_email
--   TELEPHONE              → parrain_telephone. Bubble le range en NOMBRE : le
--                            0 de tête est perdu. Neuf chiffres reçoivent leur
--                            0, onze chiffres commençant par 33 leur « + » ;
--                            le déclencheur de 0064 l'écrit ensuite
--                            « 06 12 34 56 78 ». Le reste est laissé tel quel.
--   LOGE PARRAIN           → parrain_loge, en clair : le nom de la loge de
--                            Guyenne et Gascogne (0094) ou, à défaut, celui de
--                            l'annuaire des loges recopié dans bubble_brut.
--   Created By             → envoye_par, le référent qui l'a invité.
--   Created Date           → cree_le ; presente_le prend la date d'ouverture
--                            du dossier, qui est le moment de la présentation.
--   CM, DEVOILER, URGENCE, URGENCE MOTIVE, LIEN PARENTE
--                          → les colonnes de présentation du CANDIDAT (0057).
--
-- LA PRÉSENTATION NE VA QU'AU BON CANDIDAT
--
-- La fiche `parrain` ne garde qu'une présentation. Quand le parrain en a fait
-- plusieurs, elle porte la dernière, et rien ne dit à quel candidat elle se
-- rapporte — sauf `NUM-CANDIT-PARRAIN`, quand il est renseigné. La
-- présentation va donc au candidat que ce champ désigne, ou au candidat
-- unique du parrain ; jamais, au hasard, à tous. Le nom, le téléphone et la
-- loge, eux, sont ceux du parrain : ils valent pour chacun de ses candidats.
--
-- HERACLES FAIT FOI
--
-- * La présentation ne remplit que des cases vides, et une seule fois : à la
--   création de la ligne. Une case qu'un référent a vidée ne revient pas au
--   déploiement suivant.
-- * Un candidat qui a déjà un parrainage saisi dans HERACLES n'en reçoit pas
--   de Bubble.
-- * Les lignes reprises ne sont pas des invitations : pas de jeton, et le
--   tableau de suivi de « Nouveau candidat » (`parrainages_de_ma_loge`) comme
--   le renvoi du lien au candidat (`renvoyer_le_lien_du_candidat`) les
--   ignorent. Ces deux écrans restent ce qu'ils étaient.
-- * `candidat.parrain_id` n'est pas touché : il ouvre le dossier au parrain
--   au sens de la RLS (0057), et ce droit ne se donne pas par une reprise.
--
-- Rejouable : la migration déplie une fois, puis chaque déploiement ou
-- reprise (`reprendre-bubble.sh`, passe 8) ne fait que rafraîchir le nom, le
-- téléphone et la loge des lignes déjà reprises.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. Une ligne de parrainage venue de Bubble
-- ---------------------------------------------------------------------------
alter table public.parrainage add column if not exists bubble_id text;

comment on column public.parrainage.bubble_id is
  'L''identifiant de la fiche `parrain` de Bubble dont la ligne est reprise. '
  'Null pour un parrainage ouvert dans HERACLES. Une ligne reprise n''est pas '
  'une invitation : elle n''a pas de jeton.';

create unique index if not exists parrainage_bubble_unique
  on public.parrainage (bubble_id, candidat_id)
  where bubble_id is not null;

-- La contrainte de 0060 exige un jeton dès qu'il y a une adresse de parrain.
-- Une ligne reprise a l'adresse sans le jeton : c'est le troisième cas.
alter table public.parrainage
  drop constraint if exists parrainage_designe_quelquun;
alter table public.parrainage
  add constraint parrainage_designe_quelquun
  check (
    (parrain_email is not null and jeton_parrain_empreinte is not null)
    or (parrain_email is null and candidat_id is not null)
    or (bubble_id is not null and candidat_id is not null)
  );

-- ---------------------------------------------------------------------------
-- 2. Le téléphone que Bubble a rangé en nombre
-- ---------------------------------------------------------------------------
create or replace function public.telephone_de_bubble(valeur text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when chiffres is null or chiffres = '' then null
    -- 612345678 : le 0 national perdu.
    when length(chiffres) = 9  then '0' || chiffres
    -- 33612345678 : l'indicatif sans son « + ».
    when length(chiffres) = 11 and chiffres like '33%' then '+' || chiffres
    else chiffres
  end
  from (
    select case
      -- Un nombre JSON : 612345678, voire 612345678.0.
      when btrim(valeur) ~ '^[0-9]+(\.0+)?$' then split_part(btrim(valeur), '.', 1)
      else nullif(btrim(valeur), '')
    end as chiffres
  ) n
$$;

comment on function public.telephone_de_bubble(text) is
  'Rend son 0 (ou son +) à un numéro que Bubble a stocké en nombre.';

-- ---------------------------------------------------------------------------
-- 3. Déplier les fiches `parrain`
-- ---------------------------------------------------------------------------
create or replace function public.deverser_parrains_bubble()
returns table (
  /** Fiches `parrain` présentes dans bubble_brut. */
  fiches                    bigint,
  /** Lignes de parrainage écrites — créées ou rafraîchies. */
  deverses                  bigint,
  /** Parmi elles, celles qui n'existaient pas. */
  crees                     bigint,
  /** Candidats dont la présentation a été complétée. */
  presentations             bigint,
  /** Candidats laissés de côté : un parrainage HERACLES les couvre déjà. */
  deja_dans_heracles        bigint,
  /** Candidats laissés de côté : ni leur fiche ni le parrain ne donnent de loge. */
  sans_loge                 bigint,
  /** Candidats dont le PARRAIN-candidat ne désigne aucune fiche `parrain`. */
  sans_fiche                bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  n_fiches     bigint;
  n_ecrits     bigint;
  n_crees      bigint;
  n_present    bigint;
  n_heracles   bigint;
  n_sans_loge  bigint;
  n_sans_fiche bigint;
begin
  select count(*) into n_fiches
    from public.bubble_brut b where b.type_bubble = 'parrain';

  -- Les couples (fiche parrain, candidat), et ce qu'il faut pour les écrire.
  create temporary table if not exists pg_temp.parrain_repris (
    bubble_id       text,
    candidat_id     uuid,
    loge_id         uuid,
    d               jsonb,
    sa_presentation boolean
  ) on commit drop;
  truncate pg_temp.parrain_repris;

  insert into pg_temp.parrain_repris
  select b.bubble_id,
         c.id,
         coalesce(c.loge_id, lr.id),
         b.donnees,
         -- La présentation : au candidat que la fiche désigne, ou au seul
         -- candidat du parrain.
         coalesce(
           nullif(btrim(b.donnees->>'NUM-CANDIT-PARRAIN'), '') = c.bubble_id,
           nullif(btrim(b.donnees->>'NUM-CANDIT-PARRAIN'), '') is null
             and (select count(*) from public.candidat c2
                   where c2.parrain_bubble_id = b.bubble_id) = 1,
           false)
    from public.bubble_brut b
    join public.candidat c on c.parrain_bubble_id = b.bubble_id
    left join public.loge lr on lr.bubble_id = b.donnees->>'LOGE REFERENT PARRAIN'
   where b.type_bubble = 'parrain'
     -- Un parrainage saisi dans HERACLES l'emporte.
     and not exists (
       select 1 from public.parrainage x
        where x.candidat_id = c.id and x.bubble_id is null);

  with posee as (
    insert into public.parrainage as p
      (loge_id, envoye_par, parrain_email, parrain_nom, parrain_prenom,
       parrain_telephone, parrain_loge, presente_le, candidat_id, cree_le,
       bubble_id)
    select r.loge_id,
           u.id,
           coalesce(nullif(lower(btrim(r.d->>'EMAIL PARRAIN')), ''),
                    nullif(lower(btrim(c.parrain_email)), '')),
           nullif(btrim(r.d->>'NOM'), ''),
           nullif(btrim(r.d->>'PRENOM'), ''),
           public.telephone_de_bubble(r.d->>'TELEPHONE'),
           coalesce(nullif(btrim(ldr.nom), ''),
                    nullif(btrim(lb.donnees->>'NOM_LOGES'), '')),
           coalesce(c.cree_le, (r.d->>'Created Date')::timestamptz, now()),
           r.candidat_id,
           coalesce((r.d->>'Created Date')::timestamptz, now()),
           r.bubble_id
      from pg_temp.parrain_repris r
      join public.candidat c on c.id = r.candidat_id
      left join public.referent u on u.bubble_id = r.d->>'Created By'
      left join public.loge_du_reseau ldr on ldr.bubble_id = r.d->>'LOGE PARRAIN'
      left join public.bubble_brut lb
             on lb.type_bubble = 'loges' and lb.bubble_id = r.d->>'LOGE PARRAIN'
     where r.loge_id is not null
    on conflict (bubble_id, candidat_id) where bubble_id is not null do update
       set parrain_email     = excluded.parrain_email,
           parrain_nom       = excluded.parrain_nom,
           parrain_prenom    = excluded.parrain_prenom,
           parrain_telephone = excluded.parrain_telephone,
           parrain_loge      = excluded.parrain_loge,
           envoye_par        = coalesce(excluded.envoye_par, p.envoye_par)
    returning p.candidat_id, p.bubble_id, (xmax = 0) as neuve
  ),
  -- La présentation, et l'adresse du parrain si la fiche ne l'avait pas :
  -- seulement à la création de la ligne, et seulement dans les cases vides.
  presentee as (
    update public.candidat c
       set lien_parente         = coalesce(c.lien_parente,
                                    case when r.sa_presentation
                                         then nullif(btrim(r.d->>'LIEN PARENTE'), '') end),
           connait_appartenance = coalesce(c.connait_appartenance,
                                    case when r.sa_presentation
                                          and btrim(r.d->>'CM') in ('Oui', 'Non')
                                         then btrim(r.d->>'CM') end),
           peut_se_devoiler     = coalesce(c.peut_se_devoiler,
                                    case when r.sa_presentation
                                          and btrim(r.d->>'DEVOILER') in ('Oui', 'Non')
                                         then btrim(r.d->>'DEVOILER') end),
           urgence              = coalesce(c.urgence,
                                    case when r.sa_presentation
                                          and btrim(r.d->>'URGENCE') ~ '^[0-5](\.0+)?$'
                                         then round((r.d->>'URGENCE')::numeric)::smallint end),
           urgence_motif        = coalesce(c.urgence_motif,
                                    case when r.sa_presentation
                                         then nullif(btrim(r.d->>'URGENCE MOTIVE'), '') end),
           parrain_email        = coalesce(c.parrain_email,
                                    nullif(lower(btrim(r.d->>'EMAIL PARRAIN')), ''))
      from posee
      join pg_temp.parrain_repris r
        on r.candidat_id = posee.candidat_id and r.bubble_id = posee.bubble_id
     where c.id = posee.candidat_id
       and posee.neuve
    returning c.id
  )
  select (select count(*) from posee),
         (select count(*) from posee where neuve),
         (select count(*) from presentee)
    into n_ecrits, n_crees, n_present;

  select count(*) into n_heracles
    from public.candidat c
    join public.bubble_brut b on b.type_bubble = 'parrain' and b.bubble_id = c.parrain_bubble_id
   where exists (select 1 from public.parrainage x
                  where x.candidat_id = c.id and x.bubble_id is null);

  select count(*) into n_sans_loge
    from pg_temp.parrain_repris r where r.loge_id is null;

  select count(*) into n_sans_fiche
    from public.candidat c
   where c.parrain_bubble_id is not null
     and not exists (select 1 from public.bubble_brut b
                      where b.type_bubble = 'parrain' and b.bubble_id = c.parrain_bubble_id);

  return query select n_fiches, n_ecrits, n_crees, n_present,
                      n_heracles, n_sans_loge, n_sans_fiche;
end;
$$;

comment on function public.deverser_parrains_bubble() is
  'Déplie les fiches `parrain` de Bubble (bubble_brut) dans `parrainage`, pour '
  'les candidats repris. Rejouable. Réservée à l''exploitation — la reprise '
  'l''appelle, l''application jamais.';

-- Même discipline que `deverser_taches_bubble()` (0023) : une opération de
-- reprise, que ni un référent ni un administrateur n'appelle.
revoke all on function public.deverser_parrains_bubble() from public, anon, authenticated;
grant execute on function public.deverser_parrains_bubble() to service_role;

revoke all on function public.telephone_de_bubble(text) from public, anon, authenticated;
grant execute on function public.telephone_de_bubble(text) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Le tableau de suivi ne montre que les invitations
--    Identique à 0057, à une ligne près : `p.bubble_id is null`. Sans elle,
--    une centaine de dossiers repris envahiraient le tableau de « Nouveau
--    candidat », à l'état « Attend le candidat ».
-- ---------------------------------------------------------------------------
create or replace function public.parrainages_de_ma_loge()
returns table (
  id                        uuid,
  parrain_email             text,
  parrain_nom               text,
  envoye_par_nom            text,
  cree_le                   timestamptz,
  relance_le                timestamptz,
  presente_le               timestamptz,
  candidat_id               uuid,
  candidat_nom              text,
  candidature_completee_le  timestamptz,
  etat                      text
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
         p.parrain_email,
         nullif(btrim(coalesce(p.parrain_prenom, '') || ' ' || coalesce(p.parrain_nom, '')), ''),
         nullif(btrim(coalesce(r.prenom, '') || ' ' || coalesce(r.nom, '')), ''),
         p.cree_le, p.relance_le, p.presente_le,
         p.candidat_id,
         nullif(btrim(coalesce(c.prenom, '') || ' ' || coalesce(c.nom, '')), ''),
         c.candidature_completee_le,
         case
           when p.revoque_le is not null                         then 'revoque'
           when p.presente_le is null and p.parrain_expire_le <= now() then 'expire'
           when p.presente_le is null                            then 'attente_parrain'
           when c.candidature_completee_le is not null           then 'complete'
           when p.candidat_expire_le <= now()                    then 'expire'
           else 'attente_candidat'
         end
    from public.parrainage p
    left join public.referent r on r.id = p.envoye_par
    left join public.candidat c on c.id = p.candidat_id
   where p.loge_id = public.ma_loge()
     and p.bubble_id is null
   order by p.cree_le desc
   limit 100
$$;

revoke all on function public.parrainages_de_ma_loge() from public, anon;
grant execute on function public.parrainages_de_ma_loge() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Le lien du candidat ne se renvoie pas par une ligne reprise
--    Identique à 0061, à deux lignes près : `bubble_id is null`. Un dossier
--    de Bubble n'avait pas de lien à renvoyer ; il n'en a toujours pas.
-- ---------------------------------------------------------------------------
create or replace function public.renvoyer_le_lien_du_candidat(le_candidat uuid, empreinte text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  la_loge      uuid := public.ma_loge();
  fiche        public.candidat%rowtype;
  sans_parrain boolean;
begin
  if public.referent_courant() is null or la_loge is null then
    raise exception 'Aucune loge rattachée à ce compte'
      using errcode = 'insufficient_privilege';
  end if;

  if empreinte is null or empreinte !~ '^[0-9a-f]{64}$' then
    raise exception 'Empreinte de jeton invalide' using errcode = 'invalid_parameter_value';
  end if;

  select * into fiche from public.candidat c where c.id = le_candidat;
  if not found or fiche.loge_id is distinct from la_loge
     or fiche.candidature_completee_le is not null or fiche.email is null then
    return null;
  end if;

  update public.parrainage
     set jeton_candidat_empreinte = empreinte,
         candidat_expire_le       = now() + interval '30 days'
   where candidat_id = le_candidat
     and revoque_le is null
     and bubble_id is null;

  if not found then
    return null;
  end if;

  select bool_and(p.parrain_email is null) into sans_parrain
    from public.parrainage p
   where p.candidat_id = le_candidat
     and p.revoque_le is null
     and p.bubble_id is null;

  return jsonb_build_object(
    'email',        fiche.email,
    'prenom',       fiche.prenom,
    'loge_nom',     (select l.nom from public.loge l where l.id = la_loge),
    'sans_parrain', coalesce(sans_parrain, false)
  );
end;
$$;

revoke all on function public.renvoyer_le_lien_du_candidat(uuid, text) from public, anon;
grant execute on function public.renvoyer_le_lien_du_candidat(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Déplier tout de suite ce que bubble_brut contient déjà
--    Sur le serveur, les 102 fiches y sont depuis le 7 août : le déploiement
--    suffit, sans attendre une reprise. Sur une base vide, rien ne se passe.
-- ---------------------------------------------------------------------------
do $$
begin
  perform public.deverser_parrains_bubble();
end
$$;
