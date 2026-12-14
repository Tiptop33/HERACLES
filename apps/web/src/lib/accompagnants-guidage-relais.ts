import { randomUUID } from 'node:crypto';
import { TYPE_INSTANTANE, TYPE_META, type Evenement, type LieuDeRepere, type Repere } from './accompagnants-guidage';

/**
 * Le relais de l'écran partagé (migration 0150) : ce que le navigateur du
 * frère envoie attend ici, EN MÉMOIRE, que le navigateur du guide vienne le
 * lire. Rien n'est écrit en base ni sur le disque : un écran partagé montre
 * des données personnelles, il ne laisse aucune copie.
 *
 * Par guidage, le relais garde les événements depuis le dernier « instantané »
 * (la page entière) : c'est ce qu'il faut pour redessiner l'écran chez un
 * guide qui arrive ou qui recharge sa page. Un nouvel instantané chasse tout
 * ce qui le précède.
 *
 * Limite connue : la mémoire est celle d'UN processus. L'application tourne
 * dans un seul conteneur ; à plusieurs, il faudrait un relais partagé. Un
 * redémarrage (mise en ligne) vide le relais : le frère renvoie un instantané
 * à la demande, et le guidage reprend.
 *
 * Les routes vérifient les droits AVANT d'appeler ce module (la session, puis
 * `accompagnants_guidage()`) : lui ne connaît que des identifiants.
 */

/** Au-delà, on demande au frère un nouvel instantané : le tampon repart de là. */
export const TAMPON_MAX_OCTETS = 8 * 1024 * 1024;
export const TAMPON_MAX_EVENEMENTS = 20_000;
/** Un tampon que plus personne ne touche est oublié. */
export const OUBLI_APRES_MS = 5 * 60_000;
/** Sans envoi du frère depuis ce délai, le guide lit que l'écran est « muet ». */
export const MUET_APRES_MS = 15_000;
/** Un repère que le frère n'est pas venu chercher dans ce délai ne s'affiche plus : l'écran a pu changer. */
export const REPERE_PERIME_MS = 10_000;

type Tampon = {
  /** Change à chaque redémarrage du relais : le guide sait qu'il doit tout relire. */
  incarnation: string;
  /** Le numéro du premier événement gardé. Les numéros ne reculent jamais. */
  premier: number;
  evenements: Evenement[];
  octets: number;
  /** Le dernier envoi du frère, même vide. */
  vuLe: number;
  /** Le dernier accès, d'un côté ou de l'autre. */
  toucheLe: number;
  /** Le dernier repère posé par le guide, et quand. Un seul : le suivant le remplace. */
  repere: (Repere & { poseLe: number }) | null;
};

const CLE = Symbol.for('heracles.accompagnants.guidage.relais');
type Hote = typeof globalThis & { [CLE]?: Map<string, Tampon> };

/** Un seul relais par processus, même si le module est chargé par plusieurs routes. */
function tampons(): Map<string, Tampon> {
  const hote = globalThis as Hote;
  hote[CLE] ??= new Map();
  return hote[CLE];
}

function menage(maintenant: number) {
  for (const [id, t] of tampons()) {
    if (maintenant - t.toucheLe > OUBLI_APRES_MS) tampons().delete(id);
  }
}

/** Où commence le dernier instantané d'un envoi (avec l'événement « méta » qui le précède) ; -1 s'il n'y en a pas. */
export function debutDuDernierInstantane(evenements: Evenement[]): number {
  for (let i = evenements.length - 1; i >= 0; i -= 1) {
    if (evenements[i].type === TYPE_INSTANTANE) {
      return i > 0 && evenements[i - 1].type === TYPE_META ? i - 1 : i;
    }
  }
  return -1;
}

/**
 * Le frère dépose ce qui a changé sur son écran. Un envoi vide est un signe
 * de vie. Rend `instantane: true` quand il faut que le frère renvoie la page
 * entière : le relais n'a rien pour ce guidage (premier envoi sans instantané,
 * redémarrage), ou le tampon a trop grossi.
 */
