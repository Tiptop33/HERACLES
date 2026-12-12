import { NextResponse } from 'next/server';
import { EnregistrementDossier, erreursDossier } from '@/lib/accompagnants-dossier';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Enregistrer le dossier d'engagement du candidat ACCOMPAGNANTS, au fil de la
 * saisie (pas de bouton « Enregistrer »).
 *
 * La session d'abord ; puis la fonction de la base, appelée AVEC la session
 * (pas de service_role) : elle vérifie que la personne connectée est bien le
 * candidat de ce dossier, et qu'il est encore modifiable (migration 0137).
 * Répond par ce qui manque encore avant l'envoi.
 */
export async function POST(requete: Request) {
  try {
    const lu = EnregistrementDossier.safeParse(await requete.json().catch(() => null));
    if (!lu.success) {
      return NextResponse.json(
        { erreurs: erreursDossier(lu.error), erreur: 'Une valeur n’est pas valide.' },
        { status: 400 },
      );
    }

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: 'Session expirée. Reconnectez-vous.' }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_enregistrer_dossier', {
      parcours_choisis: lu.data.parcours,
      champs: lu.data.champs,
    });
    if (error) {
      if (error.code === '55000') {
        return NextResponse.json({ erreur: 'Ce dossier n’est plus modifiable.' }, { status: 409 });
      }
      if (error.code === '42501') return NextResponse.json({ erreur: 'Accès refusé.' }, { status: 403 });
      return NextResponse.json({ erreur: 'L’enregistrement a échoué. Réessayez.' }, { status: 400 });
    }
    return NextResponse.json({ manques: (data ?? []) as string[] });
  } catch (souci) {
    console.error('[accompagnants/dossier] échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
