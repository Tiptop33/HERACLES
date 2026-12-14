import { DEPARTEMENTS_ACCOMPAGNANTS } from './accompagnants';

/**
 * L'onglet « Parrains » de la commission ACCOMPAGNANTS (migration 0144), en
 * liste ou en petites cartes, la photo du parrain dans les deux (0151).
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
  /**
   * Le compte du parrain, clé de sa photo (0151). Vide pour une invitation en
   * attente : personne n'a encore ouvert de compte. Pas unique dans la liste —
   * un frère peut être parrain dans deux départements.
   */
  profil_id: string | null;
  /** La route des photos servira la sienne à qui regarde l'onglet. */
  a_photo: boolean;
};

const texte = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

/** Un identifiant de compte : il part dans l'adresse de la photo, rien d'autre n'y passe. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Ce que rend `accompagnants_parrains_avec_photo`, ramené à des lignes sûres :
 * la colonne `candidats` est du JSON, et une ligne mal formée ne doit pas
 * casser l'écran. Sans compte reconnu, pas de photo : l'écran pose les
 * initiales.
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
    const invitee = o.nature === 'invitee';
    const compte = texte(o.profil_id);
    const profil_id = !invitee && compte && UUID.test(compte) ? compte : null;
    lignes.push({
      id,
      nature: invitee ? 'invitee' : 'membre',
      prenom: texte(o.prenom),
      nom: texte(o.nom),
      email,
      telephone: texte(o.telephone),
      departement: texte(o.departement),
      depuis: texte(o.depuis) ?? '',
      // Une invitation n'a pas encore de candidats, quoi que rende la base.
      candidats: invitee ? [] : candidats,
      profil_id,
      a_photo: profil_id !== null && o.a_photo === true,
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

/**
 * Ce que la petite carte dit des suivis à relancer : « 1 sans échange depuis
 * un mois », ou rien. Le détail, candidat par candidat, reste dans la liste
 * (décision de Ludo, 14 décembre 2026).
 */
export function alerteDesCandidats(candidats: readonly CandidatDuParrain[]): string | null {
  const combien = candidats.filter((c) => c.sans_echange).length;
  return combien > 0 ? `${combien} sans échange depuis un mois` : null;
}

/**
 * Les initiales posées dans le rond quand il n'y a pas de photo, comme pour
 * les frères connectés. Une invitation en attente n'a pas de nom : la
 * première lettre de son adresse.
 */
export function initialesDuParrain(p: Pick<ParrainVisible, 'prenom' | 'nom' | 'email'>): string {
  const lettres = [p.prenom, p.nom]
    .map((mot) => (mot ?? '').trim().charAt(0))
    .filter(Boolean)
    .join('');
  return (lettres || p.email.trim().charAt(0) || '?').toUpperCase().slice(0, 2);
}

// ————— Liste ou petites cartes —————

/**
 * Les deux affichages de l'onglet (demande de Ludo, 14 décembre 2026). La
 * liste est celle d'avant, et reste celle qu'on voit sans avoir rien choisi.
 */
export const VUES_DES_PARRAINS = ['liste', 'cartes'] as const;
export type VueDesParrains = (typeof VUES_DES_PARRAINS)[number];

export const LIBELLES_DES_VUES: Record<VueDesParrains, string> = {
  liste: 'Liste',
  cartes: 'Cartes',
};

/**
 * Le choix est un réglage de **ce navigateur**, comme le fond d'écran
 * (`lib/fond-d-ecran.ts`) : un cookie, pas une colonne en base. Des cartes sur
 * la tablette et la liste sur l'ordinateur, si l'on veut. Le serveur le lit et
 * rend tout de suite la bonne vue, sans passer par l'autre. Il ne dit rien de
 * la personne et ne part sur aucun serveur tiers.
 */
export const COOKIE_DE_LA_VUE_DES_PARRAINS = 'heracles-vue-des-parrains';

/** Un an : le temps qu'une préférence d'affichage a de raisons de durer. */
export const DUREE_DE_LA_VUE_S = 60 * 60 * 24 * 365;

/** Toute valeur inconnue, absente ou trafiquée revient à la liste. */
export function lireLaVueDesParrains(valeur: string | null | undefined): VueDesParrains {
  return (VUES_DES_PARRAINS as readonly string[]).includes(valeur ?? '') ? (valeur as VueDesParrains) : 'liste';
}

/** Le cookie à écrire. `SameSite=Lax`, tout le site, pas de `Secure` imposé en local. */
export function cookieDeLaVueDesParrains(vue: VueDesParrains, https: boolean): string {
  const base = `${COOKIE_DE_LA_VUE_DES_PARRAINS}=${vue}; Path=/; Max-Age=${DUREE_DE_LA_VUE_S}; SameSite=Lax`;
  return https ? `${base}; Secure` : base;
}

/**
 * Le geste du navigateur : retenir la vue choisie, pour la prochaine page que
 * le serveur rendra. À n'appeler que côté client (le sélecteur de l'onglet).
 */
export function retenirLaVueDesParrains(vue: VueDesParrains): void {
  document.cookie = cookieDeLaVueDesParrains(vue, window.location.protocol === 'https:');
}
