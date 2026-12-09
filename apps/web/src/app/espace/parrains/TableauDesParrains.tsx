'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Corbeille } from '@/components/Icones';
import { dateEnLettres, heureEnClair, nomComplet } from '@/lib/format';
import { CLASSE_D_ETAT, ETATS_DU_PARRAIN, filtrerLesParrains, type Parrain } from '@/lib/parrains';
import FenetreDeSuppressionDuParrain from './FenetreDeSuppressionDuParrain';

/**
 * Le tableau des parrains et sa recherche (demande du 9 décembre 2026).
 *
 * Composant client pour la seule recherche, filtrée à chaque lettre comme
 * celle des Archives : les lignes sont déjà là, lues sous RLS par la page.
 * On cherche un parrain par son nom, son adresse, son téléphone, sa loge, ou
 * par le nom ou le numéro d'un des candidats qu'il a présentés.
 *
 * La corbeille, devant le nom du parrain (migration 0129), ouvre une fenêtre
 * de confirmation flottante : rien ne part sans elle. Elle n'apparaît qu'à
 * qui peut supprimer ; la base le redemande de toute façon.
 */
export default function TableauDesParrains({
  parrains,
  admin,
  peutSupprimer,
}: {
  parrains: Parrain[];
  /** La colonne des connexions à HERACLES n'existe que pour l'administration. */
  admin: boolean;
  /** Administration, Vénérable Maître ou Secrétaire : la corbeille se montre. */
  peutSupprimer: boolean;
}) {
  const router = useRouter();
  const [recherche, setRecherche] = useState('');
  const trouves = filtrerLesParrains(parrains, recherche);

  // Le parrain dont la suppression attend confirmation.
  const [aSupprimer, setASupprimer] = useState<Parrain | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  function ouvrir(p: Parrain) {
    setErreur(null);
    setASupprimer(p);
  }

  function fermer() {
    if (enCours) return;
    setASupprimer(null);
    setErreur(null);
  }

  async function confirmer() {
    if (!aSupprimer || enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      const reponse = await fetch('/api/parrains/supprimer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lignes: aSupprimer.lignes.map((l) => l.parrainage_id) }),
      });
      if (!reponse.ok) {
        const corps = (await reponse.json().catch(() => null)) as { erreur?: string } | null;
        setErreur(corps?.erreur ?? 'Le parrain n’a pas pu être supprimé.');
        return;
      }
      setASupprimer(null);
      router.refresh();
    } catch {
      setErreur('Le service ne répond pas. Réessayez dans un instant.');
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      <input
        className="recherche"
        type="search"
        value={recherche}
        onChange={(e) => setRecherche(e.target.value)}
        placeholder="Chercher un parrain ou un candidat…"
        aria-label="Chercher un parrain ou un candidat"
        data-aide="recherche-des-parrains"
        style={{ marginBottom: '0.9rem' }}
      />

      {trouves.length === 0 ? (
        <p className="aide">Aucun parrain ne correspond à « {recherche.trim()} ».</p>
      ) : (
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
              {trouves.map((p) =>
                p.lignes.map((l, i) => {
                  const n = p.lignes.length;
                  return (
                    <tr key={l.parrainage_id}>
                      {i === 0 && (
                        <>
                          <td rowSpan={n}>
                            <div className="parrain-nom">
                              {peutSupprimer && (
                                <button
                                  type="button"
                                  className="geste geste--retirer"
                                  onClick={() => ouvrir(p)}
                                  aria-label={`Supprimer le parrain ${nomDuParrain(p)}`}
                                  title="Supprimer ce parrain"
                                >
                                  <Corbeille />
                                </button>
                              )}
                              <strong>
                                {p.prenom || p.nom ? nomComplet(p.prenom, p.nom) : 'Nom non donné'}
                              </strong>
                            </div>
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

      {aSupprimer && (
        <FenetreDeSuppressionDuParrain
          key={aSupprimer.cle}
          nom={nomDuParrain(aSupprimer)}
          lignes={aSupprimer.lignes.length}
          candidats={aSupprimer.candidats}
          enCours={enCours}
          erreur={erreur}
          confirmer={confirmer}
          fermer={fermer}
        />
      )}
    </>
  );
}

/** Le nom du parrain pour la fenêtre, ou son adresse s'il n'en a pas donné. */
function nomDuParrain(p: Parrain): string {
  return p.prenom || p.nom ? nomComplet(p.prenom, p.nom) : p.email;
}
