-- 0147_non_lus_du_chat_des_accompagnants.sql
-- La pastille des messages non lus, sur le bouton du chat des frères de la
-- commission ACCOMPAGNANTS (demande du 14 décembre 2026).
--
-- Ce que ça change :
--   * `accompagnants.lecture_du_chat` : pour chaque frère, le dernier message
--     du chat qu'il a eu sous les yeux. Une ligne par frère, rien d'autre —
--     ni l'instant, ni le détail de ce qu'il a lu ;
--   * `accompagnants_chat_lu(jusqu_a)` : l'écran, chat ouvert, signale
--     jusqu'où il a affiché. Le repère ne recule jamais ;
--   * `accompagnants_chat_non_lus()` : combien de messages des AUTRES frères
--     suivent ce repère. L'écran le demande toutes les trente secondes tant
--     que le chat est fermé et l'onglet visible.
--
-- Le repère est tenu en base, et non dans le navigateur : un message lu sur
-- l'ordinateur ne reste pas « non lu » sur la tablette ou le téléphone.
--
-- Le compte s'arrête à 100 (l'écran affiche alors « 99+ ») : un frère qui
-- n'a jamais ouvert le chat ne fait pas compter douze mois de messages toutes
-- les trente secondes.
--
-- Qui : les frères seulement, comme pour le chat (0146). Pour un candidat :
-- zéro, et rien n'est écrit. Tout passe par les fonctions ; la table est
-- fermée. Rien n'est lu ni écrit dans EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. La table
-- ---------------------------------------------------------------------------
create table if not exists accompagnants.lecture_du_chat (
  profil_id  uuid primary key references public.profil (id) on delete cascade,
  dernier_lu bigint not null default 0 check (dernier_lu >= 0)
);

comment on table accompagnants.lecture_du_chat is
  'Dernier message du chat ACCOMPAGNANTS qu''un frère a eu sous les yeux. Sert seulement à compter ses messages non lus.';

alter table accompagnants.lecture_du_chat enable row level security;
revoke all on accompagnants.lecture_du_chat from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Signaler jusqu'où l'on a lu
-- ---------------------------------------------------------------------------
-- Le repère ne recule jamais (deux écrans ouverts ne se contredisent pas) et
-- ne dépasse pas le dernier message existant : un écran ne marque pas lus des
-- messages qui ne sont pas encore écrits. Pour qui n'est pas un frère, ou
-- pour un repère absent ou négatif : rien.
create or replace function public.accompagnants_chat_lu(jusqu_a bigint)
returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  borne bigint;
begin
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    return;
  end if;
  if jusqu_a is null or jusqu_a < 0 then
    return;
  end if;
  select least(jusqu_a, coalesce(max(m.id), 0)) into borne from accompagnants.message_du_chat m;

  insert into accompagnants.lecture_du_chat (profil_id, dernier_lu) values (auth.uid(), borne)
  on conflict on constraint lecture_du_chat_pkey
  do update set dernier_lu = greatest(accompagnants.lecture_du_chat.dernier_lu, excluded.dernier_lu);
end
$$;

-- ---------------------------------------------------------------------------
-- 3. Compter ses messages non lus
-- ---------------------------------------------------------------------------
-- Ceux des autres frères, après le repère ; ses propres messages ne comptent
-- jamais. Plafonné à 100. Pour qui n'est pas un frère : zéro.
create or replace function public.accompagnants_chat_non_lus()
returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  repere bigint;
  combien integer;
begin
  if auth.uid() is null or not accompagnants.est_frere(auth.uid()) then
    return 0;
  end if;
  select l.dernier_lu into repere from accompagnants.lecture_du_chat l where l.profil_id = auth.uid();

  select count(*) into combien
    from (
      select 1
        from accompagnants.message_du_chat m
       where m.id > coalesce(repere, 0) and m.auteur <> auth.uid()
       limit 100
    ) x;
  return combien;
end
$$;

-- ---------------------------------------------------------------------------
-- 4. Les droits : rien pour anon, l'écran pour authenticated
-- ---------------------------------------------------------------------------
revoke all on function public.accompagnants_chat_lu(bigint), public.accompagnants_chat_non_lus()
  from public, anon;

grant execute on function public.accompagnants_chat_lu(bigint), public.accompagnants_chat_non_lus()
  to authenticated, service_role;
