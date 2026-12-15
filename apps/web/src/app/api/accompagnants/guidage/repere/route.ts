import { routesDuGuidage } from '@/lib/guidage-serveur';

/**
 * Montrer où cliquer, dans ACCOMPAGNANTS (demande de Ludo, 14 décembre 2026) : le
 * guide pose un repère sur l'écran qu'il regarde.
 *
 *   * POST `{ id, noeud, fx, fy, entier }` : l'élément touché dans le miroir
 *     et la position dans cet élément. `pose: false` : l'écran du frère n'est
 *     pas encore arrivé.
 *
 * La session, puis la base sous cette session : elle dit si le guidage est
 * accepté et si l'appelant en est le guide. Alors seulement, le relais
 * (`lib/guidage-serveur.ts`).
 */
export const POST = routesDuGuidage('accompagnants').poserUnRepere;
