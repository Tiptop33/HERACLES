import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Le candidat ACCOMPAGNANTS signe la charte en vigueur. La base vérifie qu'il
 * est bien candidat (migration 0137) ; répond par ce qui manque encore.
 */
export async function POST() {
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: 'Session expirée. Reconnectez-vous.' }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_signer_charte');
    if (error) {
      return NextResponse.json(
        { erreur: error.code === '42501' ? 'Accès refusé.' : 'La signature a échoué. Réessayez.' },
        { status: error.code === '42501' ? 403 : 400 },
      );
    }
    return NextResponse.json({ manques: (data ?? []) as string[] });
  } catch (souci) {
    console.error('[accompagnants/dossier/charte] échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
