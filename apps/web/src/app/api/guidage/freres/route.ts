import { routesDuGuidage } from '@/lib/guidage-serveur';

/**
 * Les frères connectés que je peux guider dans EMPLOI (migration 0155).
 * Sous la session : c'est la base qui trie (`lib/guidage-serveur.ts`).
 */
export const GET = routesDuGuidage('emploi').listerLesFreres;
