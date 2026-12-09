import {
  LISTES_REFERMEES,
  type CandidatReferme,
  type ListeRefermee,
} from './candidats-refermes';
import { initiales } from './format';
import { supabaseServer } from './supabase-server';
import {
  estArchive,
  estCloture,
  estFerme,
  etatDuSuivi,
  tauxDeRemplissage,
  type Suivi,
} from './suivi';

/**
 * Le poste de travail : la liste permanente des candidats de la loge, et la
 * fiche qui s'ouvre à côté (maquette 1c).
 *
 * Deux lectures, deux fonctions de la base — jamais la table :
 *
 *   · `candidats_de_la_loge()` (0019) rend la liste, et rien que ce que la
 *     liste affiche ;
 *   · `fiche_candidat()` (0020) rend une fiche, si l'appelant a le droit de la
 *     voir dans sa loge.
 *
 * Aucune de ces requêtes n'écrit « where loge_id = la mienne » : c'est la base
 * qui tranche. Un filtre oublié ici ne peut rien laisser fuir.
 */

/** Une ligne de la liste de gauche. Volontairement pauvre : c'est une liste. */
export type LigneCandidat = {
  id: string;
  numero: number | null;
  nom: string | null;
  prenom: string | null;
  age: number | null;
  /** Le métier, ou l'emploi recherché à défaut — jamais une case vide. */
  metier: string | null;
  ville: string | null;
  /** Les deux façons de refermer un dossier, reprises de Bubble. */
  cloture: string | null;
  archive: string | null;
  loge_id: string | null;
  loge_nom: string | null;
  referent_nom: string | null;
  a_une_photo: boolean;
  /** Elle ou il est mon suivi : mon candidat, ou celui que je parraine. */
  c_est_mon_suivi: boolean;
  /** Personne ne l'accompagne. C'est ce que la maquette appelle « urgent ». */
  sans_referent: boolean;
  /**
   * Ce que la personne cherche (migration 0033) : c'est elle qui colore le
   * liseré du rang. Vide quand le libellé venu de Bubble ne se reconnaît pas —
   * le rang n'a alors pas de liseré, plutôt qu'une couleur prise au hasard.
   *
   * La règle de rangement vit dans `famille_de_recherche()`, en base, et nulle
   * part ailleurs : une couleur de la liste ne peut donc pas contredire une
   * pastille de l'accueil.
   */
  famille: Famille | null;
  /**
   * La session peut supprimer ce dossier (migration 0062) : le titre, la
   * loge, et un dossier ouvert dans HERACLES — ceux de Bubble reviendraient à
   * la reprise. C'est lui qui fait paraître la corbeille du rang.
   */
  supprimable: boolean;
};

/** Les quatre familles de recherche, telles que la base les nomme. */
export type Famille = 'emploi' | 'alternance' | 'stage' | 'changement';

/** La fiche de droite, telle que 0020 la rend. */
export type Fiche = {
  id: string;
  numero: number | null;
  bubble_id: string | null;

  nom: string | null;
  prenom: string | null;
  email: string | null;
  telephone: string | null;
  age: number | null;
  situation_familiale: string | null;
  ville: string | null;
  code_postal: string | null;
  adresse: string | null;

  type_emploi: string | null;
  emploi_recherche: string | null;
  mobilite_geographique: string | null;
  debut_stage: string | null;
  secteur_activite_libelle: string | null;
  metier_libelle: string | null;

  formations: string | null;
  experiences: string | null;
  competences: string | null;
  savoir_etre: string | null;
  informatique: string | null;
  permis_vl: string | null;
  vehicule: string | null;

  appreciation: string | null;
  cloture: string | null;
  archive: string | null;
  referent_nom: string | null;
  parrain_nom: string | null;
  loge_nom: string | null;

  cv_chemin: string | null;
  cv_url: string | null;
  cv_anonyme_chemin: string | null;
  cv_anonyme_url: string | null;
  lettre_motivation_chemin: string | null;
  lettre_motivation_url: string | null;
  a_une_photo: boolean;

  cree_le: string | null;
  maj_le: string | null;

  /** Le droit d'y écrire : référent ou parrain, et personne d'autre. */
  modifiable: boolean;

  /**
   * Migration 0057 : le reste de la fiche Bubble, et ce que le parrain a dit
   * en présentant le candidat. Vide pour les fiches reprises — les 102 fiches
   * PARRAIN de Bubble attendent encore d'être déversées.
   */
  a_un_referent: boolean;
  definition_emploi: string | null;
  fin_stage: string | null;
  permis_moto: string | null;
  permis_pl: string | null;
  centres_interet: string | null;
  parrain_email: string | null;
  parrain_presentateur: string | null;
  parrain_telephone: string | null;
  parrain_loge: string | null;
  lien_parente: string | null;
  connait_appartenance: string | null;
  peut_se_devoiler: string | null;
  urgence: number | null;
  urgence_motif: string | null;
  presente_le: string | null;
  candidature_completee_le: string | null;
  loge_id: string | null;
  /** Migration 0120 : « Madame », « Monsieur », ou vide. */
  civilite: string | null;
};

