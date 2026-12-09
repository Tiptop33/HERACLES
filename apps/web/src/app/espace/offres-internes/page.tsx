import { redirect } from 'next/navigation';
import LigneDeTri from '@/components/LigneDeTri';
import ListeDesOffres from '@/components/ListeDesOffres';
import OffreOuverte from '@/components/OffreOuverte';
import SaisirUneOffre from '@/components/SaisirUneOffre';
import { lireIdentifiantDOffre, trierLesOffres, TRIS_DES_OFFRES } from '@/lib/offres';
import { lireOffre } from '@/lib/offres-serveur';
import {
  lireLesOffresEchues,
  lireLesOffresInternesEnCours,
  lireOffreAModifierDe,
} from '@/lib/offres-saisies-serveur';
import { exigerProfil } from '@/lib/profil';
import { accueilDuRole } from '@/lib/roles';
import { lireTri, parametresDuTri, type SensDuTri } from '@/lib/tri';
import type { TriDesOffres } from '@/lib/offres';
import type { OffreEchue } from '@/lib/offres-saisies';

export const metadata = { title: 'Offres internes — HERACLES' };

const ICI = '/espace/offres-internes';

/**
 * L'écran « Offres internes » : les offres d'emploi, de stage ou de stage en
 * alternance que référents et administration saisissent à la main (0114,
 * 0115 ; décisions du 27 novembre 2026). Grisé jusque-là dans la famille
 * « Emploi » ; les offres de France Travail restent sur « France Travail ».
 *
 * Une liste simple, sans recherche ni filtre — elles sont peu nombreuses :
 *
 *   · « + Saisir une offre », en tête, ouvre la fenêtre de saisie
 *     (proposition A de la planche) ;
 *   · les offres en ligne, de tous les référents, chacune avec l'étiquette de
 *     son type ;
 *   · dessous, seulement s'il y en a, celles qui ont passé leurs trente
 *     jours — les siennes pour un référent, toutes pour l'administration —,
 *     à prolonger ou à retirer.
 *
 * Toucher une offre en ouvre le détail dans une fenêtre flottante
 * (`?offre=…`) ; son auteur et l'administration y trouvent Modifier,
 * Prolonger, Retirer. La base dit qui peut quoi : la page ne fait qu'afficher.
 *
 * Au-dessus des offres en ligne, la ligne « Trier : … » (9 décembre 2026, à
 * la demande), la même que sur « France Travail » : elle range les deux
 * listes de l'écran. Le tri vit dans l'adresse (`?tri=lieu&sens=decroissant`)
 * et s'y garde quand une offre s'ouvre ou se referme.
 *
 * Un compte chercheur n'a pas cet écran — il est renvoyé chez lui.
 */

/** L'adresse de l'écran, avec ce tri et, s'il y en a une, l'offre ouverte. */
function adresse(choisi: { tri: TriDesOffres; sens: SensDuTri } | null, offre?: string | null): string {
  const p = new URLSearchParams();
  const { tri, sens } = parametresDuTri(choisi);
  if (tri) p.set('tri', tri);
  if (sens) p.set('sens', sens);
  if (offre) p.set('offre', offre);
  const suite = p.toString();
  return suite ? `${ICI}?${suite}` : ICI;
}
export default async function OffresInternes({
  searchParams,
}: {
  searchParams: Promise<{
    offre?: string | string[];
    tri?: string | string[];
    sens?: string | string[];
  }>;
}) {
  const profil = await exigerProfil();
  if (profil.role === 'chercheur') redirect(accueilDuRole(profil.role));

  const parametres = await searchParams;
  const demandee = lireIdentifiantDOffre(parametres.offre);
  const triChoisi = lireTri(TRIS_DES_OFFRES, parametres.tri, parametres.sens);
  const [lues, echuesLues, offre, gestes] = await Promise.all([
    lireLesOffresInternesEnCours(),
    lireLesOffresEchues(),
    demandee ? lireOffre(demandee) : null,
    // L'offre que la personne peut modifier : `null` pour toute autre.
    demandee ? lireOffreAModifierDe(demandee) : null,
  ]);
  // Les deux listes, dans l'ordre choisi ; sans tri, celui de la base.
  const ranger = (offres: OffreEchue[]): OffreEchue[] =>
    triChoisi ? trierLesOffres(offres, triChoisi.tri, triChoisi.sens) : offres;
  const enCours = lues ? ranger(lues) : null;
  const echues = ranger(echuesLues);
  const lien = (id: string) => adresse(triChoisi, id);

  return (
    <main className="corps">
      <div className="entete-liste">
        <h1>Offres internes</h1>
      </div>

      <section className="bloc">
        <div className="bloc-tete">
          <h2>Offres d&apos;emploi en cours</h2>
          <SaisirUneOffre />
        </div>
        <LigneDeTri
          options={TRIS_DES_OFFRES}
          choisi={triChoisi}
          vers={(choisi) => adresse(choisi)}
          ordreParDefaut="la plus récemment publiée ou prolongée d’abord"
        />
        {enCours ? (
          <ListeDesOffres offres={enCours} lien={lien} ouverte={demandee} />
        ) : (
          <p className="erreur" role="alert">
            La liste des offres n’a pas pu être lue. Réessayez dans un instant.
          </p>
        )}
      </section>

      {/* Les offres qui ont passé leurs trente jours : on les retrouve ici
          pour les prolonger ou les retirer. Rien quand il n'y en a pas. */}
      {echues.length > 0 && (
        <section className="bloc">
          <h2>Offres saisies sorties de la liste</h2>
          <ListeDesOffres offres={echues} lien={lien} ouverte={demandee} />
        </section>
      )}

      {demandee && <OffreOuverte demandee={demandee} offre={offre} fermer={adresse(triChoisi)} gestes={gestes} />}
    </main>
  );
}
