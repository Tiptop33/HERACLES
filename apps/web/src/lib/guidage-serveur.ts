import { NextResponse } from 'next/server';
import {
  ENVOI_MAX_OCTETS,
  EnvoiDEcran,
  GesteDeGuidage,
  lireGuidage,
  lireLaSuite,
  PoseDeRepere,
  type FrereAGuider,
} from './accompagnants-guidage';
import { deposer, designer, lire, oublier, repereApres } from './accompagnants-guidage-relais';
import type { CodeDEspace } from './guidage-espaces';
import { supabaseServer } from './supabase-server';

/**
 * Les routes de « Guider un frère », pour les deux commissions qui l'ont :
 * ACCOMPAGNANTS (migration 0150, `/api/accompagnants/guidage`) et EMPLOI
 * (migration 0155, `/api/guidage`). Le déroulé est le même ; seules changent
 * les fonctions de la base qu'on appelle — et ce sont elles qui disent qui
 * guide qui, dans chaque commission.
 *
 * Partout, le même ordre :
 *
 *   1. la session ;
 *   2. la fonction de la base, appelée AVEC cette session (jamais
 *      service_role) : elle dit si le guidage est accepté et de quel côté est
 *      l'appelant. Le frère seul dépose, le guide seul lit — et le guide seul
 *      pose un repère, que le frère seul reçoit ;
 *   3. alors seulement, le relais en mémoire : rien de l'écran n'est écrit
 *      nulle part.
 */

/** Les fonctions de la base, par espace. Mêmes noms, au préfixe près. */
type Fonctions = { guidage: string; freres: string; demander: string; repondre: string; terminer: string };

const FONCTIONS: Record<CodeDEspace, Fonctions> = {
  accompagnants: {
    guidage: 'accompagnants_guidage',
    freres: 'accompagnants_freres_a_guider',
    demander: 'accompagnants_demander_guidage',
    repondre: 'accompagnants_repondre_guidage',
    terminer: 'accompagnants_terminer_guidage',
  },
  emploi: {
    guidage: 'emploi_guidage',
    freres: 'emploi_freres_a_guider',
    demander: 'emploi_demander_guidage',
    repondre: 'emploi_repondre_guidage',
    terminer: 'emploi_terminer_guidage',
  },
};

const SESSION_EXPIREE = 'Session expirée. Reconnectez-vous.';
const INDISPONIBLE = 'Le service est momentanément indisponible.';
const SANS_CACHE = { headers: { 'Cache-Control': 'no-store' } };

