import type { LigneDuTableau } from './parrains';
import { supabaseServer } from './supabase-server';

/**
 * La lecture du tableau des parrains (migration 0127), sous la session : la
 * base ne rend à un référent que sa loge, et réserve les connexions à
 * HERACLES à l'administration. Une erreur rend un tableau vide, jamais une
 * page cassée.
 */
export async function listerLesParrains(): Promise<LigneDuTableau[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('les_parrains');
  if (error) {
    console.error('[parrains] lecture impossible', error.code);
    return [];
  }
  return (data ?? []) as LigneDuTableau[];
}

/**
 * La fiche référent de la personne connectée, pour « Moi » dans le menu
 * « Référent » (0130). `null` pour qui n'en a pas — un administrateur sans
 * fiche : le menu n'offre alors pas « Moi ».
 */
export async function monIdentifiantDeReferent(): Promise<string | null> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('referent_courant');
  if (error) {
    console.error('[parrains] référent courant illisible', error.code);
    return null;
  }
  return typeof data === 'string' ? data : null;
}
