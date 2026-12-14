import { cookies } from 'next/headers';
import Link from 'next/link';
import AuBoutDeLaPage from '@/components/AuBoutDeLaPage';
import FenetreDeLOffre from '@/components/FenetreDeLOffre';
import { Corbeille, Stylo } from '@/components/Icones';
import { libelleDepartement, type DepartementAccompagnants, type RoleAccompagnants } from '@/lib/accompagnants';
import {
  alerteDesCandidats,
  compteDeCandidats,
  COOKIE_DE_LA_VUE_DES_PARRAINS,
  initialesDuParrain,
  lireLaVueDesParrains,
  type ParrainVisible,
  type VueDesParrains,
} from '@/lib/accompagnants-parrains';
import { parrainsDeLaCommission } from '@/lib/accompagnants-serveur';
import { telephone } from '@/lib/format';
import ChoixDeLaVueDesParrains from './ChoixDeLaVueDesParrains';
import InviterUnFrere from './InviterUnFrere';
import PhotoDuParrain from './PhotoDuParrain';

const dateFr = (iso: string) =>
  iso && !Number.isNaN(Date.parse(iso))
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Paris',
      })
    : '—';

/** La même date, le mois abrégé : sur une petite carte, elle tient sur une ligne. */
const dateAbregee = (iso: string) =>
  iso && !Number.isNaN(Date.parse(iso))
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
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

/** Une invitation n'a plus de nom (14 décembre 2026) : son adresse le remplace. */
const nomOuAdresse = (p: ParrainVisible) => [p.prenom, p.nom].filter(Boolean).join(' ') || p.email;

/** « Membre depuis le … », ou « Invité le … » pour une invitation en attente. */
const etatDe = (p: ParrainVisible, date: (iso: string) => string = dateFr) =>
  p.nature === 'membre' ? `Membre depuis le ${date(p.depuis)}` : `Invité le ${date(p.depuis)}`;

/**
 * Sa propre ligne (0148) : celle d'un membre dont l'adresse est celle de la
 * personne connectée. Elle porte le stylo, et sa photo suit ce qu'il en fait
 * dans sa fiche.
 */
const estAMoi = (p: ParrainVisible, monEmail: string) =>
  p.nature === 'membre' && monEmail !== '' && p.email.toLowerCase() === monEmail;

/**
 * La photo du parrain dans un rond, dans la liste comme sur la carte
 * (demande de Ludo, 14 décembre 2026, migration 0151). Sans photo — ou pour
 * une invitation en attente, qui n'a pas encore de compte — ses initiales,
 * comme pour les frères connectés.
 *
 * Les initiales sont toujours là, sous l'image : une photo qui ne se charge
 * pas s'efface et les laisse voir (`PhotoDuParrain`), au lieu d'un rond vide.
 * Le nom est écrit juste à côté : le rond n'est qu'un repère, les lecteurs
 * d'écran le passent.
 *
 * Sur sa propre ligne, l'image est posée même sans photo : elle attend celle
 * que le frère déposerait dans sa fiche, ouverte par-dessus l'onglet.
 */
function Portrait({
  parrain,
  grand = false,
  aMoi = false,
}: {
  parrain: ParrainVisible;
  grand?: boolean;
  aMoi?: boolean;
}) {
  return (
    <span className={`parrains-portrait${grand ? ' parrains-portrait--grand' : ''}`} aria-hidden="true">
      {initialesDuParrain(parrain)}
      {parrain.profil_id && (parrain.a_photo || aMoi) && (
        <PhotoDuParrain profilId={parrain.profil_id} cote={grand ? 56 : 36} aPhoto={parrain.a_photo} aMoi={aMoi} />
      )}
    </span>
  );
}

/**
 * L'adresse sur une carte : quand la place manque, elle se coupe de préférence
 * devant son « @ », pas au milieu d'un mot. Rien n'est ajouté au texte : on la
 * copie telle quelle.
 */
function AdresseSecable({ adresse }: { adresse: string }) {
  const arobase = adresse.lastIndexOf('@');
  if (arobase <= 0) return adresse;
  return (
    <>
      {adresse.slice(0, arobase)}
      <wbr />
      {adresse.slice(arobase)}
    </>
  );
}

/** Le numéro, à toucher pour appeler ; un tiret quand il n'y en a pas. */
function Telephone({ numero }: { numero: string | null }) {
  const tel = telephone(numero);
  return tel ? (
    <a className="parrains-telephone" href={`tel:${tel.lien}`}>
      {tel.affiche}
    </a>
  ) : (
    '—'
  );
}

