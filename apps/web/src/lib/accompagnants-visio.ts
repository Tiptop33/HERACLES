import { z } from 'zod';
import { DEPARTEMENTS_ACCOMPAGNANTS } from './accompagnants';

/**
 * La visio des frères de la commission ACCOMPAGNANTS (demande du 14 décembre
 * 2026, migration 0154) : ce que l'écran et les routes partagent, sans
 * dépendance serveur — les salles, la lecture tolérante de ce qui revient de
 * la base et du serveur vidéo, les phrases de l'écran, et les deux règles
 * d'affichage de la réunion (qui est à l'écran, sur quelle grille).
 *
 * Le vocabulaire : une « salle » est permanente — la commission, ou un
 * département ; la « réunion » est ce qui s'y passe tant qu'un frère y est.
 * Le « laissez-passer » est le jeton signé qui ouvre UNE salle, quelques
 * minutes. Rien de la réunion n'est écrit nulle part : ni l'image, ni le son,
 * ni qui y était (`docs/visio.md`).
 */

/** Les salles, dans l'ordre de l'écran : la commission, puis les départements. */
export const SALLES_DE_VISIO = ['commission', '33', '40', '47', '64pb', '64b'] as const;
export type SalleDeVisio = (typeof SALLES_DE_VISIO)[number];

/** Le nombre de frères qu'une salle accueille. Le serveur vidéo tient la même limite. */
export const PLACES_PAR_SALLE = 25;
/** Les vignettes de la fenêtre agrandie ; les autres frères sont en marge, en photo. */
export const VIGNETTES_EN_GRAND = 9;
/** Les vignettes de la fenêtre à sa taille ordinaire. */
export const VIGNETTES_EN_PETIT = 4;
/** Les vignettes de la bande, quand un écran partagé occupe la scène. */
export const VIGNETTES_EN_BANDE = 4;
/** La durée de vie d'un laissez-passer, en secondes : le temps d'entrer, pas davantage. */
export const VALIDITE_DU_LAISSEZ_PASSER_S = 5 * 60;

export const estUneSalle = (code: unknown): code is SalleDeVisio =>
  typeof code === 'string' && (SALLES_DE_VISIO as readonly string[]).includes(code);

export function libelleDeLaSalle(code: SalleDeVisio): string {
  return code === 'commission' ? 'Commission' : DEPARTEMENTS_ACCOMPAGNANTS[code];
}

/** À qui la salle s'ouvre, en une ligne sous son nom. */
export function publicDeLaSalle(code: SalleDeVisio): string {
  return code === 'commission'
    ? 'Tous les frères de la commission.'
    : 'Les frères de ce département, et ceux qui dirigent la commission.';
}

const PREFIXE = 'accompagnants-';

/** Le nom de la salle sur le serveur vidéo. */
export const nomSurLeServeurVideo = (code: SalleDeVisio): string => `${PREFIXE}${code}`;

// ---------------------------------------------------------------------------
// Ce qu'on envoie aux routes
// ---------------------------------------------------------------------------

/** POST /api/accompagnants/visio/jeton : demander le laissez-passer d'une salle. */
export const EntrerEnVisio = z.object({ salle: z.enum(SALLES_DE_VISIO, 'Salle inconnue.') }, 'Demande invalide.');

// ---------------------------------------------------------------------------
// Ce qui revient — lu sans rien supposer
// ---------------------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const estUnObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/**
 * Vrai si cette identité est celle d'un compte. En réunion, l'identité d'un
 * frère est l'identifiant de son compte, posé par le laissez-passer : sa photo
 * s'en déduit, et rien d'autre ne doit entrer dans l'adresse d'une photo.
 */
export const estUnCompte = (id: unknown): id is string => typeof id === 'string' && UUID.test(id);

/** Un frère en réunion. Son identifiant est celui de son compte : sa photo s'en déduit. */
export type PresentEnVisio = { id: string; nom: string; a_photo: boolean };

/** Une salle telle que l'écran la montre ; `presents` vaut `null` quand le serveur vidéo ne répond pas. */
export type EtatDeSalle = { code: SalleDeVisio; presents: PresentEnVisio[] | null };

export const nomDuFrere = (p: { prenom?: unknown; nom?: unknown }): string =>
  [p.prenom, p.nom]
    .filter((m): m is string => typeof m === 'string' && m.trim() !== '')
    .map((m) => m.trim())
    .join(' ') || 'Un frère';

