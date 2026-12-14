import { notFound, redirect } from 'next/navigation';
import Barre from '@/components/Barre';
import PanneauDeChantier from '@/components/PanneauDeChantier';
import AccueilAccompagnants from '@/components/accompagnants/AccueilAccompagnants';
import {
  cheminDeCommission,
  destinationApresConnexion,
  estCommission,
  etatDeCommission,
  libelleDeCommission,
} from '@/lib/commissions';
import { mesCommissions } from '@/lib/commissions-serveur';
import { exigerProfil } from '@/lib/profil';

type Parametres = Promise<{ code: string }>;
type Recherche = Promise<{
  onglet?: string;
  /** `moi` : la fenêtre du stylo, sa propre fiche (ACCOMPAGNANTS). */
  modifier?: string;
  retirer?: string;
  effacer?: string;
  retrait?: string;
  dossier?: string;
  decision?: string;
  acc?: string;
  resultat?: string;
  exclure?: string;
  decider?: string;
}>;

export async function generateMetadata({ params }: { params: Parametres }) {
  const { code } = await params;
  return { title: `${estCommission(code) ? libelleDeCommission(code) : 'Commission'} — HERACLES` };
}

/**
 * L'accueil d'une commission autre qu'EMPLOI.
 *
 *   * SANTÉ, JURIDIQUE, LOGEMENT, AIDANTS : « En travaux », au milieu de l'écran, sous
 *     le panneau de chantier ;
 *   * ACCOMPAGNANTS : son propre espace, menu à gauche (AccueilAccompagnants).
 *
 * On n'y entre qu'avec la commission cochée sur son compte. Sans elle, on
 * repart vers les siennes — sans apprendre si celle-ci existe ou non pour
 * d'autres : la page répond la même chose à tout code qu'on n'a pas.
 */
export default async function AccueilDeCommission({
  params,
  searchParams,
}: {
  params: Parametres;
  searchParams: Recherche;
}) {
  const { code } = await params;
  const { onglet, retirer, effacer, retrait, dossier, decision, acc, resultat, exclure, decider, modifier } =
    await searchParams;
  if (!estCommission(code)) notFound();
  // EMPLOI a son propre espace, là où il a toujours été.
  if (code === 'emploi') redirect(cheminDeCommission('emploi'));

  const profil = await exigerProfil();
  const commissions = await mesCommissions();
  // ACCOMPAGNANTS reçoit aussi des comptes « chercheur » : les frères qu'elle
  // invite (candidats, experts…) n'ont pas de rôle d'EMPLOI (0133). Seule la
  // case de la commission compte.
  const roleAdmis = code === 'accompagnants' || profil.role === 'referent' || profil.role === 'admin';
  if (!roleAdmis || !commissions.includes(code)) {
    redirect(destinationApresConnexion(profil.role, commissions));
  }

  const libelle = libelleDeCommission(code);

  // La marque mène à la racine, qui aiguille : le portail pour qui a
  // plusieurs commissions, cette page pour qui n'a que celle-ci.
  const barre = <Barre profil={profil} espace={libelle.toLowerCase()} accueil="/" />;

  // ACCOMPAGNANTS pose elle-même sa barre : à droite de son menu.
  if (code === 'accompagnants') {
    return (
      <AccueilAccompagnants
        barre={barre}
        onglet={onglet}
        retirer={retirer}
        effacer={effacer}
        retrait={retrait}
        dossier={dossier}
        decision={decision}
        acc={acc}
        resultat={resultat}
        exclure={exclure}
        decider={decider}
        modifier={modifier}
      />
    );
  }

  return (
    <>
      {barre}
      <main className="chantier">
        {etatDeCommission(code) === 'travaux' ? (
          <>
            <PanneauDeChantier />
            <h1>En travaux</h1>
            <p>La commission {libelle} n’est pas encore ouverte.</p>
          </>
        ) : (
          <>
            <h1>{libelle}</h1>
            <p className="chantier-annonce">Ouverture prochaine</p>
            <p>Cette commission est en cours de préparation. Elle ouvrira très bientôt.</p>
          </>
        )}
      </main>
    </>
  );
}
