import Link from 'next/link';
import { redirect } from 'next/navigation';
import { lireLExercice } from '@/lib/exercice';
import { dateEnLettres, nomComplet } from '@/lib/format';
import {
  compteDuTableau,
  lignesDeLExercice,
  regrouperParParrain,
  type Parrain,
} from '@/lib/parrains';
import { listerLesParrains, monIdentifiantDeReferent } from '@/lib/parrains-serveur';
import { exigerProfil } from '@/lib/profil';
import { accueilDuRole } from '@/lib/roles';
import FenetreDeLOffre from '@/components/FenetreDeLOffre';
import TableauDesParrains from './TableauDesParrains';

export const metadata = { title: 'Parrains — HERACLES' };

// Les compteurs d'ouvertures bougent à chaque visite d'un parrain.
export const dynamic = 'force-dynamic';

/** Le premier des paramètres d'adresse, quand il y en a plusieurs. */
function premier(valeur: string | string[] | undefined): string {
  if (Array.isArray(valeur)) return valeur[0] ?? '';
  return valeur ?? '';
}

/** Ce que la route d'effacement renvoie (0129), dit à qui a cliqué. */
const REFUS: Record<string, string> = {
  droit: 'Seule l’administration peut effacer un parrain.',
  absent: 'Ce parrain n’existe plus.',
  echec: 'Le parrain n’a pas pu être effacé. Réessayez dans un instant.',
};

/**
 * Les parrains et les candidats qu'ils ont présentés (migration 0127).
 *
 * Une ligne par parrain — reconnu par son adresse, comme la base le fait —,
 * et sous lui une ligne par candidat présenté ou par invitation restée sans
 * réponse. Les cellules du parrain couvrent toutes ses lignes.
 *
 * Ce que chacun voit est décidé en base : l'administration, tous les
 * parrains ; un référent, ceux de sa loge. Les connexions à HERACLES d'un
 * parrain qui a un compte viennent du journal des connexions, réservé à
 * l'administration : la colonne n'existe que pour elle.
 *
 * L'administration efface un parrain à sa demande (0129) : la corbeille
 * ouvre une fenêtre de confirmation, rendue par le serveur sur la seule foi
 * de l'adresse (`?effacer=<ligne>`), comme celle d'Administration › Comptes.
 */
