import { libelleRoleInvitation } from './libelle-role';
import { lireCommissions, type Commission } from './commissions';
import { supabaseServer } from './supabase-server';
import { comparerPourLeTri, lireTri, texteOuRien, type OptionDeTri, type SensDuTri } from './tri';

/**
 * Lecture de l'écran d'administration.
 *
 * Aucune de ces requêtes n'écrit « où le rôle est admin » : c'est la RLS
 * (migration 0010) qui s'en charge. Une personne qui n'est pas administratrice
 * obtient des listes vides, même si la page s'affichait par erreur.
 */

export type InvitationVisible = {
  id: string;
  email: string;
  role: string;
  etat: 'envoyee' | 'acceptee' | 'refusee';
  cree_le: string;
  expire_le: string;
  repondu_le: string | null;
  perimee: boolean;
  loge_nom: string | null;
  loge_id: string | null;
  invite_par_nom: string | null;
};

export type LogeBreve = { id: string; nom: string | null };

export async function listerInvitations(): Promise<InvitationVisible[]> {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from('invitation_visible')
    .select('*')
    .order('cree_le', { ascending: false })
    .limit(200);

  return (data ?? []) as InvitationVisible[];
}

export async function listerLoges(): Promise<LogeBreve[]> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from('loge').select('id, nom').order('nom');
  return (data ?? []) as LogeBreve[];
}

/** L'état d'une invitation, dit en un mot et une couleur. */
export function etatInvitation(invitation: InvitationVisible): {
  etat: 'suivi' | 'attente' | 'clos';
  libelle: string;
} {
  if (invitation.etat === 'acceptee') return { etat: 'suivi', libelle: 'Acceptée' };
  if (invitation.etat === 'refusee') return { etat: 'clos', libelle: 'Révoquée' };
  if (invitation.perimee) return { etat: 'clos', libelle: 'Périmée' };
  return { etat: 'attente', libelle: 'En attente' };
}

/** Un compte, tel que l'écran Admin › Comptes l'affiche (migration 0109). */
export type CompteVisible = {
  id: string;
  nom: string | null;
  prenom: string | null;
  email: string | null;
  role: string;
  a_une_fiche: boolean;
  loge_id: string | null;
  loge_nom: string | null;
  c_est_moi: boolean;
};

/**
 * Les comptes ouverts, sans ceux des candidats. `lister_comptes` ne rend rien
 * à qui n'est pas administrateur : le contrôle est dans la base, pas ici.
 */
export async function listerComptes(): Promise<CompteVisible[]> {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('lister_comptes');
  return (data ?? []) as CompteVisible[];
}

/**
 * Les commissions de chaque compte, pour les cases de l'écran des comptes
 * (migration 0132). La policy de `profil_commission` ne rend toutes les lignes
 * qu'à un administrateur ; à tout autre, les siennes seulement.
 */
export async function listerCommissionsDesComptes(): Promise<Map<string, Commission[]>> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from('profil_commission').select('profil_id, commission');
  const parCompte = new Map<string, string[]>();
  for (const ligne of (data ?? []) as { profil_id: string; commission: string }[]) {
    parCompte.set(ligne.profil_id, [...(parCompte.get(ligne.profil_id) ?? []), ligne.commission]);
  }
  return new Map([...parCompte].map(([id, codes]) => [id, lireCommissions(codes)]));
}

/**
 * La recherche de l'écran des comptes : nom, prénom ou adresse, sans tenir
 * compte des accents ni des majuscules. Elle range, elle ne protège rien.
 */
export function filtrerComptes(comptes: readonly CompteVisible[], recherche: string): CompteVisible[] {
  const plier = (texte: string) =>
    texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const mots = plier(recherche).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return [...comptes];
  return comptes.filter((c) => {
    const botte = plier([c.prenom, c.nom, c.email].filter(Boolean).join(' '));
    return mots.every((mot) => botte.includes(mot));
  });
}

/**
 * Les tris du tableau des comptes (demande du 10 décembre 2026) : on clique
 * sur l'intitulé d'une colonne, un second clic renverse le sens, comme sur le
 * tableau des parrains.
 *
 * L'ordre d'ouverture est celui de la base (`lister_comptes`, 0109) : par nom
 * de famille, puis prénom. L'en-tête « Nom » le dit — en gras, ▲ — et c'est
 * ce même ordre qu'on retrouve en recliquant jusqu'à lui.
 */
export type TriDesComptes = 'nom' | 'role' | 'loge';

export const TRIS_DES_COMPTES: readonly OptionDeTri<TriDesComptes>[] = [
  { valeur: 'nom', libelle: 'Nom', titre: 'Trier par nom', premierSens: 'croissant' },
  { valeur: 'role', libelle: 'Rôle', titre: 'Trier par rôle', premierSens: 'croissant' },
  { valeur: 'loge', libelle: 'Loge', titre: 'Trier par loge', premierSens: 'croissant' },
];

/** L'ordre d'ouverture du tableau : par nom, de A à Z. */
export const TRI_DES_COMPTES_PAR_DEFAUT: { tri: TriDesComptes; sens: SensDuTri } = {
  tri: 'nom',
  sens: 'croissant',
};

/**
 * Le tri écrit dans l'adresse ; `null` pour l'ordre d'ouverture — y compris
 * quand l'adresse le demande en toutes lettres (`?tri=nom`) : la base le rend
 * déjà, on ne le refait pas.
 */
export function lireTriDesComptes(
  tri: string | string[] | undefined,
  sens: string | string[] | undefined,
): { tri: TriDesComptes; sens: SensDuTri } | null {
  const lu = lireTri(TRIS_DES_COMPTES, tri, sens);
  if (!lu) return null;
  const parDefaut = lu.tri === TRI_DES_COMPTES_PAR_DEFAUT.tri && lu.sens === TRI_DES_COMPTES_PAR_DEFAUT.sens;
  return parDefaut ? null : lu;
}

/** « NOM Prénom » pour le tri ; `null` sans nom ni prénom. */
function nomDuCompte(c: CompteVisible): string | null {
  return texteOuRien([texteOuRien(c.nom), texteOuRien(c.prenom)].filter(Boolean).join(' '));
}

function valeurDuTriDeCompte(c: CompteVisible, tri: TriDesComptes): string | null {
  switch (tri) {
    case 'nom':
      return nomDuCompte(c);
    case 'role':
      // Le libellé affiché — « Administrateur », « Candidat », « Référent » —
      // et non le code : la colonne se lit dans l'ordre où l'œil la voit.
      return libelleRoleInvitation(c.role);
    case 'loge':
      return texteOuRien(c.loge_nom);
  }
}

/**
 * Range les comptes selon une colonne, dans un sens. Les cases vides (pas de
 * nom, pas de loge) restent en fin de liste dans les deux sens. À égalité —
 * même rôle, même loge —, le nom départage, de A à Z ; puis l'ordre de la base.
 */
export function trierLesComptes(
  comptes: readonly CompteVisible[],
  tri: TriDesComptes,
  sens: SensDuTri,
): CompteVisible[] {
  return [...comptes].sort((a, b) => {
    const ecart = comparerPourLeTri(valeurDuTriDeCompte(a, tri), valeurDuTriDeCompte(b, tri), sens);
    if (ecart !== 0 || tri === 'nom') return ecart;
    return comparerPourLeTri(nomDuCompte(a), nomDuCompte(b), 'croissant');
  });
}
