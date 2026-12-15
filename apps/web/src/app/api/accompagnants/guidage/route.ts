import { routesDuGuidage } from '@/lib/guidage-serveur';

/**
 * Guider un frère en voyant son écran, dans ACCOMPAGNANTS (migration 0150).
 *
 *   * GET : où j'en suis — mon guidage vivant, ou celui qui vient de se clore.
 *     `?regarde=1` : l'écran « Guider un frère » est ouvert, le signe de vie
 *     du guide part avec la question.
 *   * POST `{ geste: 'demander', frere }` : demander à voir l'écran d'un frère ;
 *     `{ geste: 'repondre', id, accepte }` : le frère accepte ou refuse ;
 *     `{ geste: 'terminer' }` : l'un ou l'autre arrête.
 *
 * La session d'abord ; puis les fonctions de la base, appelées AVEC la
 * session (jamais service_role) : ce sont elles qui disent qui guide qui —
 * ici, qui dirige la commission ou un pilote. Le déroulé est dans `lib/guidage-serveur.ts`.
 */
const routes = routesDuGuidage('accompagnants');

export const GET = routes.lireLEtat;
export const POST = routes.faireUnGeste;
