import Link from 'next/link';
import Logo from '@/components/Logo';
import FormulaireInvitation from '@/app/invitation/[jeton]/FormulaireInvitation';
import { LIBELLE_ROLE_ACCOMPAGNANTS, libelleDepartement, quiVoitLeTelephone } from '@/lib/accompagnants';
import { lireInvitationAccompagnants } from '@/lib/accompagnants-serveur';

export const metadata = { title: 'Vous êtes invité·e — HERACLES' };

const MOTIFS: Record<string, string> = {
  deja_acceptee: 'Cette invitation a déjà été acceptée. Connectez-vous avec votre adresse.',
  revoquee: 'Cette invitation a été annulée. Demandez-en une nouvelle à qui vous a invité.',
  expiree: 'Cette invitation a expiré. Demandez-en une nouvelle à qui vous a invité.',
};

/**
 * Invitation dans la commission ACCOMPAGNANTS : le même écran que celle
 * d'EMPLOI (acceptation, profil, mot de passe), une autre route derrière ;
 * le téléphone en plus — avec, sous le champ, pourquoi on le demande et qui le
 * verra selon le rôle —, puis la photo pour un frère (14 décembre 2026).
 */
export default async function InvitationAccompagnants({ params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  const invitation = await lireInvitationAccompagnants(jeton);

  if (!invitation || !invitation.valable) {
    return (
      <main className="entree">
        <div className="entree-carte">
          <div className="entree-marque">
            <Logo />
          </div>
          <h1 className="entree-titre">Cette invitation n&apos;est plus valable</h1>
          <p className="entree-chapo">
            {(invitation?.motif && MOTIFS[invitation.motif]) ??
              "Ce lien ne correspond à aucune invitation en cours. Vérifiez qu'il est complet, ou demandez-en un nouveau."}
          </p>
          <Link href="/connexion" className="bouton bouton--marque bouton--pleine-largeur">
            Aller à la connexion
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="entree">
      <div className="entree-carte">
        <div className="entree-marque">
          <Logo />
        </div>
        <FormulaireInvitation
          jeton={jeton}
          adresseApi="/api/invitation-accompagnants"
          email={invitation.email}
          loge={`la commission Accompagnants (${libelleDepartement(invitation.departement)})`}
          role={LIBELLE_ROLE_ACCOMPAGNANTS[invitation.role]}
          inviteur={invitation.invite_par_nom}
          avecTelephone
          quiVoitLeTelephone={quiVoitLeTelephone(invitation.role)}
        />
      </div>
    </main>
  );
}