/** La fiche, augmentée des deux indicateurs calculés du lot 3. */
export type FicheOuverte = Fiche & {
  suivi: Suivi;
  remplissage: number;
};

export async function listerCandidatsDeLaLoge(): Promise<LigneCandidat[]> {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('candidats_de_la_loge');
  return (data as LigneCandidat[]) ?? [];
}

/**
 * Le référent en place et le droit d'en choisir un autre (migration 0063), ou
 * `null` hors de ses loges. Le droit est calculé par la base, exactement comme
 * `designer_le_referent()` le vérifiera : le menu ne paraît que là où le geste
 * réussira.
 */
export async function lireDesignation(
  id: string,
): Promise<{ referent_id: string | null; je_peux_choisir: boolean } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('designation_du_candidat', { le_candidat: id });
  return (data as { referent_id: string | null; je_peux_choisir: boolean }[] | null)?.[0] ?? null;
}

/**
 * Une fiche, ou `null`. Un identifiant hors de ses loges donne `null` — non
 * parce qu'on l'a filtré, mais parce que la base ne renvoie rien. Changer
 * l'adresse dans le navigateur ne change rien à cela.
 */
export async function lireFiche(id: string): Promise<FicheOuverte | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('fiche_candidat', { candidat: id });

  const fiche = (data as Fiche[] | null)?.[0];
  if (!fiche) return null;

  return {
    ...fiche,
    suivi: etatDuSuivi(fiche),
    remplissage: tauxDeRemplissage(fiche),
  };
}

/**
 * Ce que le volet peut montrer : deux portées de travail, puis les deux façons
 * de retrouver ce qui est refermé.
 *
 * L'écran s'ouvre sur « Mes candidats » : c'est ce qu'un référent vient faire,
 * et lui présenter d'abord les vingt-quatre dossiers de sa loge lui donne du
 * tri à faire avant de commencer.
 *
 * La valeur reste `loge` derrière le libellé « En cours » — c'est bien la loge
 * entière qu'elle montre, refermés exclus. Les deux moitiés de la phrase sont
 * vraies ; le libellé en dit une, la valeur l'autre.
 *
 * `CLOTURE` et `ARCHIVER` restent deux vues et non une : ce sont deux colonnes
 * distinctes chez Bubble, donc deux gestes distincts, et les confondre à
 * l'écran ferait perdre l'information au premier tri. Toutes deux portent sur
 * la loge — on referme rarement un dossier, et jamais dans l'urgence.
 */
export const VUES = [
  { valeur: 'mes', libelle: 'Mes candidats' },
  { valeur: 'loge', libelle: 'En cours' },
  { valeur: 'clotures', libelle: 'Clôturés' },
  { valeur: 'archives', libelle: 'Archivés' },
] as const;

export type Vue = (typeof VUES)[number]['valeur'];

export function estVue(valeur: unknown): valeur is Vue {
  return VUES.some((v) => v.valeur === valeur);
}

/**
 * La vue sur laquelle l'écran s'ouvre — celle que l'adresse nue désigne.
 *
 * « Mes candidats », sauf pour qui n'en accompagne aucun : un administrateur,
 * qui n'a pas de fiche de référent, ou un compte pas encore rattaché à la
 * sienne. Leur ouvrir un écran vide serait leur dire que l'application ne
 * contient rien.
 */
export function vueDOuverture(lignes: LigneCandidat[]): Vue {
  return lignes.some((l) => l.c_est_mon_suivi && !estFerme(l)) ? 'mes' : 'loge';
}

export function filtrerParVue(lignes: LigneCandidat[], vue: Vue): LigneCandidat[] {
  // L'archive l'emporte : un dossier à la fois clôturé et archivé est rangé,
  // et c'est là qu'on ira le chercher. Les deux vues ne se recoupent donc
  // jamais — additionnées, elles donnent exactement les dossiers refermés, et
  // le même dossier ne se compte pas deux fois.
  if (vue === 'clotures') return lignes.filter((l) => estCloture(l) && !estArchive(l));
  if (vue === 'archives') return lignes.filter(estArchive);

  // Ce qui reste : ni clôturé, ni archivé. C'est le travail en cours.
  const ouverts = lignes.filter((l) => !estFerme(l));
  return vue === 'mes' ? ouverts.filter((l) => l.c_est_mon_suivi) : ouverts;
}

