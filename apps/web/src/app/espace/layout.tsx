import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Aide from '@/components/aide/Aide';
import { renfortDisponible } from '@/lib/aide/renfort-serveur';
import Barre from '@/components/Barre';
import Colonne from '@/components/Colonne';
import EcranPartage from '@/components/accompagnants/guidage/EcranPartage';
import FenetreNouveauCandidat from '@/components/FenetreNouveauCandidat';
import { CHEMIN_DU_PORTAIL, destinationApresConnexion } from '@/lib/commissions';
import { mesCommissions } from '@/lib/commissions-serveur';
import { cheminLogo } from '@/lib/logo';
import { COOKIE_FAMILLES_REPLIEES, lireFamillesRepliees } from '@/lib/navigation';
import { lireLesConnectes } from '@/lib/presence';
import { exigerProfil, lireMaPhoto } from '@/lib/profil';
import { referentCourant } from '@/lib/candidat';

/**
 * La coquille des espaces de travail : la colonne de gauche, la barre du haut,
 * et l'écran demandé.
 *
 * Un chercheur n'y a pas droit : la colonne parle d'accompagnement, de loges
 * et d'offres à distribuer. Son espace à lui garde sa propre barre.
 */
export default async function EspaceLayout({ children }: { children: React.ReactNode }) {
  const profil = await exigerProfil();

  // Cet espace est celui de la commission EMPLOI. Qui ne l'a pas repart vers
  // les siennes : la base ne lui montrerait de toute façon rien (0132). Cela
  // vaut aussi pour un compte « chercheur » ouvert pour ACCOMPAGNANTS seulement
  // (0133) : la page d'un candidat d'EMPLOI ne le concerne pas.
  const commissions = await mesCommissions();
  if (profil.role === 'chercheur') {
    if (!commissions.includes('emploi') && commissions.includes('accompagnants')) {
      redirect(destinationApresConnexion(profil.role, commissions));
    }
    return <>{children}</>;
  }

  if (!commissions.includes('emploi')) {
    redirect(destinationApresConnexion(profil.role, commissions));
  }

  // `lireMaPhoto()` sans condition de rôle : un administrateur peut avoir sa
  // fiche de référent, et la fonction rend simplement `null` quand il n'y en
  // a pas. Réserver l'appel aux référents priverait de photo ceux qui en ont
  // une, pour une économie d'une requête.
  const [referent, connectes, maPhoto, magasin] = await Promise.all([
    profil.role === 'referent' ? referentCourant() : Promise.resolve(null),
    lireLesConnectes(),
    lireMaPhoto(),
    cookies(),
  ]);
  // Les familles que cette personne a repliées : la colonne arrive repliée,
  // sans se déplier un instant au rechargement.
  const famillesRepliees = lireFamillesRepliees(magasin.get(COOKIE_FAMILLES_REPLIEES)?.value);

  return (
    <div className="atelier">
      <Colonne
        profil={profil}
        logo={cheminLogo}
        connectes={connectes}
        photo={maPhoto}
        famillesRepliees={famillesRepliees}
      />

      <div className="atelier-corps">
        <Barre
          profil={profil}
          espace={profil.role === 'admin' ? 'administration' : 'espace référent'}
          // Avec plusieurs commissions, la marque ramène au portail : c'est par
          // là qu'on en change. Avec une seule, rien ne bouge.
          accueil={commissions.length > 1 ? CHEMIN_DU_PORTAIL : '/espace/accueil'}
          cote={referent?.loge ? `Loge de ${referent.loge}` : null}
        />
        {children}
      </div>

      {/* La fenêtre « Nouveau candidat », montée une fois : les boutons du
          menu Admin et du volet des candidats l'ouvrent. Pour qui peut
          inviter un parrain, et seulement eux. */}
      {(profil.role === 'referent' || profil.role === 'admin') && <FenetreNouveauCandidat />}

      {/* L'aide, montée une fois elle aussi : son bouton en bas à droite, et
          le personnage qui vient désigner ce qu'on cherche. Elle ne propose
          que ce que le rôle a le droit d'ouvrir. */}
      {/* `renfort` : Claude n'est proposé que si le serveur a sa clé — un
          bouton qui échoue à chaque clic ne rend service à personne. */}
      <Aide role={profil.role} renfort={renfortDisponible()} />

      {/* « Guider un frère » (migration 0155), le côté de celui qu'on guide :
          la demande d'un administrateur, puis le bandeau « … voit votre
          écran ». Sur tous les écrans de l'espace, pour les référents et les
          administrateurs — un candidat n'arrive jamais jusqu'ici. Rien ne
          s'affiche tant que personne ne demande rien, et rien n'est partagé
          sans l'accord donné dans cette fenêtre. */}
      <EcranPartage espace="emploi" />
    </div>
  );
}
