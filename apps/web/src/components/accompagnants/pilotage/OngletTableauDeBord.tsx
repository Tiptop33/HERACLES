import Link from 'next/link';
import { libelleDepartement } from '@/lib/accompagnants';
import {
  LIBELLE_ALERTE,
  LIBELLE_ETAT_BORD,
  LIBELLE_RELANCE,
  RELANCES,
  type LigneDeBord,
} from '@/lib/accompagnants-pilotage';
import { tableauDeBord } from '@/lib/accompagnants-serveur';
import FenetreDecision from './FenetreDecision';
import FenetreExclusion from './FenetreExclusion';

const ONGLET = '/commission/accompagnants?onglet=tableau';

/** Ce que le tableau de bord dit après un geste (`?resultat=`). */
const RESULTATS: Record<string, { ok: boolean; texte: string }> = {
  'relance-parrain': { ok: true, texte: 'Le parrain a reçu un courriel de rappel.' },
  'relance-coach': { ok: true, texte: 'Le coach a reçu un courriel de rappel.' },
  'relance-candidat': { ok: true, texte: 'Le candidat a reçu un courriel de rappel.' },
  courriel: { ok: false, texte: 'Le courriel de rappel n’a pas pu partir. Réessayez dans un instant.' },
  propose: {
    ok: true,
    texte: 'L’exclusion est proposée : elle attend la décision de la commission, que son responsable enregistrera.',
  },
  exclu: { ok: true, texte: 'La décision est enregistrée : le candidat est exclu, sa Team n’a plus accès au suivi.' },
  maintenu: { ok: true, texte: 'La décision est enregistrée : le candidat est maintenu dans son accompagnement.' },
  droit: { ok: false, texte: 'Vous ne pouvez pas faire cela pour ce candidat.' },
  etat: { ok: false, texte: 'Ce n’est pas possible dans l’état actuel de l’accompagnement.' },
  saisie: { ok: false, texte: 'La saisie est incomplète ou invalide.' },
  personne: { ok: false, texte: 'Personne à relancer : cette place de la Team est vide.' },
  echec: { ok: false, texte: 'L’opération a échoué. Réessayez dans un instant.' },
};

const dateCourte = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Europe/Paris',
      })
    : 'jamais';

const nomDe = (l: Pick<LigneDeBord, 'prenom' | 'nom'>) => [l.prenom, l.nom].filter(Boolean).join(' ') || '—';

/**
 * L'onglet « Tableau de bord » (migration 0142) : pour le pilote, les
 * candidats de son département ; pour qui dirige la commission, tous. Les
 * engagements (échange mensuel avec le parrain, point de la Team tous les
 * trois mois, plan d'actions) deviennent des alertes ; le pilote relance,
 * propose une exclusion ; qui dirige enregistre la décision de la commission.
 */
