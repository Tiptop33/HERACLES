import { createHmac } from 'node:crypto';
import {
  lireLesPresents,
  nomSurLeServeurVideo,
  VALIDITE_DU_LAISSEZ_PASSER_S,
  type PresentEnVisio,
  type SalleDeVisio,
} from './accompagnants-visio';

/**
 * La visio des frères, côté serveur (migration 0154, `docs/visio.md`) : les
 * réglages, le laissez-passer et la présence dans les salles.
 *
 * Le serveur vidéo est un LiveKit installé à part sur le VPS
 * (`infra/essai/installer-visio.sh`). Il ne connaît personne : il laisse
 * entrer quiconque présente un laissez-passer signé avec le secret qu'il
 * partage avec cette application. C'est donc ICI que se décide qui entre — et
 * ce module ne signe que ce que les routes lui demandent, après que la base a
 * dit oui (la session, puis `accompagnants_entrer_en_visio`).
 *
 * Pas de bibliothèque pour cela : un laissez-passer est un JWT signé en
 * HS256, que `node:crypto` fait en dix lignes, et l'API du serveur vidéo se
 * résume ici à un appel HTTP.
 *
 * Le secret (`VISIO_SECRET`) ne quitte jamais le serveur : le navigateur ne
 * reçoit que le laissez-passer, valable quelques minutes, pour une seule salle.
 */

export type ReglagesDeVisio = {
  /** L'adresse que le navigateur rejoint (`wss://…`). */
  url: string;
  /** La même, en HTTP, pour interroger le serveur vidéo d'ici. */
  adresseHttp: string;
  cle: string;
  secret: string;
};

type Environnement = Record<string, string | undefined>;

/**
 * Les réglages de la visio, ou `null` tant qu'elle n'est pas installée — les
 * trois variables manquent, ou l'adresse n'en est pas une. Sans eux, l'onglet
 * « Visio » n'apparaît pas et les routes répondent 503.
 */
export function reglagesDeVisio(env: Environnement = process.env): ReglagesDeVisio | null {
  const url = (env.VISIO_URL ?? '').trim().replace(/\/+$/, '');
  const cle = (env.VISIO_CLE ?? '').trim();
  const secret = (env.VISIO_SECRET ?? '').trim();
  if (!url || !cle || !secret) return null;
  let adresse: URL;
  try {
    adresse = new URL(url);
  } catch {
    return null;
  }
  // `ws:` n'est admis que pour un poste de développement.
  if (adresse.protocol !== 'wss:' && adresse.protocol !== 'ws:') return null;
  if (adresse.search || adresse.hash || adresse.username || adresse.password) return null;
  return { url, adresseHttp: url.replace(/^ws/, 'http'), cle, secret };
}

export const visioInstallee = (env: Environnement = process.env): boolean => reglagesDeVisio(env) !== null;

// ---------------------------------------------------------------------------
// Les jetons
// ---------------------------------------------------------------------------

const base64url = (texte: string) => Buffer.from(texte, 'utf8').toString('base64url');

/** Un JWT signé en HS256 : ce que le serveur vidéo sait vérifier. */
export function signer(charge: Record<string, unknown>, secret: string): string {
  const aSigner = `${base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${base64url(JSON.stringify(charge))}`;
  return `${aSigner}.${createHmac('sha256', secret).update(aSigner).digest('base64url')}`;
}

/**
 * Ce qu'un frère publie en réunion : sa voix, son image, son écran. Rien
 * d'autre — pas le son de son ordinateur, que le partage d'écran ne porte pas.
 */
const SOURCES = ['camera', 'microphone', 'screen_share'];

/**
 * Le laissez-passer d'un frère pour UNE salle. À n'appeler qu'après que la
 * base a rendu sa ligne pour cette salle : ce module ne vérifie aucun droit.
 *
 * L'identité est l'identifiant du compte ; le nom et la présence d'une photo
 * viennent de la base, et le frère ne peut pas les changer en réunion.
 */
export function laissezPasser(
  reglages: ReglagesDeVisio,
  salle: SalleDeVisio,
  frere: PresentEnVisio,
  maintenant: number = Date.now(),
): string {
  const instant = Math.floor(maintenant / 1000);
  return signer(
    {
      iss: reglages.cle,
      sub: frere.id,
      nbf: instant,
      exp: instant + VALIDITE_DU_LAISSEZ_PASSER_S,
      name: frere.nom,
      attributes: { photo: frere.a_photo ? '1' : '0' },
      video: {
        room: nomSurLeServeurVideo(salle),
        roomJoin: true,
        canPublish: true,
        canSubscribe: true,
        canPublishSources: SOURCES,
        // Pas de message de données : le chat des frères existe déjà.
        canPublishData: false,
        canUpdateOwnMetadata: false,
      },
    },
    reglages.secret,
  );
}

