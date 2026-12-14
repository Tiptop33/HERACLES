import { supabaseAdmin } from './supabase-admin';
import { supabaseServer } from './supabase-server';
import { empreinte } from './invitation';
import type { MonRole, RoleAccompagnants } from './accompagnants';
import type { DossierComplet, EtatDossier, Parcours } from './accompagnants-dossier';
import type { AccompagnementALaListe, Designable, Suivi } from './accompagnants-suivi';
import type { LigneDeBord, LigneDeJournal } from './accompagnants-pilotage';
import { lireParrains, rangerLesParrains, type ParrainVisible } from './accompagnants-parrains';

export type InvitationAccompagnants = {
  id: string;
  email: string;
  prenom: string | null;
  nom: string | null;
  role: RoleAccompagnants;
  departement: string | null;
  invite_par_nom: string | null;
  valable: boolean;
  motif: 'deja_acceptee' | 'revoquee' | 'expiree' | null;
};

/**
 * L'invitation ACCOMPAGNANTS que désigne ce jeton, ou `null`. Clé service_role :
 * la personne invitée n'a pas encore de droits, le jeton est son droit.
 */
export async function lireInvitationAccompagnants(jeton: string): Promise<InvitationAccompagnants | null> {
  if (!jeton || jeton.length < 20) return null;
  const { data, error } = await supabaseAdmin().rpc('accompagnants_invitation_par_empreinte', {
    empreinte: empreinte(jeton),
  });
  if (error || !data || data.length === 0) return null;
  return data[0] as InvitationAccompagnants;
}

/** Ce que la personne connectée est dans la commission. Vide dans le doute. */
export async function mesRolesAccompagnants(): Promise<MonRole[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_mes_roles');
  if (error) {
    console.error('[accompagnants] rôles illisibles', error);
    return [];
  }
  return (data ?? []) as MonRole[];
}

export type MembreVisible = {
  id: string;
  nature: 'membre' | 'invitee';
  prenom: string | null;
  nom: string | null;
  email: string;
  role: RoleAccompagnants;
  departement: string | null;
  depuis: string;
  c_est_moi: boolean;
  retirable: boolean;
};

/**
 * Les membres et invitations en attente que la base accepte de montrer, avec
 * ce que la personne connectée peut en faire (migration 0134).
 */
export async function membresVisibles(): Promise<MembreVisible[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_membres_et_invitations');
  if (error) {
    console.error('[accompagnants] membres illisibles', error);
    return [];
  }
  return (data ?? []) as MembreVisible[];
}

export type FrereRetire = {
  id: string;
  /** Un membre retiré, ou une invitation annulée avant d'avoir servi (0136). */
  nature: 'membre' | 'invitee';
  prenom: string | null;
  nom: string | null;
  email: string;
  role: RoleAccompagnants;
  departement: string | null;
  retire_le: string;
  /** Vrai quand la personne connectée peut le réactiver ou l'effacer. */
  gerable: boolean;
};

/**
 * Les frères retirés de la commission que la base accepte de montrer : mêmes
 * yeux que pour les membres. Membres retirés (0135) et invitations annulées
 * par la corbeille (0136), ensemble.
 */
export async function freresRetires(): Promise<FrereRetire[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_retires_et_annulees');
  if (error) {
    console.error('[accompagnants] retirés illisibles', error);
    return [];
  }
  return (data ?? []) as FrereRetire[];
}

/** Le dossier d'engagement du candidat connecté (0137), créé à sa première visite ; `null` s'il n'est pas candidat. */
export async function monDossier(): Promise<DossierComplet | null> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_mon_dossier');
  if (error) {
    console.error('[accompagnants] dossier illisible', error);
    return null;
  }
  return (data ?? null) as DossierComplet | null;
}

export type DossierALaListe = {
  id: string;
  prenom: string | null;
  nom: string | null;
  email: string;
  departement: string;
  etat: EtatDossier;
  parcours: Parcours[];
  soumis_le: string | null;
  maj_le: string;
};