/**
 * La recherche porte sur ce qui est déjà à l'écran. Une loge compte quelques
 * dizaines de candidats — les parcourir coûte moins qu'un aller-retour, et
 * cela évite de recopier un mot saisi dans une expression de filtre.
 */
export function chercher(lignes: LigneCandidat[], recherche: string): LigneCandidat[] {
  const mot = recherche.trim().toLocaleLowerCase('fr');
  if (mot === '') return lignes;

  return lignes.filter((l) =>
    [l.nom, l.prenom, l.metier, l.ville, l.referent_nom, l.loge_nom, l.numero?.toString()]
      .filter(Boolean)
      .some((champ) => String(champ).toLocaleLowerCase('fr').includes(mot)),
  );
}

/**
 * Les tris de la liste des candidats (demande du 9 décembre 2026), comme ceux
 * du tableau des parrains : un clic trie, un second renverse le sens.
 *
 * Sans tri demandé, la liste garde l'ordre de la base : par famille de
 * recherche, puis par numéro. Un tri demandé range la liste entière, familles
 * mêlées — le liseré de couleur de chaque rang dit toujours la sienne.
 */
export const TRIS_DES_CANDIDATS = [
  { valeur: 'numero', libelle: 'N°' },
  { valeur: 'nom', libelle: 'Nom' },
  { valeur: 'ville', libelle: 'Ville' },
  { valeur: 'referent', libelle: 'Référent' },
] as const;

export type TriDesCandidats = (typeof TRIS_DES_CANDIDATS)[number]['valeur'];
export type SensDuTriDesCandidats = 'croissant' | 'decroissant';

export function estTriDesCandidats(valeur: unknown): valeur is TriDesCandidats {
  return TRIS_DES_CANDIDATS.some((t) => t.valeur === valeur);
}

const COLLATION_DES_CANDIDATS = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

/** Un texte vide ne compte pas comme une valeur. */
function texteOuRien(valeur: string | null | undefined): string | null {
  const t = valeur?.trim();
  return t ? t : null;
}

/** Le nom tel que la liste l'affiche, « NOM Prénom » ; `null` s'il n'y en a pas. */
function nomOuRien(l: LigneCandidat): string | null {
  return texteOuRien([texteOuRien(l.nom), texteOuRien(l.prenom)].filter(Boolean).join(' '));
}

function valeurDuTri(l: LigneCandidat, tri: TriDesCandidats): string | number | null {
  switch (tri) {
    case 'numero':
      return l.numero;
    case 'nom':
      return nomOuRien(l);
    case 'ville':
      return texteOuRien(l.ville);
    case 'referent':
      return texteOuRien(l.referent_nom);
  }
}

function comparerValeurs(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : COLLATION_DES_CANDIDATS.compare(String(a), String(b));
}

/**
 * Range les candidats selon un critère, dans un sens. Les cases vides (pas de
 * numéro, de ville, de référent) restent en fin de liste dans les deux sens :
 * renverser le tri ne doit pas faire remonter les vides en tête. À égalité —
 * même ville, même référent —, le nom départage, de A à Z ; puis l'ordre de la
 * base, que le tri de JavaScript garde.
 */
export function trierLesCandidats(
  lignes: readonly LigneCandidat[],
  tri: TriDesCandidats,
  sens: SensDuTriDesCandidats,
): LigneCandidat[] {
  const signe = sens === 'croissant' ? 1 : -1;
  return [...lignes].sort((a, b) => {
    const va = valeurDuTri(a, tri);
    const vb = valeurDuTri(b, tri);
    if (va === null || vb === null) {
      if (va !== vb) return va === null ? 1 : -1;
    } else {
      const ecart = comparerValeurs(va, vb);
      if (ecart !== 0) return ecart * signe;
    }
    if (tri === 'nom') return 0;
    const na = nomOuRien(a);
    const nb = nomOuRien(b);
    if (na === null || nb === null) return na === nb ? 0 : na === null ? 1 : -1;
    return COLLATION_DES_CANDIDATS.compare(na, nb);
  });
}

/**
 * « 13 en cours », comme en tête du volet de la maquette — mais compté sur ce
 * que la vue montre, et non sur la loge entière. Un décompte qui annonce
 * treize au-dessus d'une liste de deux ne compte rien du tout.
 */
export function resumeDeLaVue(lignes: LigneCandidat[], vue: Vue): string {
  const n = lignes.length;
  if (n === 0) return 'aucun';

  if (vue === 'clotures') return `${n} clôturé${n > 1 ? 's' : ''}`;
  if (vue === 'archives') return `${n} archivé${n > 1 ? 's' : ''}`;
  return `${n} en cours`;
}