export function routesDuGuidage(espace: CodeDEspace) {
  const f = FONCTIONS[espace];
  const journal = `${espace}/guidage`;
  // Dans le relais, chaque espace a ses écrans : un identifiant de guidage
  // d'EMPLOI ne désigne jamais un écran d'ACCOMPAGNANTS, ni l'inverse.
  const ecranDe = (id: string) => `${espace}:${id}`;

  /**
   * GET : où j'en suis — mon guidage vivant, ou celui qui vient de se clore.
   * `?regarde=1` : l'écran « Guider un frère » est ouvert, le signe de vie du
   * guide part avec la question.
   */
  async function lireLEtat(requete: Request) {
    try {
      const regarde = new URL(requete.url).searchParams.get('regarde') === '1';
      const supabase = await supabaseServer();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

      const { data, error } = await supabase.rpc(f.guidage, { je_regarde: regarde });
      if (error) return NextResponse.json({ erreur: 'Le guidage est indisponible.' }, { status: 400 });
      return NextResponse.json({ guidage: lireGuidage(data) }, SANS_CACHE);
    } catch (souci) {
      console.error(`[${journal}] lecture : échec inattendu`, souci);
      return NextResponse.json({ erreur: INDISPONIBLE }, { status: 503 });
    }
  }

  /**
   * POST `{ geste: 'demander', frere }` : demander à voir l'écran d'un frère ;
   * `{ geste: 'repondre', id, accepte }` : le frère accepte ou refuse ;
   * `{ geste: 'terminer' }` : l'un ou l'autre arrête.
   */
  async function faireUnGeste(requete: Request) {
    try {
      const lu = GesteDeGuidage.safeParse(await requete.json().catch(() => null));
      if (!lu.success) return NextResponse.json({ erreur: 'Demande invalide.' }, { status: 400 });
      const geste = lu.data;

      const supabase = await supabaseServer();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

      if (geste.geste === 'demander') {
        const { error } = await supabase.rpc(f.demander, { le_frere: geste.frere });
        if (error) {
          if (error.code === '42501') {
            return NextResponse.json({ erreur: 'Vous ne pouvez pas guider ce frère.' }, { status: 403 });
          }
          if (error.code === '55000') {
            return NextResponse.json({ erreur: 'Ce frère n’est plus connecté.' }, { status: 409 });
          }
          if (error.code === '23505') {
            return NextResponse.json(
              { erreur: 'Un partage d’écran est déjà en cours, pour vous ou pour ce frère.' },
              { status: 409 },
            );
          }
          console.error(`[${journal}] demande refusée`, error.code);
          return NextResponse.json({ erreur: 'La demande n’est pas partie. Réessayez.' }, { status: 400 });
        }
      } else if (geste.geste === 'repondre') {
        const { error } = await supabase.rpc(f.repondre, { le_guidage: geste.id, accepte: geste.accepte });
        // Une demande qui n'attend plus (retirée, expirée) : l'écran relit l'état, sans alarme.
        if (error && error.code !== '55000') {
          if (error.code === '42501') {
            return NextResponse.json({ erreur: 'Cette demande ne vous est pas adressée.' }, { status: 403 });
          }
          console.error(`[${journal}] réponse refusée`, error.code);
          return NextResponse.json({ erreur: 'La réponse n’est pas partie. Réessayez.' }, { status: 400 });
        }
      } else {
        // Avant d'arrêter : l'identifiant du guidage, pour vider son écran du relais.
        const avant = lireGuidage((await supabase.rpc(f.guidage, { je_regarde: false })).data);
        const { error } = await supabase.rpc(f.terminer);
        if (error) {
          console.error(`[${journal}] arrêt refusé`, error.code);
          return NextResponse.json({ erreur: 'L’arrêt n’a pas abouti. Réessayez.' }, { status: 400 });
        }
        if (avant) oublier(ecranDe(avant.id));
      }

      const { data } = await supabase.rpc(f.guidage, { je_regarde: false });
      return NextResponse.json({ guidage: lireGuidage(data) }, SANS_CACHE);
    } catch (souci) {
      console.error(`[${journal}] geste : échec inattendu`, souci);
      return NextResponse.json({ erreur: INDISPONIBLE }, { status: 503 });
    }
  }

  /** GET : les frères connectés que je peux guider. Sous la session : c'est la base qui trie. */
  async function listerLesFreres() {
    try {
      const supabase = await supabaseServer();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

      const { data, error } = await supabase.rpc(f.freres);
      if (error) return NextResponse.json({ erreur: 'La liste est indisponible.' }, { status: 400 });
      return NextResponse.json({ freres: (data ?? []) as FrereAGuider[] }, SANS_CACHE);
    } catch (souci) {
      console.error(`[${journal}/freres] échec inattendu`, souci);
      return NextResponse.json({ erreur: INDISPONIBLE }, { status: 503 });
    }
  }

  /**
   * POST `{ id, evenements }` : le frère envoie ce qui a changé sur son écran
   * (rien : un signe de vie). La réponse dit s'il doit renvoyer la page
   * entière (`instantane`), et porte le repère que le guide vient de poser,
   * s'il ne l'a pas encore affiché (`repere`).
   */
  async function deposerLEcran(requete: Request) {
    try {
      const annonce = Number(requete.headers.get('content-length') ?? 0);
      if (annonce > ENVOI_MAX_OCTETS) return NextResponse.json({ erreur: 'Envoi trop gros.' }, { status: 413 });
      const texte = await requete.text();
      if (texte.length > ENVOI_MAX_OCTETS) return NextResponse.json({ erreur: 'Envoi trop gros.' }, { status: 413 });
      let corps: unknown = null;
      try {
        corps = JSON.parse(texte);
      } catch {
        // Laissé à la validation, qui refuse.
      }
      const lu = EnvoiDEcran.safeParse(corps);
      if (!lu.success) return NextResponse.json({ erreur: 'Envoi invalide.' }, { status: 400 });

      const supabase = await supabaseServer();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

      const { data, error } = await supabase.rpc(f.guidage, { je_regarde: false });
      if (error) return NextResponse.json({ erreur: 'Le guidage est indisponible.' }, { status: 400 });
      const guidage = lireGuidage(data);
      if (!guidage || guidage.id !== lu.data.id || guidage.cote !== 'frere' || guidage.etat !== 'accepte') {
        // Le partage n'a plus cours : le frère l'apprend. Si c'est bien le sien qui
        // vient de se clore, son écran quitte la mémoire — jamais sur la foi d'un
        // identifiant envoyé par quelqu'un d'autre.
        if (guidage?.id === lu.data.id && guidage.etat !== 'demande') oublier(ecranDe(guidage.id));
        return NextResponse.json({ guidage }, { status: 409, ...SANS_CACHE });
      }

      const { instantane } = deposer(ecranDe(guidage.id), lu.data.evenements, texte.length);
      const repere = repereApres(ecranDe(guidage.id), lu.data.repere_vu ?? 0);
      return NextResponse.json({ guidage, instantane, repere }, SANS_CACHE);
    } catch (souci) {
      console.error(`[${journal}/ecran] envoi : échec inattendu`, souci);
      return NextResponse.json({ erreur: INDISPONIBLE }, { status: 503 });
    }
  }

  /**
   * GET `?id=&apres=&incarnation=` : le guide lit la suite. La réponse porte
   * aussi l'état du guidage : un seul appel par seconde suffit à son écran.
   */
  async function lireLEcran(requete: Request) {
    try {
      const demande = lireLaSuite(new URL(requete.url).searchParams);
      if (!demande) return NextResponse.json({ erreur: 'Demande invalide.' }, { status: 400 });

      const supabase = await supabaseServer();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

      // Le guide regarde : son signe de vie part avec la lecture.
      const { data, error } = await supabase.rpc(f.guidage, { je_regarde: true });
      if (error) return NextResponse.json({ erreur: 'Le guidage est indisponible.' }, { status: 400 });
      const guidage = lireGuidage(data);
      if (!guidage || guidage.id !== demande.id || guidage.cote !== 'guide' || guidage.etat !== 'accepte') {
        if (guidage?.id === demande.id && guidage.etat !== 'demande') oublier(ecranDe(guidage.id));
        return NextResponse.json({ guidage }, { status: 409, ...SANS_CACHE });
      }

      return NextResponse.json(
        { guidage, ...lire(ecranDe(guidage.id), demande.apres, demande.incarnation) },
        SANS_CACHE,
      );
    } catch (souci) {
      console.error(`[${journal}/ecran] lecture : échec inattendu`, souci);
      return NextResponse.json({ erreur: INDISPONIBLE }, { status: 503 });
    }
  }

  /**
   * Montrer où cliquer (demande de Ludo, 14 décembre 2026) : le guide pose un
   * repère sur l'écran qu'il regarde.
   *
   * POST `{ id, noeud, fx, fy, entier }` : l'élément touché dans le miroir (le
   * numéro que rrweb lui donne) et la position dans cet élément. Le repère
   * attend dans le relais que le navigateur du frère vienne le chercher, avec
   * son prochain envoi d'écran. `pose: false` : l'écran du frère n'est pas
   * encore arrivé.
   *
   * Rien n'est écrit en base : désigner n'agit pas à la place du frère, il n'y
   * a rien à tracer de plus que le partage lui-même.
   */
  async function poserUnRepere(requete: Request) {
    try {
      const lu = PoseDeRepere.safeParse(await requete.json().catch(() => null));
      if (!lu.success) return NextResponse.json({ erreur: 'Repère invalide.' }, { status: 400 });

      const supabase = await supabaseServer();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ erreur: SESSION_EXPIREE }, { status: 401 });

      // Le guide désigne ce qu'il regarde : son signe de vie part avec le repère.
      const { data, error } = await supabase.rpc(f.guidage, { je_regarde: true });
      if (error) return NextResponse.json({ erreur: 'Le guidage est indisponible.' }, { status: 400 });
      const guidage = lireGuidage(data);
      if (!guidage || guidage.id !== lu.data.id || guidage.cote !== 'guide' || guidage.etat !== 'accepte') {
        return NextResponse.json({ guidage }, { status: 409, ...SANS_CACHE });
      }

      const { noeud, fx, fy, entier } = lu.data;
      return NextResponse.json(
        { guidage, pose: designer(ecranDe(guidage.id), { noeud, fx, fy, entier }) },
        SANS_CACHE,
      );
    } catch (souci) {
      console.error(`[${journal}/repere] échec inattendu`, souci);
      return NextResponse.json({ erreur: INDISPONIBLE }, { status: 503 });
    }
  }

  return { lireLEtat, faireUnGeste, listerLesFreres, deposerLEcran, lireLEcran, poserUnRepere };
}
