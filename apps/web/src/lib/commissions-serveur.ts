import { supabaseServer } from './supabase-server';
import { destinationApresConnexion, lireCommissions, type Commission } from './commissions';

/**
 * Les commissions de la personne connectée, dans l'ordre des tuiles.
 *
 * `mes_commissions()` (migration 0132) ne rend que les siennes : lire la table
 * rendrait à un administrateur celles de tous les comptes. Vide sans session,
 * et vide si la base ne répond pas — on n'ouvre rien dans le doute.
 */
export async function mesCommissions(): Promise<Commission[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('mes_commissions');
  if (error) {
    console.error('[commissions] lecture impossible', error);
    return [];
  }
  return lireCommissions(data);
}

/** L'accueil de la personne connectée, selon son rôle et ses commissions. */
export async function monAccueil(role: string | null | undefined): Promise<string> {
  // Un candidat n'a pas de commission à choisir : inutile d'interroger la base.
  if (role !== 'referent' && role !== 'admin') return destinationApresConnexion(role, []);
  return destinationApresConnexion(role, await mesCommissions());
}