/** Le jeton de l'application elle-même, pour lire qui est dans UNE salle : trente secondes. */
function jetonDeLecture(reglages: ReglagesDeVisio, salle: SalleDeVisio, maintenant: number): string {
  const instant = Math.floor(maintenant / 1000);
  return signer(
    {
      iss: reglages.cle,
      sub: 'heracles',
      nbf: instant,
      exp: instant + 30,
      video: { room: nomSurLeServeurVideo(salle), roomAdmin: true },
    },
    reglages.secret,
  );
}

// ---------------------------------------------------------------------------
// La présence
// ---------------------------------------------------------------------------

/** Au-delà, le serveur vidéo est tenu pour muet : l'écran dit « présence indisponible ». */
const DELAI_MS = 2_500;
/**
 * La présence d'une salle est gardée quelques secondes : vingt frères qui
 * regardent l'onglet ne font pas vingt fois la même question au serveur vidéo.
 */
export const FRAICHEUR_MS = 4_000;

/** La réponse elle-même est gardée, pas son résultat : deux questions qui se croisent n'en font qu'une. */
type Lecture = { lueLe: number; reponse: Promise<PresentEnVisio[] | null> };

// Sur `globalThis` : en développement, Next recharge les modules, et la
// mémoire ne doit pas se dédoubler d'une route à l'autre.
const CLE = Symbol.for('heracles.accompagnants.visio.presence');
type Hote = typeof globalThis & { [CLE]?: Map<string, Lecture> };

function memoire(): Map<string, Lecture> {
  const hote = globalThis as Hote;
  if (!hote[CLE]) hote[CLE] = new Map();
  return hote[CLE];
}

/** Pour les tests : repartir d'une mémoire vide. */
export function oublierLaPresence(): void {
  memoire().clear();
}

type Lire = typeof fetch;

/**
 * Qui est dans cette salle, d'après le serveur vidéo — ou `null` s'il ne
 * répond pas. Pour une salle où personne n'est entré, il rend une liste vide
 * (vérifié sur LiveKit 1.14) ; toute autre réponse qu'un succès — y compris le
 * 404 d'une façade qui ne connaît pas encore le chemin — vaut « indisponible »,
 * jamais « personne ».
 */
async function interroger(
  reglages: ReglagesDeVisio,
  salle: SalleDeVisio,
  maintenant: number,
  lire: Lire,
): Promise<PresentEnVisio[] | null> {
  try {
    const reponse = await lire(`${reglages.adresseHttp}/twirp/livekit.RoomService/ListParticipants`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jetonDeLecture(reglages, salle, maintenant)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ room: nomSurLeServeurVideo(salle) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(DELAI_MS),
    });
    if (!reponse.ok) {
      console.error('[accompagnants/visio] le serveur vidéo refuse la lecture de la présence', reponse.status);
      return null;
    }
    return lireLesPresents(await reponse.json());
  } catch (souci) {
    console.error('[accompagnants/visio] le serveur vidéo ne répond pas', souci instanceof Error ? souci.name : souci);
    return null;
  }
}

/**
 * Qui est dans chacune de ces salles. À n'appeler qu'avec les salles que la
 * base ouvre à la personne (`accompagnants_salles_de_visio`) : ce module ne
 * vérifie aucun droit, et la présence d'une salle ne se montre qu'à qui peut
 * y entrer.
 */
export async function presenceDansLesSalles(
  reglages: ReglagesDeVisio,
  salles: readonly SalleDeVisio[],
  { maintenant = Date.now(), lire = fetch }: { maintenant?: number; lire?: Lire } = {},
): Promise<Map<SalleDeVisio, PresentEnVisio[] | null>> {
  const connue = memoire();
  const presence = new Map<SalleDeVisio, PresentEnVisio[] | null>();
  await Promise.all(
    salles.map(async (salle) => {
      // La mémoire est tenue par adresse : un changement de réglages ne ressert pas l'ancienne.
      const cle = `${reglages.adresseHttp}|${salle}`;
      const gardee = connue.get(cle);
      if (gardee && maintenant - gardee.lueLe < FRAICHEUR_MS && maintenant >= gardee.lueLe) {
        presence.set(salle, await gardee.reponse);
        return;
      }
      // `interroger` ne rejette jamais : un serveur muet vaut `null`, gardé lui aussi.
      const reponse = interroger(reglages, salle, maintenant, lire);
      connue.set(cle, { lueLe: maintenant, reponse });
      presence.set(salle, await reponse);
    }),
  );
  return presence;
}
