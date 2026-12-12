import { NextResponse } from 'next/server';
import { z } from 'zod';
import { type DossierComplet } from '@/lib/accompagnants-dossier';
import { enTeteDeTelechargement, typeDeFichier } from '@/lib/fichiers';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';

/** Le seau de la commission ACCOMPAGNANTS — jamais celui d'EMPLOI (`documents`). */
const SEAU = 'accompagnants';

type Contexte = { params: Promise<{ id: string }> };

const refus = (statut: number, erreur: string) => NextResponse.json({ erreur }, { status: statut });

async function lireLId(contexte: Contexte): Promise<string | null> {
  const { id } = await contexte.params;
  return z.uuid().safeParse(id).success ? id : null;
}

/**
 * Ouvrir une pièce : le candidat la sienne, le pilote de son département (ou
 * qui dirige la commission) celles des dossiers qu'il suit. La base dit qui a
 * le droit (0138) ; le serveur ne lit le seau qu'ensuite. Aucune adresse
 * signée : les octets passent par ici.
 */
export async function GET(_requete: Request, contexte: Contexte) {
  const id = await lireLId(contexte);
  if (!id) return refus(404, 'Pièce introuvable.');
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return refus(401, 'Session expirée. Reconnectez-vous.');

    const { data } = await supabase.rpc('accompagnants_piece_a_ouvrir', { la_piece: id });
    const piece = (data as { nom: string; chemin: string; format: string }[] | null)?.[0];
    if (!piece) return refus(404, 'Pièce introuvable.');

    const { data: octets, error } = await supabaseAdmin().storage.from(SEAU).download(piece.chemin);
    if (error || !octets) return refus(404, 'La pièce est indisponible.');

    return new NextResponse(await octets.arrayBuffer(), {
      headers: {
        'Content-Type': typeDeFichier(piece.chemin),
        'Content-Disposition': enTeteDeTelechargement(`${piece.nom}.${piece.format}`),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (souci) {
    console.error('[accompagnants/pieces] lecture impossible', souci);
    return refus(503, 'Le service est momentanément indisponible.');
  }
}

/** Retirer sa pièce, tant que le dossier n'est pas envoyé. */
export async function DELETE(_requete: Request, contexte: Contexte) {
  const id = await lireLId(contexte);
  if (!id) return refus(404, 'Pièce introuvable.');
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return refus(401, 'Session expirée. Reconnectez-vous.');

    const { data: chemin, error } = await supabase.rpc('accompagnants_retirer_piece', { la_piece: id });
    if (error || typeof chemin !== 'string') {
      if (error?.code === '55000') return refus(409, 'Votre dossier est envoyé : il ne se modifie plus.');
      if (error?.code === 'P0002') return refus(404, 'Pièce introuvable.');
      return refus(403, 'Accès refusé.');
    }
    // La base a parlé : le fichier quitte le seau.
    await supabaseAdmin()
      .storage.from(SEAU)
      .remove([chemin])
      .catch(() => console.error('[accompagnants/pieces] pièce retirée restée au seau'));

    const { data: aJour } = await supabase.rpc('accompagnants_mon_dossier');
    const d = aJour as DossierComplet | null;
    return NextResponse.json({ pieces: d?.pieces ?? [], manques: d?.manques ?? [] });
  } catch (souci) {
    console.error('[accompagnants/pieces] retrait impossible', souci);
    return refus(503, 'Le service est momentanément indisponible.');
  }
}
