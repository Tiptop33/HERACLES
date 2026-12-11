"use client";

import Link from "next/link";
import { useState } from "react";
import { Corbeille } from "@/components/Icones";
import { dateAbregee, heureEnClair, nomComplet } from "@/lib/format";
import {
  CLASSE_D_ETAT,
  ETATS_DU_PARRAIN,
  A_RELANCER,
  ORDRE_DES_ETATS,
  PREMIER_SENS,
  compterARelancer,
  compterParEtat,
  depuis,
  filtrerLesParrains,
  filtrerParEtat,
  filtrerParLoge,
  filtrerParReferent,
  joursDAttente,
  logesDuTableau,
  referentsDuTableau,
  trierLesParrains,
  type FiltreDesParrains,
  type Parrain,
  type SensDuTri,
  type TriDesParrains,
} from "@/lib/parrains";

/**
 * Le tableau des parrains et sa recherche (demande du 9 décembre 2026).
 *
 * Composant client pour la seule recherche, filtrée à chaque lettre comme
 * celle des Archives : les lignes sont déjà là, lues sous RLS par la page.
 * On cherche un parrain par son nom, son adresse, son téléphone, sa loge, ou
 * par le nom ou le numéro d'un des candidats qu'il a présentés.
 *
 * Les intitulés de huit colonnes (sept pour un référent, sans Connexions)
 * trient le tableau : un clic range selon la colonne, un second renverse le
 * sens. Le tri se fait ici, sur les lignes déjà
 * lues — il ne change rien à ce que la RLS laisse voir.
 *
 * Sous la recherche, les pastilles du filtre par état (même demande) : une
 * seule active à la fois, « Tous » par défaut. Leur chiffre compte les lignes
 * de chaque état parmi celles que la recherche a gardées. Un état choisi ne
 * laisse sous chaque parrain que ses lignes de cet état ; le parrain garde
 * son total de candidats présentés.
 *
 * La dernière pastille, « À relancer », garde les lignes qui attendent depuis
 * plus de sept jours et les liens expirés sans suite ; sous l'état d'une ligne
 * en attente, « depuis N jours ». `maintenant` vient du serveur : la page et
 * le navigateur comptent les mêmes jours.
 *
 * À côté de la recherche, le menu « Référent » : tous, « Moi », ou l'un des
 * référents du tableau. Il garde les lignes que ce référent a envoyées ou
 * dont il suit le candidat ; les pastilles comptent après lui. Pour
 * l'administration, un menu « Loge » : la loge du dossier.
 */
/** L'ordre d'ouverture du tableau : le plus récemment modifié en tête. */
const TRI_PAR_DEFAUT: { colonne: TriDesParrains; sens: SensDuTri } = {
  colonne: "modification",
  sens: "decroissant",
};

