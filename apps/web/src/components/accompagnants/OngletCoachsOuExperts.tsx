import Link from 'next/link';
import AuBoutDeLaPage from '@/components/AuBoutDeLaPage';
import FenetreDeLOffre from '@/components/FenetreDeLOffre';
import { Corbeille, Stylo } from '@/components/Icones';
import { libelleDepartement, type DepartementAccompagnants, type RoleAccompagnants } from '@/lib/accompagnants';
import { compteDeCandidats, type ParrainVisible } from '@/lib/accompagnants-parrains';
import { freresDuRole } from '@/lib/accompagnants-serveur';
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

/** Les mots de chaque onglet. */
const LIBELLES = {
  coach: {
    titre: 'Coachs',
    sousTitre: 'Les coachs',
    vide: 'Aucun coach pour l’instant.',
    inviter: 'Inviter un coach',
    un: 'coach',
    candidats: (c: { dernier_echange: string | null }) => `dernier rendez-vous : ${dateCourte(c.dernier_echange)}`,
  },
  expert: {
    titre: 'Experts',
    sousTitre: 'Les experts',
    vide: 'Aucun expert pour l’instant.',
    inviter: 'Inviter un expert',
    un: 'expert',
    candidats: () => 'intervention en cours',
  },
} as const;

/**
 * Les onglets « Coachs » et « Experts » (migration 0149, demande de Ludo du
 * 14 décembre 2026), sur le modèle de « Parrains » : la liste du rôle et ses
 * invitations en attente pour qui dirige (tout) et le pilote (son
 * département) ; sa seule ligne pour un coach ou un expert. La base décide.
 *
 * Chaque ligne : nom, adresse, téléphone, département, date d'entrée, puis
 * ses candidats en cours (Team en suivi pour un coach, intervention proposée
 * ou acceptée pour un expert). Au bout : le stylo sur sa propre ligne (sa
 * fiche), puis la corbeille pour qui gère — le retrait de « Inviter un
 * Frère », réactivable, ou l'annulation d'une invitation. Un coach qui suit
 * encore un candidat, ou un expert dont une intervention est en cours, ne
 * part pas (décision de Ludo, 0149) : la fenêtre nomme les candidats.
 */