export function deposer(
  id: string,
  evenements: Evenement[],
  octets: number,
  maintenant = Date.now(),
): { instantane: boolean } {
  menage(maintenant);
  const tous = tampons();
  let t = tous.get(id);
  const debut = debutDuDernierInstantane(evenements);

  if (!t) {
    // Sans instantané, la suite est inutilisable : on la jette et on le demande.
    if (debut < 0) return { instantane: true };
    t = {
      incarnation: randomUUID(),
      premier: 1,
      evenements: [],
      octets: 0,
      vuLe: maintenant,
      toucheLe: maintenant,
      repere: null,
    };
    tous.set(id, t);
  }
  t.vuLe = maintenant;
  t.toucheLe = maintenant;
  if (evenements.length === 0) return { instantane: false };

  if (debut >= 0) {
    // Un nouvel instantané : tout ce qui précède ne sert plus.
    t.premier = t.premier + t.evenements.length + debut;
    t.evenements = evenements.slice(debut);
    t.octets = octets;
    return { instantane: false };
  }
  if (t.evenements.length === 0) return { instantane: true };

  t.evenements.push(...evenements);
  t.octets += octets;
  return { instantane: t.octets > TAMPON_MAX_OCTETS || t.evenements.length > TAMPON_MAX_EVENEMENTS };
}

export type Suite = {
  incarnation: string | null;
  /** Le numéro du premier événement rendu ; les suivants se suivent. */
  premier: number;
  evenements: Evenement[];
  /** Le guide avait manqué quelque chose : ce qui est rendu repart d'un instantané. */
  reprise: boolean;
  /** Le frère n'envoie plus rien : autre page, onglet masqué, connexion coupée. */
  muet: boolean;
};

/**
 * Le guide lit la suite de ce qu'il a déjà (`apres` : le numéro du dernier
 * événement reçu ; `incarnation` : celle qu'on lui a donnée). S'il a manqué
 * quelque chose — il arrive, le relais a redémarré, un instantané a chassé la
 * suite — tout le tampon lui est rendu, qui commence par un instantané.
 */
export function lire(id: string, apres: number, incarnation: string, maintenant = Date.now()): Suite {
  const t = tampons().get(id);
  if (!t) return { incarnation: null, premier: 0, evenements: [], reprise: false, muet: true };
  t.toucheLe = maintenant;
  const muet = maintenant - t.vuLe > MUET_APRES_MS;
  const dernier = t.premier + t.evenements.length - 1;
  const suit = incarnation === t.incarnation && apres >= t.premier - 1 && apres <= dernier;
  if (!suit) {
    return {
      incarnation: t.incarnation,
      premier: t.premier,
      evenements: t.evenements,
      reprise: t.evenements.length > 0,
      muet,
    };
  }
  return {
    incarnation: t.incarnation,
    premier: apres + 1,
    evenements: t.evenements.slice(apres + 1 - t.premier),
    reprise: false,
    muet,
  };
}

/**
 * Le guide pose un repère sur l'écran qu'il regarde. Rend faux tant que
 * l'écran du frère n'est pas arrivé : il n'y a rien à désigner. Le repère
 * reste en mémoire, comme l'écran ; il n'est écrit nulle part.
 *
 * Son numéro part de l'heure : il ne recule pas, même après un redémarrage
 * du relais, et le frère ne réaffiche jamais un repère déjà vu.
 */
export function designer(id: string, lieu: LieuDeRepere, maintenant = Date.now()): boolean {
  const t = tampons().get(id);
  if (!t) return false;
  t.toucheLe = maintenant;
  t.repere = {
    numero: Math.max(maintenant, (t.repere?.numero ?? 0) + 1),
    noeud: lieu.noeud,
    fx: lieu.fx,
    fy: lieu.fy,
    entier: lieu.entier,
    poseLe: maintenant,
  };
  return true;
}

/**
 * Le repère que le frère n'a pas encore affiché (`vu` : le numéro du dernier
 * qu'il a montré), s'il y en a un et s'il est encore frais.
 */
export function repereApres(id: string, vu: number, maintenant = Date.now()): Repere | null {
  const r = tampons().get(id)?.repere;
  if (!r || r.numero <= vu || maintenant - r.poseLe > REPERE_PERIME_MS) return null;
  return { numero: r.numero, noeud: r.noeud, fx: r.fx, fy: r.fy, entier: r.entier };
}

/** Le guidage est fini : son écran quitte la mémoire. */
export function oublier(id: string) {
  tampons().delete(id);
}

/** Pour les tests : repartir d'un relais vide. */
export function viderLeRelais() {
  tampons().clear();
}
