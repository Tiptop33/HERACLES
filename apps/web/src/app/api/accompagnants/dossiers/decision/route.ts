import { NextResponse } from 'next/server';
import { DecisionSurDossier } from '@/lib/accompagnants-dossier';
import { lireCorps, origine } from '@/lib/formulaire';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Le pilote (ou qui dirige la commission) valide le dossier d'un candidat
 * ACCOMPAGNANTS, ou le lui renvoie avec un motif. Formulaire HTML : la route
 * répond par une redirection vers l'onglet des dossiers, qui affiche le
 * résultat. La base vérifie le droit et l'état du dossier (migration 0137).
 */

const CODES: Record<string, string> = {
  '42501': 'droit',
  '55000': 'etat',
  '22023': 'motif',
};

export async function POST(requete: Request) {
  const vers = (resultat: string, id?: string) => {
    const adresse = new URL('/commission/accompagnants', origine(requete));
    adresse.searchParams.set('onglet', 'dossiers');
    if (id) adresse.searchParams.set('dossier', id);
    adresse.searchParams.set('decision', resultat);
    return NextResponse.redirect(adresse, 303);
  };

  try {
    const corps = await lireCorps(requete);
    const lu = DecisionSurDossier.safeParse(corps);
    const id = typeof corps?.id === 'string' ? corps.id : undefined;
    if (!lu.success) return vers(lu.error.issues.some((i) => i.path[0] === 'motif') ? 'motif' : 'echec', id);

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.redirect(new URL('/connexion', origine(requete)), 303);

    const { error } =
      lu.data.decision === 'valider'
        ? await supabase.rpc('accompagnants_valider_dossier', { acc: lu.data.id })
        : await supabase.rpc('accompagnants_renvoyer_dossier', { acc: lu.data.id, motif: lu.data.motif });
    if (error) return vers(CODES[error.code ?? ''] ?? 'echec', lu.data.id);
    return vers(lu.data.decision === 'valider' ? 'valide' : 'renvoye', lu.data.id);
  } catch (souci) {
    console.error('[accompagnants/dossiers/decision] échec inattendu', souci);
    return vers('echec');
  }
}
