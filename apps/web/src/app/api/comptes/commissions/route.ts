import { NextResponse } from 'next/server';
import { z } from 'zod';
import { COMMISSIONS } from '@/lib/commissions';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Ouvrir ou fermer une commission à un compte. **Réservé aux administrateurs.**
 *
 * Même ordre que pour le rôle et la loge (`/api/comptes`) : la session, le
 * droit métier, puis seulement la clé service_role. `definir_commission`
 * (migration 0132) refait le contrôle d'administrateur et porte les refus :
 * se retirer EMPLOI, retirer la dernière commission, le compte d'un candidat.
 */

const Modification = z.object({
  id: z.uuid("Ce compte n'est pas reconnu."),
  commission: z.enum(COMMISSIONS, { message: "Cette commission n'existe pas." }),
  ouverte: z.boolean({ message: 'Indiquez si la commission est ouverte ou fermée.' }),
});

/** Ce que la base répond, traduit pour la personne qui a coché. */
function refusDeLaBase(code: string | undefined): { erreur: string; statut: number } {
  switch (code) {
    case 'P0002':
      return { erreur: "Ce compte n'existe plus.", statut: 404 };
    case '23514':
      return { erreur: 'Vous ne pouvez pas vous retirer la commission Emploi.', statut: 409 };
    case '23001':
      return { erreur: 'Un compte garde au moins une commission.', statut: 409 };
    case '22023':
      return {
        erreur: 'Les commissions ne se règlent que pour un référent ou un administrateur.',
        statut: 409,
      };
    case '42501':
      return { erreur: 'Seul un administrateur peut régler les commissions.', statut: 403 };
    default:
      return { erreur: "La commission n'a pas pu être modifiée.", statut: 400 };
  }
}

export async function PATCH(requete: Request) {
  try {
    return await modifier(requete);
  } catch (souci) {
    console.error('[comptes] échec inattendu du réglage des commissions', souci);
    return NextResponse.json(
      { erreur: 'Le service est momentanément indisponible. Réessayez dans un instant.' },
      { status: 503 },
    );
  }
}

async function modifier(requete: Request) {
  const brut = await requete.json().catch(() => null);
  const lu = Modification.safeParse(brut);
  if (!lu.success) {
    return NextResponse.json(
      { erreur: lu.error.issues[0]?.message ?? 'Modification invalide.' },
      { status: 400 },
    );
  }

  // 1. La session.
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erreur: 'Session expirée.' }, { status: 401 });

  // 2. Le droit métier. `est_admin` exige le rôle et la commission EMPLOI,
  //    où vit l'écran des comptes.
  const { data: admin } = await supabase.rpc('est_admin');
  if (admin !== true) {
    return NextResponse.json(
      { erreur: 'Seul un administrateur peut régler les commissions.' },
      { status: 403 },
    );
  }

  // 3. Alors seulement la clé qui contourne la RLS.
  const { error: souci } = await supabaseAdmin().rpc('definir_commission', {
    emetteur: user.id,
    cible: lu.data.id,
    laquelle: lu.data.commission,
    ouverte: lu.data.ouverte,
  });

  if (souci) {
    const refus = refusDeLaBase(souci.code);
    if (refus.statut === 400) console.error('[comptes] commission refusée', souci);
    return NextResponse.json({ erreur: refus.erreur }, { status: refus.statut });
  }

  return NextResponse.json({ ok: true });
}