/** Deux lettres pour qui n'a pas de photo. */
export const initialesDuNom = (nom: string): string =>
  (
    nom
      .split(/\s+/)
      .filter(Boolean)
      .map((m) => m.charAt(0).toUpperCase())
      .join('') || '?'
  ).slice(0, 2);

/** Les salles que la base ouvre au frère (`accompagnants_salles_de_visio`), dans son ordre. */
export function lireLesCodes(donnee: unknown): SalleDeVisio[] {
  if (!Array.isArray(donnee)) return [];
  const codes: SalleDeVisio[] = [];
  for (const ligne of donnee) {
    const code = estUnObjet(ligne) ? ligne.code : ligne;
    if (estUneSalle(code) && !codes.includes(code)) codes.push(code);
  }
  return codes;
}

/** Ce que la base rend à qui entre (`accompagnants_entrer_en_visio`) : sa ligne, ou rien. */
export function lireMonEntree(donnee: unknown): PresentEnVisio | null {
  const ligne = Array.isArray(donnee) ? donnee[0] : donnee;
  if (!estUnObjet(ligne) || typeof ligne.profil_id !== 'string' || !UUID.test(ligne.profil_id)) return null;
  return { id: ligne.profil_id, nom: nomDuFrere(ligne), a_photo: ligne.a_photo === true };
}

const parNom = (a: PresentEnVisio, b: PresentEnVisio) => a.nom.localeCompare(b.nom, 'fr') || a.id.localeCompare(b.id);

/**
 * Les présents d'une salle, tels que le serveur vidéo les liste
 * (`ListParticipants`). Ne sont gardés que les comptes : une identité qui
 * n'est pas un identifiant de compte n'a pas reçu son laissez-passer d'ici.
 */
export function lireLesPresents(donnee: unknown): PresentEnVisio[] {
  const liste = estUnObjet(donnee) ? donnee.participants : null;
  if (!Array.isArray(liste)) return [];
  const presents = new Map<string, PresentEnVisio>();
  for (const p of liste) {
    if (!estUnObjet(p) || typeof p.identity !== 'string' || !UUID.test(p.identity)) continue;
    if (p.state === 'DISCONNECTED') continue;
    const attributs = estUnObjet(p.attributes) ? p.attributes : {};
    presents.set(p.identity, {
      id: p.identity,
      nom: typeof p.name === 'string' && p.name.trim() !== '' ? p.name.trim() : 'Un frère',
      a_photo: attributs.photo === '1',
    });
  }
  return [...presents.values()].sort(parNom);
}

/** Ce que GET /api/accompagnants/visio/salles rend à l'écran. */
export function lireLesSalles(donnee: unknown): EtatDeSalle[] {
  const liste = estUnObjet(donnee) ? donnee.salles : null;
  if (!Array.isArray(liste)) return [];
  const salles: EtatDeSalle[] = [];
  for (const s of liste) {
    if (!estUnObjet(s) || !estUneSalle(s.code) || salles.some((d) => d.code === s.code)) continue;
    const presents = Array.isArray(s.presents)
      ? s.presents.flatMap((p): PresentEnVisio[] =>
          estUnObjet(p) && typeof p.id === 'string' && UUID.test(p.id) && typeof p.nom === 'string'
            ? [{ id: p.id, nom: p.nom, a_photo: p.a_photo === true }]
            : [],
        )
      : null;
    salles.push({ code: s.code, presents });
  }
  return salles;
}

/** Le laissez-passer, tel que POST /api/accompagnants/visio/jeton le rend. */
export type LaissezPasser = { url: string; jeton: string; salle: SalleDeVisio; moi: PresentEnVisio };