/**
 * Les gestes d'un parrain, au bout de sa ligne ou dans le coin de sa carte,
 * en bas à droite — après les candidats, comme dans la liste (demandes de
 * Ludo, 14 décembre 2026) :
 *
 *  - le **stylo**, sur sa propre ligne seulement : il ouvre sa fiche (0148) ;
 *  - la **corbeille**, pour qui gère : elle ouvre la fenêtre de confirmation,
 *    rien ne part avant.
 */
function GestesDuParrain({ parrain, aMoi, gere }: { parrain: ParrainVisible; aMoi: boolean; gere: boolean }) {
  if (!aMoi && !gere) return null;
  const membre = parrain.nature === 'membre';
  return (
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
          href={`${ONGLET}&retirer=${parrain.id}`}
          className="geste geste--retirer"
          aria-label={
            membre ? `Supprimer ${nomDe(parrain)} des parrains` : `Annuler l’invitation de ${nomOuAdresse(parrain)}`
          }
          title={membre ? 'Supprimer le parrain' : 'Annuler l’invitation'}
          scroll={false}
          // Sur chaque corbeille : l'aide désigne la première, et cliquer
          // n'importe laquelle clôt sa visite.
          data-aide="accompagnants-corbeille-du-parrain"
        >
          <Corbeille />
        </Link>
      )}
    </span>
  );
}

/**
 * L'onglet « Parrains » (migration 0144, demande de Ludo du 14 décembre 2026) :
 * la liste des parrains de la commission et des invitations de parrain en
 * attente, pour qui voit déjà la liste des membres — qui dirige la commission
 * (tous les départements) et le pilote (le sien). Un parrain, lui, n'y voit
 * que sa propre ligne (0148). La base reste seule juge.
 *
 * Deux affichages, au choix de chacun (demande de Ludo, 14 décembre 2026) : la
 * **liste**, celle d'avant et celle qu'on voit sans avoir rien choisi, et les
 * **petites cartes**. La photo du parrain est dans les deux (0151). Le choix
 * est retenu par le navigateur (`lib/accompagnants-parrains.ts`).
 *
 * En liste, chaque ligne : la photo et le nom, l'adresse, le téléphone, le
 * département, la date d'entrée, puis les candidats dont il est le parrain
 * dans une Team en suivi, avec le dernier échange et l'alerte du tableau de
 * bord quand il n'y en a pas eu depuis un mois. En cartes, l'essentiel : la
 * photo, le nom, le département, le téléphone, l'adresse, la date d'entrée,
 * le nombre de candidats et le nombre de suivis en alerte, puis les gestes —
 * le détail, candidat par candidat, reste dans la liste.
 *
 * Rangés par département, puis par nom ; les invitations en attente à la fin
 * de leur département.
 *
 * « Inviter un parrain » ouvre la fenêtre d'invitation, rôle « Parrain » déjà
 * choisi ; il n'est offert qu'à qui gère, comme la corbeille.
 *
 * Le stylo, sur sa propre ligne ou sa propre carte, ouvre sa fiche (0148) :
 * la fenêtre est rendue par l'accueil de la commission (`?modifier=moi`).
 *
 * La corbeille de chaque parrain (demande de Ludo, 14 décembre 2026) ouvre une
 * fenêtre de confirmation flottante et déplaçable. Supprimer, c'est le retrait
 * de l'onglet « Inviter un Frère » : le parrain passe dans la liste des frères
 * retirés, d'où il se réactive ; pour une invitation en attente, elle est
 * annulée. Un parrain qui suit encore un candidat ne part pas (décision de
 * Ludo, 0145) : la fenêtre le dit et nomme les candidats.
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
  const [parrains, biscuits] = await Promise.all([parrainsDeLaCommission(), cookies()]);
  const vue = lireLaVueDesParrains(biscuits.get(COOKIE_DE_LA_VUE_DES_PARRAINS)?.value);
  const aSupprimer = gere && retirer ? parrains.find((p) => p.id === retirer) : undefined;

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

      <LesParrains parrains={parrains} vue={vue} resultat={resultat} gere={gere} monEmail={monEmail} />

      {aSupprimer && <FenetreDeSuppression parrain={aSupprimer} />}
    </main>
  );
}

/**
 * La carte « Les parrains » : son titre, le choix de l'affichage, puis la
 * liste ou les petites cartes. Sans rien qui lise la base ni le cookie : ce
 * qu'elle montre lui est donné.
 */
