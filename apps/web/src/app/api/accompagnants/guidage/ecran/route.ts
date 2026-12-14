import { NextResponse } from 'next/server';
import { ENVOI_MAX_OCTETS, EnvoiDEcran, lireGuidage, lireLaSuite } from '@/lib/accompagnants-guidage';
import { deposer, lire, oublier, repereApres } from '@/lib/accompagnants-guidage-relais';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * L'écran partagé d'un guidage (migration 0150).
 *
 *   * POST `{ id, evenements }` : le frère envoie ce qui a changé sur son
 *     écran (rien : un signe de vie). La réponse dit s'il doit renvoyer la
 *     page entière (`instantane`), et porte le repère que le guide vient de
 *     poser, s'il ne l'a pas encore affiché (`repere`).
 *   * GET `?id=&apres=&incarnation=` : le guide lit la suite. La réponse porte
 *     aussi l'état du guidage : un seul appel par seconde suffit à son écran.
 *
 * À chaque appel : la session, puis `accompagnants_guidage()` sous cette
 * session — la base dit si le guidage est accepté et de quel côté est
 * l'appelant. Le frère seul dépose, le guide seul lit. Alors seulement, le
 * relais en mémoire : rien de l'écran n'est écrit nulle part.
 */

const SESSION_EXPIREE = 'Session expirée. Reconnectez-vous.';
const SANS_CACHE = { headers: { 'Cache-Control': 'no-store' } };

export async function POST(requete: Request) {
  try {
    const annonce = Number(requete.headers.get('content-length') ?? 0);
    if (annonce > ENVOI_MAX_OCTETS) return NextResponse.json({ erreur: 'Envoi trop gros.' }, { status: 413 });
    const texte = await requete.text();
    if (texte.length > ENVOI_MAX_OCTETS) return NextResponse.json({ erreur: 'Envoi trop gros.' }, { status: 413 });
    let corps: unknown = null;
    try {
      corps = JSON.parse(texte);
    } catch {
      // Laissé à la validation, qui refuse.
    }
    const lu = EnvoiDEcran.safeParse(corps);
    if (!lu.success) return NextResponse.json({ erreur: 'Envoi invalide.' }, { status: 400 });

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_guidage', { je_regarde: false });
    if (error) return NextResponse.json({ erreur: 'Le guidage est indisponible.' }, { status: 400 });
    const guidage = lireGuidage(data);
    if (!guidage || guidage.id !== lu.data.id || guidage.cote !== 'frere' || guidage.etat !== 'accepte') {
      // Le partage n'a plus cours : le frère l'apprend. Si c'est bien le sien qui
      // vient de se clore, son écran quitte la mémoire — jamais sur la foi d'un
      // identifiant envoyé par quelqu'un d'autre.
      if (guidage?.id === lu.data.id && guidage.etat !== 'demande') oublier(guidage.id);
      return NextResponse.json({ guidage }, { status: 409, ...SANS_CACHE });
    }

    const { instantane } = deposer(guidage.id, lu.data.evenements, texte.length);
    const repere = repereApres(guidage.id, lu.data.repere_vu ?? 0);
    return NextResponse.json({ guidage, instantane, repere }, SANS_CACHE);
  } catch (souci) {
    console.error('[accompagnants/guidage/ecran] envoi : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}

export async function GET(requete: Request) {
  try {
    const demande = lireLaSuite(new URL(requete.url).searchParams);
    if (!demande) return NextResponse.json({ erreur: 'Demande invalide.' }, { status: 400 });

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

    // Le guide regarde : son signe de vie part avec la lecture.
    const { data, error } = await supabase.rpc('accompagnants_guidage', { je_regarde: true });
    if (error) return NextResponse.json({ erreur: 'Le guidage est indisponible.' }, { status: 400 });
    const guidage = lireGuidage(data);
    if (!guidage || guidage.id !== demande.id || guidage.cote !== 'guide' || guidage.etat !== 'accepte') {
      if (guidage?.id === demande.id && guidage.etat !== 'demande') oublier(guidage.id);
      return NextResponse.json({ guidage }, { status: 409, ...SANS_CACHE });
    }

    return NextResponse.json({ guidage, ...lire(guidage.id, demande.apres, demande.incarnation) }, SANS_CACHE);
  } catch (souci) {
    console.error('[accompagnants/guidage/ecran] lecture : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
