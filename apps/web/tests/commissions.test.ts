import { describe, expect, it } from "vitest";
import {
  cheminDeCommission,
  COMMISSIONS,
  destinationApresConnexion,
  estCommission,
  etatDeCommission,
  libelleDeCommission,
  lireCommissions,
} from "../src/lib/commissions";

describe("les six commissions", () => {
  it("sont celles du type SQL, dans le même ordre", () => {
    expect([...COMMISSIONS]).toEqual([
      "emploi",
      "sante",
      "juridique",
      "logement",
      "aidants",
      "accompagnants",
    ]);
  });

  it("EMPLOI est en service, ACCOMPAGNANTS annoncée, les autres en travaux", () => {
    expect(etatDeCommission("emploi")).toBe("service");
    expect(etatDeCommission("accompagnants")).toBe("bientot");
    expect(etatDeCommission("sante")).toBe("travaux");
    expect(etatDeCommission("juridique")).toBe("travaux");
    expect(etatDeCommission("logement")).toBe("travaux");
    expect(etatDeCommission("aidants")).toBe("travaux");
  });

  it("ont chacune un nom à afficher", () => {
    expect(libelleDeCommission("sante")).toBe("Santé");
    expect(libelleDeCommission("accompagnants")).toBe("Accompagnants");
    expect(libelleDeCommission("aidants")).toBe("Aidants");
  });

  it("EMPLOI garde son accueil ; les autres ont le leur", () => {
    expect(cheminDeCommission("emploi")).toBe("/espace/accueil");
    expect(cheminDeCommission("logement")).toBe("/commission/logement");
  });
});

describe("estCommission et lireCommissions", () => {
  it("refusent ce qui ne ressemble à rien", () => {
    expect(estCommission("emploi")).toBe(true);
    expect(estCommission("EMPLOI")).toBe(false);
    expect(estCommission("finances")).toBe(false);
    expect(estCommission(undefined)).toBe(false);
  });

  it("ne gardent que les codes connus, sans doublon, dans l’ordre des tuiles", () => {
    expect(
      lireCommissions(["sante", "emploi", "sante", "finances", 42]),
    ).toEqual(["emploi", "sante"]);
    expect(lireCommissions(null)).toEqual([]);
    expect(lireCommissions("emploi")).toEqual([]);
  });
});

describe("destinationApresConnexion", () => {
  it("laisse un candidat ou un compte de base sur sa page, quelles que soient les cases", () => {
    expect(destinationApresConnexion("chercheur", ["emploi"])).toBe(
      "/espace/chercheur",
    );
    expect(destinationApresConnexion("chercheur", ["emploi", "sante"])).toBe(
      "/espace/chercheur",
    );
    expect(destinationApresConnexion(undefined, [])).toBe("/espace/chercheur");
  });

  it("envoie dans ACCOMPAGNANTS le frère qui n’a que cette commission, jamais sur la page d’un candidat d’EMPLOI", () => {
    expect(destinationApresConnexion("chercheur", ["accompagnants"])).toBe(
      "/commission/accompagnants",
    );
    expect(destinationApresConnexion(undefined, ["accompagnants"])).toBe(
      "/commission/accompagnants",
    );
    // Avec EMPLOI aussi, rien ne change pour le candidat d'EMPLOI.
    expect(
      destinationApresConnexion("chercheur", ["emploi", "accompagnants"]),
    ).toBe("/espace/chercheur");
  });

  it("fait entrer directement dans une commission unique", () => {
    expect(destinationApresConnexion("referent", ["emploi"])).toBe(
      "/espace/accueil",
    );
    expect(destinationApresConnexion("admin", ["emploi"])).toBe(
      "/espace/accueil",
    );
    expect(destinationApresConnexion("referent", ["sante"])).toBe(
      "/commission/sante",
    );
  });

  it("envoie au portail qui en a plusieurs", () => {
    expect(
      destinationApresConnexion("referent", ["emploi", "accompagnants"]),
    ).toBe("/portail");
    expect(destinationApresConnexion("admin", [...COMMISSIONS])).toBe(
      "/portail",
    );
  });

  it("envoie au portail qui n’en a aucune : il le lui dira", () => {
    expect(destinationApresConnexion("referent", [])).toBe("/portail");
  });
});
