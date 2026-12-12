import { NextResponse } from 'next/server';
import { z } from 'zod';
import { lireCorps, origine } from '@/lib/formulaire';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Effacer définitivement un frère retiré de la commission ACCOMPAGNANTS.
 *
 * La base efface la trace de son rôle, ou l'invitation annulée (0136), et
 * dit si son compte n'a plus rien
 * nulle part : aucune commission, aucun rôle d'EMPLOI (migration 0135).
 * Alors seulement, le compte est supprimé lui aussi (décision de Ludo,
 * 12 décembre 2026) : il ne servait plus qu'à garder des données
 * personnelles. Un compte qui a EMPLOI ou une autre commission n'est jamais
 * touché.
 */

const Effacement = z.object({ id: z.uuid(), nature: z.enum(['membre', 'invitee']).default('membre') });

const CODES: Record<string, string> = {
  '42501': 'droit',
  P0002: 'absent',
};

export async function POST(requete: Request) {
  const vers = (resultat: string) => {
    const adresse = new URL('/commission/accompagnants', origine(requete));
    // On revient sur l'onglet « Inviter un Frère », d'où l'on est parti.
    adresse.searchParams.set('onglet', 'inviter');
    adresse.searchParams.set('retrait', resultat);
    return NextResponse.redirect(adresse, 303);
  };

  try {
    const lu = Effacement.safeParse(await lireCorps(requete));
    if (!lu.success) return vers('absent');

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.redirect(new URL('/connexion', origine(requete)), 303);

    const admin = supabaseAdmin();
    const { data, error } = await admin
      .rpc(lu.data.nature === 'invitee' ? 'accompagnants_effacer_invitation' : 'accompagnants_effacer', {
        emetteur: user.id,
        cible: lu.data.id,
      })
      .single<{ compte: string | null; compte_seul: boolean }>();
    if (error || !data) return vers(CODES[error?.code ?? ''] ?? 'echec');

    if (!data.compte || !data.compte_seul) return vers('efface');

    // Le compte n'a plus rien : il part, et son profil avec lui.
    const { error: souciCompte } = await admin.auth.admin.deleteUser(data.compte);
    if (souciCompte) {
      console.error('[accompagnants/effacer] compte non supprimé', souciCompte);
      return vers('efface-compte-reste');
    }
    return vers('efface-compte');
  } catch (souci) {
    console.error('[accompagnants/effacer] échec inattendu', souci);
    return vers('echec');
  }
}