/** Les dossiers que le pilote (ou qui dirige) suit : son département, ou tous. */
export async function dossiersDesCandidats(): Promise<DossierALaListe[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_dossiers_des_candidats');
  if (error) {
    console.error('[accompagnants] dossiers illisibles', error);
    return [];
  }
  return (data ?? []) as DossierALaListe[];
}

/** Un dossier, pour qui le suit ; `null` sinon. */
export async function dossierDuCandidat(id: string): Promise<DossierComplet | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_dossier_du_candidat', { acc: id });
  if (error) {
    console.error('[accompagnants] dossier illisible', error);
    return null;
  }
  return (data ?? null) as DossierComplet | null;
}

/* ---------------------------------------------------------------------------
 * La Team et le livret de suivi (migration 0140)
 * ------------------------------------------------------------------------- */

/** Les accompagnements que la personne connectée suit (Team, pilote, expert). */
export async function mesAccompagnements(): Promise<AccompagnementALaListe[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_mes_accompagnements');
  if (error) {
    console.error('[accompagnants] accompagnements illisibles', error);
    return [];
  }
  return (data ?? []) as AccompagnementALaListe[];
}

/** Le suivi d'un accompagnement, pour qui y a droit ; `null` sinon. */
export async function suiviDe(id: string): Promise<Suivi | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_suivi', { acc: id });
  if (error) {
    console.error('[accompagnants] suivi illisible', error);
    return null;
  }
  return (data ?? null) as Suivi | null;
}

/** Le suivi du candidat connecté, une fois son dossier validé ; `null` sinon. */
export async function monSuivi(): Promise<Suivi | null> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_mon_suivi');
  if (error) {
    console.error('[accompagnants] suivi illisible', error);
    return null;
  }
  return (data ?? null) as Suivi | null;
}

/** Les frères qu'on peut désigner (parrain, coach) ou solliciter (expert). */
export async function designables(id: string): Promise<Designable[]> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return [];
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_designables', { acc: id });
  if (error) {
    console.error('[accompagnants] frères désignables illisibles', error);
    return [];
  }
  return (data ?? []) as Designable[];
}

/* ---------------------------------------------------------------------------
 * Le pilotage (migration 0142)
 * ------------------------------------------------------------------------- */

/** Le tableau de bord du pilote (son département) ou de qui dirige (tout). */
export async function tableauDeBord(): Promise<LigneDeBord[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_tableau_de_bord');
  if (error) {
    console.error('[accompagnants] tableau de bord illisible', error);
    return [];
  }
  return (data ?? []) as LigneDeBord[];
}

/**
 * L'onglet « Parrains » (migration 0144) : les parrains et les invitations de
 * parrain en attente que la base accepte de montrer — tout pour qui dirige la
 * commission, son département pour un pilote, rien pour les autres — avec
 * leurs candidats en suivi. Déjà rangés dans l'ordre de l'écran.
 *
 * Depuis la migration 0151, la fonction appelée rend aussi le compte du
 * parrain et dit s'il a une photo que la route des photos servira à celui qui
 * regarde : l'écran pose la photo, ou les initiales.
 */
export async function parrainsDeLaCommission(): Promise<ParrainVisible[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_parrains_avec_photo');
  if (error) {
    console.error('[accompagnants] parrains illisibles', error);
    return [];
  }
  return rangerLesParrains(lireParrains(data));
}

/**
 * Les coachs ou les experts de la commission (0149), même forme que les
 * parrains : tout pour qui dirige, son département pour un pilote, sa seule
 * ligne pour un coach ou un expert, rien pour les autres. Déjà rangés.
 */
export async function freresDuRole(role: 'coach' | 'expert'): Promise<ParrainVisible[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_freres_du_role', { le_role: role });
  if (error) {
    console.error('[accompagnants] liste des ' + role + 's illisible', error);
    return [];
  }
  return rangerLesParrains(lireParrains(data));
}

/** Le journal, pour qui dirige la commission ; vide pour les autres. */
export async function journal(combien = 200): Promise<LigneDeJournal[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accompagnants_journal', { combien });
  if (error) {
    console.error('[accompagnants] journal illisible', error);
    return [];
  }
  return (data ?? []) as LigneDeJournal[];
}
