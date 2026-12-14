import AuBoutDeLaPage from '@/components/AuBoutDeLaPage';
import FenetreDeLOffre from '@/components/FenetreDeLOffre';
import { mesCommissions } from '@/lib/commissions-serveur';
import { supabaseServer } from '@/lib/supabase-server';
import FormulaireMaFiche from './FormulaireMaFiche';

/**
 * La fenêtre du stylo (`?modifier=moi`) : flottante, non modale, déplaçable,
 * rendue au bout de la page — même cadre que la corbeille. Elle ne montre
 * jamais que la fiche de la personne connectée : aucun identifiant ne passe
 * par l'adresse, il n'y a donc pas de fiche d'autrui à demander.
 */
export default async function FenetreMaFiche({ fermer }: { fermer: string }) {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profil }, commissions] = await Promise.all([
    supabase.from('profil').select('prenom, nom, telephone').eq('id', user.id).maybeSingle(),
    mesCommissions(),
  ]);

  return (
    <AuBoutDeLaPage>
      <FenetreDeLOffre
        titre="Ma fiche"
        fermer={fermer}
        classe="fenetre-effacement-parrain"
        libelleFermer="Fermer sans rien changer"
      >
        <FormulaireMaFiche
          moi={user.id}
          fermer={fermer}
          adresseVerrouillee={commissions.some((c) => c !== 'accompagnants')}
          fiche={{
            prenom: profil?.prenom ?? '',
            nom: profil?.nom ?? '',
            telephone: profil?.telephone ?? '',
            email: user.email ?? '',
          }}
        />
      </FenetreDeLOffre>
    </AuBoutDeLaPage>
  );
}
