import { NextResponse } from 'next/server';
import type { FrereAGuider } from '@/lib/accompagnants-guidage';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Les frères connectés que je peux guider (migration 0150) : tous pour qui
 * dirige la commission, ceux de son département pour un pilote, personne pour
 * les autres. Sous la session : c'est la base qui trie.
 */
export async function GET() {
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: 'Session expirée. Reconnectez-vous.' }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_freres_a_guider');
    if (error) return NextResponse.json({ erreur: 'La liste est indisponible.' }, { status: 400 });
    return NextResponse.json(
      { freres: (data ?? []) as FrereAGuider[] },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (souci) {
    console.error('[accompagnants/guidage/freres] échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