export default function TableauDesParrains({
  parrains,
  admin,
  maintenant,
  moi,
}: {
  parrains: Parrain[];
  /** L'instant de la lecture, en millisecondes : il fixe les jours d'attente. */
  maintenant: number;
  /** La fiche référent de la personne connectée : « Moi » dans le menu. */
  moi: string | null;
  /**
   * La colonne des connexions à HERACLES et la corbeille (0129) n'existent
   * que pour l'administration.
   */
  admin: boolean;
}) {
  const [recherche, setRecherche] = useState("");
  const [etat, setEtat] = useState<FiltreDesParrains | null>(null);
  // Par défaut, l'ordre d'avant les tris : le plus récemment modifié en tête.
  const [tri, setTri] = useState<{ colonne: TriDesParrains; sens: SensDuTri }>(
    TRI_PAR_DEFAUT,
  );
  const triParDefaut =
    tri.colonne === TRI_PAR_DEFAUT.colonne && tri.sens === TRI_PAR_DEFAUT.sens;
  const [referent, setReferent] = useState<string | null>(null);
  const referents = referentsDuTableau(parrains, moi);
  // La recherche, le référent, puis la loge : les chiffres des pastilles les suivent.
  const [loge, setLoge] = useState<string | null>(null);
  const loges = logesDuTableau(parrains);
  const cherches = filtrerParLoge(
    filtrerParReferent(filtrerLesParrains(parrains, recherche), referent),
    loge,
  );
  const comptes = compterParEtat(cherches);
  const total = ORDRE_DES_ETATS.reduce((n, e) => n + comptes[e], 0);
  const aRelancer = compterARelancer(cherches, maintenant);
  const trouves = trierLesParrains(
    filtrerParEtat(cherches, etat, maintenant),
    tri.colonne,
    tri.sens,
  );

  function trierPar(colonne: TriDesParrains) {
    setTri((avant) =>
      avant.colonne === colonne
        ? {
            colonne,
            sens: avant.sens === "croissant" ? "decroissant" : "croissant",
          }
        : { colonne, sens: PREMIER_SENS[colonne] },
    );
  }

  /** Un intitulé qui trie : un bouton dans la cellule, et `aria-sort` pour les lecteurs d'écran. */
  function intitule(colonne: TriDesParrains, children: string) {
    const actif = tri.colonne === colonne;
    const sens = actif ? tri.sens : PREMIER_SENS[colonne];
    return (
      <th
        key={colonne}
        scope="col"
        aria-sort={
          actif
            ? tri.sens === "croissant"
              ? "ascending"
              : "descending"
            : undefined
        }
      >
        <button
          type="button"
          className={`tri-de-colonne${actif ? " tri-de-colonne--actif" : ""}`}
          onClick={() => trierPar(colonne)}
          title={`Trier par ${children.toLowerCase()}, ${
            actif
              ? sens === "croissant"
                ? "ordre décroissant"
                : "ordre croissant"
              : sens === "croissant"
                ? "ordre croissant"
                : "ordre décroissant"
          }`}
        >
          {children}
          {actif && (
            <span className="tri-de-colonne-sens" aria-hidden="true">
              {tri.sens === "croissant" ? " ▲" : " ▼"}
            </span>
          )}
        </button>
      </th>
    );
  }

  return (
    <>
      <div className="recherche-des-parrains">
        <input
          className="recherche"
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Chercher un parrain ou un candidat…"
          aria-label="Chercher un parrain ou un candidat"
          data-aide="recherche-des-parrains"
        />
        {/* Une ligne est celle d'un référent s'il a invité le parrain ou
            s'il suit le candidat (0130). */}
        <select
          className="filtre-loge"
          value={referent ?? ""}
          onChange={(e) => setReferent(e.target.value || null)}
          aria-label="Ne garder que les lignes d’un référent"
          data-aide="referent-des-parrains"
        >
          <option value="">Tous les référents</option>
          {moi && <option value={moi}>Moi</option>}
          {referents.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nom}
            </option>
          ))}
        </select>
        {/* La loge du dossier (option retenue le 9 décembre 2026), pour
            l'administration : un référent ne voit que la sienne. */}
        {admin && loges.length > 1 && (
          <select
            className="filtre-loge"
            value={loge ?? ""}
            onChange={(e) => setLoge(e.target.value || null)}
            aria-label="Ne garder que les dossiers d’une loge"
          >
            <option value="">Toutes les loges</option>
            {loges.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nom}
              </option>
            ))}
          </select>
        )}
        {/* Revenir à l'ordre d'ouverture — le plus récemment modifié en
            tête — sans recharger la page, comme sur la liste des candidats.
            Il ne paraît que quand un autre tri est choisi. */}
        {!triParDefaut && (
          <button
            type="button"
            className="retour-ordre-par-defaut"
            onClick={() => setTri(TRI_PAR_DEFAUT)}
            title="Revenir à l’ordre par défaut : le plus récemment modifié en tête"
          >
            Ordre par défaut
          </button>
        )}
      </div>

      <div
        className="filtres-des-parrains"
        role="group"
        aria-label="Filtrer par état"
        data-aide="filtres-des-parrains"
      >
        <button
          type="button"
          className="filtre"
          aria-pressed={etat === null}
          onClick={() => setEtat(null)}
        >
          Tous {total}
        </button>
        {ORDRE_DES_ETATS.map((e) => (
          <button
            key={e}
            type="button"
            className="filtre"
            aria-pressed={etat === e}
            onClick={() => setEtat(e)}
          >
            {ETATS_DU_PARRAIN[e]} {comptes[e]}
          </button>
        ))}
        <span className="filtres-des-parrains-separation" aria-hidden="true">
          ·
        </span>
        <button
          type="button"
          className="filtre"
          aria-pressed={etat === A_RELANCER}
          onClick={() => setEtat(A_RELANCER)}
          title="En attente depuis plus de sept jours, ou lien expiré sans nouvelle invitation"
          data-aide="parrains-a-relancer"
        >
          À relancer {aRelancer}
        </button>
      </div>

      {trouves.length === 0 ? (
        <p className="aide">
          {recherche.trim()
            ? `Aucun parrain ne correspond à « ${recherche.trim()} »${
                etat ? ` parmi « ${libelleDuFiltre(etat)} »` : ''
              }.`
            : `Aucune ligne parmi « ${etat ? libelleDuFiltre(etat) : ''} ».`}
        </p>
      ) : (
        <div className="tableau-enveloppe" data-aide="tableau-des-parrains">
          <table className="tableau-des-parrains">
            <thead>
              <tr>
                {intitule("nom", "Parrain")}
                {intitule("loge", "Loge du parrain")}
                {intitule("invitation", "Invité le")}
                {intitule("modification", "Modifié le")}
                {intitule("ouvertures", "Ouvertures de sa page")}
                {intitule("compte", "Compte HERACLES")}
                {admin && intitule("connexions", "Connexions")}
                {intitule("candidats", "Candidat")}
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
                              {/* Effacer le parrain à sa demande (0129) : la
                                  corbeille, juste avant son nom, ouvre la
                                  fenêtre de confirmation rendue par la page.
                                  Désigné par l'une de ses lignes, jamais par
                                  son adresse. */}
                              {admin && (
                                <Link
                                  href={`/espace/parrains?effacer=${p.lignes[0].parrainage_id}`}
                                  className="geste geste--retirer"
                                  aria-label={`Effacer le parrain ${
                                    p.prenom || p.nom ? nomComplet(p.prenom, p.nom) : p.email
                                  }`}
                                  title="Effacer ce parrain"
                                  scroll={false}
                                  data-aide="effacer-parrain"
                                >
                                  <Corbeille />
                                </Link>
                              )}
                              <strong>
                                {p.prenom || p.nom
                                  ? nomComplet(p.prenom, p.nom)
                                  : "Nom non donné"}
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
                              {p.candidats} candidat{p.candidats > 1 ? "s" : ""}{" "}
                              présenté
                              {p.candidats > 1 ? "s" : ""}
                            </span>
                          </td>
                          <td rowSpan={n} className="maigre">
                            {p.logeDuParrain ?? "—"}
                          </td>
                          <td rowSpan={n}>
                            {dateAbregee(p.premiereInvitation) ?? "—"}
                          </td>
                          <td rowSpan={n}>
                            {dateAbregee(p.derniereModification) ?? "—"}
                          </td>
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
                                      dernière :{" "}
                                      {dateAbregee(p.derniereOuverture)},{" "}
                                      {heureEnClair(p.derniereOuverture)}
                                    </span>
                                  </>
                                )}
                              </>
                            )}
                          </td>
                          <td rowSpan={n}>{p.aUnCompte ? "Oui" : "Non"}</td>
                          {admin && (
                            <td rowSpan={n}>
                              {p.aUnCompte ? (
                                <>
                                  {p.connexions ?? 0}
                                  {p.derniereConnexion && (
                                    <>
                                      <br />
                                      <span className="maigre">
                                        dernière :{" "}
                                        {dateAbregee(p.derniereConnexion)},{" "}
                                        {heureEnClair(p.derniereConnexion)}
                                      </span>
                                    </>
                                  )}
                                </>
                              ) : (
                                "—"
                              )}
                            </td>
                          )}
                        </>
                      )}
                      <td>
                        {l.candidat_id ? (
                          <Link
                            href={`/espace/candidats?fiche=${l.candidat_id}`}
                          >
                            {l.candidat_numero !== null && (
                              <span className="maigre">
                                n° {l.candidat_numero} ·{" "}
                              </span>
                            )}
                            {nomComplet(l.candidat_prenom, l.candidat_nom)}
                          </Link>
                        ) : l.presente_le ? (
                          // Un dossier qu'on ne voit pas d'ici : passé depuis
                          // dans une autre loge, ou effacé.
                          <span className="maigre">
                            dossier hors de votre vue
                          </span>
                        ) : (
                          <span className="maigre">pas encore présenté</span>
                        )}
                      </td>
                      <td className="maigre">{l.loge_nom ?? "—"}</td>
                      <td>
                        {dateAbregee(l.cree_le) ?? "—"}
                        {l.envoye_par_nom && (
                          <>
                            <br />
                            <span className="maigre">
                              par {l.envoye_par_nom}
                            </span>
                          </>
                        )}
                        {l.relance_le && (
                          <>
                            <br />
                            <span className="maigre">
                              relancé le {dateAbregee(l.relance_le)}
                            </span>
                          </>
                        )}
                      </td>
                      <td>{dateAbregee(l.presente_le) ?? "—"}</td>
                      <td>{dateAbregee(l.candidature_completee_le) ?? "—"}</td>
                      <td>{dateAbregee(l.candidat_cree_le) ?? "—"}</td>
                      <td>{dateAbregee(l.candidat_maj_le) ?? "—"}</td>
                      <td className="maigre">
                        {l.candidat_referent_nom ?? "—"}
                      </td>
                      <td>
                        <span className={`etat etat--${CLASSE_D_ETAT[l.etat]}`}>
                          {ETATS_DU_PARRAIN[l.etat]}
                        </span>
                        {(() => {
                          const jours = joursDAttente(l, maintenant);
                          if (jours === null) return null;
                          return (
                            <>
                              <br />
                              <span className="maigre">{depuis(jours)}</span>
                            </>
                          );
                        })()}
                        {l.candidat_cloture && (
                          <>
                            <br />
                            <span className="maigre">
                              clôture : {l.candidat_cloture}
                            </span>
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
    </>
  );
}

/** Le nom d'une pastille, pour la phrase « aucune ligne ». */
function libelleDuFiltre(filtre: FiltreDesParrains): string {
  return filtre === A_RELANCER ? "À relancer" : ETATS_DU_PARRAIN[filtre];
}
