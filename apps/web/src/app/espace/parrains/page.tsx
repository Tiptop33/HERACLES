import Link from 'next/link';
import { redirect } from 'next/navigation';
import { dateEnLettres, heureEnClair, nomComplet } from '@/lib/format';
import { CLASSE_D_ETAT, ETATS_DU_PARRAIN, compteDuTableau, regrouperParParrain } from '@/lib/parrains';
import { listerLesParrains } from '@/lib/parrains-serveur';
import { exigerProfil } from '@/lib/profil';
import { accueilDuRole } from '@/lib/roles';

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

  return (
    <main className="corps">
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
        Bubble ne les comptait pas. Une messagerie qui vérifie les liens avant de les remettre peut en ajouter
        une.
      </p>

      {parrains.length > 0 && (
        <div className="tableau-enveloppe" data-aide="tableau-des-parrains">
          <table className="tableau-des-parrains">
            <thead>
              <tr>
                <th scope="col">Parrain</th>
                <th scope="col">Loge du parrain</th>
                <th scope="col">Invité le</th>
                <th scope="col">Modifié le</th>
                <th scope="col">Ouvertures de sa page</th>
                <th scope="col">Compte HERACLES</th>
                {admin && <th scope="col">Connexions</th>}
                <th scope="col">Candidat</th>
                <th scope="col">Loge du dossier</th>
                <th scope="col">Invitation</th>
                <th scope="col">Présenté le</th>
                <th scope="col">Fiche complétée le</th>
                <th scope="col">Dossier créé le</th>
                <th scope="col">Dossier modifié le</th>
                <th scope="col">Référent</th>
                <th scope="col">État</th>
              </tr>
            </thead>
            <tbody>
              {parrains.map((p) =>
                p.lignes.map((l, i) => {
                  const n = p.lignes.length;
                  return (
                    <tr key={l.parrainage_id}>
                      {i === 0 && (
                        <>
                          <td rowSpan={n}>
                            <strong>
                              {p.prenom || p.nom ? nomComplet(p.prenom, p.nom) : 'Nom non donné'}
                            </strong>
                            <br />
                            <a className="maigre" href={`mailto:${p.email}`}>
                              {p.email}
                            </a>
                            {p.telephone && (
                              <>
                                <br />
                                <span className="maigre">{p.telephone}</span>
                              </>
                            )}
                            <br />
                            <span className="maigre">
                              {p.candidats} candidat{p.candidats > 1 ? 's' : ''} présenté
                              {p.candidats > 1 ? 's' : ''}
                            </span>
                          </td>
                          <td rowSpan={n} className="maigre">
                            {p.logeDuParrain ?? '—'}
                          </td>
                          <td rowSpan={n}>{dateEnLettres(p.premiereInvitation) ?? '—'}</td>
                          <td rowSpan={n}>{dateEnLettres(p.derniereModification) ?? '—'}</td>
                          <td rowSpan={n}>
                            {p.ouvertures === null ? (
                              <span className="maigre">non mesuré</span>
                            ) : (
                              <>
                                {p.ouvertures}
                                {p.derniereOuverture && (
                                  <>
                                    <br />
                                    <span className="maigre">
                                      dernière : {dateEnLettres(p.derniereOuverture)},{' '}
                                      {heureEnClair(p.derniereOuverture)}
                                    </span>
                                  </>
                                )}
                              </>
                            )}
                          </td>
                          <td rowSpan={n}>{p.aUnCompte ? 'Oui' : 'Non'}</td>
                          {admin && (
                            <td rowSpan={n}>
                              {p.aUnCompte ? (
                                <>
                                  {p.connexions ?? 0}
                                  {p.derniereConnexion && (
                                    <>
                                      <br />
                                      <span className="maigre">
                                        dernière : {dateEnLettres(p.derniereConnexion)},{' '}
                                        {heureEnClair(p.derniereConnexion)}
                                      </span>
                                    </>
                                  )}
                                </>
                              ) : (
                                '—'
                              )}
                            </td>
                          )}
                        </>
                      )}
                      <td>
                        {l.candidat_id ? (
                          <Link href={`/espace/candidats?fiche=${l.candidat_id}`}>
                            {l.candidat_numero !== null && (
                              <span className="maigre">n° {l.candidat_numero} · </span>
                            )}
                            {nomComplet(l.candidat_prenom, l.candidat_nom)}
                          </Link>
                        ) : l.presente_le ? (
                          // Un dossier qu'on ne voit pas d'ici : passé depuis
                          // dans une autre loge, ou effacé.
                          <span className="maigre">dossier hors de votre vue</span>
                        ) : (
                          <span className="maigre">pas encore présenté</span>
                        )}
                      </td>
                      <td className="maigre">{l.loge_nom ?? '—'}</td>
                      <td>
                        {dateEnLettres(l.cree_le) ?? '—'}
                        {l.envoye_par_nom && (
                          <>
                            <br />
                            <span className="maigre">par {l.envoye_par_nom}</span>
                          </>
                        )}
                        {l.relance_le && (
                          <>
                            <br />
                            <span className="maigre">relancé le {dateEnLettres(l.relance_le)}</span>
                          </>
                        )}
                      </td>
                      <td>{dateEnLettres(l.presente_le) ?? '—'}</td>
                      <td>{dateEnLettres(l.candidature_completee_le) ?? '—'}</td>
                      <td>{dateEnLettres(l.candidat_cree_le) ?? '—'}</td>
                      <td>{dateEnLettres(l.candidat_maj_le) ?? '—'}</td>
                      <td className="maigre">{l.candidat_referent_nom ?? '—'}</td>
                      <td>
                        <span className={`etat etat--${CLASSE_D_ETAT[l.etat]}`}>
                          {ETATS_DU_PARRAIN[l.etat]}
                        </span>
                        {l.candidat_cloture && (
                          <>
                            <br />
                            <span className="maigre">clôture : {l.candidat_cloture}</span>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
