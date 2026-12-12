import { NextResponse } from 'next/server';
import { z } from 'zod';
import { lireCorps, origine } from '@/lib/formulaire';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Rendre son accès à un frère retiré de la commission ACCOMPAGNANTS : il
 * retrouve le rôle et le département qu'il avait (migration 0135).
 *
 * Même ordre que partout : la session, puis la fonction de la base, appelée
 * au nom de la personne connectée, qui refait tout le contrôle.
 */

const Reactivation = z.object({ id: z.uuid() });

const CODES: Record<string, string> = {
  '42501': 'droit',
  P0002: 'absent',
};

export async function POST(requete: Request) {
  const vers = (resultat: string) => {
    const adresse = new URL('/commission/accompagnants', origine(requete));
    adresse.searchParams.set('retrait', resultat);
    return NextResponse.redirect(adresse, 303);
  };

  try {
    const lu = Reactivation.safeParse(await lireCorps(requete));
    if (!lu.success) return vers('absent');

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.redirect(new URL('/connexion', origine(requete)), 303);

    const { error } = await supabaseAdmin().rpc('accompagnants_reactiver', {
      emetteur: user.id,
      cible: lu.data.id,
    });
    if (error) return vers(CODES[error.code ?? ''] ?? 'echec');
    return vers('reactive');
  } catch (souci) {
    console.error('[accompagnants/reactiver] échec inattendu', souci);
    return vers('echec');
  }
}