/** Les dates d'un dossier refermé, telles que `dates_des_dossiers_refermes()` les rend (0071). */
export type DatesDUnDossier = {
  candidat_id: string;
  cree_le: string | null;
  clos_le: string | null;
  clos_estime: boolean;
  archive_le: string | null;
  archive_estime: boolean;
};

/**
 * Une ligne de Paramètres › Archives (« Candidat Clôturé », « Candidat
 * Archivé »), préparée ici pour que le navigateur n'ait plus qu'à l'afficher
 * et à la filtrer. Le lien ouvre la fiche dans l'écran Candidats, sur la
 * pastille de la même liste. La date de fermeture est celle de la clôture
 * pour les clôturés, celle de l'archivage pour les archivés.
 */
export function enCandidatReferme(
  ligne: LigneCandidat,
  liste: ListeRefermee,
  dates?: DatesDUnDossier,
): CandidatReferme {
  const vue = LISTES_REFERMEES[liste].vue;
  const clotures = liste === 'candidats-clotures';
  return {
    id: ligne.id,
    numero: ligne.numero,
    nom: nomDeFamilleDabord(ligne.nom, ligne.prenom),
    sous: sousTitreDuRang(ligne),
    a_une_photo: ligne.a_une_photo,
    initiales: initiales(ligne.prenom, ligne.nom),
    famille: ligne.famille,
    lien: `/espace/candidats?vue=${vue}&fiche=${ligne.id}`,
    cree_le: dates?.cree_le ?? null,
    ferme_le: (clotures ? dates?.clos_le : dates?.archive_le) ?? null,
    ferme_estime: Boolean(clotures ? dates?.clos_estime : dates?.archive_estime),
  };
}

/**
 * Les dossiers refermés, rangés comme les pastilles « Clôturés » et
 * « Archivés » de l'écran Candidats — la même règle, `filtrerParVue()` : un
 * dossier à la fois clôturé et archivé est rangé dans les archivés. La base
 * dit lesquels la session peut voir (l'administration : toutes les loges), et
 * leurs dates (0071).
 */
export async function listerLesDossiersRefermes(): Promise<Record<ListeRefermee, CandidatReferme[]>> {
  const supabase = await supabaseServer();
  const [tous, { data }] = await Promise.all([
    listerCandidatsDeLaLoge(),
    supabase.rpc('dates_des_dossiers_refermes'),
  ]);
  const dates = new Map(((data as DatesDUnDossier[] | null) ?? []).map((d) => [d.candidat_id, d]));
  return {
    'candidats-clotures': filtrerParVue(tous, 'clotures').map((l) =>
      enCandidatReferme(l, 'candidats-clotures', dates.get(l.id)),
    ),
    'candidats-archives': filtrerParVue(tous, 'archives').map((l) =>
      enCandidatReferme(l, 'candidats-archives', dates.get(l.id)),
    ),
  };
}

/**
 * La clôture d'un dossier, pour la fenêtre de réouverture : sa date (d'HERACLES,
 * ou approchée par Bubble) — `null` si la base n'en sait rien.
 */
export async function lireLaDateDeCloture(
  id: string,
): Promise<{ clos_le: string | null; clos_estime: boolean } | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('dates_des_dossiers_refermes');
  const dates = ((data as DatesDUnDossier[] | null) ?? []).find((d) => d.candidat_id === id);
  return dates ? { clos_le: dates.clos_le, clos_estime: dates.clos_estime } : null;
}

/**
 * Le droit de clôturer un dossier (0071), et de le rouvrir (0072) :
 * administrateur, Vénérable Maître, Secrétaire — celui de
 * `puis_je_supprimer_des_candidats()` (0062). La base
 * refuse de toute façon ; ceci ne sert qu'à ne pas montrer un bouton qui
 * échouerait.
 */
export async function puisJeCloturerDesDossiers(): Promise<boolean> {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('puis_je_supprimer_des_candidats');
  return data === true;
}

/** « MARTIN Julie », le nom en tête — c'est par là qu'on cherche quelqu'un. */
export function nomDeFamilleDabord(nom?: string | null, prenom?: string | null): string {
  return [nom?.trim(), prenom?.trim()].filter(Boolean).join(' ') || 'Sans nom';
}

/** « 34 ans · Metz », la seconde ligne d'un rang de la liste. */
export function sousTitreDuRang(ligne: LigneCandidat): string {
  return [ligne.metier, ligne.ville].filter(Boolean).join(' · ');
}
