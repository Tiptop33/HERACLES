import { ceQueJePeuxInviter, LIBELLE_ROLE_ACCOMPAGNANTS, libelleDepartement } from '@/lib/accompagnants';
import {
  freresRetires,
  membresVisibles,
  mesRolesAccompagnants,
  type FrereRetire,
  type MembreVisible,
} from '@/lib/accompagnants-serveur';
import Link from 'next/link';
import Aide from '@/components/aide/Aide';
import { Corbeille, Stylo } from '@/components/Icones';
import { visioInstallee } from '@/lib/accompagnants-visio-serveur';
import { cheminMascaron } from '@/lib/logo';
import { supabaseServer } from '@/lib/supabase-server';
import FenetreDEffacement from './FenetreDEffacement';
import FenetreDeRetrait from './FenetreDeRetrait';
import FenetreMaFiche from './FenetreMaFiche';
import InviterUnFrere from './InviterUnFrere';
import ChatDesFreres from './ChatDesFreres';
import FreresConnectes from './FreresConnectes';
import OngletCoachsOuExperts from './OngletCoachsOuExperts';
import OngletParrains from './OngletParrains';
import ParametresAccompagnants from './ParametresAccompagnants';
import OngletDossiers from './dossier/OngletDossiers';
import OngletMonDossier from './dossier/OngletMonDossier';
import OngletAccompagnements from './suivi/OngletAccompagnements';
import OngletMaTeam from './suivi/OngletMaTeam';
import EcranPartage from './guidage/EcranPartage';
import OngletGuider from './guidage/OngletGuider';
import OngletJournal from './pilotage/OngletJournal';
import OngletTableauDeBord from './pilotage/OngletTableauDeBord';
import FenetreDeVisio from './visio/FenetreDeVisio';
import OngletVisio from './visio/OngletVisio';

const ACCUEIL = '/commission/accompagnants';
/** L'onglet « Inviter un Frère » : le titre, le bouton et le cadre des membres. */
const ONGLET_INVITER = `${ACCUEIL}?onglet=inviter`;

/** Ce que l'accueil dit après un retrait, une réactivation ou un effacement (`?retrait=`). */
const RESULTATS: Record<string, { ok: boolean; texte: string }> = {
  membre: { ok: true, texte: 'Le frère a été retiré de la commission. Son compte et ses autres commissions restent.' },
  invitation: { ok: true, texte: 'L’invitation a été annulée : son lien ne fonctionne plus.' },
  reactive: { ok: true, texte: 'Le frère a retrouvé son accès à la commission, avec le rôle qu’il avait.' },
  reinvite: { ok: true, texte: 'Une nouvelle invitation est partie, avec le même rôle : le lien est valable 7 jours.' },
  efface: {
    ok: true,
    texte: 'Le frère a été effacé de la commission. Son compte reste : il sert à une autre commission.',
  },
  'efface-compte': { ok: true, texte: 'Le frère a été effacé, et son compte, qui ne servait plus à rien, avec lui.' },
  'efface-compte-reste': {
    ok: false,
    texte:
      'Le frère a été effacé de la commission, mais son compte n’a pas pu être supprimé. Prévenez l’administrateur.',
  },
  droit: { ok: false, texte: 'Vous ne pouvez pas faire cela pour ce frère.' },
  soi: { ok: false, texte: 'Vous ne pouvez pas vous retirer vous-même de la commission.' },
  absent: { ok: false, texte: 'Ce frère n’est plus dans la liste.' },
  suit: {
    ok: false,
    texte:
      'Ce frère suit encore un candidat : désignez d’abord un remplaçant dans sa Team (ou clôturez ses interventions d’expert), puis supprimez-le.',
  },
  echec: { ok: false, texte: 'L’opération a échoué. Réessayez dans un instant.' },
};

const dateFr = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  });

const nomDe = (f: { prenom: string | null; nom: string | null; email: string }) =>
  [f.prenom, f.nom].filter(Boolean).join(' ') || f.email;

