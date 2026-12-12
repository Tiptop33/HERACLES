import { NextResponse } from 'next/server';
import { z } from 'zod';
import { RELANCES, courrielDeRelance } from '@/lib/accompagnants-pilotage';
import { envoyerCourriel } from '@/lib/courriel';
import { lireCorps, origine } from '@/lib/formulaire';
import { supabaseServer } from '@/lib/supabase-server';

/**
 * Les gestes du tableau de bord ACCOMPAGNANTS (migration 0142), par
 * formulaire : relancer, proposer une exclusion, enregistrer la décision de la
 * commission. La route répond par une redirection vers le tableau de bord,
 * qui affiche le résultat. La base vérifie chaque droit, sous la session.
 */

const Geste = z.discriminatedUnion('geste', [
  z.object({ geste: z.literal('relancer'), acc: z.uuid(), qui: z.enum(RELANCES) }),
  z.object({ geste: z.literal('proposer'), acc: z.uuid(), motif: z.string().trim().min(1).max(2000) }),
  z.object({
    geste: z.literal('decider'),
    acc: z.uuid(),
    decision: z.enum(['exclu', 'maintenu']),
    reunion: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
]);

const CODES: Record<string, string> = { '42501': 'droit', '55000': 'etat', '22023': 'saisie', P0002: 'personne' };

export async function POST(requete: Request) {
  const vers = (resultat: string) => {
    const adresse = new URL('/commission/accompagnants', origine(requete));
    adresse.searchParams.set('onglet', 'tableau');
    adresse.searchParams.set('resultat', resultat);
    return NextResponse.redirect(adresse, 303);
  };

  try {
    const lu = Geste.safeParse(await lireCorps(requete));
    if (!lu.success) return vers('saisie');

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.redirect(new URL('/connexion', origine(requete)), 303);

    const g = lu.data;
    if (g.geste === 'relancer') {
      const { data, error } = await supabase.rpc('accompagnants_a_relancer', { acc: g.acc, qui: g.qui });
      if (error) return vers(CODES[error.code ?? ''] ?? 'echec');
      const cible = (data as { email: string; prenom: string | null }[] | null)?.[0];
      if (!cible?.email) return vers('personne');
      const onglet = g.qui === 'candidat' ? 'team' : `accompagnements&acc=${g.acc}`;
      const lien = `${origine(requete)}/commission/accompagnants?onglet=${onglet}`;
      const { sujet, texte } = courrielDeRelance(g.qui, cible.prenom, lien);
      const envoi = await envoyerCourriel({
        a: cible.email,
        sujet,
        texte,
        lienNomme: { url: lien, libelle: 'Ouvrir' },
      });
      return vers(envoi.envoye ? `relance-${g.qui}` : 'courriel');
    }

    const { error } =
      g.geste === 'proposer'
        ? await supabase.rpc('accompagnants_proposer_exclusion', { acc: g.acc, le_motif: g.motif })
        : await supabase.rpc('accompagnants_decider_exclusion', {
            acc: g.acc,
            la_decision: g.decision,
            la_reunion: g.reunion,
          });
    if (error) return vers(CODES[error.code ?? ''] ?? 'echec');
    return vers(g.geste === 'proposer' ? 'propose' : g.decision === 'exclu' ? 'exclu' : 'maintenu');
  } catch (souci) {
    console.error('[accompagnants/pilotage] échec inattendu', souci);
    return vers('echec');
  }
}
