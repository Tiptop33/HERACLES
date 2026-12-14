-- 0145_chat_des_accompagnants.sql
-- Le chat des frères de la commission ACCOMPAGNANTS (demande du 14 décembre
-- 2026) : un bouton en bas à droite de l'espace ouvre un fil de discussion
-- commun à tous les frères.
--
-- Ce que ça change :
--   * `accompagnants.message_du_chat` : un message par ligne — qui l'a
--     écrit, le texte (2 000 caractères au plus), l'instant ;
--   * `accompagnants_chat(apres)` : les cent derniers messages, ou ceux qui
--     suivent le dernier que l'écran connaît (l'écran interroge toutes les
--     cinq secondes tant que le chat est ouvert et visible) ;
--   * `accompagnants_ecrire_au_chat(texte)` : poster un message.
--
-- Qui : les frères seulement (responsable, pilote, parrain, coach, expert,
-- administrateur qui a la case) — `accompagnants.est_frere()`, comme pour les
-- frères connectés (0139). Un candidat ne lit ni n'écrit rien ; un frère
-- retiré perd l'accès, ses messages restent sous son nom.
--
-- Conservation : un message de plus de douze mois est supprimé à chaque
-- nouveau message (pas de tâche planifiée à maintenir). Les messages d'un
-- compte supprimé partent avec lui, comme sa présence et ses connexions.
--
-- Tout passe par les fonctions ; la table est fermée. Rien n'est lu ni écrit
-- dans EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. La table
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.message_du_chat (
  id       bigint generated always as identity primary key,
  auteur   uuid not null references public.profil (id) on delete cascade,
  texte    text not null,
  ecrit_le timestamptz not null default now(),
  constraint message_du_chat_texte check (char_length(btrim(texte)) between 1 and 2000)
);

create index if not exists message_du_chat_par_date on accompagnants.message_du_chat (ecrit_le);

comment on table accompagnants.message_du_chat is
  'Chat des frères de la commission ACCOMPAGNANTS. Lu et écrit seulement par les fonctions accompagnants_chat et accompagnants_ecrire_au_chat.';

alter table accompagnants.message_du_chat enable row level security;
revoke all on accompagnants.message_du_chat from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Lire le chat
-- ---------------------------------------------------------------------------
-- `apres` absent : les cent derniers messages. `apres` donné : ceux qui le
-- suivent (cent au plus), pour l'interrogation régulière de l'écran.
-- Toujours du plus ancien au plus récent. Pour qui n'est pas un frère : rien.
--
-- `a_photo` ne vaut vrai que si l'auteur est encore un frère : la route de la
-- photo (0139) ne sert que la photo d'un frère, et l'écran afficherait sinon
-- une image cassée.
create or replace function public.accompagnants_chat(apres bigint default null)
returns table (
  id bigint,
  auteur uuid,
  prenom text,
  nom text,
  a_photo boolean,
  moi boolean,
  texte text,
  ecrit_le timestamptz
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    return;
  end if;

  return query
    select d.id, d.auteur, p.prenom, p.nom,
           exists (select 1 from accompagnants.photo ph where ph.profil_id = d.auteur)
             and accompagnants.est_frere(d.auteur),
           d.auteur = auth.uid(),
           d.texte, d.ecrit_le
      from (
        select m.id, m.auteur, m.texte, m.ecrit_le
          from accompagnants.message_du_chat m
         where apres is null or m.id > apres
         order by case when apres is null then -m.id else m.id end
         limit 100
      ) d
      join public.profil p on p.id = d.auteur
     order by d.id;
end
$$;

-- ---------------------------------------------------------------------------
-- 3. Écrire au chat
-- ---------------------------------------------------------------------------
-- Renvoie l'identifiant du message. Le texte est débarrassé de ses blancs en
-- tête et en fin ; vide ou trop long, il est refusé.
create or replace function public.accompagnants_ecrire_au_chat(le_texte text)
returns bigint
language plpgsql volatile security definer set search_path = public as $$
declare
  propre text := btrim(coalesce(le_texte, ''));
  nouveau bigint;
begin
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    raise exception 'Seuls les frères de la commission écrivent au chat.' using errcode = 'insufficient_privilege';
  end if;
  if char_length(propre) = 0 then
    raise exception 'Le message est vide.' using errcode = 'check_violation';
  end if;
  if char_length(propre) > 2000 then
    raise exception 'Le message dépasse 2 000 caractères.' using errcode = 'check_violation';
  end if;

  -- La durée de conservation : douze mois.
  delete from accompagnants.message_du_chat where ecrit_le < now() - interval '12 months';

  insert into accompagnants.message_du_chat (auteur, texte) values (auth.uid(), propre)
  returning message_du_chat.id into nouveau;
  return nouveau;
end
$$;

-- ---------------------------------------------------------------------------
-- 4. Les droits : rien pour anon, l'écran pour authenticated
-- ---------------------------------------------------------------------------
revoke all on function public.accompagnants_chat(bigint), public.accompagnants_ecrire_au_chat(text)
  from public, anon;

grant execute on function public.accompagnants_chat(bigint), public.accompagnants_ecrire_au_chat(text)
  to authenticated, service_role;
