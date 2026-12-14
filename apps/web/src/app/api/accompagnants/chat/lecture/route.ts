import { NextResponse } from 'next/server';
import { compteNonLus, SignalerLaLecture } from '@/lib/accompagnants-chat';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Les messages non lus du chat des frères (migration 0147).
 *
 *   * GET : combien de messages des autres frères suivent le dernier que la
 *     personne a eu sous les yeux (100 au plus). L'écran le demande toutes
 *     les trente secondes tant que le chat est fermé et l'onglet visible.
 *   * POST `{ jusqu_a }` : le chat ouvert signale jusqu'où il a affiché.
 *
 * La session d'abord ; puis la fonction de la base, appelée AVEC la session
 * (jamais service_role). Pour qui n'est pas un frère : zéro, et rien n'est
 * écrit.
 */

const SESSION_EXPIREE = 'Session expirée. Reconnectez-vous.';

export async function GET() {
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_chat_non_lus');
    if (error) return NextResponse.json({ erreur: 'Le chat est indisponible.' }, { status: 400 });
    return NextResponse.json({ non_lus: compteNonLus(data) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (souci) {
    console.error('[accompagnants/chat/lecture] compte : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}

export async function POST(requete: Request) {
  try {
    const lu = SignalerLaLecture.safeParse(await requete.json().catch(() => null));
    if (!lu.success) {
      return NextResponse.json({ erreur: lu.error.issues[0]?.message ?? 'Demande invalide.' }, { status: 400 });
    }

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

    const { error } = await supabase.rpc('accompagnants_chat_lu', { jusqu_a: lu.data.jusqu_a });
    if (error) return NextResponse.json({ erreur: 'Le chat est indisponible.' }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (souci) {
    console.error('[accompagnants/chat/lecture] signalement : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