export function LesParrains({
  parrains,
  vue,
  resultat,
  gere,
  monEmail,
}: {
  parrains: ParrainVisible[];
  vue: VueDesParrains;
  resultat?: { ok: boolean; texte: string };
  /** La personne connectée invite et retire : chaque parrain porte sa corbeille. */
  gere: boolean;
  /** Son adresse, en minuscules : sa propre ligne porte le stylo. */
  monEmail: string;
}) {
  // Ce que l'aide désigne (`docs/aide.md`), dans la liste comme dans les
  // cartes : pour le téléphone, le premier parrain qui en a un ; pour les
  // candidats, d'abord un parrain dont un suivi est en alerte, sinon le premier
  // qui a des candidats. À défaut, le premier parrain — le personnage a
  // toujours quelque chose à montrer.
  const pourLeTelephone = (parrains.find((p) => telephone(p.telephone)) ?? parrains[0])?.id;
  const pourLesCandidats = (
    parrains.find((p) => p.candidats.some((c) => c.sans_echange)) ??
    parrains.find((p) => p.candidats.length > 0) ??
    parrains[0]
  )?.id;

  return (
    <section className="carte">
      <div className="parrains-entete">
        <h2>Les parrains</h2>
        {/* Rien à ranger autrement tant que la liste est vide. */}
        {parrains.length > 0 && <ChoixDeLaVueDesParrains vue={vue} />}
      </div>
      {resultat && (
        <p className={resultat.ok ? 'maigre' : 'erreur'} role={resultat.ok ? 'status' : 'alert'}>
          {resultat.texte}
        </p>
      )}
      {parrains.length === 0 ? (
        <p className="maigre">Aucun parrain pour l’instant.</p>
      ) : vue === 'cartes' ? (
        <ul className="parrains-cartes" data-aide="accompagnants-parrains">
          {parrains.map((p) => {
            const alerte = alerteDesCandidats(p.candidats);
            const sansNom = nomDe(p) === '—';
            const aMoi = estAMoi(p, monEmail);
            return (
              <li key={p.id} className="parrains-carte">
                <div className="parrains-carte-haut">
                  <div className="parrains-carte-tete">
                    <Portrait parrain={p} grand aMoi={aMoi} />
                    <div className="parrains-carte-qui">
                      {/* Une invitation n'a pas de nom tant que le frère n'a
                          pas ouvert son compte : son adresse en tient lieu. */}
                      <strong className="parrains-carte-nom">
                        {sansNom ? <AdresseSecable adresse={p.email} /> : nomDe(p)}
                      </strong>
                      <span>{libelleDepartement(p.departement)}</span>
                    </div>
                  </div>
                  <div className="parrains-carte-contact">
                    <span data-aide={p.id === pourLeTelephone ? 'accompagnants-telephone-du-parrain' : undefined}>
                      <Telephone numero={p.telephone} />
                    </span>
                    {/* Déjà en titre quand le nom manque : pas deux fois sur la carte. */}
                    {!sansNom && (
                      <span className="parrains-carte-adresse">
                        <AdresseSecable adresse={p.email} />
                      </span>
                    )}
                    <span className="parrains-carte-etat">{etatDe(p, dateAbregee)}</span>
                  </div>
                </div>
                {/* Le pied : les candidats, puis les gestes dans le coin — un
                    seul le plus souvent, deux pour qui gère et se voit. */}
                <div className={`parrains-carte-pied${aMoi && gere ? ' parrains-carte-pied--deux-gestes' : ''}`}>
                  <div
                    className="parrains-carte-candidats"
                    data-aide={p.id === pourLesCandidats ? 'accompagnants-candidats-du-parrain' : undefined}
                  >
                    {p.nature === 'invitee' ? (
                      <span className="maigre">Invitation en attente</span>
                    ) : p.candidats.length === 0 ? (
                      <span className="maigre">{compteDeCandidats(0)}</span>
                    ) : (
                      <strong>{compteDeCandidats(p.candidats.length)}</strong>
                    )}
                    {alerte && <span className="etiquette pilotage-alerte">{alerte}</span>}
                  </div>
                  <GestesDuParrain parrain={p} aMoi={aMoi} gere={gere} />
                </div>
              </li>
            );
          })}
        </ul>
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
                const aMoi = estAMoi(p, monEmail);
                return (
                  <tr key={p.id}>
                    <td>
                      <span className="parrains-nom">
                        <Portrait parrain={p} aMoi={aMoi} />
                        {nomDe(p)}
                      </span>
                    </td>
                    <td data-etiquette="Adresse">{p.email}</td>
                    <td
                      data-etiquette="Téléphone"
                      data-aide={p.id === pourLeTelephone ? 'accompagnants-telephone-du-parrain' : undefined}
                    >
                      <Telephone numero={p.telephone} />
                    </td>
                    <td data-etiquette="Département">{libelleDepartement(p.departement)}</td>
                    <td>{etatDe(p)}</td>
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
                      <GestesDuParrain parrain={p} aMoi={aMoi} gere={gere} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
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
  const nom = nomOuAdresse(parrain);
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
