-- 0138_cv_et_lettre_des_accompagnants.sql
-- Le CV et la lettre de motivation du candidat ACCOMPAGNANTS, joints à son
-- dossier d'engagement (dossier papier V7 : « Merci de joindre votre CV
-- actualisé »).
--
-- Ce que ça change :
--   * un seau de stockage privé `accompagnants`, distinct du seau `documents`
--     d'EMPLOI : aucun fichier n'est partagé entre les deux commissions
--     (consigne de Ludo, 12 décembre 2026) ;
--   * `accompagnants.piece_jointe` : un CV et une lettre au plus par dossier ;
--     un nouveau dépôt remplace l'ancien ;
--   * le CV devient obligatoire pour envoyer le dossier ; la lettre reste
--     facultative ;
--   * le dossier complet (`dossier_complet`) liste ses pièces, que le pilote
--     ouvre depuis « Dossiers des candidats ».
--
-- Le seau n'a aucune policy : seul le serveur y lit et y écrit, avec la clé
-- service_role, APRÈS que les fonctions ci-dessous ont vérifié le droit de
-- l'appelant. Le chemin est fixé par le serveur (jamais tiré du nom du
-- fichier) et la base refuse tout chemin hors du dossier.

-- ---------------------------------------------------------------------------
-- 1. Le seau, privé — seulement sur une vraie pile Supabase (pas le harnais)
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('accompagnants', 'accompagnants', false, 10485760)
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. La table
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.piece_jointe (
  id                uuid primary key default gen_random_uuid(),
  accompagnement_id uuid not null references accompagnants.accompagnement (id) on delete cascade,
  genre             text not null check (genre in ('cv', 'lettre')),
  nom               text not null check (length(nom) between 1 and 120),
  chemin            text not null,
  format            text not null check (format in ('pdf', 'doc', 'docx', 'odt', 'rtf', 'jpg', 'png', 'webp')),
  taille            int  not null check (taille between 1 and 10485760),
  depose_le         timestamptz not null default now(),
  constraint piece_jointe_chemin_du_dossier check (chemin like accompagnement_id::text || '/%')
);

comment on table accompagnants.piece_jointe is
  'CV et lettre de motivation d''un candidat ACCOMPAGNANTS (seau « accompagnants »). Sans rapport avec EMPLOI.';

create unique index if not exists piece_jointe_une_par_genre on accompagnants.piece_jointe (accompagnement_id, genre);

alter table accompagnants.piece_jointe enable row level security;
revoke all on accompagnants.piece_jointe from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Le CV devient obligatoire ; le dossier complet liste ses pièces
-- ---------------------------------------------------------------------------
create or replace function accompagnants.manques(acc uuid)
returns text[] language plpgsql stable security definer set search_path = public as $$
declare
  a accompagnants.accompagnement%rowtype;
  d accompagnants.dossier_engagement%rowtype;
  m text[] := '{}';
begin
  select * into a from accompagnants.accompagnement where id = acc;
  select * into d from accompagnants.dossier_engagement where accompagnement_id = acc;
  if cardinality(a.parcours) = 0 then m := m || 'Choisir au moins un parcours'::text; end if;
  if 'rebondir'    = any(a.parcours) and d.metier_rebondir is null       then m := m || 'Rebondir : le métier concerné'::text; end if;
  if 'diversifier' = any(a.parcours) and d.metier_recherche is null      then m := m || 'Se diversifier : le métier recherché'::text; end if;
  if 'creer'       = any(a.parcours) and d.activite_a_creer is null      then m := m || 'Créer : l''activité envisagée'::text; end if;
  if 'optimiser'   = any(a.parcours) and d.difficulte_rencontree is null then m := m || 'Optimiser : la difficulté rencontrée'::text; end if;
  if d.lieu_residence is null then m := m || 'Lieu de résidence'::text; end if;
  if d.projet_resume  is null then m := m || 'Le projet en quelques mots'::text; end if;
  if d.attentes       is null then m := m || 'Vos attentes'::text; end if;
  if not exists (select 1 from accompagnants.piece_jointe p where p.accompagnement_id = acc and p.genre = 'cv') then
    m := m || 'Joindre votre CV'::text;
  end if;
  if not accompagnants.charte_signee(acc) then m := m || 'Signer la charte'::text; end if;
  return m;
end
$$;

create or replace function accompagnants.dossier_complet(acc uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', a.id,
    'etat', a.etat,
    'departement', a.departement,
    'parcours', to_jsonb(a.parcours),
    'soumis_le', a.soumis_le,
    'valide_le', a.valide_le,
    'motif_renvoi', a.motif_renvoi,
    'candidat', jsonb_build_object('prenom', p.prenom, 'nom', p.nom, 'email', u.email),
    'champs', to_jsonb(d) - 'accompagnement_id' - 'maj_le',
    'charte', jsonb_build_object('numero', (accompagnants.charte_en_vigueur()).numero,
                                 'texte', (accompagnants.charte_en_vigueur()).texte),
    'charte_signee', accompagnants.charte_signee(a.id),
    'manques', to_jsonb(accompagnants.manques(a.id)),
    -- Le chemin ne sort jamais : l'écran ne connaît que l'identifiant.
    'pieces', coalesce((select jsonb_agg(jsonb_build_object(
                          'id', pj.id, 'genre', pj.genre, 'nom', pj.nom, 'format', pj.format,
                          'taille', pj.taille, 'depose_le', pj.depose_le) order by pj.genre)
                          from accompagnants.piece_jointe pj where pj.accompagnement_id = a.id), '[]'::jsonb))
    from accompagnants.accompagnement a
    join accompagnants.dossier_engagement d on d.accompagnement_id = a.id
    join public.profil p on p.id = a.candidat_id
    join auth.users u on u.id = a.candidat_id
   where a.id = acc
