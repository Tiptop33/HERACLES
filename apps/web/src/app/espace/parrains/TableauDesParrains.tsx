"use client";

import Link from "next/link";
import { useState } from "react";
import { dateAbregee, heureEnClair, nomComplet } from "@/lib/format";
import {
  CLASSE_D_ETAT,
  ETATS_DU_PARRAIN,
  PREMIER_SENS,
  filtrerLesParrains,
  trierLesParrains,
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
 * Les intitulés de six colonnes trient le tableau : un clic range selon la
 * colonne, un second renverse le sens. Le tri se fait ici, sur les lignes déjà
 * lues — il ne change rien à ce que la RLS laisse voir.
 */
export default function TableauDesParrains({
  parrains,
  admin,
}: {
  parrains: Parrain[];
  /** La colonne des connexions à HERACLES n'existe que pour l'administration. */
  admin: boolean;
}) {
  const [recherche, setRecherche] = useState("");
  // Par défaut, l'ordre d'avant les tris : le plus récemment modifié en tête.
  const [tri, setTri] = useState<{ colonne: TriDesParrains; sens: SensDuTri }>({
    colonne: "modification",
    sens: "decroissant",
  });
  const trouves = trierLesParrains(
    filtrerLesParrains(parrains, recherche),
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
      <input
        className="recherche"
        type="search"
        value={recherche}
        onChange={(e) => setRecherche(e.target.value)}
        placeholder="Chercher un parrain ou un candidat…"
        aria-label="Chercher un parrain ou un candidat"
        data-aide="recherche-des-parrains"
        style={{ marginBottom: "0.9rem" }}
      />

      {trouves.length === 0 ? (
        <p className="aide">
          Aucun parrain ne correspond à « {recherche.trim()} ».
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
                <th scope="col">Compte HERACLES</th>
                {admin && <th scope="col">Connexions</th>}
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
                            <strong>
                              {p.prenom || p.nom
                                ? nomComplet(p.prenom, p.nom)
                                : "Nom non donné"}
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
