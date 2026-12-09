import { NextResponse } from 'next/server';
import { z } from 'zod';
import { estUneAdresse, estUneCleDExercice } from '@/lib/documents/archives';
import { lireCorps, origine, vientDUnFormulaire } from '@/lib/formulaire';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Effacer un compte rendu, une affiche ou une affichette archivés — la
 * corbeille rouge de Documents et de Paramètres › Archives, après sa fenêtre
 * de confirmation. L'accueil n'en porte plus depuis le 27 novembre 2026.
 *
 * **L'administration seule**, dans toutes les loges, depuis le 27 novembre
 * 2026 (migration 0119) : le Vénérable Maître et le Secrétaire le pouvaient
 * dans leur loge jusque-là. L'ordre du projet :
 *
 *   1. la session ;
 *   2. le droit et l'effacement, d'un seul geste : `effacer_un_document()`
 *      (migrations 0069 et 0119) refuse à qui n'administre pas ;
 *   3. alors seulement `supabaseAdmin()`, pour retirer du seau le fichier
 *      dont la base vient de rendre le chemin.
 *
 * Un `POST` d'un formulaire, et non un `DELETE` : la corbeille marche avant
 * qu'une ligne de script soit chargée. On revient à la page d'où l'on vient —
 * l'accueil ou Paramètres › Archives, et aucune autre : une adresse reçue qui
 * n'est pas l'une des deux ramène à l'accueil. L'exercice choisi dans le menu
 * « Période » de Paramètres › Archives revient avec elle : quatre chiffres, et
 * seulement vers les archives.
 */

export async function POST(requete: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    return await traiter(requete, (await params).id);
  } catch (souci) {
    console.error('[documents/effacer] échec inattendu', souci);
    return NextResponse.json(
      { erreur: 'Le service est momentanément indisponible. Réessayez dans un instant.' },
      { status: 503 },
    );
  }
}

async function traiter(requete: Request, id: string) {
  const natif = vientDUnFormulaire(requete);
  const corps = natif ? await lireCorps(requete) : null;
  const demande = corps?.retour;
  const retour = estUneAdresse(demande) ? demande : '/espace/accueil';
  const demandeExercice = corps?.exercice;
  const exercice =
    retour === '/espace/parametres/archives' && estUneCleDExercice(demandeExercice)
      ? demandeExercice
      : null;

  const repondre = (code: string | null, message: string | null, statut = 400) => {
    if (natif) {
      const vers = new URL(retour, origine(requete));
      if (exercice) vers.searchParams.set('exercice', exercice);
      if (code) vers.searchParams.set('document', code);
      return NextResponse.redirect(vers, 303);
    }
    return code
      ? NextResponse.json({ erreur: message }, { status: statut })
      : NextResponse.json({ ok: true });
  };

  if (!z.uuid().safeParse(id).success) {
    return repondre('introuvable', 'Ce document n’existe plus.', 404);
  }

  // 1. La session.
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return repondre('session', 'Session expirée.', 401);

  // 2. Le droit et l'effacement : la base tranche, et elle seule.
  const { data, error } = await supabase.rpc('effacer_un_document', { document_choisi: id });
  if (error) {
    if (error.code === '42501') {
      return repondre('droit', 'Ce compte ne peut pas effacer de document.', 403);
    }
    console.error('[documents/effacer] effacement refusé', error.code);
    return repondre('echec', 'Le document n’a pas pu être effacé.');
  }

  const resultat = (data as { issue: string; chemin: string | null }[] | null)?.[0];
  if (resultat?.issue !== 'efface') {
    return repondre('introuvable', 'Ce document n’existe plus.', 404);
  }

  // 3. Le seau, enfin. Un compte rendu porte des coordonnées : il ne reste
  //    pas « au cas où » une fois qu'on a demandé de l'effacer.
  if (resultat.chemin) {
    const { error: souciMenage } = await supabaseAdmin()
      .storage.from('documents')
      .remove([resultat.chemin]);
    if (souciMenage) console.error('[documents/effacer] fichier non effacé', souciMenage.message);
  }

  return repondre(null, null);
}
