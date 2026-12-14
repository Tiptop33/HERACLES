import { NextResponse } from 'next/server';
import { GesteDeGuidage, lireGuidage } from '@/lib/accompagnants-guidage';
import { oublier } from '@/lib/accompagnants-guidage-relais';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Guider un frère en voyant son écran (migration 0150).
 *
 *   * GET : où j'en suis — mon guidage vivant, ou celui qui vient de se clore.
 *     `?regarde=1` : l'onglet « Guider un frère » est ouvert, le signe de vie
 *     du guide part avec la question.
 *   * POST `{ geste: 'demander', frere }` : demander à voir l'écran d'un frère ;
 *     `{ geste: 'repondre', id, accepte }` : le frère accepte ou refuse ;
 *     `{ geste: 'terminer' }` : l'un ou l'autre arrête.
 *
 * La session d'abord ; puis les fonctions de la base, appelées AVEC la
 * session (jamais service_role) : ce sont elles qui disent qui guide qui.
 */

const SESSION_EXPIREE = 'Session expirée. Reconnectez-vous.';
const SANS_CACHE = { headers: { 'Cache-Control': 'no-store' } };

export async function GET(requete: Request) {
  try {
    const regarde = new URL(requete.url).searchParams.get('regarde') === '1';
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_guidage', { je_regarde: regarde });
    if (error) return NextResponse.json({ erreur: 'Le guidage est indisponible.' }, { status: 400 });
    return NextResponse.json({ guidage: lireGuidage(data) }, SANS_CACHE);
  } catch (souci) {
    console.error('[accompagnants/guidage] lecture : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}

export async function POST(requete: Request) {
  try {
    const lu = GesteDeGuidage.safeParse(await requete.json().catch(() => null));
    if (!lu.success) return NextResponse.json({ erreur: 'Demande invalide.' }, { status: 400 });
    const geste = lu.data;

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

    if (geste.geste === 'demander') {
      const { error } = await supabase.rpc('accompagnants_demander_guidage', { le_frere: geste.frere });
      if (error) {
        if (error.code === '42501') {
          return NextResponse.json({ erreur: 'Vous ne pouvez pas guider ce frère.' }, { status: 403 });
        }
        if (error.code === '55000') {
          return NextResponse.json({ erreur: 'Ce frère n’est plus connecté.' }, { status: 409 });
        }
        if (error.code === '23505') {
          return NextResponse.json(
            { erreur: 'Un partage d’écran est déjà en cours, pour vous ou pour ce frère.' },
            { status: 409 },
          );
        }
        console.error('[accompagnants/guidage] demande refusée', error.code);
        return NextResponse.json({ erreur: 'La demande n’est pas partie. Réessayez.' }, { status: 400 });
      }
    } else if (geste.geste === 'repondre') {
      const { error } = await supabase.rpc('accompagnants_repondre_guidage', {
        le_guidage: geste.id,
        accepte: geste.accepte,
      });
      // Une demande qui n'attend plus (retirée, expirée) : l'écran relit l'état, sans alarme.
      if (error && error.code !== '55000') {
        if (error.code === '42501') {
          return NextResponse.json({ erreur: 'Cette demande ne vous est pas adressée.' }, { status: 403 });
        }
        console.error('[accompagnants/guidage] réponse refusée', error.code);
        return NextResponse.json({ erreur: 'La réponse n’est pas partie. Réessayez.' }, { status: 400 });
      }
    } else {
      // Avant d'arrêter : l'identifiant du guidage, pour vider son écran du relais.
      const avant = lireGuidage((await supabase.rpc('accompagnants_guidage', { je_regarde: false })).data);
      const { error } = await supabase.rpc('accompagnants_terminer_guidage');
      if (error) {
        console.error('[accompagnants/guidage] arrêt refusé', error.code);
        return NextResponse.json({ erreur: 'L’arrêt n’a pas abouti. Réessayez.' }, { status: 400 });
      }
      if (avant) oublier(avant.id);
    }

    const { data } = await supabase.rpc('accompagnants_guidage', { je_regarde: false });
    return NextResponse.json({ guidage: lireGuidage(data) }, SANS_CACHE);
  } catch (souci) {
    console.error('[accompagnants/guidage] geste : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
