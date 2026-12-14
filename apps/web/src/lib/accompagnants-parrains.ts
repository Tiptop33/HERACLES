import { DEPARTEMENTS_ACCOMPAGNANTS } from './accompagnants';

/**
 * L'onglet « Parrains » de la commission ACCOMPAGNANTS (migration 0144).
 *
 * Ce fichier ne porte que des règles — ce que rend la base, mis en forme, et
 * l'ordre d'affichage — sans rien qui touche à la base : il se teste sans
 * elle. La lecture est dans `accompagnants-serveur.ts`.
 *
 * Le « parrain » d'ici est celui de la commission Accompagnants, sans rapport
 * avec les parrains d'EMPLOI (`lib/parrains.ts`).
 */

/** Un candidat dont le frère est le parrain, dans une Team en suivi. */
export type CandidatDuParrain = {
  id: string;
  prenom: string | null;
  nom: string | null;
  /** Le dernier échange passé avec le parrain ; vide s'il n'y en a jamais eu. */
  dernier_echange: string | null;
  /** Pas d'échange depuis un mois — même règle que le tableau de bord (0142). */
  sans_echange: boolean;
};

export type ParrainVisible = {
  id: string;
  /** Un parrain entré dans la commission, ou une invitation de parrain en attente. */
  nature: 'membre' | 'invitee';
  prenom: string | null;
  nom: string | null;
  email: string;
  telephone: string | null;
  departement: string | null;
  /** La date d'entrée dans la commission ; pour une invitation, celle de l'envoi. */
  depuis: string;
  candidats: CandidatDuParrain[];
};

const texte = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

/**
 * Ce que rend `accompagnants_parrains`, ramené à des lignes sûres : la colonne
 * `candidats` est du JSON, et une ligne mal formée ne doit pas casser l'écran.
 */
export function lireParrains(brut: unknown): ParrainVisible[] {
  if (!Array.isArray(brut)) return [];
  const lignes: ParrainVisible[] = [];
  for (const l of brut) {
    if (!l || typeof l !== 'object') continue;
    const o = l as Record<string, unknown>;
    const id = texte(o.id);
    const email = texte(o.email);
    if (!id || !email) continue;
    const candidats: CandidatDuParrain[] = [];
    for (const c of Array.isArray(o.candidats) ? o.candidats : []) {
      if (!c || typeof c !== 'object') continue;
      const k = c as Record<string, unknown>;
      const idCandidat = texte(k.id);
      if (!idCandidat) continue;
      candidats.push({
        id: idCandidat,
        prenom: texte(k.prenom),
        nom: texte(k.nom),
        dernier_echange: texte(k.dernier_echange),
        sans_echange: k.sans_echange === true,
      });
    }
    lignes.push({
      id,
      nature: o.nature === 'invitee' ? 'invitee' : 'membre',
      prenom: texte(o.prenom),
      nom: texte(o.nom),
      email,
      telephone: texte(o.telephone),
      departement: texte(o.departement),
      depuis: texte(o.depuis) ?? '',
      // Une invitation n'a pas encore de candidats, quoi que rende la base.
      candidats: o.nature === 'invitee' ? [] : candidats,
    });
  }
  return lignes;
}

const ORDRE_DES_DEPARTEMENTS = Object.keys(DEPARTEMENTS_ACCOMPAGNANTS);

/** Le rang d'un département : Gironde, Landes, Lot-et-Garonne, Pays Basque, Béarn ; l'inconnu à la fin. */
function rangDuDepartement(code: string | null): number {
  const rang = code ? ORDRE_DES_DEPARTEMENTS.indexOf(code) : -1;
  return rang === -1 ? ORDRE_DES_DEPARTEMENTS.length : rang;
}

const comparerLesNoms = (a: string | null, b: string | null) =>
  (a ?? '').localeCompare(b ?? '', 'fr', { sensitivity: 'base' });

/**
 * L'ordre de l'onglet (décision du 14 décembre 2026) : regroupés par
 * département, dans l'ordre de la commission ; dans chaque groupe, les
 * parrains par nom puis prénom, et les invitations en attente à la fin.
 */
export function rangerLesParrains(parrains: ParrainVisible[]): ParrainVisible[] {
  return [...parrains].sort(
    (a, b) =>
      rangDuDepartement(a.departement) - rangDuDepartement(b.departement) ||
      Number(a.nature === 'invitee') - Number(b.nature === 'invitee') ||
      comparerLesNoms(a.nom, b.nom) ||
      comparerLesNoms(a.prenom, b.prenom) ||
      a.email.localeCompare(b.email, 'fr'),
  );
}

/** « 2 candidats », « 1 candidat », « Aucun candidat ». */
export function compteDeCandidats(combien: number): string {
  if (combien <= 0) return 'Aucun candidat';
  return `${combien} candidat${combien > 1 ? 's' : ''}`;
}