export function lireLeLaissezPasser(donnee: unknown): LaissezPasser | null {
  if (!estUnObjet(donnee) || !estUneSalle(donnee.salle)) return null;
  if (typeof donnee.url !== 'string' || !/^wss?:\/\//.test(donnee.url)) return null;
  if (typeof donnee.jeton !== 'string' || donnee.jeton.split('.').length !== 3) return null;
  const moi = donnee.moi;
  if (!estUnObjet(moi) || typeof moi.id !== 'string' || !UUID.test(moi.id) || typeof moi.nom !== 'string') return null;
  return {
    url: donnee.url,
    jeton: donnee.jeton,
    salle: donnee.salle,
    moi: { id: moi.id, nom: moi.nom, a_photo: moi.a_photo === true },
  };
}

/**
 * Les présents de la salle où le frère vient d'entrer, lui compris. Le serveur
 * vidéo met quelques secondes à le dire à l'onglet (sa réponse est gardée, et
 * relue toutes les dix secondes) : sans cela, l'onglet affichait « Personne
 * pour l'instant. » à côté de « Vous y êtes ». On n'ajoute que soi, là où l'on
 * est ; une présence indisponible le reste.
 */
export function presentsAvecMoi(
  presents: PresentEnVisio[] | null,
  moi: PresentEnVisio | null | undefined,
): PresentEnVisio[] | null {
  if (!moi || presents === null || presents.some((p) => p.id === moi.id)) return presents;
  return [...presents, moi].sort(parNom);
}

// ---------------------------------------------------------------------------
// Les phrases de l'écran
// ---------------------------------------------------------------------------

export const estPleine = (presents: PresentEnVisio[] | null): boolean =>
  presents !== null && presents.length >= PLACES_PAR_SALLE;

/** Sous le nom de la salle : qui s'y trouve, en nombre. */
export function phraseDePresence(presents: PresentEnVisio[] | null): string {
  if (presents === null) return 'Présence indisponible pour l’instant.';
  if (presents.length === 0) return 'Personne pour l’instant.';
  if (estPleine(presents)) return `Salle pleine : ${presents.length} frères en réunion.`;
  return presents.length === 1 ? '1 frère en réunion.' : `${presents.length} frères en réunion.`;
}

/**
 * Ce que le frère lit quand la réunion s'arrête sans qu'il l'ait quittée. La
 * raison est celle que le serveur vidéo donne (`DisconnectReason`, par son nom).
 * Ne sert qu'une fois entré : une entrée qui échoue a sa propre phrase
 * (`phraseDEchecDEntree`), plus précise que la raison donnée ici.
 */
export function phraseDeSortie(raison: string | undefined): string {
  switch (raison) {
    case 'DUPLICATE_IDENTITY':
      return 'Vous avez rejoint cette réunion depuis un autre appareil ou un autre onglet : elle continue là-bas.';
    case 'PARTICIPANT_REMOVED':
      return 'Vous avez été sorti de la réunion.';
    case 'ROOM_DELETED':
    case 'ROOM_CLOSED':
    case 'SERVER_SHUTDOWN':
      return 'La réunion a été interrompue : le serveur vidéo redémarre. Rejoignez-la de nouveau dans un instant.';
    default:
      return 'La connexion à la réunion est perdue.';
  }
}

/**
 * La raison d'une entrée qui échoue, lue dans l'erreur de la bibliothèque
 * vidéo (`ConnectionError`). `noms` est son énumération `ConnectionErrorReason`.
 *
 * On lit le numéro (`reason`), pas le nom (`reasonName`) : quand la salle ne
 * s'ouvre pas, la bibliothèque (2.26) fabrique une erreur « ServerUnreachable »
 * puis y recopie le numéro de la vraie cause — sans en corriger le nom. À s'en
 * tenir au nom, un refus ou une salle pleine se lisaient « serveur injoignable ».
 */
export function raisonDEchec(erreur: unknown, noms?: { readonly [numero: number]: string }): string | undefined {
  if (typeof erreur !== 'object' || erreur === null) return undefined;
  const { reason, reasonName } = erreur as { reason?: unknown; reasonName?: unknown };
  const nom = typeof reason === 'number' ? noms?.[reason] : undefined;
  if (typeof nom === 'string') return nom;
  return typeof reasonName === 'string' ? reasonName : undefined;
}

/**
 * Ce que le frère lit quand il n'a pas pu entrer dans la salle alors que son
 * laissez-passer était délivré : c'est le serveur vidéo, ou le chemin jusqu'à
 * lui, qui a manqué. `raison` est celle que donne la bibliothèque vidéo
 * (`ConnectionError.reasonName`), `message` le sien.
 *
 * Trois familles, qu'il ne faut pas confondre :
 *  - le serveur a répondu, et n'a pas ouvert (`WebSocket`, `LeaveRequest`) :
 *    il redémarre, ou la salle vient de se remplir — deux frères ont pris la
 *    dernière place au même instant. La connexion du frère n'y est pour rien,
 *    on ne lui demande pas de la vérifier ; « Rejoindre de nouveau » repasse
 *    par HERACLES, qui dira « salle pleine » si elle l'est ;
 *  - rien n'a répondu (`ServerUnreachable`, `Timeout`) : là, c'est peut-être
 *    sa connexion ;
 *  - la salle répond mais la liaison vidéo ne s'établit pas : un réseau qui
 *    laisse passer la page et pas la vidéo (pare-feu d'entreprise, certains
 *    Wi-Fi publics). Le dire évite de faire recommencer dix fois.
 */
export function phraseDEchecDEntree(raison: string | undefined, message?: string): string {
  switch (raison) {
    case 'NotAllowed':
      return 'Le serveur vidéo a refusé l’entrée dans la salle. Réessayez dans un instant.';
    case 'WebSocket':
    case 'LeaveRequest':
      return 'Le serveur vidéo n’a pas ouvert la salle. Réessayez dans un instant.';
    case 'ServerUnreachable':
    case 'ServiceNotFound':
    case 'Timeout':
      return 'Le serveur vidéo ne répond pas. Vérifiez votre connexion, puis réessayez.';
    case 'InternalError':
      if (/pc connection|peer ?connection/i.test(message ?? '')) {
        return 'La liaison vidéo n’a pas pu s’établir : le réseau où vous êtes bloque peut-être la visio (réseau d’entreprise, Wi-Fi public). Essayez depuis un autre réseau.';
      }
      return 'L’entrée dans la salle a échoué. Réessayez dans un instant.';
    default:
      return 'L’entrée dans la salle a échoué. Réessayez dans un instant.';
  }
}

/**
 * Ce que le frère lit quand son micro, sa caméra ou le partage de son écran ne
 * démarre pas. `nom` est celui de l'erreur du navigateur. Rien (`null`) quand
 * il a lui-même renoncé au partage d'écran : il le sait.
 */
export function phraseDuSouciDAppareil(quoi: 'micro' | 'camera' | 'ecran', nom: string | undefined): string | null {
  const le = quoi === 'micro' ? 'Le micro' : quoi === 'camera' ? 'La caméra' : 'Le partage d’écran';
  switch (nom) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      if (quoi === 'ecran') return null;
      return `${le} est bloqué${quoi === 'camera' ? 'e' : ''} par le navigateur. Autorisez-${quoi === 'camera' ? 'la' : 'le'} pour ce site (réglages du site, près de l’adresse), puis réessayez.`;
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      if (quoi === 'ecran') return 'Le partage d’écran n’a pas démarré.';
      return quoi === 'micro' ? 'Aucun micro n’a été trouvé sur cet appareil.' : 'Aucune caméra n’a été trouvée sur cet appareil.';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      if (quoi === 'ecran') return 'Le partage d’écran n’a pas démarré.';
      return `${le} ne répond pas : une autre application s’en sert peut-être. Fermez-la, puis réessayez.`;
    default:
      return `${le} n’a pas démarré. Réessayez.`;
  }
}

