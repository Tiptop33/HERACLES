import { libelleDepartement, type DepartementAccompagnants, type RoleAccompagnants } from '@/lib/accompagnants';
import { compteDeCandidats } from '@/lib/accompagnants-parrains';
import { parrainsDeLaCommission } from '@/lib/accompagnants-serveur';
import { telephone } from '@/lib/format';
import InviterUnFrere from './InviterUnFrere';

const dateFr = (iso: string) =>
  iso && !Number.isNaN(Date.parse(iso))
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Paris',
      })
    : '—';

/** Comme au tableau de bord : une date courte, ou « jamais ». */
const dateCourte = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Europe/Paris',
      })
    : 'jamais';

const nomDe = (p: { prenom: string | null; nom: string | null }) => [p.prenom, p.nom].filter(Boolean).join(' ') || '—';

/**
 * L'onglet « Parrains » (migration 0144, demande de Ludo du 14 décembre 2026) :
 * la liste des parrains de la commission et des invitations de parrain en
 * attente, pour qui voit déjà la liste des membres — qui dirige la commission
 * (tous les départements) et le pilote (le sien). La base reste seule juge.
 *
 * Chaque ligne : le nom, l'adresse, le téléphone, le département, la date
 * d'entrée, puis les candidats dont il est le parrain dans une Team en suivi,
 * avec le dernier échange et l'alerte du tableau de bord quand il n'y en a
 * pas eu depuis un mois. Rangés par département, puis par nom ; les
 * invitations en attente à la fin de leur département.
 *
 * « Inviter un parrain » ouvre la fenêtre d'invitation, rôle « Parrain » déjà
 * choisi. Retirer un parrain reste dans l'onglet « Inviter un Frère ».
 */
export default async function OngletParrains({
  roles,
  departements,
}: {
  /** Les rôles et départements que la personne connectée peut donner. */
  roles: RoleAccompagnants[];
  departements: DepartementAccompagnants[];
}) {
  const parrains = await parrainsDeLaCommission();

  return (
    <main className="corps">
      <div className="accompagnants-entete">
        <h1>Parrains</h1>
        <InviterUnFrere roles={roles} departements={departements} roleInitial="parrain" libelle="Inviter un parrain" />
      </div>

      <section className="carte">
        <h2>Les parrains</h2>
        {parrains.length === 0 ? (
          <p className="maigre">Aucun parrain pour l’instant.</p>
        ) : (
          <div className="tableau-enveloppe">
            <table className="tableau-sur-une-ligne accompagnants-tableau pilotage-tableau">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Adresse</th>
                  <th>Téléphone</th>
                  <th>Département</th>
                  <th>État</th>
                  <th>Candidats</th>
                </tr>
              </thead>
              <tbody>
                {parrains.map((p) => {
                  const tel = telephone(p.telephone);
                  return (
                    <tr key={p.id}>
                      <td>{nomDe(p)}</td>
                      <td data-etiquette="Adresse">{p.email}</td>
                      <td data-etiquette="Téléphone">{tel ? (
                          <a className="parrains-telephone" href={`tel:${tel.lien}`}>
                            {tel.affiche}
                          </a>
                        ) : (
                          '—'
                        )}</td>
                      <td data-etiquette="Département">{libelleDepartement(p.departement)}</td>
                      <td>
                        {p.nature === 'membre' ? `Membre depuis le ${dateFr(p.depuis)}` : `Invité le ${dateFr(p.depuis)}`}
                      </td>
                      <td data-etiquette="Candidats">
                        {p.nature === 'invitee' ? (
                          '—'
                        ) : p.candidats.length === 0 ? (
                          <span className="maigre">{compteDeCandidats(0)}</span>
                        ) : (
                          <span className="pilotage-engagements">
                            <strong>{compteDeCandidats(p.candidats.length)}</strong>
                            {p.candidats.map((c) => (
                              <span key={c.id} className="parrains-candidat">
                                <span>
                                  {nomDe(c)} — dernier échange : {dateCourte(c.dernier_echange)}
                                </span>
                                {c.sans_echange && (
                                  <span className="etiquette pilotage-alerte">Pas d’échange depuis un mois</span>
                                )}
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