/**
 * L'espace de la commission ACCOMPAGNANTS. Tout passe par les fonctions des
 * migrations 0133 à 0135 : rien n'est lu dans les tables d'EMPLOI, et rien de
 * la commission n'est lu sans y avoir été invité.
 *
 *   * qui peut inviter (responsable, pilote, administrateur qui a la
 *     commission) : le menu de gauche, et l'onglet « Inviter un Frère » —
 *     le titre, le bouton « Inviter » qui ouvre la fenêtre, puis le cadre des
 *     membres en quatre parties : les frères (responsable, pilote, parrain,
 *     coach, expert), les frères retirés, les candidats, les candidats retirés ;
 *     et l'onglet « Parrains » (0144), la liste des parrains avec leurs
 *     candidats en suivi ;
 *   * les autres : l'annonce de l'ouverture prochaine, comme avant.
 *
 * Le menu a ses propres classes, sans rien emprunter à la colonne d'EMPLOI :
 * sur un téléphone, il passe au-dessus en bandeau, et chaque ligne des
 * tableaux devient une fiche, boutons compris.
 */
export default async function AccueilAccompagnants({
  barre,
  onglet,
  retirer,
  effacer,
  retrait,
  dossier,
  decision,
  acc,
  resultat: resultatPilotage,
  exclure,
  decider,
  modifier,
}: {
  /** La barre du haut, posée par la page. */
  barre: React.ReactNode;
  /** L'onglet ouvert dans le menu (`?onglet=`) ; aucun à l'arrivée. */
  onglet?: string;
  /** L'identifiant de la ligne dont on demande la confirmation (`?retirer=`). */
  retirer?: string;
  /** Le frère retiré dont on confirme l'effacement (`?effacer=`). */
  effacer?: string;
  /** Le résultat d'une opération qui vient d'avoir lieu (`?retrait=`). */
  retrait?: string;
  /** Le dossier de candidat ouvert dans l'onglet des dossiers (`?dossier=`). */
  dossier?: string;
  /** Le résultat d'une décision sur un dossier (`?decision=`). */
  decision?: string;
  /** L'accompagnement ouvert dans l'onglet « Accompagnements » (`?acc=`). */
  acc?: string;
  /** Le résultat d'un geste du tableau de bord (`?resultat=`). */
  resultat?: string;
  /** Le candidat dont le pilote propose l'exclusion (`?exclure=`). */
  exclure?: string;
  /** Le candidat dont qui dirige enregistre la décision (`?decider=`). */
  decider?: string;
  /** `moi` : la fenêtre du stylo, sa propre fiche (`?modifier=`). */
  modifier?: string;
}) {
  const mesRoles = await mesRolesAccompagnants();
  const { roles, departements } = ceQueJePeuxInviter(mesRoles);

  const peutInviter = roles.length > 0;
  const estCandidat = mesRoles.some((r) => r.role === 'candidat');
  // Un frère : tout rôle autre que candidat, ou qui dirige la commission. Lui
  // seul voit les frères connectés et pose sa photo (0139).
  const estFrere = mesRoles.some((r) => (r.role !== null && r.role !== 'candidat') || r.dirige);
  // Le pilotage (0142) : le pilote pour son département, qui dirige pour tout.
  const dirige = mesRoles.some((r) => r.dirige || r.role === 'responsable');
  // Un parrain a l'onglet « Parrains », où il ne voit que sa ligne (0148) et
  // corrige sa fiche par le stylo (décision de Ludo, 14 décembre 2026).
  const estParrain = mesRoles.some((r) => r.role === 'parrain');
  // De même un coach (« Coachs ») et un expert (« Experts »), 0149.
  const estCoach = mesRoles.some((r) => r.role === 'coach');
  const estExpert = mesRoles.some((r) => r.role === 'expert');
  const departementsPilotes = mesRoles.flatMap((r) => (r.role === 'pilote' && r.departement ? [r.departement] : []));
  const pilote = dirige || departementsPilotes.length > 0;
  // La visio des frères (0152) : pour eux seuls, et seulement si le serveur
  // vidéo est installé — sans lui, ni l'onglet ni la fenêtre n'existent.
  const visio = estFrere && visioInstallee();

  if (!peutInviter && !estCandidat && !estFrere) {
    return (
      <>
        {barre}
        <main className="chantier">
          <h1>Accompagnants</h1>
          <p className="chantier-annonce">Ouverture prochaine</p>
          <p>Cette commission est en cours de préparation. Elle ouvrira très bientôt.</p>
        </main>
      </>
    );
  }

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const moi = user?.id;
  const monEmail = (user?.email ?? '').toLowerCase();

  // Les onglets du menu, selon ce que la personne est dans la commission.
  const ONGLETS = [
    ...(estCandidat ? [{ code: 'dossier', libelle: 'Mon dossier' }] : []),
    ...(estCandidat ? [{ code: 'team', libelle: 'Ma Team' }] : []),
    ...(peutInviter
      ? [
          { code: 'inviter', libelle: 'Inviter un Frère' },
          // La liste des parrains, juste sous « Inviter un Frère » (demande de
          // Ludo, 14 décembre 2026) : mêmes yeux que la liste des membres.
          { code: 'parrains', libelle: 'Parrains' },
          // Coachs et Experts, sous Parrains, sur son modèle (14 décembre 2026, 0149).
          { code: 'coachs', libelle: 'Coachs' },
          { code: 'experts', libelle: 'Experts' },
          { code: 'dossiers', libelle: 'Dossiers des candidats' },
        ]
      : [
          // Les autres frères : la liste de leur rôle, où ils ne voient que leur ligne.
          ...(estParrain ? [{ code: 'parrains', libelle: 'Parrains' }] : []),
          ...(estCoach ? [{ code: 'coachs', libelle: 'Coachs' }] : []),
          ...(estExpert ? [{ code: 'experts', libelle: 'Experts' }] : []),
        ]),
    // Les candidats que le frère suit : sa Team, son département, ses sollicitations d'expert (0140).
    ...(estFrere ? [{ code: 'accompagnements', libelle: 'Accompagnements' }] : []),
    ...(pilote ? [{ code: 'tableau', libelle: 'Tableau de bord' }] : []),
    // Voir l'écran d'un frère connecté pour le guider (0150) : qui dirige, et les pilotes.
    ...(pilote ? [{ code: 'guider', libelle: 'Guider un frère' }] : []),
    ...(dirige ? [{ code: 'journal', libelle: 'Journal' }] : []),
    // Les salles de réunion des frères, et qui s'y trouve (0152).
    ...(visio ? [{ code: 'visio', libelle: 'Visio' }] : []),
  ];
  const inviter = peutInviter && onglet === 'inviter';
  // Rien n'est lu de la commission tant que l'onglet n'est pas ouvert.
  const [membres, retires] = inviter ? await Promise.all([membresVisibles(), freresRetires()]) : [[], []];
  const aRetirer = retirer ? membres.find((m) => m.id === retirer && m.retirable) : undefined;
  const aEffacer = effacer ? retires.find((r) => r.id === effacer && r.gerable) : undefined;
  const resultat = retrait ? RESULTATS[retrait] : undefined;

  return (
    <div className="accompagnants-atelier">
      <nav className="accompagnants-menu" aria-label="Menu de la commission Accompagnants">
        {/* Le logo de l'OAF, tout en haut du menu, qui ne bouge jamais (demande
            de Ludo, 12 décembre 2026) : le menu reste en place sur ordinateur,
            et son bandeau reste collé en haut sur un téléphone. */}
        {cheminMascaron && (
          <div className="accompagnants-menu-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cheminMascaron} alt="OAF — Œuvre d’Assistance Fraternelle" width={180} height={180} />
          </div>
        )}
        {/* Les frères connectés, en photo, sous le logo et au-dessus du
            premier onglet (demande de Ludo, 12 décembre 2026). */}
        {estFrere && <FreresConnectes />}
        {ONGLETS.map((o) => (
          <Link
            key={o.code}
            href={`${ACCUEIL}?onglet=${o.code}`}
            className={`accompagnants-menu-entree${onglet === o.code ? ' accompagnants-menu-entree--courante' : ''}`}
            aria-current={onglet === o.code ? 'page' : undefined}
            // L'ancre de l'aide : le personnage désigne l'entrée (`docs/aide.md`).
            data-aide={`menu-accompagnants:${o.code}`}
          >
            {o.libelle}
          </Link>
        ))}
        {/* « Paramètres », tout en bas du menu (demande de Ludo, 12 décembre
            2026) : il ouvre la fenêtre du fond d'écran, clair ou sombre. */}
        <ParametresAccompagnants moi={estFrere ? moi : undefined} dirige={dirige} />
      </nav>

      {/* L'aide (décision de Ludo, 14 décembre 2026) : sur tous les écrans de
          la commission, pour ceux qui ont l'onglet « Parrains » seulement —
          ses parcours ne mènent que là. Hors du corps de page, dont
          l'empilement est clos : le personnage doit pouvoir passer au-dessus
          du menu pour en désigner une entrée. Sans Claude : la question tapée
          ne quitte pas le navigateur. */}
      {peutInviter && <Aide catalogue="accompagnants" adresse={onglet ? `${ACCUEIL}?onglet=${onglet}` : ACCUEIL} />}

      <div className="accompagnants-corps">
        {/* Le logo de l'OAF en filigrane, en grand au centre de la partie
            droite, à la taille de l'écran (demande de Ludo, 12 décembre
            2026). Décoratif : ignoré des lecteurs d'écran, ne capte aucun clic. */}
        {cheminMascaron && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="accompagnants-filigrane" src={cheminMascaron} alt="" aria-hidden="true" />
        )}
        {barre}
        {estCandidat && onglet === 'dossier' && <OngletMonDossier />}
        {(peutInviter || estParrain) && onglet === 'parrains' && (
          <OngletParrains
            roles={roles}
            departements={departements}
            retirer={peutInviter ? retirer : undefined}
            resultat={resultat}
            monEmail={monEmail}
          />
        )}
        {(peutInviter || estCoach) && onglet === 'coachs' && (
          <OngletCoachsOuExperts
            role="coach"
            roles={roles}
            departements={departements}
            retirer={peutInviter ? retirer : undefined}
            resultat={resultat}
            monEmail={monEmail}
          />
        )}
        {(peutInviter || estExpert) && onglet === 'experts' && (
          <OngletCoachsOuExperts
            role="expert"
            roles={roles}
            departements={departements}
            retirer={peutInviter ? retirer : undefined}
            resultat={resultat}
            monEmail={monEmail}
          />
        )}
        {/* La fenêtre du stylo : sa propre fiche, depuis l'onglet ouvert. */}
        {modifier === 'moi' &&
          estFrere &&
          (onglet === 'parrains' || onglet === 'coachs' || onglet === 'experts' || onglet === 'inviter') && (
          <FenetreMaFiche fermer={`${ACCUEIL}?onglet=${onglet}`} />
        )}
        {peutInviter && onglet === 'dossiers' && <OngletDossiers dossier={dossier} decision={decision} />}
        {estCandidat && onglet === 'team' && moi && <OngletMaTeam moi={moi} />}
        {estFrere && onglet === 'accompagnements' && moi && <OngletAccompagnements acc={acc} moi={moi} />}
        {pilote && onglet === 'tableau' && (
          <OngletTableauDeBord
            resultat={resultatPilotage}
            exclure={exclure}
            decider={decider}
            pilote={departementsPilotes}
            dirige={dirige}
          />
        )}
        {pilote && onglet === 'guider' && <OngletGuider />}
        {dirige && onglet === 'journal' && <OngletJournal />}
        {visio && onglet === 'visio' && <OngletVisio />}
        {/* À l'arrivée, aucun onglet n'est ouvert : le titre et le cadre
            n'apparaissent qu'après un clic sur « Inviter un Frère » (demande
            de Ludo, 12 décembre 2026). */}
        {inviter && (
          <main className="corps">
            <div className="accompagnants-entete">
              <h1>ACCOMPAGNANTS</h1>
              <InviterUnFrere roles={roles} departements={departements} />
            </div>

            <section className="carte">
              <h2>Membres de la commission</h2>
              {resultat && (
                <p className={resultat.ok ? 'maigre' : 'erreur'} role={resultat.ok ? 'status' : 'alert'}>
                  {resultat.texte}
                </p>
              )}

              <ListeDesMembres
                membres={membres.filter((m) => m.role !== 'candidat')}
                vide="Personne pour l’instant."
                monEmail={monEmail}
              />

              <h3 className="accompagnants-sous-titre">Frères retirés</h3>
              <ListeDesRetires retires={retires.filter((r) => r.role !== 'candidat')} vide="Aucun frère retiré." />

              <h3 className="accompagnants-sous-titre">Candidats</h3>
              <ListeDesMembres
                membres={membres.filter((m) => m.role === 'candidat')}
                vide="Aucun candidat pour l’instant."
              />

              <h3 className="accompagnants-sous-titre">Candidats retirés</h3>
              <ListeDesRetires retires={retires.filter((r) => r.role === 'candidat')} vide="Aucun candidat retiré." />
            </section>

            {aRetirer && <FenetreDeRetrait membre={aRetirer} fermer={ONGLET_INVITER} />}
            {aEffacer && <FenetreDEffacement frere={aEffacer} fermer={ONGLET_INVITER} />}
          </main>
        )}
      </div>
      {/* Le chat des frères, en bas à droite de l'espace (demande du
          14 décembre 2026, 0146). Un candidat ne le voit pas. */}
      {estFrere && <ChatDesFreres />}
      {/* Le côté du frère dans un guidage (demande du 14 décembre 2026,
          0150) : la demande de partage d'écran, puis le bandeau tant qu'il
          dure. Rien ne s'affiche tant que personne ne demande rien. */}
      {estFrere && <EcranPartage />}
      {/* La réunion en visio (demande du 14 décembre 2026, 0152) : sa fenêtre
          flotte au-dessus de l'espace et reste ouverte d'un onglet à l'autre.
          Rien ne s'affiche tant qu'on n'a pas rejoint une salle. */}
      {visio && <FenetreDeVisio />}
    </div>
  );
}

