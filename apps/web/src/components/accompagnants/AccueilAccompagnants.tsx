import {
  ceQueJePeuxInviter,
  LIBELLE_ROLE_ACCOMPAGNANTS,
  libelleDepartement,
} from "@/lib/accompagnants";
import {
  membresVisibles,
  mesRolesAccompagnants,
} from "@/lib/accompagnants-serveur";
import InviterUnFrere from "./InviterUnFrere";

const dateFr = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  });

/**
 * L'accueil de la commission ACCOMPAGNANTS. Tout passe par les fonctions de
 * la migration 0133 : rien n'est lu dans les tables d'EMPLOI, et rien de la
 * commission n'est lu sans y avoir été invité.
 *
 *   * qui peut inviter (responsable, pilote, administrateur qui a la
 *     commission) : le formulaire, puis les membres qu'il a le droit de voir ;
 *   * les autres : l'annonce de l'ouverture prochaine, comme avant.
 */
export default async function AccueilAccompagnants() {
  const mesRoles = await mesRolesAccompagnants();
  const { roles, departements } = ceQueJePeuxInviter(mesRoles);

  if (roles.length === 0) {
    return (
      <main className="chantier">
        <h1>Accompagnants</h1>
        <p className="chantier-annonce">Ouverture prochaine</p>
        <p>
          Cette commission est en cours de préparation. Elle ouvrira très
          bientôt.
        </p>
      </main>
    );
  }

  const membres = await membresVisibles();

  return (
    <main className="corps">
      <h1>Accompagnants</h1>
      <InviterUnFrere roles={roles} departements={departements} />

      <section className="carte">
        <h2>Membres de la commission</h2>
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
                </tr>
              </thead>
              <tbody>
                {membres.map((m) => (
                  <tr
                    key={`${m.email}-${m.role}-${m.departement ?? ""}-${m.etat}`}
                  >
                    <td>
                      {[m.prenom, m.nom].filter(Boolean).join(" ") || "—"}
                    </td>
                    <td>{m.email}</td>
                    <td>{LIBELLE_ROLE_ACCOMPAGNANTS[m.role]}</td>
                    <td>{libelleDepartement(m.departement)}</td>
                    <td>
                      {m.etat === "membre"
                        ? `Membre depuis le ${dateFr(m.depuis)}`
                        : `Invité le ${dateFr(m.depuis)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
