import { ETATS, type EtatDuParrainage } from "./parrainage";

/**
 * Le tableau des parrains (migration 0127).
 *
 * La base rend une ligne par parrainage — un couple (parrain, candidat), ou
 * une invitation restée sans candidat. L'écran, lui, montre une ligne par
 * parrain, et sous elle les candidats qu'il a présentés : on regroupe ici,
 * par adresse e-mail, comme la base reconnaît un parrain (0057, 0125).
 *
 * Rien n'est filtré ici : `les_parrains()` ne rend à chacun que ce qu'il a le
 * droit de voir.
 */

export type EtatDuParrain = EtatDuParrainage | "repris";

export const ETATS_DU_PARRAIN: Record<EtatDuParrain, string> = {
  ...ETATS,
  repris: "Repris de Bubble",
};

export const CLASSE_D_ETAT: Record<
  EtatDuParrain,
  "suivi" | "attente" | "clos"
> = {
  attente_parrain: "attente",
  attente_candidat: "attente",
  complete: "suivi",
  repris: "suivi",
  expire: "clos",
  revoque: "clos",
};

/** Une ligne de `les_parrains()`. */
export type LigneDuTableau = {
  parrainage_id: string;
  /**
   * `null` quand la ligne n'a plus de parrain : dossier ouvert sans parrain
   * (0060), ou parrain effacé à sa demande (0129). Elle n'apparaît pas.
   */
  parrain_email: string | null;
  parrain_nom: string | null;
  parrain_prenom: string | null;
  parrain_telephone: string | null;
  parrain_loge: string | null;
  loge_nom: string | null;
  /** La loge du dossier, où l'invitation est partie (0130). */
  loge_id: string;
  envoye_par_nom: string | null;
  /** Le référent qui a invité le parrain (0130). */
  envoye_par_id: string | null;
  repris_de_bubble: boolean;
  cree_le: string;
  modifie_le: string | null;
  relance_le: string | null;
  presente_le: string | null;
  ouvertures: number;
  premiere_ouverture_le: string | null;
  derniere_ouverture_le: string | null;
  etat: EtatDuParrain;
  candidat_id: string | null;
  candidat_numero: number | null;
  candidat_nom: string | null;
  candidat_prenom: string | null;
  candidat_cree_le: string | null;
  candidat_maj_le: string | null;
  candidature_completee_le: string | null;
  candidat_referent_nom: string | null;
  /** Le référent du candidat, s'il est visible (0130). */
  candidat_referent_id: string | null;
  candidat_cloture: string | null;
  a_un_compte: boolean;
  /** Connexions à HERACLES : `null` pour qui n'est pas administrateur. */
  connexions: number | null;
  derniere_connexion: string | null;
};

/** Un parrain, et tous ses parrainages. */
export type Parrain = {
  cle: string;
  email: string;
  prenom: string | null;
  nom: string | null;
  telephone: string | null;
  /** La loge du parrain, telle qu'il l'a donnée — en clair. */
  logeDuParrain: string | null;
  /** Les loges où ses candidats ont été ouverts. */
  loges: string[];
  aUnCompte: boolean;
  connexions: number | null;
  derniereConnexion: string | null;
  premiereInvitation: string;
  derniereModification: string;
  /** Somme des ouvertures de ses liens ; `null` si aucun n'était mesurable. */
  ouvertures: number | null;
  derniereOuverture: string | null;
  /** Nombre de candidats présentés (dossiers ouverts). */
  candidats: number;
  lignes: LigneDuTableau[];
  /**
   * Toutes ses lignes, quand un filtre n'en montre qu'une partie : « À
   * relancer » y cherche une invitation plus récente, même cachée.
   */
  toutesSesLignes?: LigneDuTableau[];
};