export default async function OngletTableauDeBord({
  resultat,
  exclure,
  decider,
  pilote,
  dirige,
}: {
  resultat?: string;
  exclure?: string;
  decider?: string;
  /** Les départements que la personne pilote. */
  pilote: string[];
  /** Responsable, ou administrateur qui a la case de la commission. */
  dirige: boolean;
}) {
  const lignes = await tableauDeBord();
  const message = resultat ? RESULTATS[resultat] : undefined;

  // Même règle que `accompagnants.suit_le_dossier` en base, qui reste seule juge.
  const suit = (l: LigneDeBord) => dirige || pilote.includes(l.departement);
  const peutProposer = (l: LigneDeBord) => l.etat === 'team' && !l.exclusion_propose_le && suit(l);
  const peutDecider = (l: LigneDeBord) => dirige && !!l.exclusion_propose_le && l.etat !== 'exclu';

  const aExclure = exclure ? lignes.find((l) => l.id === exclure && peutProposer(l)) : undefined;
  const aDecider = decider ? lignes.find((l) => l.id === decider && peutDecider(l)) : undefined;

  const compteurs = [
    { libelle: 'Candidats', valeur: lignes.length },
    { libelle: 'Dossiers à valider', valeur: lignes.filter((l) => l.etat === 'a_valider').length },
    { libelle: 'En suivi', valeur: lignes.filter((l) => l.etat === 'team').length },
    { libelle: 'Avec une alerte', valeur: lignes.filter((l) => l.alertes.length > 0).length },
    { libelle: 'Exclusions proposées', valeur: lignes.filter((l) => l.alertes.includes('exclusion_proposee')).length },
  ];

  return (
    <main className="corps">
      <div className="accompagnants-entete">
        <h1>Tableau de bord</h1>
      </div>
      {message && (
        <p className={message.ok ? 'encart' : 'erreur'} role={message.ok ? 'status' : 'alert'}>
          {message.texte}
        </p>
      )}

      <ul className="pilotage-compteurs" aria-label="En chiffres">
        {compteurs.map((c) => (
          <li key={c.libelle} className="pilotage-compteur">
            <strong>{c.valeur}</strong>
            <span>{c.libelle}</span>
          </li>
        ))}
      </ul>

      <section className="carte">
        <h2>Les candidats</h2>
        {lignes.length === 0 ? (
          <p className="maigre">Aucun candidat pour l’instant.</p>
        ) : (
          <div className="tableau-enveloppe">
            <table className="tableau-sur-une-ligne accompagnants-tableau pilotage-tableau">
              <thead>
                <tr>
                  <th>Candidat</th>
                  <th>Département</th>
                  <th>État</th>
                  <th>Team</th>
                  <th>Engagements</th>
                  <th>Alertes</th>
                  <th>
                    <span className="visuellement-cache">Gestes</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.id}>
                    <td>{nomDe(l)}</td>
                    <td data-etiquette="Département">{libelleDepartement(l.departement)}</td>
                    <td data-etiquette="État">{LIBELLE_ETAT_BORD[l.etat]}</td>
                    <td data-etiquette="Team">
                      {l.etat === 'team' || l.etat === 'exclu'
                        ? [`Parrain : ${l.parrain ?? '—'}`, `Coach : ${l.coach ?? '—'}`].join(' · ')
                        : '—'}
                    </td>
                    <td data-etiquette="Engagements">
                      {l.etat === 'team' ? (
                        <span className="pilotage-engagements">
                          <span>Échange parrain : {dateCourte(l.dernier_echange_parrain)}</span>
                          <span>Point Team : {dateCourte(l.dernier_point_team)}</span>
                          <span>
                            Actions : {l.actions_ouvertes} ouverte{l.actions_ouvertes > 1 ? 's' : ''}
                            {l.actions_en_retard > 0 && `, ${l.actions_en_retard} en retard`}
                          </span>
                          {l.prochain_rendez_vous && (
                            <span>Prochain rendez-vous : {dateCourte(l.prochain_rendez_vous)}</span>
                          )}
                        </span>
                      ) : l.etat === 'a_valider' ? (
                        `Dossier envoyé le ${dateCourte(l.soumis_le)}`
                      ) : (
                        '—'
                      )}
                    </td>
                    <td data-etiquette="Alertes">
                      {l.alertes.length === 0 ? (
                        <span className="maigre">Aucune</span>
                      ) : (
                        <span className="etiquettes">
                          {l.alertes.map((a) => (
                            <span key={a} className="etiquette pilotage-alerte">
                              {LIBELLE_ALERTE[a]}
                            </span>
                          ))}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="pilotage-gestes">
                        <Link
                          href={
                            l.etat === 'team' || l.etat === 'exclu'
                              ? `/commission/accompagnants?onglet=accompagnements&acc=${l.id}`
                              : `/commission/accompagnants?onglet=dossiers&dossier=${l.id}`
                          }
                          className="bouton bouton--petit"
                          aria-label={`Ouvrir le suivi de ${nomDe(l)}`}
                        >
                          Ouvrir
                        </Link>
                        {l.etat === 'team' && suit(l) && (
                          <form method="post" action="/api/accompagnants/pilotage" className="pilotage-relance">
                            <input type="hidden" name="geste" value="relancer" />
                            <input type="hidden" name="acc" value={l.id} />
                            <select name="qui" aria-label={`Qui relancer pour ${nomDe(l)}`} defaultValue="parrain">
                              {RELANCES.map((q) => (
                                <option key={q} value={q}>
                                  {LIBELLE_RELANCE[q]}
                                </option>
                              ))}
                            </select>
                            <button type="submit" className="bouton bouton--petit">
                              Relancer
                            </button>
                          </form>
                        )}
                        {peutProposer(l) && (
                          <Link
                            href={`${ONGLET}&exclure=${l.id}`}
                            className="bouton bouton--petit bouton--danger"
                            scroll={false}
                          >
                            Proposer l’exclusion
                          </Link>
                        )}
                        {peutDecider(l) && (
                          <Link href={`${ONGLET}&decider=${l.id}`} className="bouton bouton--petit" scroll={false}>
                            Enregistrer la décision
                          </Link>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {aExclure && <FenetreExclusion ligne={aExclure} fermer={ONGLET} />}
      {aDecider && <FenetreDecision ligne={aDecider} fermer={ONGLET} />}
    </main>
  );
}