$$;

revoke all on function accompagnants.manques(uuid), accompagnants.dossier_complet(uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Le candidat dépose ou retire sa pièce, tant que le dossier est en cours
-- ---------------------------------------------------------------------------
-- Le dossier du candidat qui appelle, s'il peut encore le modifier.
create or replace function accompagnants.mon_dossier_modifiable()
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  acc uuid := accompagnants.mon_accompagnement(auth.uid());
begin
  if acc is null or not accompagnants.est_candidat_de(auth.uid(), acc) then
    raise exception 'Seul le candidat joint ses pièces à son dossier.' using errcode = 'insufficient_privilege';
  end if;
  if (select a.etat from accompagnants.accompagnement a where a.id = acc) <> 'dossier' then
    raise exception 'Votre dossier est envoyé : il ne se modifie plus.' using errcode = 'object_not_in_prerequisite_state';
  end if;
  return acc;
end
$$;

revoke all on function accompagnants.mon_dossier_modifiable() from public, anon, authenticated;

-- Le dossier où déposer : le serveur en tire le chemin du fichier.
create or replace function public.accompagnants_mon_dossier_pour_depot()
returns uuid language sql volatile security definer set search_path = public as $$
  select accompagnants.mon_dossier_modifiable()
$$;

-- Enregistrer la pièce que le serveur vient de déposer dans le seau. Renvoie
-- l'identifiant, et le chemin de la pièce remplacée (à retirer du seau), s'il
-- y en avait une.
create or replace function public.accompagnants_deposer_piece(
  le_genre text, le_nom text, le_chemin text, le_format text, la_taille int)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  acc uuid := accompagnants.mon_dossier_modifiable();
  ancien text;
  nouvel uuid;
  nom_propre text;
begin
  if le_genre not in ('cv', 'lettre') then
    raise exception 'Pièce inconnue.' using errcode = 'invalid_parameter_value';
  end if;
  if le_chemin is null or le_chemin not like acc::text || '/%' or le_chemin like '%..%' then
    raise exception 'Chemin refusé.' using errcode = 'insufficient_privilege';
  end if;
  nom_propre := left(btrim(coalesce(le_nom, '')), 120);
  if nom_propre = '' then nom_propre := case le_genre when 'cv' then 'CV' else 'Lettre de motivation' end; end if;

  select p.chemin into ancien from accompagnants.piece_jointe p
   where p.accompagnement_id = acc and p.genre = le_genre for update;
  delete from accompagnants.piece_jointe p where p.accompagnement_id = acc and p.genre = le_genre;

  insert into accompagnants.piece_jointe (accompagnement_id, genre, nom, chemin, format, taille)
  values (acc, le_genre, nom_propre, le_chemin, le_format, la_taille)
  returning id into nouvel;
  update accompagnants.accompagnement set maj_le = now() where id = acc;
  return jsonb_build_object('id', nouvel, 'ancien', ancien);
end
$$;

-- Retirer sa pièce. Renvoie le chemin à retirer du seau.
create or replace function public.accompagnants_retirer_piece(la_piece uuid)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  acc uuid := accompagnants.mon_dossier_modifiable();
  chemin_retire text;
begin
  delete from accompagnants.piece_jointe p where p.id = la_piece and p.accompagnement_id = acc
  returning p.chemin into chemin_retire;
  if chemin_retire is null then
    raise exception 'Pièce introuvable.' using errcode = 'no_data_found';
  end if;
  return chemin_retire;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Ouvrir une pièce : le candidat la sienne, le pilote de son département
--    (ou qui dirige la commission) celles des dossiers qu'il suit
-- ---------------------------------------------------------------------------
create or replace function public.accompagnants_piece_a_ouvrir(la_piece uuid)
returns table (nom text, chemin text, format text)
language sql stable security definer set search_path = public as $$
  select p.nom, p.chemin, p.format
    from accompagnants.piece_jointe p
   where p.id = la_piece
     and (accompagnants.est_candidat_de(auth.uid(), p.accompagnement_id)
          or accompagnants.suit_le_dossier(auth.uid(), p.accompagnement_id))
$$;

-- ---------------------------------------------------------------------------
-- 6. Les droits : rien pour anon, l'écran pour authenticated
-- ---------------------------------------------------------------------------
revoke all on function public.accompagnants_mon_dossier_pour_depot(),
  public.accompagnants_deposer_piece(text, text, text, text, int),
  public.accompagnants_retirer_piece(uuid), public.accompagnants_piece_a_ouvrir(uuid)
  from public, anon;

grant execute on function public.accompagnants_mon_dossier_pour_depot(),
  public.accompagnants_deposer_piece(text, text, text, text, int),
  public.accompagnants_retirer_piece(uuid), public.accompagnants_piece_a_ouvrir(uuid)
  to authenticated, service_role;