/**
 * Une liste de retirés — les frères, ou les candidats (demande de Ludo,
 * 12 décembre 2026) : mêmes colonnes, mêmes boutons « Réactiver » et
 * « Effacer ». Les membres retirés et les invitations annulées s'y côtoient.
 */
function ListeDesRetires({ retires, vide }: { retires: FrereRetire[]; vide: string }) {
  if (retires.length === 0) return <p className="maigre">{vide}</p>;
  return (
    <div className="tableau-enveloppe">
      <table className="tableau-sur-une-ligne accompagnants-tableau">
        <thead>
          <tr>
            <th>Nom</th>
            <th>Adresse</th>
            <th>Rôle</th>
            <th>Département</th>
            <th>Retiré le</th>
            <th>
              <span className="visuellement-cache">Réactiver ou effacer</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {retires.map((r) => (
            <tr key={r.id}>
              <td>{[r.prenom, r.nom].filter(Boolean).join(' ') || '—'}</td>
              <td data-etiquette="Adresse">{r.email}</td>
              <td data-etiquette="Rôle">{LIBELLE_ROLE_ACCOMPAGNANTS[r.role]}</td>
              <td data-etiquette="Département">{libelleDepartement(r.departement)}</td>
              <td data-etiquette="Retiré le">
                {r.nature === 'invitee' ? `Invitation annulée le ${dateFr(r.retire_le)}` : dateFr(r.retire_le)}
              </td>
              <td>
                {r.gerable && (
                  <span className="accompagnants-gestes">
                    <form method="post" action="/api/accompagnants/reactiver">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="nature" value={r.nature} />
                      <button
                        type="submit"
                        className="bouton bouton--petit"
                        aria-label={`Réactiver l’accès de ${nomDe(r)}`}
                      >
                        Réactiver
                      </button>
                    </form>
                    <Link
                      href={`${ONGLET_INVITER}&effacer=${r.id}`}
                      className="bouton bouton--petit bouton--danger"
                      aria-label={`Effacer définitivement ${nomDe(r)}`}
                      scroll={false}
                    >
                      Effacer
                    </Link>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Sa propre ligne de membre : celle qui porte le stylo. */
const estAMoi = (m: MembreVisible, monEmail?: string) =>
  m.nature === 'membre' && Boolean(monEmail) && m.email.toLowerCase() === monEmail;

/**
 * Une liste de membres et d'invitations en attente — les frères, ou les
 * candidats (demande de Ludo, 12 décembre 2026) : la corbeille d'une ligne
 * ouvre la fenêtre de confirmation, là où la base accepterait le retrait.
 */
function ListeDesMembres({
  membres,
  vide,
  monEmail,
}: {
  membres: MembreVisible[];
  vide: string;
  /** Sa propre ligne porte le stylo, juste avant la corbeille (14 décembre 2026). */
  monEmail?: string;
}) {
  if (membres.length === 0) return <p className="maigre">{vide}</p>;
  return (
    <div className="tableau-enveloppe">
      <table className="tableau-sur-une-ligne accompagnants-tableau">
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
              <td data-etiquette="Adresse">{m.email}</td>
              <td data-etiquette="Rôle">{LIBELLE_ROLE_ACCOMPAGNANTS[m.role]}</td>
              <td data-etiquette="Département">{libelleDepartement(m.departement)}</td>
              <td>
                {m.nature === 'membre' ? `Membre depuis le ${dateFr(m.depuis)}` : `Invité le ${dateFr(m.depuis)}`}
              </td>
              <td>
                {(m.retirable || estAMoi(m, monEmail)) && (
                  <span className="gestes">
                    {estAMoi(m, monEmail) && (
                      <Link
                        href={`${ONGLET_INVITER}&modifier=moi`}
                        className="geste geste--corriger"
                        aria-label="Modifier ma fiche"
                        title="Modifier ma fiche"
                        scroll={false}
                      >
                        <Stylo />
                      </Link>
                    )}
                    {m.retirable && (
                      <Link
                        href={`${ONGLET_INVITER}&retirer=${m.id}`}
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
                    )}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
