import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Le candidat ACCOMPAGNANTS envoie son dossier au pilote. La base refuse un
 * dossier incomplet ou déjà envoyé (migration 0137).
 */
export async function POST() {
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: 'Session expirée. Reconnectez-vous.' }, { status: 401 });

    const { error } = await supabase.rpc('accompagnants_envoyer_dossier');
    if (error) {
      const message =
        error.code === '23514'
          ? 'Le dossier est incomplet.'
          : error.code === '55000'
            ? 'Ce dossier a déjà été envoyé.'
            : error.code === '42501'
              ? 'Accès refusé.'
              : 'L’envoi a échoué. Réessayez.';
      return NextResponse.json({ erreur: message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (souci) {
    console.error('[accompagnants/dossier/envoyer] échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
