import { NextResponse } from 'next/server';
import { EcrireAuChat, lireApres, type MessageDuChat } from '@/lib/accompagnants-chat';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Le chat des frères de la commission ACCOMPAGNANTS (migration 0144).
 *
 *   * GET `?apres=<id>` : les messages qui suivent ce repère ; sans repère, les
 *     cent derniers. L'écran l'appelle toutes les cinq secondes tant que le
 *     chat est ouvert et visible.
 *   * POST `{ texte }` : écrire un message.
 *
 * La session d'abord ; puis la fonction de la base, appelée AVEC la session
 * (jamais service_role) : c'est elle qui vérifie que la personne est un frère
 * de la commission. Pour un candidat, la lecture rend une liste vide et
 * l'écriture est refusée.
 */

const SESSION_EXPIREE = 'Session expirée. Reconnectez-vous.';

export async function GET(requete: Request) {
  try {
    const apres = lireApres(new URL(requete.url).searchParams.get('apres'));
    if (apres === undefined) return NextResponse.json({ erreur: 'Demande invalide.' }, { status: 400 });

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_chat', { apres });
    if (error) return NextResponse.json({ erreur: 'Le chat est indisponible.' }, { status: 400 });
    return NextResponse.json(
      { messages: (data ?? []) as MessageDuChat[] },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (souci) {
    console.error('[accompagnants/chat] lecture : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}

export async function POST(requete: Request) {
  try {
    const lu = EcrireAuChat.safeParse(await requete.json().catch(() => null));
    if (!lu.success) {
      return NextResponse.json({ erreur: lu.error.issues[0]?.message ?? 'Demande invalide.' }, { status: 400 });
    }

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_ecrire_au_chat', { le_texte: lu.data.texte });
    if (error) {
      if (error.code === '42501') {
        return NextResponse.json({ erreur: 'Seuls les frères de la commission écrivent au chat.' }, { status: 403 });
      }
      if (error.code === '23514') {
        return NextResponse.json({ erreur: 'Le message est vide ou trop long.' }, { status: 400 });
      }
      console.error('[accompagnants/chat] écriture refusée', error.code);
      return NextResponse.json({ erreur: 'Le message n’est pas parti. Réessayez.' }, { status: 400 });
    }
    return NextResponse.json({ id: data as number });
  } catch (souci) {
    console.error('[accompagnants/chat] écriture : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
