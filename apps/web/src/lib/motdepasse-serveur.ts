import { envoyerCourriel } from './courriel';
import { courrielDeReinitialisation, lienDeReinitialisation } from './motdepasse';
import { autoriserUnLien } from './page-candidat';
import { supabaseAdmin } from './supabase-admin';
import { supabaseServer } from './supabase-server';

/**
 * Le lien « Mot de passe oublié », côté serveur.
 *
 * Pourquoi HERACLES l'envoie lui-même : le lien de GoTrue passait par un
 * échange PKCE, lié au navigateur qui l'avait demandé (le « vérificateur »
 * restait dans un de ses cookies). Ouvert ailleurs — le téléphone qui lit le
 * courriel, un autre navigateur, une fenêtre privée refermée —, il échouait
 * toujours, et la personne retombait sur l'écran de connexion. Il échouait
 * aussi quand une messagerie l'avait ouvert pour le vérifier : le jeton,
 * à usage unique, était consommé avant le clic.
 *
 * C'est le schéma du lien de connexion des candidats
 * (`envoyerUnLienDeConnexion`) : GoTrue fabrique le jeton, HERACLES l'envoie
 * par Brevo, et le jeton n'est consommé qu'au moment d'enregistrer le
 * nouveau mot de passe (`/api/nouveau-mot-de-passe`).
 */

const journalDesLiens = new Map<string, number[]>();

/**
 * Fabriquer et envoyer le lien. Ne dit jamais si l'adresse a un compte : la
 * route répond la même chose dans tous les cas, et appelle ceci après sa
 * réponse (`after`), pour que la durée ne le trahisse pas non plus.
 *
 * La clé `service_role` sert ici sans session, par nature : qui a oublié son
 * mot de passe n'en a pas. Elle ne fait que ce que faisait GoTrue sur sa route
 * publique `/recover` — fabriquer un jeton et l'adresser au titulaire de
 * l'adresse, à lui seul. `generateLink` de type `recovery` ne crée aucun
 * compte : une adresse inconnue reçoit un refus, et rien ne part.
 */
export async function envoyerUnLienDeReinitialisation(adresse: string, racine: string): Promise<void> {
  // Le plafond que GoTrue tenait sur `/recover` : sans lui, ce formulaire
  // servirait à inonder une boîte, et à vider le quota de Brevo.
  if (!autoriserUnLien(journalDesLiens, adresse, Date.now())) {
    console.warn('[mot-de-passe-oublie] plafond atteint pour une adresse');
    return;
  }

  const { data, error } = await supabaseAdmin().auth.admin.generateLink({ type: 'recovery', email: adresse });
  const jeton = data?.properties?.hashed_token;
  if (error || !jeton) {
    // 404 : aucune adresse de ce nom. C'est le cas ordinaire d'une faute de
    // frappe, pas une panne — on ne le journalise pas (l'adresse non plus).
    if (error?.status !== 404) console.error('[mot-de-passe-oublie] lien non fabriqué', error?.status, error?.code);
    return;
  }

  const issue = await envoyerCourriel({
    a: adresse,
    ...courrielDeReinitialisation(lienDeReinitialisation(racine, jeton)),
  });
  if (!issue.envoye) console.warn('[mot-de-passe-oublie] courriel non envoyé', issue.raison);
}

/**
 * L'ancien chemin, gardé pour un poste où l'envoi par Brevo n'est pas réglé
 * (`BREVO_API_KEY` absente) : GoTrue envoie lui-même, par son SMTP. Le lien ne
 * s'ouvre alors que dans le navigateur qui l'a demandé — c'est la limite qui a
 * fait abandonner ce chemin en service.
 */
export async function envoyerParGoTrue(adresse: string, racine: string): Promise<void> {
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.resetPasswordForEmail(adresse, {
    redirectTo: `${racine}/auth/callback?suite=${encodeURIComponent('/nouveau-mot-de-passe')}`,
  });
  // La personne ne l'apprend pas (cela dirait si l'adresse est inscrite),
  // mais le journal, lui, doit le dire : c'était une panne muette.
  if (error) console.warn('[mot-de-passe-oublie] GoTrue a refusé l’envoi', error.status, error.code);
}