/** La clé d'un parrain : son adresse, comme la base la compare. */
export function cleDuParrain(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

/** La plus récente de deux dates ISO, ou celle qui existe. */
function plusRecente(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(b) > Date.parse(a) ? b : a;
}

function plusAncienne(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(b) < Date.parse(a) ? b : a;
}

/** La première valeur non vide, dans l'ordre des lignes (la plus récente en tête). */
function premiere<T>(
  lignes: readonly LigneDuTableau[],
  lire: (l: LigneDuTableau) => T | null,
): T | null {
  for (const ligne of lignes) {
    const valeur = lire(ligne);
    if (valeur !== null && valeur !== undefined && String(valeur).trim() !== "")
      return valeur;
  }
  return null;
}

/**
 * Les parrains, regroupés par adresse, le plus récemment modifié en tête.
 *
 * Sous chacun, ses parrainages du plus récent au plus ancien. Le nom, le
 * téléphone et la loge viennent de la ligne la plus récente qui les porte :
 * un parrain qui a corrigé son nom d'une présentation à l'autre apparaît sous
 * le dernier.
 */
export function regrouperParParrain(
  lignes: readonly LigneDuTableau[],
): Parrain[] {
  const groupes = new Map<string, LigneDuTableau[]>();
  for (const ligne of lignes) {
    const cle = cleDuParrain(ligne.parrain_email);
    if (!cle) continue;
    const groupe = groupes.get(cle);
    if (groupe) groupe.push(ligne);
    else groupes.set(cle, [ligne]);
  }

  const parrains: Parrain[] = [];
  for (const [cle, groupe] of groupes) {
    const tries = [...groupe].sort(
      (a, b) => Date.parse(b.cree_le) - Date.parse(a.cree_le),
    );

    let premiereInvitation: string | null = null;
    let derniereModification: string | null = null;
    let derniereOuverture: string | null = null;
    let derniereConnexion: string | null = null;
    let ouvertures = 0;
    let mesurable = false;
    let connexions: number | null = null;

    for (const l of tries) {
      premiereInvitation = plusAncienne(premiereInvitation, l.cree_le);
      derniereModification = plusRecente(
        derniereModification,
        l.modifie_le ?? l.cree_le,
      );
      derniereOuverture = plusRecente(
        derniereOuverture,
        l.derniere_ouverture_le,
      );
      derniereConnexion = plusRecente(derniereConnexion, l.derniere_connexion);
      // Une ligne reprise de Bubble n'a pas de lien : rien à compter.
      if (!l.repris_de_bubble) {
        mesurable = true;
        ouvertures += l.ouvertures ?? 0;
      }
      if (l.connexions !== null)
        connexions = Math.max(connexions ?? 0, l.connexions);
    }

    parrains.push({
      cle,
      email: (tries[0].parrain_email ?? '').trim(),
      prenom: premiere(tries, (l) => l.parrain_prenom),
      nom: premiere(tries, (l) => l.parrain_nom),
      telephone: premiere(tries, (l) => l.parrain_telephone),
      logeDuParrain: premiere(tries, (l) => l.parrain_loge),
      loges: [
        ...new Set(
          tries.map((l) => l.loge_nom).filter((n): n is string => !!n),
        ),
      ],
      aUnCompte: tries.some((l) => l.a_un_compte),
      connexions,
      derniereConnexion,
      premiereInvitation: premiereInvitation ?? tries[0].cree_le,
      derniereModification: derniereModification ?? tries[0].cree_le,
      ouvertures: mesurable ? ouvertures : null,
      derniereOuverture,
      candidats: tries.filter(
        (l) => l.candidat_id !== null || l.presente_le !== null,
      ).length,
      lignes: tries,
    });
  }

  return parrains.sort(
    (a, b) =>
      Date.parse(b.derniereModification) - Date.parse(a.derniereModification) ||
      a.cle.localeCompare(b.cle),
  );
}

/** Ce que le compte d'en-tête dit : « 12 parrains · 15 candidats ». */
export function compteDuTableau(parrains: readonly Parrain[]): string {
  if (parrains.length === 0) return "aucun parrain pour l’instant";
  const candidats = parrains.reduce((n, p) => n + p.candidats, 0);
  const s = (n: number) => (n > 1 ? "s" : "");
  return `${parrains.length} parrain${s(parrains.length)} · ${candidats} candidat${s(candidats)} présenté${s(candidats)}`;
}

/**
 * Ne garde que les parrains où l'on trouve le texte cherché : nom, prénom,
 * adresse, téléphone, loge du parrain ou du dossier, ou le nom ou le numéro
 * d'un de leurs candidats. Sans accents ni casse — « helene » trouve
 * « Hélène » ; plusieurs mots doivent tous se trouver.
 *
 * Un parrain trouvé par l'un de ses candidats garde toutes ses lignes : on
 * cherche une personne, on la montre entière.
 */
export function filtrerLesParrains(
  parrains: readonly Parrain[],
  recherche: string,
): Parrain[] {
  const mots = sansAccents(recherche).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return [...parrains];
  return parrains.filter((p) => {
    const texte = sansAccents(
      [
        p.prenom,
        p.nom,
        p.email,
        p.telephone,
        // « 06 12 34 56 78 » se trouve aussi en tapant « 0612 ».
        p.telephone?.replace(/\s/g, ""),
        p.logeDuParrain,
        ...p.loges,
        ...p.lignes.flatMap((l) => [
          l.candidat_prenom,
          l.candidat_nom,
          l.candidat_numero === null ? null : String(l.candidat_numero),
        ]),
      ]
        .filter(Boolean)
        .join(" "),
    );
    return mots.every((mot) => texte.includes(mot));
  });
}

function sansAccents(texte: string): string {
  return texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * Les tris du tableau des parrains (demande du 9 décembre 2026) : on clique
 * sur l'intitulé d'une colonne, un second clic renverse le sens.
 */
export type TriDesParrains =
  | "nom"
  | "loge"
  | "invitation"
  | "modification"
  | "ouvertures"
  | "candidats"
  | "compte"
  | "connexions";
export type SensDuTri = "croissant" | "decroissant";

/**
 * Le sens du premier clic sur une colonne : de A à Z pour un texte ; pour une
 * date ou un nombre, le plus récent ou le plus grand en tête — ce que l'on
 * cherche d'abord en triant sur ces colonnes.
 */
export const PREMIER_SENS: Record<TriDesParrains, SensDuTri> = {
  nom: "croissant",
  loge: "croissant",
  invitation: "decroissant",
  modification: "decroissant",
  ouvertures: "decroissant",
  candidats: "decroissant",
  // « Oui » en tête, puis le plus de connexions (demande du 9 décembre 2026).
  compte: "decroissant",
  connexions: "decroissant",
};

const COLLATION = new Intl.Collator("fr", {
  sensitivity: "base",
  numeric: true,
});

/** Un texte vide ne compte pas comme une valeur. */
function texteOuRien(valeur: string | null | undefined): string | null {
  const t = valeur?.trim();
  return t ? t : null;
}

/** La valeur sur laquelle on trie ; `null` quand le parrain n'en a pas. */
function valeurDuTri(p: Parrain, tri: TriDesParrains): string | number | null {
  switch (tri) {
    case "nom": {
      // Le nom de famille d'abord, comme dans un annuaire ; le prénom
      // départage deux homonymes, et suffit quand il est seul donné.
      const nom = texteOuRien(p.nom);
      const prenom = texteOuRien(p.prenom);
      if (!nom && !prenom) return null;
      return [nom, prenom].filter(Boolean).join(" ");
    }
    case "loge":
      return texteOuRien(p.logeDuParrain);
    case "invitation":
      return Date.parse(p.premiereInvitation);
    case "modification":
      return Date.parse(p.derniereModification);
    case "ouvertures":
      return p.ouvertures;
    case "candidats":
      return p.candidats;
    case "compte":
      return p.aUnCompte ? 1 : 0;
    case "connexions":
      // Sans compte, la case dit « — » : elle reste en bas, comme une case vide.
      return p.aUnCompte ? (p.connexions ?? 0) : null;
  }
}

/**
 * Range les parrains selon une colonne, dans un sens. Ceux qui n'ont pas de
 * valeur (nom ou loge non donnés, ouvertures non mesurées) restent en fin de
 * liste dans les deux sens : renverser le tri ne doit pas faire remonter les
 * cases vides en tête. À égalité, l'ordre par défaut — le plus récemment
 * modifié d'abord — départage, puis l'adresse.
 */
export function trierLesParrains(
  parrains: readonly Parrain[],
  tri: TriDesParrains,
  sens: SensDuTri,
): Parrain[] {
  const signe = sens === "croissant" ? 1 : -1;
  return [...parrains].sort((a, b) => {
    const va = valeurDuTri(a, tri);
    const vb = valeurDuTri(b, tri);
    if (va === null || vb === null || Number.isNaN(va) || Number.isNaN(vb)) {
      const videA = va === null || Number.isNaN(va);
      const videB = vb === null || Number.isNaN(vb);
      if (videA !== videB) return videA ? 1 : -1;
    } else {
      const ecart =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : COLLATION.compare(String(va), String(vb));
      if (ecart !== 0) return ecart * signe;
    }
    return (
      Date.parse(b.derniereModification) - Date.parse(a.derniereModification) ||
      a.cle.localeCompare(b.cle)
    );
  });
}

/**
 * L'ordre des pastilles du filtre par état (demande du 9 décembre 2026) :
 * ce qui attend une action d'abord, puis ce qui est fait, puis ce qui est
 * clos. Les libellés sont ceux de la colonne « État » : aucun mot nouveau.
 */
export const ORDRE_DES_ETATS: readonly EtatDuParrain[] = [
  'attente_parrain',
  'attente_candidat',
  'complete',
  'repris',
  'expire',
  'revoque',
];

/**
 * Le nombre de lignes de chaque état, sur les parrains donnés — ceux que la
 * recherche a gardés : le chiffre d'une pastille dit ce qu'un clic montrera.
 */
export function compterParEtat(parrains: readonly Parrain[]): Record<EtatDuParrain, number> {
  const comptes = Object.fromEntries(ORDRE_DES_ETATS.map((e) => [e, 0])) as Record<
    EtatDuParrain,
    number
  >;
  for (const p of parrains) for (const l of p.lignes) comptes[l.etat] += 1;
  return comptes;
}

/**
 * « À relancer » (demande du 9 décembre 2026) : depuis le 8 novembre, aucune
 * relance ne part toute seule, les référents relancent eux-mêmes. La pastille
 * leur montre qui.
 */
export const A_RELANCER = 'a_relancer' as const;

/** Ce qu'une pastille garde : un état, ou les lignes à relancer. */
export type FiltreDesParrains = EtatDuParrain | typeof A_RELANCER;

/** Une ligne en attente depuis plus de ce délai est à relancer. */
export const DELAI_DE_RELANCE_JOURS = 7;

const JOUR = 24 * 60 * 60 * 1000;

/**
 * Depuis quand une ligne attend : l'invitation ou sa dernière relance pour le
 * parrain, la présentation pour le candidat. `null` pour une ligne qui
 * n'attend rien de personne.
 */
export function debutDeLAttente(ligne: LigneDuTableau): string | null {
  if (ligne.etat === 'attente_parrain') return plusRecente(ligne.cree_le, ligne.relance_le);
  if (ligne.etat === 'attente_candidat') return ligne.presente_le;
  return null;
}

/** Le nombre de jours entiers d'attente, ou `null`. */
export function joursDAttente(ligne: LigneDuTableau, maintenant: number): number | null {
  const debut = debutDeLAttente(ligne);
  if (!debut) return null;
  const ecoule = maintenant - Date.parse(debut);
  return Number.isFinite(ecoule) ? Math.max(0, Math.floor(ecoule / JOUR)) : null;
}

/** « depuis aujourd’hui », « depuis 1 jour », « depuis 12 jours ». */
export function depuis(jours: number): string {
  if (jours < 1) return 'depuis aujourd’hui';
  return `depuis ${jours} jour${jours > 1 ? 's' : ''}`;
}

/**
 * Une ligne à relancer :
 * - en attente du parrain ou du candidat depuis plus de sept jours ;
 * - ou au lien expiré : celui du candidat, qui n'a jamais complété sa fiche
 *   (« Renvoyer au candidat » la remet en attente) ; celui du parrain, tant
 *   qu'aucune invitation ne lui a été envoyée depuis.
 *
 * `parrain` est le parrain entier, toutes lignes : une invitation plus récente
 * compte même si un filtre la cache.
 */
export function estARelancer(ligne: LigneDuTableau, parrain: Parrain, maintenant: number): boolean {
  const jours = joursDAttente(ligne, maintenant);
  if (jours !== null) return jours > DELAI_DE_RELANCE_JOURS;
  if (ligne.etat !== 'expire') return false;
  if (ligne.presente_le !== null) return true;
  const invite = Date.parse(ligne.cree_le);
  const toutes = parrain.toutesSesLignes ?? parrain.lignes;
  return !toutes.some((l) => l !== ligne && Date.parse(l.cree_le) > invite);
}

/** Le nombre de lignes à relancer, sur les parrains donnés. */
export function compterARelancer(parrains: readonly Parrain[], maintenant: number): number {
  let n = 0;
  for (const p of parrains) for (const l of p.lignes) if (estARelancer(l, p, maintenant)) n += 1;
  return n;
}

/**
 * Ne garde, sous chaque parrain, que les lignes de l'état choisi — ou à
 * relancer ; un parrain sans aucune de ces lignes disparaît. `null` rend tout.
 *
 * Le parrain garde ses chiffres d'ensemble — candidats présentés, ouvertures,
 * dates : on a filtré ce qu'on montre, pas ce qu'il a fait.
 */
export function filtrerParEtat(
  parrains: readonly Parrain[],
  filtre: FiltreDesParrains | null,
  maintenant: number = Date.now(),
): Parrain[] {
  if (filtre === null) return [...parrains];
  return garderLesLignes(parrains, (l, p) =>
    filtre === A_RELANCER ? estARelancer(l, p, maintenant) : l.etat === filtre,
  );
}

/**
 * Le filtre commun aux pastilles et aux menus : sous chaque parrain, les
 * seules lignes retenues ; un parrain sans aucune disparaît. Il garde ses
 * chiffres d'ensemble, et toutes ses lignes pour « À relancer ».
 */
function garderLesLignes(
  parrains: readonly Parrain[],
  garder: (ligne: LigneDuTableau, parrain: Parrain) => boolean,
): Parrain[] {
  const gardes: Parrain[] = [];
  for (const p of parrains) {
    const lignes = p.lignes.filter((l) => garder(l, p));
    if (lignes.length > 0) gardes.push({ ...p, lignes, toutesSesLignes: p.toutesSesLignes ?? p.lignes });
  }
  return gardes;
}

/** Un référent du menu « Référent » (demande du 9 décembre 2026). */
export type ReferentDuTableau = { id: string; nom: string };

/**
 * Une ligne est celle d'un référent s'il a invité le parrain, ou s'il est le
 * référent du candidat présenté. Les deux : une invitation sans réponse n'a
 * pas encore de candidat, donc pas de référent, et c'est elle qu'on relance.
 */
export function estALuiLaLigne(ligne: LigneDuTableau, referent: string): boolean {
  return ligne.envoye_par_id === referent || ligne.candidat_referent_id === referent;
}

/**
 * Les référents nommés dans le tableau, auteurs d'invitations ou référents
 * de candidats, chacun une fois, par ordre alphabétique — sans `moi`, que le
 * menu met en tête sous « Moi ».
 */
export function referentsDuTableau(
  parrains: readonly Parrain[],
  moi: string | null = null,
): ReferentDuTableau[] {
  const vus = new Map<string, string>();
  for (const p of parrains) {
    for (const l of p.lignes) {
      if (l.envoye_par_id && l.envoye_par_nom) vus.set(l.envoye_par_id, l.envoye_par_nom);
      if (l.candidat_referent_id && l.candidat_referent_nom) {
        vus.set(l.candidat_referent_id, l.candidat_referent_nom);
      }
    }
  }
  if (moi) vus.delete(moi);
  return [...vus]
    .map(([id, nom]) => ({ id, nom }))
    .sort((a, b) => COLLATION.compare(a.nom, b.nom) || a.id.localeCompare(b.id));
}

/**
 * Ne garde, sous chaque parrain, que les lignes du référent choisi ; un
 * parrain sans aucune disparaît. `null` rend tout. Comme le filtre par état,
 * le parrain garde ses chiffres d'ensemble.
 */
export function filtrerParReferent(parrains: readonly Parrain[], referent: string | null): Parrain[] {
  if (referent === null) return [...parrains];
  return garderLesLignes(parrains, (l) => estALuiLaLigne(l, referent));
}

/** Une loge du menu « Loge » (demande du 9 décembre 2026). */
export type LogeDuTableau = { id: string; nom: string };

/** Les loges des dossiers du tableau, chacune une fois, par ordre alphabétique. */
export function logesDuTableau(parrains: readonly Parrain[]): LogeDuTableau[] {
  const vues = new Map<string, string>();
  for (const p of parrains) for (const l of p.lignes) vues.set(l.loge_id, l.loge_nom ?? 'Loge sans nom');
  return [...vues]
    .map(([id, nom]) => ({ id, nom }))
    .sort((a, b) => COLLATION.compare(a.nom, b.nom) || a.id.localeCompare(b.id));
}

/**
 * Ne garde que les lignes dont le dossier est dans la loge choisie — la
 * loge du dossier, liste fermée, et non celle que le parrain a écrite à la
 * main. `null` rend tout.
 */
export function filtrerParLoge(parrains: readonly Parrain[], loge: string | null): Parrain[] {
  if (loge === null) return [...parrains];
  return garderLesLignes(parrains, (l) => l.loge_id === loge);
}

const JOUR_A_PARIS = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** Le jour à Paris d'un horodatage, en « AAAA-MM-JJ », ou `null`. */
function jourAParis(horodatage: string | null): string | null {
  if (!horodatage) return null;
  const date = new Date(horodatage);
  if (Number.isNaN(date.getTime())) return null;
  const [j, m, a] = JOUR_A_PARIS.format(date).split('/');
  return `${a}-${m}-${j}`;
}

/**
 * Les dates qui disent qu'une ligne a vécu : l'invitation, la relance, la
 * présentation, la fiche complétée, la dernière modification.
 */
function activitesDeLaLigne(ligne: LigneDuTableau): (string | null)[] {
  return [
    ligne.cree_le,
    ligne.relance_le,
    ligne.presente_le,
    ligne.candidature_completee_le,
    ligne.modifie_le,
  ];
}

/**
 * Les lignes de l'exercice (demande du 9 décembre 2026) : celles dont l'une
 * des activités tombe entre le début et la fin de l'exercice réglé dans
 * Paramètres › Exercice, bornes comprises, en jours de Paris. Une invitation
 * d'avant l'exercice, relancée ou présentée pendant, reste : rien d'utile ne
 * disparaît.
 *
 * Sans exercice réglé, tout reste : mieux vaut un tableau complet qu'un
 * tableau vide sans raison apparente.
 */
export function lignesDeLExercice(
  lignes: readonly LigneDuTableau[],
  exercice: { debut: string | null; fin: string | null },
): LigneDuTableau[] {
  const { debut, fin } = exercice;
  if (!debut || !fin) return [...lignes];
  return lignes.filter((l) =>
    activitesDeLaLigne(l).some((d) => {
      const jour = jourAParis(d);
      return jour !== null && jour >= debut && jour <= fin;
    }),
  );
}
