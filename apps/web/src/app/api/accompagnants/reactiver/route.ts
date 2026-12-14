import { NextResponse } from 'next/server';
import { z } from 'zod';
import type { RoleAccompagnants } from '@/lib/accompagnants';
import { lireCorps, origine } from '@/lib/formulaire';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';
import { inviterUnFrere } from '@/lib/accompagnants-envoi';

/**
 * Rendre son accès à un frère retiré de la commission ACCOMPAGNANTS.
 *
 *   * un membre retiré retrouve le rôle et le département qu'il avait (0135) ;
 *   * une invitation annulée repart : un nouveau lien, valable 7 jours, avec
 *     le même rôle et le même département, puis l'ancienne est effacée (0136).
 *
 * Même ordre que partout : la session, puis la fonction de la base, appelée
 * au nom de la personne connectée, qui refait tout le contrôle.
 */

const Reactivation = z.object({ id: z.uuid(), nature: z.enum(['membre', 'invitee']).default('membre') });

const CODES: Record<string, string> = {
  '42501': 'droit',
  P0002: 'absent',
};

export async function POST(requete: Request) {
  const vers = (resultat: string) => {
    const adresse = new URL('/commission/accompagnants', origine(requete));
    // On revient sur l'onglet « Inviter un Frère », d'où l'on est parti.
    adresse.searchParams.set('onglet', 'inviter');
    adresse.searchParams.set('retrait', resultat);
    return NextResponse.redirect(adresse, 303);
  };

  try {
    const lu = Reactivation.safeParse(await lireCorps(requete));
    if (!lu.success) return vers('absent');

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.redirect(new URL('/connexion', origine(requete)), 303);

    const admin = supabaseAdmin();

    if (lu.data.nature === 'invitee') {
      // La base ne rend l'invitation qu'à qui aurait pu l'annuler.
      const { data: ancienne, error } = await admin
        .rpc('accompagnants_invitation_a_reprendre', { emetteur: user.id, cible: lu.data.id })
        .single<{
          email: string;
          prenom: string | null;
          nom: string | null;
          role: RoleAccompagnants;
          departement: string | null;
          telephone: string | null;
        }>();
      if (error || !ancienne) return vers(CODES[error?.code ?? ''] ?? 'echec');

      const issue = await inviterUnFrere(user.id, {
        email: ancienne.email,
        prenom: ancienne.prenom ?? '',
        nom: ancienne.nom ?? '',
        role: ancienne.role,
        departement: ancienne.departement,
        telephone: ancienne.telephone,
      });
      if (!issue.ok) return vers(issue.status === 403 ? 'droit' : 'echec');

      // La nouvelle a pris le relais : l'ancienne n'a plus lieu d'être. Le
      // compte n'est jamais touché ici, une invitation est en cours.
      await admin.rpc('accompagnants_effacer_invitation', { emetteur: user.id, cible: lu.data.id });
      return vers(issue.dejaInscrit ? 'reactive' : 'reinvite');
    }

    const { error } = await admin.rpc('accompagnants_reactiver', {
      emetteur: user.id,
      cible: lu.data.id,
    });
    if (error) return vers(CODES[error.code ?? ''] ?? 'echec');
    return vers('reactive');
  } catch (souci) {
    console.error('[accompagnants/reactiver] échec inattendu', souci);
    return vers('echec');
  }
}
