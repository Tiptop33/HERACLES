import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { TAILLE_MAX_PIECE, estGenreDePiece, nomDeLaPiece, type DossierComplet } from '@/lib/accompagnants-dossier';
import { formatDeDocument, typeDeFichier } from '@/lib/fichiers';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';

/** Le seau de la commission ACCOMPAGNANTS — jamais celui d'EMPLOI (`documents`). */
const SEAU = 'accompagnants';

const refus = (statut: number, erreur: string) => NextResponse.json({ erreur }, { status: statut });

/**
 * Joindre son CV ou sa lettre de motivation au dossier d'engagement (0138).
 * Un nouveau dépôt remplace le précédent du même genre.
 *
 *   1. la session, puis la base (avec la session, donc ses contrôles) : la
 *      personne est-elle le candidat d'un dossier encore modifiable ?
 *   2. le fichier : sa taille, et son format lu dans ses octets — jamais dans
 *      son nom ;
 *   3. alors seulement le seau privé, sous un chemin fixé ici ;
 *   4. la base enregistre la pièce ; si elle refuse, le fichier repart du
 *      seau. L'ancienne pièce, remplacée, en sort aussi.
 *
 * Répond par les pièces et ce qui manque encore avant l'envoi.
 */
export async function POST(requete: Request) {
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return refus(401, 'Session expirée. Reconnectez-vous.');

    const champs = await requete.formData().catch(() => null);
    if (!champs) return refus(400, 'Le formulaire est illisible.');
    const genre = champs.get('genre');
    if (!estGenreDePiece(genre)) return refus(400, 'Pièce inconnue.');
    const fichier = champs.get('fichier');
    if (!(fichier instanceof File) || fichier.size === 0) return refus(400, 'Choisissez un fichier.');
    if (fichier.size > TAILLE_MAX_PIECE) return refus(413, 'Ce fichier dépasse 10 Mo.');

    // Le contrôle métier, avant de toucher au seau.
    const { data: dossier, error: refusDuDossier } = await supabase.rpc('accompagnants_mon_dossier_pour_depot');
    if (refusDuDossier || typeof dossier !== 'string') {
      if (refusDuDossier?.code === '55000') return refus(409, 'Votre dossier est envoyé : il ne se modifie plus.');
      return refus(403, 'Accès refusé.');
    }

    const octets = new Uint8Array(await fichier.arrayBuffer());
    const format = formatDeDocument(octets);
    if (!format) return refus(415, 'Format non reconnu : PDF, Word, OpenDocument, RTF, JPEG, PNG ou WebP.');

    const chemin = `${dossier}/${genre}-${randomUUID()}.${format}`;
    const seau = supabaseAdmin().storage.from(SEAU);
    const { error: refusDuSeau } = await seau.upload(chemin, octets, {
      contentType: typeDeFichier(chemin),
      upsert: false,
    });
    if (refusDuSeau) {
      console.error('[accompagnants/pieces] dépôt refusé par le seau');
      return refus(502, 'Le dépôt a échoué. Réessayez.');
    }

    const { data: depot, error } = await supabase.rpc('accompagnants_deposer_piece', {
      le_genre: genre,
      le_nom: nomDeLaPiece(fichier.name, genre),
      le_chemin: chemin,
      le_format: format,
      la_taille: fichier.size,
    });
    if (error || !depot) {
      await seau.remove([chemin]).catch(() => undefined);
      if (error?.code === '55000') return refus(409, 'Votre dossier est envoyé : il ne se modifie plus.');
      return refus(400, 'La pièce n’a pas pu être enregistrée.');
    }
    const ancien = (depot as { ancien: string | null }).ancien;
    if (ancien) {
      await seau.remove([ancien]).catch(() => console.error('[accompagnants/pieces] ancienne pièce restée au seau'));
    }

    const { data: aJour } = await supabase.rpc('accompagnants_mon_dossier');
    const d = aJour as DossierComplet | null;
    return NextResponse.json({ pieces: d?.pieces ?? [], manques: d?.manques ?? [] });
  } catch (souci) {
    console.error('[accompagnants/pieces] échec inattendu', souci);
    return refus(503, 'Le service est momentanément indisponible.');
  }
}
