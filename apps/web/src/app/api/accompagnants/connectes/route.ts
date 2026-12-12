import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';

export type FrereConnecte = {
  profil_id: string;
  prenom: string | null;
  nom: string | null;
  a_photo: boolean;
  moi: boolean;
};

/**
 * Signaler sa présence dans l'espace ACCOMPAGNANTS et lire les frères
 * connectés (0139). L'écran l'appelle une fois par minute tant qu'il est
 * ouvert. Sous la session : la base n'écrit et ne rend rien pour qui n'est
 * pas un frère de la commission (un candidat, par exemple).
 */
export async function POST() {
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: 'Session expirée.' }, { status: 401 });

    const { data, error } = await supabase.rpc('accompagnants_freres_connectes');
    if (error) return NextResponse.json({ erreur: 'Liste indisponible.' }, { status: 400 });
    return NextResponse.json({ connectes: (data ?? []) as FrereConnecte[] });
  } catch (souci) {
    console.error('[accompagnants/connectes] échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
