import { NextResponse } from 'next/server';
import { EntrerEnVisio, estPleine, lireMonEntree, PLACES_PAR_SALLE, type LaissezPasser } from '@/lib/accompagnants-visio';
import { laissezPasser, presenceDansLesSalles, reglagesDeVisio } from '@/lib/accompagnants-visio-serveur';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Le laissez-passer d'une salle de visio (migration 0152, `docs/visio.md`) :
 * POST `{ salle }`, au moment où le frère clique sur « Rejoindre ».
 *
 * La session d'abord ; puis la base, appelée AVEC la session (jamais
 * service_role) : elle rend la ligne du frère si cette salle lui est ouverte,
 * et rien sinon. Alors seulement le serveur signe un laissez-passer — pour
 * cette salle et aucune autre, valable cinq minutes, au nom que la base
 * connaît. Le secret qui signe ne sort pas d'ici.
 *
 * Rien n'est écrit : ni en base, ni au journal. Qui entre en réunion n'en
 * laisse aucune trace.
 */
export async function POST(requete: Request) {
  try {
    const lu = EntrerEnVisio.safeParse(await requete.json().catch(() => null));
    if (!lu.success) {
      return NextResponse.json({ erreur: lu.error.issues[0]?.message ?? 'Demande invalide.' }, { status: 400 });
    }
    const { salle } = lu.data;

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: 'Session expirée. Reconnectez-vous.' }, { status: 401 });

    const reglages = reglagesDeVisio();
    if (!reglages) return NextResponse.json({ erreur: 'La visio n’est pas installée.' }, { status: 503 });

    const { data, error } = await supabase.rpc('accompagnants_entrer_en_visio', { la_salle: salle });
    if (error) {
      console.error('[accompagnants/visio] entrée refusée par la base', error.code);
      return NextResponse.json({ erreur: 'La visio est indisponible.' }, { status: 400 });
    }
    const moi = lireMonEntree(data);
    if (!moi) return NextResponse.json({ erreur: 'Cette salle ne vous est pas ouverte.' }, { status: 403 });

    // Salle pleine : autant le dire ici, en clair. Le serveur vidéo tient la
    // même limite et refuserait de toute façon. Qui y est déjà (un autre
    // appareil) reprend simplement sa place.
    const presents = (await presenceDansLesSalles(reglages, [salle])).get(salle) ?? null;
    if (estPleine(presents) && !presents?.some((p) => p.id === moi.id)) {
      return NextResponse.json(
        { erreur: `Cette salle est pleine : ${PLACES_PAR_SALLE} frères y sont déjà.` },
        { status: 409 },
      );
    }

    const reponse: LaissezPasser = { url: reglages.url, jeton: laissezPasser(reglages, salle, moi), salle, moi };
    return NextResponse.json(reponse, { headers: { 'Cache-Control': 'no-store' } });
  } catch (souci) {
    console.error('[accompagnants/visio] jeton : échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}
