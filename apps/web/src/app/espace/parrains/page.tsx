import { redirect } from 'next/navigation';
import { compteDuTableau, regrouperParParrain } from '@/lib/parrains';
import { listerLesParrains } from '@/lib/parrains-serveur';
import { exigerProfil } from '@/lib/profil';
import { accueilDuRole } from '@/lib/roles';
import TableauDesParrains from './TableauDesParrains';

export const metadata = { title: 'Parrains — HERACLES' };

// Les compteurs d'ouvertures bougent à chaque visite d'un parrain.
export const dynamic = 'force-dynamic';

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
 */
export default async function Parrains() {
  const profil = await exigerProfil();
  if (profil.role !== 'referent' && profil.role !== 'admin') redirect(accueilDuRole(profil.role));
  const admin = profil.role === 'admin';

  const parrains = regrouperParParrain(await listerLesParrains());

  // `corps--large` : le tableau prend toute la largeur du volet de droite
  // (demande du 9 décembre 2026).
  return (
    <main className="corps corps--large">
      <div className="entete-liste">
        <div>
          <h1>Parrains</h1>
          <span className="compte">{compteDuTableau(parrains)}</span>
        </div>
      </div>

      <p className="aide" style={{ margin: '0 0 0.9rem' }}>
        Une ligne par parrain, le plus récemment modifié en tête, et à droite les candidats
        qu&apos;il a présentés. {admin ? 'Tous les parrains' : 'Les parrains de votre loge'}. Les
        ouvertures de la page du parrain sont comptées depuis la mise en service de ce tableau ;
        Bubble ne les comptait pas. Une messagerie qui vérifie les liens avant de les remettre peut
        en ajouter une.
      </p>

      {parrains.length > 0 && <TableauDesParrains parrains={parrains} admin={admin} />}
    </main>
  );
}
