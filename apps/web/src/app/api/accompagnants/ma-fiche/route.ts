import { NextResponse } from 'next/server';
import { z } from 'zod';
import { mesCommissions } from '@/lib/commissions-serveur';
import { origine } from '@/lib/formulaire';
import { telephoneFacultatif } from '@/lib/parrainage';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Le stylo de sa propre ligne (demande de Ludo, 14 décembre 2026) : un frère
 * connecté corrige SA fiche — prénom, nom, téléphone, adresse e-mail. La
 * photo a sa propre route (`/api/accompagnants/photo`).
 *
 *   * prénom, nom, téléphone : sa fiche `public.profil`, écrite avec sa
 *     session, sous la RLS qui n'autorise que la sienne (comme « Mon compte ») ;
 *   * l'adresse : c'est l'identifiant de connexion. Elle change par
 *     l'authentification, AVEC confirmation : un lien part à la nouvelle
 *     adresse, et rien ne change tant qu'il n'a pas été ouvert. Une faute de
 *     frappe ne ferme donc jamais la porte.
 *
 * L'adresse ne change ici que pour un compte qui n'a que la commission
 * Accompagnants : pour un compte qui sert aussi à EMPLOI (ou à une autre
 * commission), changer l'identifiant changerait aussi sa connexion là-bas.
 * Il le demande alors à l'administrateur. Rien d'EMPLOI n'est lu ni écrit.
 */

const Fiche = z.object({
  prenom: z.string().trim().min(1, 'Le prénom est requis.').max(80, 'Le prénom est trop long.'),
  nom: z.string().trim().min(1, 'Le nom est requis.').max(80, 'Le nom est trop long.'),
  telephone: telephoneFacultatif(40).refine((v) => v !== undefined, {
    message: 'Le téléphone est requis.',
  }),
  email: z.string().trim().toLowerCase().pipe(z.email("L'adresse e-mail n'est pas valide.")),
});

const refus = (statut: number, erreur: string, champ: string | null = null) =>
  NextResponse.json({ erreur, champ }, { status: statut });

export async function PATCH(requete: Request) {
  try {
    const lu = Fiche.safeParse(await requete.json().catch(() => null));
    if (!lu.success) {
      const souci = lu.error.issues[0];
      return refus(
        400,
        souci?.message ?? 'Formulaire invalide.',
        typeof souci?.path?.[0] === 'string' ? souci.path[0] : null,
      );
    }

    // 1. La session.
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return refus(401, 'Session expirée. Reconnectez-vous.');

    // 2. Le droit : être de la commission. La RLS de `profil` fait le reste.
    const commissions = await mesCommissions();
    if (!commissions.includes('accompagnants')) return refus(403, 'Vous n’êtes pas de la commission.');

    const { prenom, nom, telephone, email } = lu.data;
    const { error } = await supabase.from('profil').update({ prenom, nom, telephone }).eq('id', user.id);
    if (error) return refus(400, 'L’enregistrement a échoué. Réessayez.');

    // 3. L'adresse, seulement si elle change.
    if (email === (user.email ?? '').toLowerCase()) return NextResponse.json({ ok: true, adresse: 'inchangee' });

    if (commissions.some((c) => c !== 'accompagnants')) {
      return refus(
        409,
        'Votre adresse sert aussi à une autre commission d’HERACLES : demandez son changement à l’administrateur. Le reste est enregistré.',
        'email',
      );
    }

    const suite = encodeURIComponent('/commission/accompagnants');
    const { error: souciAdresse } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: `${origine(requete)}/auth/callback?suite=${suite}` },
    );
    if (souciAdresse) {
      // Message neutre : ne jamais dire si l'adresse a déjà un compte.
      console.error('[accompagnants/ma-fiche] changement d’adresse refusé', souciAdresse.code ?? souciAdresse.status);
      return refus(400, 'Cette adresse ne peut pas être enregistrée. Le reste est enregistré.', 'email');
    }
    return NextResponse.json({ ok: true, adresse: 'a-confirmer' });
  } catch (souci) {
    console.error('[accompagnants/ma-fiche] échec inattendu', souci);
    return refus(503, 'Le service est momentanément indisponible. Réessayez dans un instant.');
  }
}
