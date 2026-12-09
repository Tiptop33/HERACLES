import { z } from 'zod';
import { lireCorps, retourAvecCode } from '@/lib/formulaire';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Effacer un parrain, à sa demande (migration 0129). **Réservé à
 * l'administration.**
 *
 * Un `POST` de formulaire HTML, comme l'effacement d'un compte : la fenêtre de
 * confirmation doit marcher avant qu'aucune ligne de script ne soit chargée.
 * Le parrain est désigné par l'une de ses lignes de parrainage, jamais par son
 * adresse — une adresse n'a rien à faire dans une URL ni dans un journal.
 *
 * Même ordre que partout : la session, le droit métier, puis la base. Pas de
 * clé service_role : `effacer_un_parrain()` est appelée sous la session, et
 * refait elle-même le contrôle d'administrateur.
 *
 * L'issue revient à la page par un code (`retourAvecCode`), jamais par un
 * message.
 */

const Effacement = z.object({
  ligne: z.uuid("Ce parrain n'est pas reconnu."),
});

const PAGE = '/espace/parrains';

export async function POST(requete: Request) {
  try {
    return await effacer(requete);
  } catch (souci) {
    console.error('[parrains] échec inattendu de l’effacement', souci);
    return retourAvecCode(requete, PAGE, { erreur: 'echec' });
  }
}

async function effacer(requete: Request) {
  const lu = Effacement.safeParse(await lireCorps(requete));
  if (!lu.success) return retourAvecCode(requete, PAGE, { erreur: 'absent' });

  // 1. La session.
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return retourAvecCode(requete, '/connexion', {});

  // 2. Le droit métier. La RLS ne laisse lire que son propre profil.
  const { data: profil } = await supabase.from('profil').select('role').single();
  if (profil?.role !== 'admin') return retourAvecCode(requete, PAGE, { erreur: 'droit' });

  // 3. La base, sous la session : elle revérifie le droit.
  const { data, error } = await supabase.rpc('effacer_un_parrain', { ligne: lu.data.ligne });
  if (error) {
    if (error.code === '42501') return retourAvecCode(requete, PAGE, { erreur: 'droit' });
    if (error.code === 'P0002') return retourAvecCode(requete, PAGE, { erreur: 'absent' });
    // Jamais l'adresse au journal : l'identifiant de la ligne suffit.
    console.error('[parrains] effacement refusé', lu.data.ligne, error.code);
    return retourAvecCode(requete, PAGE, { erreur: 'echec' });
  }

  const issue = (Array.isArray(data) ? data[0] : data) as { a_un_compte?: boolean } | null;
  return retourAvecCode(requete, PAGE, {
    efface: issue?.a_un_compte ? 'compte' : 'oui',
  });
}
