import { NextResponse } from 'next/server';
import { GesteSuivi, momentDeParis, type Suivi } from '@/lib/accompagnants-suivi';
import { envoyerCourriel } from '@/lib/courriel';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Les gestes sur le suivi d'un candidat ACCOMPAGNANTS (migration 0140) :
 * former la Team, écrire le livret, tenir le plan d'actions et les
 * rendez-vous, solliciter un expert, lui répondre.
 *
 * La session d'abord ; puis la fonction de la base, appelée AVEC la session
 * (jamais service_role) : c'est elle qui vérifie que la personne a le droit
 * de ce geste sur ce candidat. Répond par le suivi à jour, que l'écran
 * affiche aussitôt.
 */

const MESSAGES: Record<string, { statut: number; erreur: string }> = {
  '42501': { statut: 403, erreur: 'Vous ne pouvez pas faire cela pour ce candidat.' },
  '55000': { statut: 409, erreur: 'Ce n’est pas possible dans l’état actuel du suivi.' },
  '22023': { statut: 400, erreur: 'Une valeur n’est pas acceptée.' },
  '23514': { statut: 400, erreur: 'Une valeur n’est pas acceptée (pour clore, les conseils sont obligatoires).' },
  P0002: { statut: 404, erreur: 'Élément introuvable : il a peut-être été supprimé.' },
};

export async function POST(requete: Request) {
  try {
    const lu = GesteSuivi.safeParse(await requete.json().catch(() => null));
    if (!lu.success) {
      return NextResponse.json({ erreur: lu.error.issues[0]?.message ?? 'Demande invalide.' }, { status: 400 });
    }
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ erreur: 'Session expirée. Reconnectez-vous.' }, { status: 401 });

    const g = lu.data;
    const appel = (() => {
      switch (g.geste) {
        case 'designer':
          return supabase.rpc('accompagnants_designer', { acc: g.acc, le_role: g.role, le_frere: g.frere });
        case 'livret':
          return supabase.rpc('accompagnants_enregistrer_livret', { acc: g.acc, champs: g.champs });
        case 'action':
          return supabase.rpc('accompagnants_enregistrer_action', {
            acc: g.acc,
            l_action: g.id,
            le_libelle: g.libelle,
            le_qui: g.qui,
            l_echeance: g.echeance ?? null,
            l_etat: g.etat,
          });
        case 'supprimer_action':
          return supabase.rpc('accompagnants_supprimer_action', { acc: g.acc, l_action: g.id });
        case 'rdv':
          return supabase.rpc('accompagnants_enregistrer_rendez_vous', {
            acc: g.acc,
            le_rdv: g.id,
            le_genre: g.genre,
            le_moment: momentDeParis(g.moment),
            le_lieu: g.lieu,
            le_compte_rendu: g.compte_rendu,
          });
        case 'supprimer_rdv':
          return supabase.rpc('accompagnants_supprimer_rendez_vous', { acc: g.acc, le_rdv: g.id });
        case 'solliciter':
          return supabase.rpc('accompagnants_solliciter_expert', {
            acc: g.acc,
            l_expert: g.expert,
            l_objectif: g.objectif,
          });
        case 'repondre':
          return supabase.rpc('accompagnants_repondre_intervention', {
            l_intervention: g.id,
            l_etat: g.etat,
            les_conseils: g.conseils,
            le_rdv: g.rdv_le ?? null,
          });
        case 'retirer_intervention':
          return supabase.rpc('accompagnants_retirer_intervention', { acc: g.acc, l_intervention: g.id });
        case 'financement':
          return supabase.rpc('accompagnants_enregistrer_financement', {
            acc: g.acc,
            le_financement: g.id,
            l_organisme: g.organisme,
            l_objet: g.objet,
            le_montant_demande: g.montant_demande,
            le_montant_obtenu: g.montant_obtenu,
            l_etat: g.etat,
            demande: g.demande_le ?? null,
            reponse: g.reponse_le ?? null,
          });
        case 'supprimer_financement':
          return supabase.rpc('accompagnants_supprimer_financement', { acc: g.acc, le_financement: g.id });
      }
    })();
    const { data: retour, error } = await appel;
    if (error) {
      const m = MESSAGES[error.code ?? ''] ?? { statut: 400, erreur: 'L’opération a échoué. Réessayez.' };
      return NextResponse.json({ erreur: m.erreur }, { status: m.statut });
    }

    // Le frère désigné ou sollicité est prévenu par courriel. Un échec d'envoi
    // n'annule pas le geste : il est fait, le courriel n'est qu'un avis.
    if (g.geste === 'designer' && g.frere) {
      await prevenir(supabase, g.acc, g.role, null);
    } else if (g.geste === 'solliciter' && typeof retour === 'string') {
      await prevenir(supabase, g.acc, 'expert', retour);
    }

    const { data } = await supabase.rpc('accompagnants_suivi', { acc: g.acc });
    return NextResponse.json({ suivi: (data ?? null) as Suivi | null });
  } catch (souci) {
    console.error('[accompagnants/suivi] échec inattendu', souci);
    return NextResponse.json({ erreur: 'Le service est momentanément indisponible.' }, { status: 503 });
  }
}

type Supabase = Awaited<ReturnType<typeof supabaseServer>>;

const PLACES: Record<'parrain' | 'coach' | 'expert', { sujet: string; phrase: string }> = {
  parrain: {
    sujet: 'Vous êtes désigné parrain — commission Accompagnants',
    phrase: 'Le pilote de votre département vous a désigné parrain d’un candidat de la commission Accompagnants.',
  },
  coach: {
    sujet: 'Vous êtes désigné coach — commission Accompagnants',
    phrase: 'Le pilote de votre département vous a désigné coach d’un candidat de la commission Accompagnants.',
  },
  expert: {
    sujet: 'Une Team sollicite votre expertise — commission Accompagnants',
    phrase: 'La Team d’un candidat de la commission Accompagnants sollicite votre expertise.',
  },
};

/**
 * Le courriel au frère désigné ou sollicité. La base ne rend son adresse qu'à
 * qui vient de faire le geste (0141). Le courriel ne dit rien du candidat ni
 * de sa situation : il renvoie vers l'espace, où les droits s'appliquent.
 */
async function prevenir(
  supabase: Supabase,
  acc: string,
  place: 'parrain' | 'coach' | 'expert',
  intervention: string | null,
) {
  try {
    const { data } = await supabase.rpc('accompagnants_a_prevenir', { acc, place, l_intervention: intervention });
    const frere = (data as { email: string; prenom: string | null }[] | null)?.[0];
    if (!frere?.email) return;
    const racine = process.env.NEXT_PUBLIC_APP_URL ?? '';
    const lien = `${racine}/commission/accompagnants?onglet=accompagnements&acc=${acc}`;
    const { sujet, phrase } = PLACES[place];
    const envoi = await envoyerCourriel({
      a: frere.email,
      sujet,
      texte: `Bonjour${frere.prenom ? ` ${frere.prenom}` : ''},\n\n${phrase}\n\nRetrouvez-le dans l’onglet « Accompagnements » de la commission : ${lien}`,
      lienNomme: { url: lien, libelle: 'Ouvrir le suivi' },
    });
    if (!envoi.envoye) console.warn('[accompagnants/suivi] courriel de prévenance non parti');
  } catch (souci) {
    console.error('[accompagnants/suivi] prévenance impossible', souci);
  }
}
