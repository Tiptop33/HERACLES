import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';
import { InvitationAccompagnants } from '@/lib/accompagnants';
import { inviterUnFrere } from '@/lib/accompagnants-envoi';

/**
 * Inviter un frère dans la commission ACCOMPAGNANTS.
 *
 * Même ordre que partout : la session, puis le droit (refait en base par
 * `accompagnants_inviter`, qui refuse quoi qu'il arrive), puis seulement la
 * clé service_role. Rien ne touche aux données d'EMPLOI.
 *
 *   * le frère n'a pas de compte : Supabase crée le compte et envoie le lien,
 *     qui mène à /invitation-accompagnants/<jeton> ; le compte n'ouvre que
 *     cette commission ;
 *   * il a déjà un compte HERACLES : il entre tout de suite, et un courriel
 *     le prévient ; il se connecte comme d'habitude.
 */
export async function POST(requete: Request) {
  try {
    return await traiter(requete);
  } catch (souci) {
    console.error('[accompagnants/invitations] échec inattendu', souci);
    return NextResponse.json(
      {
        erreur: 'Le service est momentanément indisponible. Réessayez dans un instant.',
      },
      { status: 503 },
    );
  }
}

async function traiter(requete: Request) {
  const brut = await requete.json().catch(() => null);
  const lu = InvitationAccompagnants.safeParse(brut);
  if (!lu.success) {
    const souci = lu.error.issues[0];
    return NextResponse.json(
      {
        erreur: souci?.message ?? 'Formulaire invalide.',
        champ: typeof souci?.path?.[0] === 'string' ? souci.path[0] : null,
      },
      { status: 400 },
    );
  }
  // 1. La session.
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erreur: 'Session expirée.' }, { status: 401 });

  // 2. et 3. Le droit est contrôlé en base, au nom de la personne connectée.
  const issue = await inviterUnFrere(user.id, {
    ...lu.data,
    departement: lu.data.role === 'responsable' ? null : (lu.data.departement ?? null),
  });
  if (!issue.ok) return NextResponse.json({ erreur: issue.erreur }, { status: issue.status });
  return NextResponse.json({ ok: true, dejaInscrit: issue.dejaInscrit, message: issue.message });
}
