import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Supprimer un parrain depuis le tableau des parrains (migration 0129).
 * **Administrateur, Vénérable Maître et Secrétaire** — les mêmes que pour un
 * candidat —, et seulement les lignes que le tableau leur montre.
 *
 * L'écran envoie les lignes qu'il affichait sous ce parrain : on supprime ce
 * qu'on a vu et confirmé. Pas de `service_role` ici : la session suffit, et
 * `supprimer_un_parrain` décide seule du droit et du périmètre.
 */

const Demande = z.object({
  lignes: z
    .array(z.uuid({ message: 'Ligne de parrainage invalide.' }))
    .min(1, { message: 'Aucune ligne à supprimer.' })
    .max(500, { message: 'Trop de lignes d’un coup.' }),
});

export async function POST(requete: Request) {
  try {
    return await traiter(requete);
  } catch (souci) {
    console.error('[parrains] suppression : échec inattendu', souci);
    return NextResponse.json(
      { erreur: 'Le service est momentanément indisponible. Réessayez dans un instant.' },
      { status: 503 },
    );
  }
}

async function traiter(requete: Request) {
  // 1. La session.
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erreur: 'Session expirée.' }, { status: 401 });

  // 2. L'entrée.
  const corps = await requete.json().catch(() => null);
  const lue = Demande.safeParse(corps);
  if (!lue.success) {
    return NextResponse.json(
      { erreur: lue.error.issues[0]?.message ?? 'Demande invalide.' },
      { status: 400 },
    );
  }

  // 3. Le droit et la suppression : la base tranche, et elle seule.
  const { data, error } = await supabase.rpc('supprimer_un_parrain', { cibles: lue.data.lignes });
  if (error) {
    if (error.code === '42501') {
      return NextResponse.json({ erreur: 'Ce compte ne peut pas supprimer de parrain.' }, { status: 403 });
    }
    console.error('[parrains] suppression refusée', error.code);
    return NextResponse.json({ erreur: 'Le parrain n’a pas pu être supprimé.' }, { status: 400 });
  }

  const resultat = (data as { issue: string; lignes: number }[] | null)?.[0];
  if (resultat?.issue !== 'supprime') {
    return NextResponse.json({ erreur: 'Ce parrain n’existe plus.' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, lignes: resultat.lignes });
}