export default async function OngletCoachsOuExperts({
  role,
  roles,
  departements,
  retirer,
  resultat,
  monEmail,
}: {
  role: 'coach' | 'expert';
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
  const mots = LIBELLES[role];
  const onglet = `/commission/accompagnants?onglet=${role}s`;
  const gere = roles.length > 0;
  const freres = await freresDuRole(role);
  const aSupprimer = gere && retirer ? freres.find((f) => f.id === retirer) : undefined;

  return (
    <main className="corps">
      <div className="accompagnants-entete">
        <h1>{mots.titre}</h1>
        {gere && roles.includes(role) && (
          <InviterUnFrere roles={roles} departements={departements} roleInitial={role} libelle={mots.inviter} />
        )}
      </div>

      <section className="carte">
        <h2>{mots.sousTitre}</h2>
        {resultat && (
          <p className={resultat.ok ? 'maigre' : 'erreur'} role={resultat.ok ? 'status' : 'alert'}>
            {resultat.texte}
          </p>
        )}
        {freres.length === 0 ? (
          <p className="maigre">{mots.vide}</p>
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
                  <th>
                    <span className="visuellement-cache">Modifier ou supprimer</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {freres.map((f) => {
                  const tel = telephone(f.telephone);
                  const aMoi = f.nature === 'membre' && monEmail !== '' && f.email.toLowerCase() === monEmail;
                  return (
                    <tr key={f.id}>
                      <td>{nomDe(f)}</td>
                      <td data-etiquette="Adresse">{f.email}</td>
                      <td data-etiquette="Téléphone">
                        {tel ? (
                          <a className="parrains-telephone" href={`tel:${tel.lien}`}>
                            {tel.affiche}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-etiquette="Département">{libelleDepartement(f.departement)}</td>
                      <td>
                        {f.nature === 'membre'
                          ? `Membre depuis le ${dateFr(f.depuis)}`
                          : `Invité le ${dateFr(f.depuis)}`}
                      </td>
                      <td data-etiquette="Candidats">
                        {f.nature === 'invitee' ? (
                          '—'
                        ) : f.candidats.length === 0 ? (
                          <span className="maigre">{compteDeCandidats(0)}</span>
                        ) : (
                          <span className="pilotage-engagements">
                            <strong>{compteDeCandidats(f.candidats.length)}</strong>
                            {f.candidats.map((c) => (
                              <span key={c.id} className="parrains-candidat">
                                <span>
                                  {nomDe(c)} — {mots.candidats(c)}
                                </span>
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="gestes">
                          {aMoi && (
                            <Link
                              href={`${onglet}&modifier=moi`}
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
                              href={`${onglet}&retirer=${f.id}`}
                              className="geste geste--retirer"
                              aria-label={
                                f.nature === 'membre'
                                  ? `Supprimer ${nomDe(f)} des ${mots.un}s`
                                  : `Annuler l’invitation de ${f.email}`
                              }
                              title={f.nature === 'membre' ? `Supprimer le ${mots.un}` : 'Annuler l’invitation'}
                              scroll={false}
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

      {aSupprimer && <FenetreDeSuppression frere={aSupprimer} role={role} onglet={onglet} />}
    </main>
  );
}

/**
 * La confirmation de la corbeille, même cadre que celle des parrains :
 * flottante, déplaçable, au bout de la page. Elle dit ce qui part et ce qui
 * reste.
 */
function FenetreDeSuppression({
  frere,
  role,
  onglet,
}: {
  frere: ParrainVisible;
  role: 'coach' | 'expert';
  onglet: string;
}) {
  const mots = LIBELLES[role];
  const nom = [frere.prenom, frere.nom].filter(Boolean).join(' ') || frere.email;
  const invitation = frere.nature === 'invitee';
  // Il suit encore un candidat : la base refuse (0149), la fenêtre le dit.
  const retenu = !invitation && frere.candidats.length > 0;

  return (
    <AuBoutDeLaPage>
      <FenetreDeLOffre
        titre={
          invitation
            ? `Annuler l’invitation de ${nom}\u00a0?`
            : retenu
              ? `${nom} suit encore ${frere.candidats.length > 1 ? 'des candidats' : 'un candidat'}`
              : `Supprimer ${nom} des ${mots.un}s\u00a0?`
        }
        fermer={onglet}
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
            <p>
              Il ne peut pas être supprimé tant qu’il {role === 'coach' ? 'est le coach' : 'a une intervention en cours'}{' '}
              de :
            </p>
            <ul className="parrains-retenus">
              {frere.candidats.map((c) => (
                <li key={c.id}>
                  <Link href={`/commission/accompagnants?onglet=accompagnements&acc=${c.id}`}>{nomDe(c)}</Link>
                </li>
              ))}
            </ul>
            <p className="aide">
              {role === 'coach'
                ? 'Désignez d’abord un autre coach dans la Team de chacun, puis revenez le supprimer.'
                : 'Retirez ou clôturez d’abord ses interventions, puis revenez le supprimer.'}
            </p>
          </>
        ) : (
          <>
            <p>
              {nom} n’est plus {mots.un} dans la commission ({libelleDepartement(frere.departement)}). Il passe dans la
              liste des frères retirés, d’où vous pourrez le réactiver.
            </p>
            <p className="aide">
              Seul ce rôle est retiré : son compte, ses autres rôles et ses autres commissions restent intacts.
            </p>
          </>
        )}

        <div className="fenetre-gestes">
          <Link href={onglet} className="bouton" scroll={false}>
            {retenu ? 'Fermer' : 'Annuler'}
          </Link>
          {!retenu && (
            <form method="post" action="/api/accompagnants/retirer">
              <input type="hidden" name="id" value={frere.id} />
              <input type="hidden" name="retour" value={`${role}s`} />
              <button className="bouton bouton--danger" type="submit">
                {invitation ? 'Annuler l’invitation' : `Supprimer le ${mots.un}`}
              </button>
            </form>
          )}
        </div>
      </FenetreDeLOffre>
    </AuBoutDeLaPage>
  );
}
