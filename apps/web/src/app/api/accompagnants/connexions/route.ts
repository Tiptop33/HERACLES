import { NextResponse } from 'next/server';
import { regrouper, type ConnexionBrute } from '@/lib/accompagnants-connexions';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * L'historique des connexions des intervenants (0143), pour la rubrique
 * « Connexions » des paramètres. Sous la session : la base ne rend rien à qui
 * ne dirige pas la commission.
 */
export async function GET() {
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: 'Session expirée.' }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_connexions');
    if (error) return NextResponse.json({ erreur: 'Historique indisponible.' }, { status: 400 });
    return NextResponse.json({ intervenants: regrouper((data ?? []) as ConnexionBrute[]) });
  } catch (souci) {
    console.error('[accompagnants/connexions] échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
