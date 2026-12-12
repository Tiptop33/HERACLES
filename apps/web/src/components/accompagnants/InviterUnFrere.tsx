"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  DEPARTEMENTS_ACCOMPAGNANTS,
  LIBELLE_ROLE_ACCOMPAGNANTS,
  type DepartementAccompagnants,
  type RoleAccompagnants,
} from "@/lib/accompagnants";

/**
 * Inviter un frère dans la commission ACCOMPAGNANTS. Les rôles et les
 * départements proposés sont ceux que la personne connectée peut donner ; la
 * base refait le contrôle de toute façon.
 */
export default function InviterUnFrere({
  roles,
  departements,
}: {
  roles: RoleAccompagnants[];
  departements: DepartementAccompagnants[];
}) {
  const router = useRouter();
  const [role, setRole] = useState<RoleAccompagnants>(
    roles.includes("candidat") ? "candidat" : roles[0],
  );
  const [envoi, setEnvoi] = useState(false);
  const [retour, setRetour] = useState<{
    ok: boolean;
    message: string;
    champ?: string | null;
  } | null>(null);

  async function soumettre(evenement: React.FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const formulaire = evenement.currentTarget;
    const champs = new FormData(formulaire);
    setEnvoi(true);
    setRetour(null);
    try {
      const r = await fetch("/api/accompagnants/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prenom: String(champs.get("prenom") ?? ""),
          nom: String(champs.get("nom") ?? ""),
          email: String(champs.get("email") ?? ""),
          role,
          departement:
            role === "responsable"
              ? null
              : String(champs.get("departement") ?? ""),
        }),
      });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        setRetour({
          ok: false,
          message: resultat.erreur ?? "L'invitation n'a pas pu partir.",
          champ: resultat.champ,
        });
        return;
      }
      setRetour({
        ok: true,
        message: resultat.message ?? "Invitation envoyée.",
      });
      formulaire.reset();
      router.refresh();
    } catch {
      setRetour({
        ok: false,
        message: "La connexion au serveur a échoué. Réessayez.",
      });
    } finally {
      setEnvoi(false);
    }
  }

  const faux = (champ: string) =>
    retour && !retour.ok && retour.champ === champ ? " champ--faux" : "";

  return (
    <form className="carte" onSubmit={soumettre} noValidate>
      <h2>Inviter un frère</h2>
      <p className="maigre">
        S’il n’a pas encore de compte HERACLES, il reçoit un lien valable 7
        jours pour choisir son mot de passe ; son compte n’ouvre que la
        commission Accompagnants. S’il a déjà un compte, il y accède tout de
        suite.
      </p>

      <div className="ligne-edition">
        <label className={`champ${faux("prenom")}`}>
          <span>Prénom</span>
          <input name="prenom" autoComplete="off" required maxLength={80} />
        </label>
        <label className={`champ${faux("nom")}`}>
          <span>Nom</span>
          <input name="nom" autoComplete="off" required maxLength={80} />
        </label>
      </div>

      <label className={`champ${faux("email")}`}>
        <span>Adresse e-mail</span>
        <input name="email" type="email" autoComplete="off" required />
      </label>

      <div className="ligne-edition">
        <label className="champ">
          <span>Rôle dans la commission</span>
          <select
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value as RoleAccompagnants)}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {LIBELLE_ROLE_ACCOMPAGNANTS[r]}
              </option>
            ))}
          </select>
        </label>
        {role !== "responsable" && (
          <label className={`champ${faux("departement")}`}>
            <span>Département</span>
            <select name="departement" defaultValue={departements[0]}>
              {departements.map((d) => (
                <option key={d} value={d}>
                  {DEPARTEMENTS_ACCOMPAGNANTS[d]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {retour && (
        <p
          className={retour.ok ? "maigre" : "erreur"}
          role={retour.ok ? "status" : "alert"}
        >
          {retour.message}
        </p>
      )}

      <button type="submit" className="bouton bouton--marque" disabled={envoi}>
        {envoi ? "Envoi…" : "Envoyer l’invitation"}
      </button>
    </form>
  );
}
