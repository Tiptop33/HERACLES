import { supabaseAdmin } from './supabase-admin';
import { empreinte, fabriquerJeton } from './invitation';
import { envoyerCourriel } from './courriel';
import { LIBELLE_ROLE_ACCOMPAGNANTS, libelleDepartement, type RoleAccompagnants } from './accompagnants';

/** Ce qu'il faut pour inviter un frère, déjà validé par la route. */
export type DemandeDInvitation = {
  /** Plus demandés à l'invitation (14 décembre 2026) ; repris seulement d'une invitation annulée. */
  prenom?: string | null;
  nom?: string | null;
  email: string;
  role: RoleAccompagnants;
  departement: string | null;
  /** Facultatif. Gardé sur l'invitation, puis recopié sur la fiche si elle n'en a pas. */
  telephone?: string | null;
};

export type IssueDInvitation =
  | { ok: true; dejaInscrit: boolean; message: string }
  | { ok: false; status: number; erreur: string };

/**
 * Inviter un frère dans la commission ACCOMPAGNANTS, au nom de `emetteur`.
 *
 * À n'appeler qu'APRÈS avoir vérifié la session : `emetteur` est l'identifiant
 * de la personne connectée. Le droit est refait en base par
 * `accompagnants_inviter`, qui refuse quoi qu'il arrive.
 *
 *   * le frère n'a pas de compte ouvert : Supabase envoie le lien, qui mène à
 *     /invitation-accompagnants/<jeton> ; le compte n'ouvre que cette commission ;
 *   * il a déjà un compte HERACLES ouvert : il entre tout de suite, et un
 *     courriel le prévient.
 *
 * Sert à la fenêtre « Inviter un frère » et au bouton « Réactiver » d'une
 * invitation annulée.
 */
export async function inviterUnFrere(emetteur: string, demande: DemandeDInvitation): Promise<IssueDInvitation> {
  const { email, role } = demande;
  const prenom = demande.prenom?.trim() || null;
  const nom = demande.nom?.trim() || null;
  // Comment le nommer dans les messages : son nom s'il est connu, sinon son adresse.
  const designation = [prenom, nom].filter(Boolean).join(' ') || email;
  const departement = role === 'responsable' ? null : demande.departement;

  const jeton = fabriquerJeton();
  const admin = supabaseAdmin();
  const { data, error: souci } = await admin
    .rpc('accompagnants_inviter', {
      emetteur,
      adresse: email,
      prenom_donne: prenom,
      nom_donne: nom,
      role_vise: role,
      dep: departement,
      empreinte: empreinte(jeton),
      telephone_donne: demande.telephone ?? null,
    })
    .single<{ invitation_id: string; compte: string | null }>();

  if (souci || !data) {
    if (souci?.code === '42501') {
      return { ok: false, status: 403, erreur: 'Vous ne pouvez pas inviter avec ce rôle dans ce département.' };
    }
    return { ok: false, status: 400, erreur: "L'invitation n'a pas pu être émise." };
  }

  const racine = process.env.NEXT_PUBLIC_APP_URL ?? '';
  const quoi = `${LIBELLE_ROLE_ACCOMPAGNANTS[role]} — ${libelleDepartement(departement)}`;

  // Déjà un compte : il est entré. Un courriel le prévient, sans rien dire du
  // candidat ni de la situation de quiconque.
  if (data.compte) {
    const envoi = await envoyerCourriel({
      a: email,
      sujet: 'Accès à la commission Accompagnants',
      texte: `Bonjour${prenom ? ` ${prenom}` : ''},\n\nVous avez désormais accès à la commission Accompagnants d'HERACLES (${quoi}).\n\nConnectez-vous comme d'habitude : ${racine}/connexion`,
      lienNomme: { url: `${racine}/connexion`, libelle: 'Se connecter' },
    });
    return {
      ok: true,
      dejaInscrit: true,
      message: envoi.envoye
        ? `${designation} avait déjà un compte : il a maintenant accès à la commission, et en est prévenu par courriel.`
        : `${designation} avait déjà un compte : il a maintenant accès à la commission. Le courriel de prévenance n'a pas pu partir, prévenez-le.`,
    };
  }

  // Pas de compte ouvert : Supabase envoie le lien d'invitation (et crée le
  // compte s'il n'existe pas encore).
  const { error: souciEnvoi } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${racine}/invitation-accompagnants/${jeton}`,
    // Le prénom et le nom ne sont connus que pour une invitation reprise.
    data: prenom || nom ? { prenom, nom } : {},
  });
  if (souciEnvoi) {
    // Personne ne recevrait ce lien : on le révoque.
    await admin.rpc('accompagnants_refuser_invitation', { empreinte: empreinte(jeton) });
    return { ok: false, status: 502, erreur: "Le courriel d'invitation n'a pas pu partir." };
  }

  // Le lien ne revient jamais au navigateur : il n'existe que dans la boîte du frère invité.
  return {
    ok: true,
    dejaInscrit: false,
    message: `Invitation envoyée à ${designation === email ? email : `${designation} (${email})`}. Le lien est valable 7 jours.`,
  };
}