// ---------------------------------------------------------------------------
// La fenêtre de la réunion : sa taille, et ce qu'elle demande au serveur vidéo
// ---------------------------------------------------------------------------

/**
 * Les trois tailles de la fenêtre : « ordinaire » à son ouverture, flottante ;
 * « agrandie » pour ne suivre que la réunion ; « réduite » à une barre — on
 * entend, on ne voit plus, et l'on consulte un dossier.
 */
export type TailleDeFenetre = 'ordinaire' | 'agrandie' | 'reduite';

/** Combien de frères ont une vignette, selon la taille de la fenêtre et la scène. */
export function placesPour(taille: TailleDeFenetre, ecranPartage: boolean): number {
  if (taille === 'reduite') return 0;
  if (ecranPartage) return VIGNETTES_EN_BANDE;
  return taille === 'agrandie' ? VIGNETTES_EN_GRAND : VIGNETTES_EN_PETIT;
}

/** La finesse d'image demandée pour une caméra : le serveur vidéo en diffuse trois. */
export type QualiteVideo = 'basse' | 'moyenne' | 'haute';

/**
 * La finesse demandée pour chaque caméra, selon le nombre de vignettes : plus
 * elles sont nombreuses, plus elles sont petites, et moins il faut d'image.
 * C'est ce qui borne le débit du serveur — à neuf vignettes, chacune arrive en
 * « basse » (320 × 180), quelle que soit la taille de l'écran. La règle est
 * écrite ici, et non laissée au navigateur, pour que ce débit soit prévisible :
 * le VPS est partagé.
 */
export function qualitePour(vignettes: number, taille: TailleDeFenetre, ecranPartage: boolean): QualiteVideo {
  if (ecranPartage) return 'basse';
  if (taille === 'agrandie') return vignettes <= 1 ? 'haute' : vignettes <= 4 ? 'moyenne' : 'basse';
  return vignettes <= 1 ? 'moyenne' : 'basse';
}

