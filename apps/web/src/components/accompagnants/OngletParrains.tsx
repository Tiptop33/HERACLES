import Link from 'next/link';
import AuBoutDeLaPage from '@/components/AuBoutDeLaPage';
import FenetreDeLOffre from '@/components/FenetreDeLOffre';
import { Corbeille, Stylo } from '@/components/Icones';
import { libelleDepartement, type DepartementAccompagnants, type RoleAccompagnants } from '@/lib/accompagnants';
import { compteDeCandidats, type ParrainVisible } from '@/lib/accompagnants-parrains';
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

const ONGLET = '/commission/accompagnants?onglet=parrains';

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
 * choisi.
 *
 * La corbeille, à droite de chaque ligne (demande de Ludo, 14 décembre 2026),
 * ouvre une fenêtre de confirmation flottante et déplaçable. Supprimer, c'est
 * le retrait de l'onglet « Inviter un Frère » : le parrain passe dans la liste
 * des frères retirés, d'où il se réactive ; pour une invitation en attente,
 * elle est annulée. Un parrain qui suit encore un candidat ne part pas
 * (décision de Ludo, 0145) : la fenêtre le dit et nomme les candidats.
 */
export default async function OngletParrains({
  roles,
  departements,
  retirer,
  resultat,
  monEmail,
}: {
  /** Les rôles et départements que la personne connectée peut donner. */
  roles: RoleAccompagnants[];
  departements: DepartementAccompagnants[];
  /** La ligne dont on demande la confirmation (`?retirer=`). */
  retirer?: string;
  /** Ce que l'écran dit après une suppression (`?retrait=`). */
  resultat?: { ok: boolean; texte: string };
  /** L'adresse de la personne connectée : sa propre ligne porte le stylo. */
  monEmail: string;
}) {
  // Qui peut inviter (et retirer) ; un parrain, lui, ne voit que sa ligne (0148).
  const gere = roles.length > 0;
  const parrains = await parrainsDeLaCommission();
  const aSupprimer = gere && retirer ? parrains.find((p) => p.id === retirer) : undefined;

  // Les lignes que l'aide désigne (`docs/aide.md`) : pour le téléphone, le
  // premier parrain qui en a un ; pour les candidats, d'abord un parrain dont
  // un suivi est en alerte, sinon le premier qui a des candidats. À défaut, la
  // première ligne — le personnage a toujours quelque chose à montrer.
  const pourLeTelephone = (parrains.find((p) => telephone(p.telephone)) ?? parrains[0])?.id;
  const pourLesCandidats = (
    parrains.find((p) => p.candidats.some((c) => c.sans_echange)) ??
    parrains.find((p) => p.candidats.length > 0) ??
    parrains[0]
  )?.id;

  return (
    <main className="corps">
      <div className="accompagnants-entete">
        <h1>Parrains</h1>
        {gere && (
          <InviterUnFrere
            roles={roles}
            departements={departements}
            roleInitial="parrain"
            libelle="Inviter un parrain"
            ancre="accompagnants-inviter-un-parrain"
          />
        )}
      </div>

      <section className="carte">
        <h2>Les parrains</h2>
        {resultat && (
          <p className={resultat.ok ? 'maigre' : 'erreur'} role={resultat.ok ? 'status' : 'alert'}>
            {resultat.texte}
          </p>
        )}
        {parrains.length === 0 ? (
          <p className="maigre">Aucun parrain pour l’instant.</p>
        ) : (
          <div className="tableau-enveloppe" data-aide="accompagnants-parrains">
            <table className="tableau-sur-une-ligne accompagnants-tableau pilotage-tableau">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Adresse</th>
                  <th>Téléphone</th>
                  <th>Département</th>
                  <th>État</th>
                  <th>Candidats</th>
                  <th>
                    <span className="visuellement-cache">Supprimer</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {parrains.map((p) => {
                  const tel = telephone(p.telephone);
                  const aMoi = p.nature === 'membre' && monEmail !== '' && p.email.toLowerCase() === monEmail;
                  return (
                    <tr key={p.id}>
                      <td>{nomDe(p)}</td>
                      <td data-etiquette="Adresse">{p.email}</td>
                      <td
                        data-etiquette="Téléphone"
                        data-aide={p.id === pourLeTelephone ? 'accompagnants-telephone-du-parrain' : undefined}
                      >
                        {tel ? (
                          <a className="parrains-telephone" href={`tel:${tel.lien}`}>
                            {tel.affiche}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-etiquette="Département">{libelleDepartement(p.departement)}</td>
                      <td>
                        {p.nature === 'membre' ? `Membre depuis le ${dateFr(p.depuis)}` : `Invité le ${dateFr(p.depuis)}`}
                      </td>
                      <td
                        data-etiquette="Candidats"
                        data-aide={p.id === pourLesCandidats ? 'accompagnants-candidats-du-parrain' : undefined}
                      >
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
                      <td>
                        <span className="gestes">
                          {aMoi && (
                            <Link
                              href={`${ONGLET}&modifier=moi`}
                              className="geste geste--corriger"
                              aria-label="Modifier ma fiche"
                              title="Modifier ma fiche"
                              scroll={false}
                            >
                              <Stylo />
                            </Link>
                          )}
                          {gere && (
                            <Link
                              href={`${ONGLET}&retirer=${p.id}`}
                              className="geste geste--retirer"
                              aria-label={
                                p.nature === 'membre'
                                  ? `Supprimer ${nomDe(p)} des parrains`
                                  : `Annuler l’invitation de ${nomDe(p)}`
                              }
                              title={p.nature === 'membre' ? 'Supprimer le parrain' : 'Annuler l’invitation'}
                              scroll={false}
                              // Sur chaque corbeille : l'aide désigne la première, et
                              // cliquer n'importe laquelle clôt sa visite.
                              data-aide="accompagnants-corbeille-du-parrain"
                            >
                              <Corbeille />
                            </Link>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {aSupprimer && <FenetreDeSuppression parrain={aSupprimer} />}
    </main>
  );
}

/**
 * La confirmation de la corbeille : flottante, non modale, déplaçable par sa
 * barre de titre (même cadre que l'effacement d'un parrain d'EMPLOI), rendue
 * au bout de la page pour passer au-dessus du menu sur un téléphone. Elle se
 * referme par « Annuler », la croix ou « Échap ».
 *
 * Elle dit ce qui part et ce qui reste. Un parrain qui suit encore un
 * candidat ne se supprime pas : pas de bouton, la liste des candidats, chacun
 * menant à son accompagnement où le pilote désigne un autre parrain. La base
 * refait ce contrôle de toute façon (0145).
 */
function FenetreDeSuppression({ parrain }: { parrain: ParrainVisible }) {
  // Une invitation n'a plus de nom (14 décembre 2026) : son adresse le remplace.
  const nom = [parrain.prenom, parrain.nom].filter(Boolean).join(' ') || parrain.email;
  const invitation = parrain.nature === 'invitee';
  const retenu = !invitation && parrain.candidats.length > 0;
  const titre = invitation
    ? `Annuler l’invitation de ${nom}\u00a0?`
    : retenu
      ? `${nom} suit encore ${parrain.candidats.length > 1 ? 'des candidats' : 'un candidat'}`
      : `Supprimer ${nom} des parrains\u00a0?`;

  return (
    <AuBoutDeLaPage>
      <FenetreDeLOffre
        titre={titre}
        fermer={ONGLET}
        classe="fenetre-effacement-parrain"
        libelleFermer="Fermer sans rien supprimer"
      >
        {invitation ? (
          <p>
            Le lien qu’il a reçu ne fonctionnera plus. Il passe dans la liste des frères retirés, d’où vous pourrez
            l’inviter de nouveau.
          </p>
        ) : retenu ? (
          <>
            <p>Il ne peut pas être supprimé tant qu’il est le parrain de :</p>
            <ul className="parrains-retenus">
              {parrain.candidats.map((c) => (
                <li key={c.id}>
                  <Link href={`/commission/accompagnants?onglet=accompagnements&acc=${c.id}`}>{nomDe(c)}</Link>
                </li>
              ))}
            </ul>
            <p className="aide">
              Désignez d’abord un autre parrain dans la Team de chacun, puis revenez le supprimer.
            </p>
          </>
        ) : (
          <>
            <p>
              {nom} n’est plus parrain dans la commission ({libelleDepartement(parrain.departement)}). Il passe dans la
              liste des frères retirés, d’où vous pourrez le réactiver.
            </p>
            <p className="aide">
              Seul ce rôle est retiré : son compte, ses autres rôles et ses autres commissions restent intacts.
            </p>
          </>
        )}

        <div className="fenetre-gestes">
          <Link href={ONGLET} className="bouton" scroll={false}>
            {retenu ? 'Fermer' : 'Annuler'}
          </Link>
          {!retenu && (
            <form method="post" action="/api/accompagnants/retirer">
              <input type="hidden" name="id" value={parrain.id} />
              <input type="hidden" name="retour" value="parrains" />
              <button className="bouton bouton--danger" type="submit">
                {invitation ? 'Annuler l’invitation' : 'Supprimer le parrain'}
              </button>
            </form>
          )}
        </div>
      </FenetreDeLOffre>
    </AuBoutDeLaPage>
  );
}