export default async function Parrains({
  searchParams,
}: {
  searchParams: Promise<{
    effacer?: string | string[];
    efface?: string | string[];
    erreur?: string | string[];
  }>;
}) {
  const profil = await exigerProfil();
  if (profil.role !== 'referent' && profil.role !== 'admin') redirect(accueilDuRole(profil.role));
  const admin = profil.role === 'admin';
  const parametres = await searchParams;

  const [lignes, moi, exercice] = await Promise.all([
    listerLesParrains(),
    monIdentifiantDeReferent(),
    lireLExercice(),
  ]);
  // L'exercice de Paramètres › Exercice (demande du 9 décembre 2026) : seules
  // ses lignes entrent dans le tableau, ses comptes, ses menus et ses
  // pastilles. Une ligne en est si l'une de ses activités y tombe.
  const parrains = regrouperParParrain(lignesDeLExercice(lignes, exercice));
  const exerciceRegle = Boolean(exercice.debut && exercice.fin);
  // L'instant de la lecture : il fixe les jours d'attente de « À relancer ».
  const maintenant = new Date().getTime();

  const refus = REFUS[premier(parametres.erreur)] ?? null;
  const efface = premier(parametres.efface);
  const ligneAEffacer = admin ? premier(parametres.effacer) : '';
  // Cherché parmi toutes les lignes : l'effacement emporte le parrain entier,
  // exercices passés compris, et la fenêtre doit le dire de lui entier.
  const aEffacer = ligneAEffacer
    ? (regrouperParParrain(lignes).find((p) =>
        p.lignes.some((l) => l.parrainage_id === ligneAEffacer),
      ) ?? null)
    : null;

  // `corps--large` : le tableau prend toute la largeur du volet de droite
  // (demande du 9 décembre 2026).
  return (
    <>
      <main className="corps corps--large">
        <div className="entete-liste">
          <div>
            <h1>Parrains</h1>
            <span className="compte">{compteDuTableau(parrains)}</span>
          </div>
        </div>

        <p className="aide" style={{ margin: '0 0 0.9rem' }}>
          Une ligne par parrain, le plus récemment modifié en tête, et à droite les candidats
          qu&apos;il a présentés. {admin ? 'Tous les parrains' : 'Les parrains de votre loge'}
          {exerciceRegle
            ? `, pour l’exercice du ${dateEnLettres(exercice.debut)} au ${dateEnLettres(exercice.fin)} : une ligne y figure si elle a été invitée, relancée, présentée, complétée ou modifiée pendant l’exercice`
            : ', tous exercices confondus : les dates de l’exercice ne sont pas réglées dans Paramètres › Exercice'}
          . Les
          ouvertures de la page du parrain sont comptées depuis la mise en service de ce tableau ;
          Bubble ne les comptait pas. Une messagerie qui vérifie les liens avant de les remettre
          peut en ajouter une.
        </p>

        {refus && (
          <p className="erreur" role="alert">
            {refus}
          </p>
        )}
        {(efface === 'oui' || efface === 'compte') && (
          <p className="aide" role="status">
            Le parrain a été effacé.
            {efface === 'compte' &&
              ' Il a aussi un compte HERACLES, qui n’est pas touché : il s’efface dans Administration › Comptes.'}
          </p>
        )}

        {parrains.length > 0 && <TableauDesParrains parrains={parrains} admin={admin} maintenant={maintenant} moi={moi} />}
      </main>

      {aEffacer && <FenetreDEffacement parrain={aEffacer} ligne={ligneAEffacer} />}
    </>
  );
}

/**
 * La fenêtre de confirmation. Flottante, non modale et déplaçable par sa
 * barre de titre (demande du 10 décembre 2026), dans le cadre de la fenêtre
 * d'une offre : pas de voile, le tableau reste lisible dessous. Elle se
 * referme par « Annuler », la croix, « Échap » ou le bouton « retour » du
 * navigateur. L'effacement reste un formulaire rendu par le serveur.
 *
 * Elle dit ce qui part et ce qui reste, plutôt que « êtes-vous sûr ? ».
 */
function FenetreDEffacement({ parrain, ligne }: { parrain: Parrain; ligne: string }) {
  const nom = nomComplet(parrain.prenom, parrain.nom) || parrain.email;
  const fermer = '/espace/parrains';

  return (
    <FenetreDeLOffre
      titre={`Effacer le parrain ${nom}\u00a0?`}
      fermer={fermer}
      classe="fenetre-effacement-parrain"
      libelleFermer="Fermer sans rien effacer"
    >
      <p>
        Son nom, son adresse, son téléphone et sa loge quittent HERACLES, dans toutes les loges.
        Ses invitations restées sans candidat sont supprimées, et leur lien cesse de valoir.
      </p>
      <p>
        Les candidats qu’il a présentés restent, avec la date de leur présentation et ce qu’il en
        avait dit. Une reprise de Bubble ne le ramènera pas.
      </p>
      {parrain.aUnCompte && (
        <p className="aide">
          Il a aussi un compte HERACLES : celui-ci n’est pas touché, et s’efface dans
          Administration › Comptes. Il perd en revanche l’accès aux dossiers qu’il a présentés.
        </p>
      )}
      <p className="aide">Cela ne se défait pas.</p>

      <div className="fenetre-gestes">
        <Link href={fermer} className="bouton" scroll={false}>
          Annuler
        </Link>

        <form method="post" action="/api/parrains/effacer">
          <input type="hidden" name="ligne" value={ligne} />
          <button className="bouton bouton--danger" type="submit">
            Effacer le parrain
          </button>
        </form>
      </div>
    </FenetreDeLOffre>
  );
}
