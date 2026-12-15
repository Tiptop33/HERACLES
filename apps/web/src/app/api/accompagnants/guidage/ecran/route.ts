import { routesDuGuidage } from '@/lib/guidage-serveur';

/**
 * L'écran partagé d'un guidage de ACCOMPAGNANTS (migration 0150).
 *
 *   * POST `{ id, evenements }` : le frère envoie ce qui a changé sur son
 *     écran (rien : un signe de vie). La réponse dit s'il doit renvoyer la
 *     page entière (`instantane`), et porte le repère que le guide vient de
 *     poser, s'il ne l'a pas encore affiché (`repere`).
 *   * GET `?id=&apres=&incarnation=` : le guide lit la suite. La réponse porte
 *     aussi l'état du guidage : un seul appel par seconde suffit à son écran.
 *
 * À chaque appel : la session, puis la base sous cette session — elle dit si
 * le guidage est accepté et de quel côté est l'appelant. Le frère seul
 * dépose, le guide seul lit. Alors seulement, le relais en mémoire : rien de
 * l'écran n'est écrit nulle part (`lib/guidage-serveur.ts`).
 */
const routes = routesDuGuidage('accompagnants');

export const GET = routes.lireLEcran;
export const POST = routes.deposerLEcran;
