-- 0153 — Le téléphone du candidat, aussi pour qui dirige la commission.
--
-- Ce que ça change : dans ACCOMPAGNANTS, le téléphone d'un candidat était
-- montré au pilote de son département et à sa Team (migration 0152). Il l'est
-- désormais aussi à qui dirige la commission — le responsable, et les
-- administrateurs d'HERACLES qui ont coché Accompagnants —, sur les deux mêmes
-- écrans : le dossier d'engagement et le suivi (décision de Ludo, 14 décembre
-- 2026).
--
-- Pourquoi : qui dirige la commission fait, pour tous les départements, ce que
-- fait un pilote dans le sien — valider un dossier, former une Team, proposer
-- ou décider une exclusion. Il a les mêmes raisons d'appeler le candidat, en
-- particulier là où un département n'a pas encore de pilote.
--
-- Qui ne le voit toujours pas : l'expert seulement sollicité, un pilote d'un
-- autre département, un autre candidat, un administrateur d'HERACLES qui n'a
-- pas coché Accompagnants. Ces deux lectures ne renvoient pas son numéro au
-- candidat. À son exclusion, le numéro cesse d'être montré, à tous.
--
-- Comment : une seule fonction décide — celle de 0152, redéfinie ici avec
-- `accompagnants.dirige()`. `accompagnants_suivi()` et
-- `accompagnants_dossier_du_candidat()` (0152) l'appellent et ne changent pas.
--
-- À QUI REPREND CETTE RÈGLE PLUS TARD : c'est cette migration, la dernière à
-- définir `voit_le_telephone_du_candidat()`, qui fait foi — 0152 la recrée
-- sans « qui dirige » à chaque déploiement, puis celle-ci passe. La phrase
-- dite au candidat à l'ouverture de son compte (`quiVoitLeTelephone()`,
-- `lib/accompagnants.ts`) et le registre des traitements (§ 5 quater) nomment
-- les mêmes personnes : changer l'un, c'est changer les autres.

create or replace function accompagnants.voit_le_telephone_du_candidat(compte uuid, acc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select not accompagnants.est_exclu(acc)
     and exists (select 1 from accompagnants.accompagnement a
                  where a.id = acc
                    and (accompagnants.dirige(compte)
                         or accompagnants.pilote_de(compte, a.departement)
                         or (a.etat = 'team' and accompagnants.dans_la_team(compte, acc))))
$$;

revoke all on function accompagnants.voit_le_telephone_du_candidat(uuid, uuid) from public, anon, authenticated;
