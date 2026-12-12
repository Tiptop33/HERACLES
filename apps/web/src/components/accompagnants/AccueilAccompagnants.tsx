import { ceQueJePeuxInviter, LIBELLE_ROLE_ACCOMPAGNANTS, libelleDepartement } from '@/lib/accompagnants';
import { membresVisibles, mesRolesAccompagnants } from '@/lib/accompagnants-serveur';
import Link from 'next/link';
import { Corbeille } from '@/components/Icones';
import FenetreDeRetrait from './FenetreDeRetrait';
import InviterUnFrere from './InviterUnFrere';

const ACCUEIL = '/commission/accompagnants';

/** Ce que l'accueil dit après un retrait (`?retrait=`, posé par la route). */
const RESULTATS_DU_RETRAIT: Record<string, { ok: boolean; texte: string }> = {
  membre: { ok: true, texte: 'Le frère a été retiré de la commission. Son compte et ses autres commissions restent.' },
  invitation: { ok: true, texte: 'L’invitation a été annulée : son lien ne fonctionne plus.' },
  droit: { ok: false, texte: 'Vous ne pouvez pas retirer ce membre.' },
  soi: { ok: false, texte: 'Vous ne pouvez pas vous retirer vous-même de la commission.' },
  absent: { ok: false, texte: 'Ce membre n’est plus dans la commission.' },
  echec: { ok: false, texte: 'Le retrait a échoué. Réessayez dans un instant.' },
};

const dateFr = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  });

/**
 * L'accueil de la commission ACCOMPAGNANTS. Tout passe par les fonctions de
 * la migration 0133 : rien n'est lu dans les tables d'EMPLOI, et rien de la
 * commission n'est lu sans y avoir été invité.
 *
 *   * qui peut inviter (responsable, pilote, administrateur qui a la
 *     commission) : le formulaire, puis les membres qu'il a le droit de voir ;
 *   * les autres : l'annonce de l'ouverture prochaine, comme avant.
 *
 * La corbeille d'une ligne ouvre la fenêtre de confirmation (migration 0134) ;
 * elle n'apparaît que là où la base accepterait le retrait.
 */
export default async function AccueilAccompagnants({
  retirer,
  retrait,
}: {
  /** L'identifiant de la ligne dont on demande la confirmation (`?retirer=`). */
  retirer?: string;
  /** Le résultat d'un retrait qui vient d'avoir lieu (`?retrait=`). */
  retrait?: string;
}) {
  const mesRoles = await mesRolesAccompagnants();
  const { roles, departements } = ceQueJePeuxInviter(mesRoles);

  if (roles.length === 0) {
    return (
      <main className="chantier">
        <h1>Accompagnants</h1>
        <p className="chantier-annonce">Ouverture prochaine</p>
        <p>Cette commission est en cours de préparation. Elle ouvrira très bientôt.</p>
      </main>
    );
  }

  const membres = await membresVisibles();
  const aRetirer = retirer ? membres.find((m) => m.id === retirer && m.retirable) : undefined;
  const resultat = retrait ? RESULTATS_DU_RETRAIT[retrait] : undefined;

  return (
    <main className="corps">
      <h1>Accompagnants</h1>
      <InviterUnFrere roles={roles} departements={departements} />

      <section className="carte">
        <h2>Membres de la commission</h2>
        {resultat && (
          <p className={resultat.ok ? 'maigre' : 'erreur'} role={resultat.ok ? 'status' : 'alert'}>
            {resultat.texte}
          </p>
        )}
        {membres.length === 0 ? (
          <p className="maigre">Personne pour l’instant.</p>
        ) : (
          <div className="tableau-enveloppe">
            <table className="tableau-sur-une-ligne">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Adresse</th>
                  <th>Rôle</th>
                  <th>Département</th>
                  <th>État</th>
                  <th>
                    <span className="visuellement-cache">Retirer</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {membres.map((m) => (
                  <tr key={m.id}>
                    <td>{[m.prenom, m.nom].filter(Boolean).join(' ') || '—'}</td>
                    <td>{m.email}</td>
                    <td>{LIBELLE_ROLE_ACCOMPAGNANTS[m.role]}</td>
                    <td>{libelleDepartement(m.departement)}</td>
                    <td>
                      {m.nature === 'membre' ? `Membre depuis le ${dateFr(m.depuis)}` : `Invité le ${dateFr(m.depuis)}`}
                    </td>
                    <td>
                      {m.retirable && (
                        <span className="gestes">
                          <Link
                            href={`${ACCUEIL}?retirer=${m.id}`}
                            className="geste geste--retirer"
                            aria-label={
                              m.nature === 'membre'
                                ? `Retirer ${m.prenom ?? m.email} de la commission`
                                : `Annuler l’invitation de ${m.prenom ?? m.email}`
                            }
                            title={m.nature === 'membre' ? 'Retirer de la commission' : 'Annuler l’invitation'}
                            scroll={false}
                          >
                            <Corbeille />
                          </Link>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {aRetirer && <FenetreDeRetrait membre={aRetirer} fermer={ACCUEIL} />}
    </main>
  );
}
