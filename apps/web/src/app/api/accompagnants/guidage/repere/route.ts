import { NextResponse } from 'next/server';
import { lireGuidage, PoseDeRepere } from '@/lib/accompagnants-guidage';
import { designer } from '@/lib/accompagnants-guidage-relais';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Montrer où cliquer (demande de Ludo, 14 décembre 2026) : le guide pose un
 * repère sur l'écran qu'il regarde.
 *
 *   * POST `{ id, noeud, fx, fy, entier }` : l'élément touché dans le miroir
 *     (le numéro que rrweb lui donne) et la position dans cet élément. Le
 *     repère attend dans le relais que le navigateur du frère vienne le
 *     chercher, avec son prochain envoi d'écran. `pose: false` : l'écran du
 *     frère n'est pas encore arrivé.
 *
 * Comme pour l'écran : la session, puis `accompagnants_guidage()` sous cette
 * session — la base dit si le guidage est accepté et si l'appelant en est le
 * guide. Alors seulement, le relais. Rien n'est écrit en base : désigner
 * n'agit pas à la place du frère, il n'y a rien à journaliser de plus que le
 * partage lui-même.
 */

const SESSION_EXPIREE = 'Session expirée. Reconnectez-vous.';
const SANS_CACHE = { headers: { 'Cache-Control': 'no-store' } };

export async function POST(requete: Request) {
  try {
    const lu = PoseDeRepere.safeParse(await requete.json().catch(() => null));
    if (!lu.success) return NextResponse.json({ erreur: 'Repère invalide.' }, { status: 400 });

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

    // Le guide désigne ce qu'il regarde : son signe de vie part avec le repère.
    const { data, error } = await supabase.rpc('accompagnants_guidage', { je_regarde: true });
    if (error) return NextResponse.json({ erreur: 'Le guidage est indisponible.' }, { status: 400 });
    const guidage = lireGuidage(data);
    if (!guidage || guidage.id !== lu.data.id || guidage.cote !== 'guide' || guidage.etat !== 'accepte') {
      return NextResponse.json({ guidage }, { status: 409, ...SANS_CACHE });
    }

    const { noeud, fx, fy, entier } = lu.data;
    return NextResponse.json({ guidage, pose: designer(guidage.id, { noeud, fx, fy, entier }) }, SANS_CACHE);
  } catch (souci) {
    console.error('[accompagnants/guidage/repere] échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
