import { NextResponse } from 'next/server';
import { z } from 'zod';
import { lireCorps, origine } from '@/lib/formulaire';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Retirer un frère de la commission ACCOMPAGNANTS, ou annuler son invitation.
 *
 * La fenêtre de confirmation est un formulaire HTML : la route répond par une
 * redirection vers l'accueil de la commission, qui affiche le résultat. Même
 * ordre que partout : la session, puis la fonction de la base, appelée au nom
 * de la personne connectée, qui refait tout le contrôle (migration 0134).
 * Seule la case ACCOMPAGNANTS peut partir : le compte et ses autres
 * commissions ne sont pas touchés.
 */

const Retrait = z.object({
  id: z.uuid(),
  // L'onglet d'où l'on vient, pour y revenir : « Inviter un Frère » par défaut,
  // ou « Parrains » (corbeille de l'onglet, 14 décembre 2026).
  retour: z.enum(['inviter', 'parrains', 'coachs', 'experts']).optional(),
});

const CODES: Record<string, string> = {
  '42501': 'droit',
  '23514': 'soi',
  P0002: 'absent',
  // Un parrain qui suit encore un candidat ne part pas (0145).
  '55000': 'suit',
};

export async function POST(requete: Request) {
  let onglet: 'inviter' | 'parrains' | 'coachs' | 'experts' = 'inviter';
  const vers = (resultat: string) => {
    const adresse = new URL('/commission/accompagnants', origine(requete));
    // On revient sur l'onglet d'où l'on est parti.
    adresse.searchParams.set('onglet', onglet);
    adresse.searchParams.set('retrait', resultat);
    return NextResponse.redirect(adresse, 303);
  };

  try {
    const lu = Retrait.safeParse(await lireCorps(requete));
    if (!lu.success) return vers('absent');
    onglet = lu.data.retour ?? 'inviter';

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.redirect(new URL('/connexion', origine(requete)), 303);

    const { data, error } = await supabaseAdmin().rpc('accompagnants_retirer', {
      emetteur: user.id,
      cible: lu.data.id,
    });
    if (error) return vers(CODES[error.code ?? ''] ?? 'echec');
    return vers(data === 'invitation' ? 'invitation' : 'membre');
  } catch (souci) {
    console.error('[accompagnants/retirer] échec inattendu', souci);
    return vers('echec');
  }
}
