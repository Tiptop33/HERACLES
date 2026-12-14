import { z } from 'zod';

/**
 * Le chat des frères de la commission ACCOMPAGNANTS (migration 0144) : ce que
 * l'écran et la route partagent, sans dépendance serveur — la validation de
 * ce qu'on écrit, la fusion des messages reçus, l'heure affichée.
 */

/** Un message, tel que `accompagnants_chat()` le rend. */
export type MessageDuChat = {
  id: number;
  auteur: string;
  prenom: string | null;
  nom: string | null;
  a_photo: boolean;
  moi: boolean;
  texte: string;
  ecrit_le: string;
};

/** La longueur maximale d'un message : celle que la base impose. */
export const LONGUEUR_MAX = 2000;

/** Les messages que l'écran garde en mémoire : au-delà, les plus anciens partent. */
export const MESSAGES_GARDES = 200;

/** Ce qu'on envoie pour écrire au chat. */
export const EcrireAuChat = z.object({
  texte: z
    .string('Le message est vide.')
    .trim()
    .min(1, 'Le message est vide.')
    .max(LONGUEUR_MAX, `${LONGUEUR_MAX.toLocaleString('fr-FR')} caractères au plus.`),
});

/**
 * Le repère de l'interrogation régulière (`?apres=`) : l'identifiant du
 * dernier message connu. Absent ou vide : `null`, les cent derniers.
 * Invalide : `undefined`, la route refuse.
 */
export function lireApres(valeur: string | null): number | null | undefined {
  if (valeur === null || valeur === '') return null;
  if (!/^\d{1,15}$/.test(valeur)) return undefined;
  return Number(valeur);
}

/**
 * Ajoute les messages reçus à ceux déjà affichés : sans doublon (deux
 * interrogations peuvent se croiser), dans l'ordre, et pas plus de
 * `MESSAGES_GARDES`.
 */
export function fusionner(
  existants: MessageDuChat[],
  recus: MessageDuChat[],
  max = MESSAGES_GARDES,
): MessageDuChat[] {
  if (recus.length === 0) return existants;
  const parId = new Map(existants.map((m) => [m.id, m]));
  for (const m of recus) parId.set(m.id, m);
  const tous = [...parId.values()].sort((a, b) => a.id - b.id);
  return tous.length > max ? tous.slice(tous.length - max) : tous;
}

export const nomDeLAuteur = (m: Pick<MessageDuChat, 'prenom' | 'nom'>) =>
  [m.prenom, m.nom].filter(Boolean).join(' ') || 'Frère';

export const initialesDeLAuteur = (m: Pick<MessageDuChat, 'prenom' | 'nom'>) =>
  (
    [m.prenom, m.nom]
      .filter(Boolean)
      .map((x) => x!.trim().charAt(0).toUpperCase())
      .join('') || '?'
  ).slice(0, 2);

const PARIS = 'Europe/Paris';

function parties(instant: Date) {
  return Object.fromEntries(
    new Intl.DateTimeFormat('fr-FR', {
      timeZone: PARIS,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(instant)
      .map((x) => [x.type, x.value]),
  );
}

/**
 * L'heure d'un message, à l'heure de Paris : « 14 h 05 » le jour même,
 * « 13/12 à 14 h 05 » dans l'année, « 13/12/2025 à 14 h 05 » au-delà.
 */
export function horodatage(iso: string, maintenant: Date = new Date()): string {
  const p = parties(new Date(iso));
  const n = parties(maintenant);
  const heure = `${p.hour} h ${p.minute}`;
  if (p.year === n.year && p.month === n.month && p.day === n.day) return heure;
  if (p.year === n.year) return `${p.day}/${p.month} à ${heure}`;
  return `${p.day}/${p.month}/${p.year} à ${heure}`;
}

// ————— Les messages non lus (migration 0145) —————

/** Le compte que la base rend s'arrête là : au-delà, l'écran affiche « 99+ ». */
export const PLAFOND_NON_LUS = 100;

/** Ce qu'on envoie pour signaler jusqu'où l'on a lu. */
export const SignalerLaLecture = z.object({
  jusqu_a: z
    .number('Repère invalide.')
    .int('Repère invalide.')
    .min(0, 'Repère invalide.')
    .max(Number.MAX_SAFE_INTEGER, 'Repère invalide.'),
});

/** Ce que la base a rendu, ramené à un compte sûr : un entier de 0 à 100. */
export function compteNonLus(valeur: unknown): number {
  const n = typeof valeur === 'number' ? Math.trunc(valeur) : 0;
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(n, PLAFOND_NON_LUS);
}

/** Le chiffre de la pastille : « 3 », « 99+ » ; rien quand tout est lu. */
export function pastilleNonLus(n: number): string {
  if (n <= 0) return '';
  return n >= PLAFOND_NON_LUS ? '99+' : String(n);
}

/** Le même compte, dit en toutes lettres pour un lecteur d'écran. */
export function libelleNonLus(n: number): string {
  if (n <= 0) return '';
  if (n >= PLAFOND_NON_LUS) return 'plus de 99 messages non lus';
  return n === 1 ? '1 message non lu' : `${n} messages non lus`;
}
