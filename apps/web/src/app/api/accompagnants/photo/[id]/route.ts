import { NextResponse } from 'next/server';
import { z } from 'zod';
import { typeDeFichier } from '@/lib/fichiers';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';

/** Le seau de la commission ACCOMPAGNANTS — jamais celui d'EMPLOI (`documents`). */
const SEAU = 'accompagnants';

type Contexte = { params: Promise<{ id: string }> };

/**
 * La photo d'un frère, pour un autre frère de la commission (0139). La base
 * dit si l'appelant y a droit et où elle est ; alors seulement le serveur lit
 * le seau. Aucune adresse signée.
 */
export async function GET(_requete: Request, contexte: Contexte) {
  const { id } = await contexte.params;
  if (!z.uuid().safeParse(id).success) return new NextResponse(null, { status: 404 });
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return new NextResponse(null, { status: 401 });

    const { data: chemin } = await supabase.rpc('accompagnants_chemin_de_photo', { le_frere: id });
    if (typeof chemin !== 'string') return new NextResponse(null, { status: 404 });

    const { data, error } = await supabaseAdmin().storage.from(SEAU).download(chemin);
    if (error || !data) return new NextResponse(null, { status: 404 });

    return new NextResponse(await data.arrayBuffer(), {
      headers: {
        'Content-Type': typeDeFichier(chemin),
        'Cache-Control': 'private, max-age=60',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (souci) {
    console.error('[accompagnants/photo] lecture impossible', souci);
    return new NextResponse(null, { status: 503 });
  }
}
