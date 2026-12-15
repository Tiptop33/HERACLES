import { routesDuGuidage } from '@/lib/guidage-serveur';

/**
 * Les frères connectés que je peux guider dans ACCOMPAGNANTS (migration 0150).
 * Sous la session : c'est la base qui trie (`lib/guidage-serveur.ts`).
 */
export const GET = routesDuGuidage('accompagnants').listerLesFreres;
