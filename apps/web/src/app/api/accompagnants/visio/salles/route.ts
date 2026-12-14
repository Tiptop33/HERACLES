import { NextResponse } from 'next/server';
import { lireLesCodes, type EtatDeSalle } from '@/lib/accompagnants-visio';
import { presenceDansLesSalles, reglagesDeVisio } from '@/lib/accompagnants-visio-serveur';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Les salles de visio du frère connecté, et qui s'y trouve (migration 0152,
 * `docs/visio.md`). L'onglet « Visio » l'appelle toutes les dix secondes tant
 * qu'il est à l'écran.
 *
 * La session d'abord ; puis la base, appelée AVEC la session (jamais
 * service_role), dit quelles salles s'ouvrent à cette personne. La présence
 * n'est demandée au serveur vidéo que pour ces salles-là : on ne voit qui est
 * en réunion que là où l'on peut entrer. Pour un candidat, la liste est vide.
 */
export async function GET() {
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: 'Session expirée. Reconnectez-vous.' }, { status: 401 });

    const reglages = reglagesDeVisio();
    if (!reglages) return NextResponse.json({ erreur: 'La visio n’est pas installée.' }, { status: 503 });

    const { data, error } = await supabase.rpc('accompagnants_salles_de_visio');
    if (error) {
      console.error('[accompagnants/visio] lecture des salles refusée', error.code);
      return NextResponse.json({ erreur: 'La visio est indisponible.' }, { status: 400 });
    }
    const codes = lireLesCodes(data);
    const presence = await presenceDansLesSalles(reglages, codes);
    const salles: EtatDeSalle[] = codes.map((code) => ({ code, presents: presence.get(code) ?? null }));
    return NextResponse.json({ salles }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (souci) {
    console.error('[accompagnants/visio] salles : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