// ---------------------------------------------------------------------------
// Qui est à l'écran
// ---------------------------------------------------------------------------

/** Un frère en réunion, vu par la règle d'affichage. */
export type AuTableau = {
  id: string;
  /** Sa caméra est allumée. */
  camera: boolean;
  /** L'instant (ms) où il a parlé pour la dernière fois ; 0 s'il n'a rien dit. */
  aParle: number;
  /** C'est le frère qui regarde. */
  moi: boolean;
};

/** Le plus digne d'être à l'écran d'abord : la caméra, puis la parole la plus récente. */
const parMerite = (a: AuTableau, b: AuTableau) => Number(b.camera) - Number(a.camera) || b.aParle - a.aParle;
const merite = (a: AuTableau, b: AuTableau) => parMerite(a, b) < 0;

/**
 * Qui occupe les vignettes, quand il y a plus de frères que de places.
 *
 * L'écran ne doit pas danser : qui y est y reste, à sa place. Un frère n'en
 * sort que pour céder à plus digne que lui — une caméra allumée passe devant
 * une caméra éteinte, et à caméras égales, celui qui vient de parler passe
 * devant celui qui s'est tu depuis le plus longtemps. Sa propre image, caméra
 * allumée, ne cède jamais : on veut voir ce qu'on montre.
 *
 * `avant` est la liste rendue au tour précédent ; l'ordre rendu est celui des
 * vignettes.
 */
export function quiEstALEcran(avant: readonly string[], freres: readonly AuTableau[], places: number): string[] {
  if (places <= 0) return [];
  const parId = new Map(freres.map((f) => [f.id, f]));
  const ecran = [...new Set(avant)].filter((id) => parId.has(id)).slice(0, places);
  const dehors = () => freres.filter((f) => !ecran.includes(f.id)).sort(parMerite);
  // Celui qui céderait sa place : le moins digne, et jamais sa propre caméra.
  const leMoinsDigne = () =>
    ecran
      .map((id) => parId.get(id)!)
      .filter((f) => !(f.moi && f.camera))
      .sort((a, b) => parMerite(b, a))[0];
  const remplacer = (sortant: AuTableau, entrant: AuTableau) => {
    ecran[ecran.indexOf(sortant.id)] = entrant.id;
  };

  // Sa propre caméra d'abord.
  const moi = freres.find((f) => f.moi && f.camera);
  if (moi && !ecran.includes(moi.id)) {
    if (ecran.length < places) ecran.push(moi.id);
    else {
      const sortant = leMoinsDigne();
      if (sortant) remplacer(sortant, moi);
    }
  }
  // Les places libres, aux plus dignes.
  for (const f of dehors()) {
    if (ecran.length >= places) break;
    ecran.push(f.id);
  }
  // Puis les remplacements : chacun améliore l'écran, donc la boucle s'arrête.
  for (let tour = 0; tour < freres.length; tour++) {
    const entrant = dehors()[0];
    const sortant = leMoinsDigne();
    if (!entrant || !sortant || !merite(entrant, sortant)) break;
    remplacer(sortant, entrant);
  }
  return ecran;
}

/**
 * La grille qui donne les plus grandes vignettes : pour `nombre` vignettes
 * dans un cadre de `largeur` × `hauteur`, le nombre de colonnes et de lignes
 * qui laisse à chaque case la plus grande image au rapport voulu.
 *
 * Carré par défaut, et non 4/3 : l'image remplit sa case en se rognant, et un
 * visage tient dans un carré quelle que soit la forme de la case. Viser 4/3
 * rangeait quatre frères en quatre bandeaux sur un écran tenu debout — le
 * front et le menton coupés — là où deux par deux les montre entiers.
 */
export function grillePour(
  nombre: number,
  largeur: number,
  hauteur: number,
  rapport = 1,
): { colonnes: number; lignes: number } {
  if (!(nombre > 0) || !(largeur > 0) || !(hauteur > 0)) return { colonnes: 1, lignes: 1 };
  let meilleure = { colonnes: 1, lignes: nombre, cote: 0 };
  for (let colonnes = 1; colonnes <= nombre; colonnes++) {
    const lignes = Math.ceil(nombre / colonnes);
    // La plus large image au bon rapport qui tienne dans une case.
    const cote = Math.min(largeur / colonnes, (hauteur / lignes) * rapport);
    if (cote > meilleure.cote + 1e-6) meilleure = { colonnes, lignes, cote };
  }
  return { colonnes: meilleure.colonnes, lignes: meilleure.lignes };
}
