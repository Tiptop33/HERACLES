-- 0152_visio_des_accompagnants.sql
-- La visioconférence des frères de la commission ACCOMPAGNANTS (demande de
-- Ludo, 14 décembre 2026) : les frères se réunissent en vidéo, à plusieurs,
-- dans une salle de la commission ou d'un département.
--
-- Ce que ça change :
--   * `accompagnants_salles_de_visio()` : les salles que la personne
--     connectée peut rejoindre ;
--   * `accompagnants_entrer_en_visio(salle)` : si cette salle lui est ouverte,
--     qui elle est — son compte, son prénom, son nom, et si elle a une photo.
--     L'application s'en sert pour signer un laissez-passer au serveur vidéo
--     (`docs/visio.md`) : le nom affiché en réunion vient de la base, jamais
--     de l'écran.
--
-- Les salles, fixées une fois pour toutes comme les départements (0133) :
--   * « commission » — tous les frères ;
--   * une par département (« 33 », « 40 », « 47 », « 64pb », « 64b ») — les
--     frères qui y ont un rôle (pilote, parrain, coach, expert), et qui
--     dirige la commission.
--
-- Qui : les frères seulement — `accompagnants.est_frere()`, comme pour le chat
-- (0146) et les frères connectés (0139). Un candidat n'a aucune salle ; un
-- frère retiré n'en a plus.
--
-- Aucune table : rien de la réunion n'est écrit en base — ni l'image, ni la
-- voix, ni qui est entré, ni quand. Le serveur vidéo ne garde rien non plus.
-- La base reste seule juge de qui entre où ; l'application ne signe que ce
-- qu'elle lui rend.
--
-- Rien n'est lu ni écrit dans EMPLOI.

-- ---------------------------------------------------------------------------
-- 1. Les salles ouvertes à un compte
-- ---------------------------------------------------------------------------
-- Une seule règle, lue par les deux fonctions publiques : l'écran qui liste et
-- la porte qui laisse entrer ne peuvent pas diverger.
create or replace function accompagnants.salles_de_visio(compte uuid)
returns table (code text, rang int)
language sql stable security definer set search_path = public as $$
  select 'commission'::text, 0
   where accompagnants.est_frere(compte)
  union all
  select d.code, d.rang
    from (values ('33', 1), ('40', 2), ('47', 3), ('64pb', 4), ('64b', 5)) as d (code, rang)
   where accompagnants.est_frere(compte)
     and (accompagnants.dirige(compte)
          or exists (select 1 from accompagnants.membre m
                      where m.profil_id = compte
                        and m.role <> 'candidat'
                        and m.departement = d.code))
$$;

revoke all on function accompagnants.salles_de_visio(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Lister ses salles
-- ---------------------------------------------------------------------------
-- La commission d'abord, puis les départements dans l'ordre de la commission.
-- Pour qui n'est pas un frère : rien.
create or replace function public.accompagnants_salles_de_visio()
returns table (code text)
language sql stable security definer set search_path = public as $$
  select s.code
    from accompagnants.salles_de_visio(auth.uid()) s
   where auth.uid() is not null
   order by s.rang
$$;

revoke all on function public.accompagnants_salles_de_visio() from public, anon;
grant execute on function public.accompagnants_salles_de_visio() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Entrer dans une salle
-- ---------------------------------------------------------------------------
-- Une ligne si la salle est ouverte à la personne connectée, aucune sinon —
-- salle d'un autre département, salle inconnue, candidat, compte sans session.
-- Rien n'est écrit : entrer n'est pas inscrit au journal.
--
-- `a_photo` suit la règle de la route des photos (0139) : elle sert la photo
-- d'un frère à un frère, et tous ceux d'une salle le sont.
create or replace function public.accompagnants_entrer_en_visio(la_salle text)
returns table (profil_id uuid, prenom text, nom text, a_photo boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.prenom, p.nom,
         exists (select 1 from accompagnants.photo ph where ph.profil_id = p.id)
    from public.profil p
   where p.id = auth.uid()
     and exists (select 1 from accompagnants.salles_de_visio(auth.uid()) s where s.code = la_salle)
$$;

revoke all on function public.accompagnants_entrer_en_visio(text) from public, anon;
grant execute on function public.accompagnants_entrer_en_visio(text) to authenticated, service_role;
