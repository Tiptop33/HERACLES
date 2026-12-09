import { describe, expect, it } from "vitest";
import {
  cleDuParrain,
  A_RELANCER,
  compterARelancer,
  compterParEtat,
  depuis,
  estALuiLaLigne,
  filtrerParLoge,
  filtrerParReferent,
  logesDuTableau,
  referentsDuTableau,
  estARelancer,
  joursDAttente,
  PREMIER_SENS,
  compteDuTableau,
  filtrerLesParrains,
  filtrerParEtat,
  lignesDeLExercice,
  regrouperParParrain,
  trierLesParrains,
  type LigneDuTableau,
} from "../src/lib/parrains";

/** Une ligne de `les_parrains()`, fabriquée : aucune personne réelle. */
function ligne(partiel: Partial<LigneDuTableau>): LigneDuTableau {
  return {
    parrainage_id: crypto.randomUUID(),
    parrain_email: "paul@example.org",
    parrain_nom: null,
    parrain_prenom: null,
    parrain_telephone: null,
    parrain_loge: null,
    loge_nom: "Lombez",
    loge_id: "loge-lombez",
    envoye_par_nom: null,
    envoye_par_id: null,
    repris_de_bubble: false,
    cree_le: "2026-10-01T09:00:00Z",
    modifie_le: null,
    relance_le: null,
    presente_le: null,
    ouvertures: 0,
    premiere_ouverture_le: null,
    derniere_ouverture_le: null,
    etat: "attente_parrain",
    candidat_id: null,
    candidat_numero: null,
    candidat_nom: null,
    candidat_prenom: null,
    candidat_cree_le: null,
    candidat_maj_le: null,
    candidature_completee_le: null,
    candidat_referent_nom: null,
    candidat_referent_id: null,
    candidat_cloture: null,
    a_un_compte: false,
    connexions: null,
    derniere_connexion: null,
    ...partiel,
  };
}

describe("regrouperParParrain", () => {
  it("reconnaît un parrain à son adresse, sans casse ni blancs", () => {
    const parrains = regrouperParParrain([
      ligne({ parrain_email: " Paul@Example.org " }),
      ligne({ parrain_email: "paul@example.org" }),
      ligne({ parrain_email: "eve@example.org" }),
    ]);
    expect(parrains.map((p) => p.cle).sort()).toEqual([
      "eve@example.org",
      "paul@example.org",
    ]);
    expect(
      parrains.find((p) => p.cle === "paul@example.org")!.lignes,
    ).toHaveLength(2);
    expect(cleDuParrain("  A@B.fr ")).toBe("a@b.fr");
  });

  it("additionne les ouvertures et garde la plus récente", () => {
    const [p] = regrouperParParrain([
      ligne({ ouvertures: 2, derniere_ouverture_le: "2026-11-02T10:00:00Z" }),
      ligne({ ouvertures: 3, derniere_ouverture_le: "2026-11-20T10:00:00Z" }),
    ]);
    expect(p.ouvertures).toBe(5);
    expect(p.derniereOuverture).toBe("2026-11-20T10:00:00Z");
  });

  it("ne prétend pas mesurer les ouvertures d’un parrain venu de Bubble", () => {
    const [p] = regrouperParParrain([
      ligne({ repris_de_bubble: true, etat: "repris" }),
    ]);
    expect(p.ouvertures).toBeNull();
  });

  it("prend la première invitation et la dernière modification", () => {
    const [p] = regrouperParParrain([
      ligne({
        cree_le: "2026-03-01T09:00:00Z",
        modifie_le: "2026-11-15T09:00:00Z",
      }),
      ligne({
        cree_le: "2026-10-01T09:00:00Z",
        modifie_le: "2026-10-02T09:00:00Z",
      }),
    ]);
    expect(p.premiereInvitation).toBe("2026-03-01T09:00:00Z");
    expect(p.derniereModification).toBe("2026-11-15T09:00:00Z");
  });

  it("nomme le parrain par la ligne la plus récente qui porte son nom", () => {
    const [p] = regrouperParParrain([
      ligne({
        cree_le: "2026-01-01T09:00:00Z",
        parrain_prenom: "Paulo",
        parrain_nom: "ANCIEN",
      }),
      ligne({
        cree_le: "2026-06-01T09:00:00Z",
        parrain_prenom: "Paul",
        parrain_nom: "NOUVEAU",
      }),
      ligne({ cree_le: "2026-11-01T09:00:00Z" }),
    ]);
    expect([p.prenom, p.nom]).toEqual(["Paul", "NOUVEAU"]);
    // Ses lignes, de la plus récente à la plus ancienne.
    expect(p.lignes.map((l) => l.cree_le.slice(0, 7))).toEqual([
      "2026-11",
      "2026-06",
      "2026-01",
    ]);
  });

  it("compte les candidats présentés, pas les invitations sans réponse", () => {
    const [p] = regrouperParParrain([
      ligne({
        candidat_id: crypto.randomUUID(),
        presente_le: "2026-10-02T09:00:00Z",
      }),
      // Un dossier présenté mais hors de la vue de ce lecteur : il compte.
      ligne({ presente_le: "2026-10-03T09:00:00Z" }),
      ligne({}),
    ]);
    expect(p.candidats).toBe(2);
  });

  it("range le plus récemment modifié en tête", () => {
    const parrains = regrouperParParrain([
      ligne({
        parrain_email: "ancien@example.org",
        cree_le: "2026-01-01T09:00:00Z",
      }),
      ligne({
        parrain_email: "recent@example.org",
        cree_le: "2026-12-01T09:00:00Z",
      }),
    ]);
    expect(parrains.map((p) => p.cle)).toEqual([
      "recent@example.org",
      "ancien@example.org",
    ]);
  });

  it("laisse les connexions à null pour qui n’est pas administrateur", () => {
    const [p] = regrouperParParrain([
      ligne({ a_un_compte: true, connexions: null }),
    ]);
    expect(p.connexions).toBeNull();
    const [q] = regrouperParParrain([
      ligne({
        a_un_compte: true,
        connexions: 4,
        derniere_connexion: "2026-11-20T13:00:00Z",
      }),
    ]);
    expect(q.connexions).toBe(4);
  });

  it("ignore une ligne sans adresse plutôt que d’en faire un parrain vide", () => {
    expect(regrouperParParrain([ligne({ parrain_email: "  " })])).toEqual([]);
  });

  it('ne montre pas un parrain effacé : ses lignes n’ont plus d’adresse (0129)', () => {
    const [restant, ...autres] = regrouperParParrain([
      ligne({ parrain_email: null, candidat_id: crypto.randomUUID(), presente_le: '2026-10-02T09:00:00Z' }),
      ligne({ parrain_email: 'vera@example.org' }),
    ]);
    expect(autres).toEqual([]);
    expect(restant.cle).toBe('vera@example.org');
  });
});

describe("compteDuTableau", () => {
  it("accorde", () => {
    expect(compteDuTableau([])).toBe("aucun parrain pour l’instant");
    const un = regrouperParParrain([
      ligne({ candidat_id: "x", presente_le: "2026-10-02T09:00:00Z" }),
    ]);
    expect(compteDuTableau(un)).toBe("1 parrain · 1 candidat présenté");
  });
});

describe("filtrerLesParrains", () => {
  const parrains = regrouperParParrain([
    ligne({
      parrain_email: "helene@example.org",
      parrain_prenom: "Hélène",
      parrain_nom: "DURAND",
      parrain_telephone: "06 12 34 56 78",
      parrain_loge: "Les Amis du Gers",
      candidat_id: "c1",
      candidat_prenom: "Bob",
      candidat_nom: "MARTIN",
      candidat_numero: 1271,
      presente_le: "2026-10-02T09:00:00Z",
    }),
    ligne({
      parrain_email: "helene@example.org",
      cree_le: "2026-11-01T09:00:00Z",
    }),
    ligne({
      parrain_email: "paul@example.org",
      parrain_prenom: "Paul",
      loge_nom: "Samatan",
    }),
  ]);
  const cles = (q: string) => filtrerLesParrains(parrains, q).map((p) => p.cle);

  it("rend tout pour une recherche vide", () => {
    expect(cles("   ")).toHaveLength(2);
  });

  it("cherche sans accents ni casse", () => {
    expect(cles("HELENE")).toEqual(["helene@example.org"]);
    expect(cles("amis du gers")).toEqual(["helene@example.org"]);
  });

  it("trouve un parrain par son adresse, son téléphone ou la loge du dossier", () => {
    expect(cles("paul@")).toEqual(["paul@example.org"]);
    expect(cles("0612")).toEqual(["helene@example.org"]);
    expect(cles("samatan")).toEqual(["paul@example.org"]);
  });

  it("trouve un parrain par le nom ou le numéro de son candidat, et le montre entier", () => {
    const [p] = filtrerLesParrains(parrains, "martin");
    expect(p.cle).toBe("helene@example.org");
    expect(p.lignes).toHaveLength(2);
    expect(cles("1271")).toEqual(["helene@example.org"]);
  });

  it("exige que chaque mot se trouve", () => {
    expect(cles("hélène bob")).toEqual(["helene@example.org"]);
    expect(cles("hélène samatan")).toEqual([]);
  });
});

describe("trierLesParrains", () => {
  const parrains = regrouperParParrain([
    ligne({
      parrain_email: "a@example.org",
      parrain_nom: "Élie",
      parrain_prenom: "Zoé",
      parrain_loge: "Béta",
      cree_le: "2026-10-03T09:00:00Z",
    }),
    ligne({
      parrain_email: "b@example.org",
      parrain_nom: "durand",
      parrain_prenom: "Anne",
      cree_le: "2026-10-01T09:00:00Z",
      ouvertures: 4,
    }),
    ligne({
      parrain_email: "c@example.org",
      cree_le: "2026-10-02T09:00:00Z",
      parrain_loge: "alpha",
      ouvertures: 1,
    }),
    ligne({
      parrain_email: "d@example.org",
      parrain_nom: "Durand",
      parrain_prenom: "Bruno",
      cree_le: "2026-09-01T09:00:00Z",
      repris_de_bubble: true,
    }),
  ]);
  const cles = (liste: { cle: string }[]) => liste.map((p) => p.cle);

  it("range par nom de famille, sans accents ni casse, le prénom départageant", () => {
    expect(cles(trierLesParrains(parrains, "nom", "croissant"))).toEqual([
      "b@example.org",
      "d@example.org",
      "a@example.org",
      "c@example.org",
    ]);
  });

  it("renverse le sens, mais laisse les noms absents en fin de liste", () => {
    expect(cles(trierLesParrains(parrains, "nom", "decroissant"))).toEqual([
      "a@example.org",
      "d@example.org",
      "b@example.org",
      "c@example.org",
    ]);
  });

  it("trie la loge du parrain, les loges non données en dernier", () => {
    expect(
      cles(trierLesParrains(parrains, "loge", "croissant")).slice(0, 2),
    ).toEqual(["c@example.org", "a@example.org"]);
  });

  it("trie les dates et les nombres", () => {
    expect(cles(trierLesParrains(parrains, "invitation", "croissant"))[0]).toBe(
      "d@example.org",
    );
    expect(
      cles(trierLesParrains(parrains, "invitation", "decroissant"))[0],
    ).toBe("a@example.org");
    // Ouvertures non mesurées (reprise de Bubble) : en fin, dans les deux sens.
    expect(
      cles(trierLesParrains(parrains, "ouvertures", "decroissant")),
    ).toEqual([
      "b@example.org",
      "c@example.org",
      "a@example.org",
      "d@example.org",
    ]);
    expect(
      cles(trierLesParrains(parrains, "ouvertures", "croissant")).at(-1),
    ).toBe("d@example.org");
  });

  it("ne modifie pas la liste reçue", () => {
    const avant = cles(parrains);
    trierLesParrains(parrains, "nom", "croissant");
    expect(cles(parrains)).toEqual(avant);
  });
});

describe('filtrer par état', () => {
  const parrains = regrouperParParrain([
    ligne({ parrain_email: 'paul@example.org', etat: 'complete', candidat_id: 'c1', presente_le: '2026-10-02T09:00:00Z' }),
    ligne({ parrain_email: 'paul@example.org', etat: 'attente_candidat', candidat_id: 'c2', presente_le: '2026-10-03T09:00:00Z' }),
    ligne({ parrain_email: 'paul@example.org', etat: 'attente_parrain' }),
    ligne({ parrain_email: 'vera@example.org', etat: 'complete', candidat_id: 'c3', presente_le: '2026-10-04T09:00:00Z' }),
  ]);

  it('compte les lignes de chaque état, zéro compris', () => {
    expect(compterParEtat(parrains)).toEqual({
      attente_parrain: 1,
      attente_candidat: 1,
      complete: 2,
      repris: 0,
      expire: 0,
      revoque: 0,
    });
  });

  it('rend tout sans état choisi', () => {
    expect(filtrerParEtat(parrains, null)).toEqual(parrains);
  });

  it('ne garde que les lignes de l’état choisi, et les parrains qui en ont', () => {
    const gardes = filtrerParEtat(parrains, 'attente_candidat');
    expect(gardes.map((p) => p.cle)).toEqual(['paul@example.org']);
    expect(gardes[0].lignes.map((l) => l.etat)).toEqual(['attente_candidat']);
  });

  it('laisse au parrain son total de candidats présentés', () => {
    const [paul] = filtrerParEtat(parrains, 'attente_candidat');
    expect(paul.candidats).toBe(2);
  });

  it('ne touche pas à la liste reçue', () => {
    filtrerParEtat(parrains, 'complete');
    expect(parrains.find((p) => p.cle === 'paul@example.org')?.lignes).toHaveLength(3);
  });
});

describe('à relancer', () => {
  const maintenant = Date.parse('2026-12-09T12:00:00Z');
  const ilYA = (jours: number) => new Date(maintenant - jours * 24 * 60 * 60 * 1000).toISOString();

  it('compte les jours depuis l’invitation, ou sa relance, pour le parrain', () => {
    expect(joursDAttente(ligne({ etat: 'attente_parrain', cree_le: ilYA(10) }), maintenant)).toBe(10);
    expect(
      joursDAttente(ligne({ etat: 'attente_parrain', cree_le: ilYA(10), relance_le: ilYA(2) }), maintenant),
    ).toBe(2);
  });

  it('compte les jours depuis la présentation, pour le candidat', () => {
    expect(
      joursDAttente(ligne({ etat: 'attente_candidat', cree_le: ilYA(20), presente_le: ilYA(9) }), maintenant),
    ).toBe(9);
  });

  it('ne compte rien pour une ligne qui n’attend personne', () => {
    expect(joursDAttente(ligne({ etat: 'complete', cree_le: ilYA(30) }), maintenant)).toBeNull();
    expect(joursDAttente(ligne({ etat: 'expire', cree_le: ilYA(40) }), maintenant)).toBeNull();
  });

  it('relance passé sept jours, pas avant', () => {
    const [p] = regrouperParParrain([
      ligne({ etat: 'attente_parrain', cree_le: ilYA(8) }),
      ligne({ etat: 'attente_candidat', cree_le: ilYA(20), presente_le: ilYA(7), candidat_id: 'c1' }),
    ]);
    const a = p.lignes.find((l) => l.etat === 'attente_parrain')!;
    const b = p.lignes.find((l) => l.etat === 'attente_candidat')!;
    expect(estARelancer(a, p, maintenant)).toBe(true);
    expect(estARelancer(b, p, maintenant)).toBe(false);
  });

  it('relance un lien de parrain expiré, sauf si une invitation est partie depuis', () => {
    const [seul] = regrouperParParrain([ligne({ etat: 'expire', cree_le: ilYA(40) })]);
    expect(estARelancer(seul.lignes[0], seul, maintenant)).toBe(true);

    const [reinvite] = regrouperParParrain([
      ligne({ etat: 'expire', cree_le: ilYA(40) }),
      ligne({ etat: 'attente_parrain', cree_le: ilYA(2) }),
    ]);
    const expiree = reinvite.lignes.find((l) => l.etat === 'expire')!;
    expect(estARelancer(expiree, reinvite, maintenant)).toBe(false);
  });

  it('relance un lien de candidat expiré : il n’a jamais complété sa fiche', () => {
    const [p] = regrouperParParrain([
      ligne({ etat: 'expire', cree_le: ilYA(60), presente_le: ilYA(50), candidat_id: 'c1' }),
      ligne({ etat: 'attente_parrain', cree_le: ilYA(1) }),
    ]);
    const expiree = p.lignes.find((l) => l.etat === 'expire')!;
    expect(estARelancer(expiree, p, maintenant)).toBe(true);
  });

  it('ne relance ni une fiche complète, ni une ligne remplacée, ni une ligne de Bubble', () => {
    const [p] = regrouperParParrain([
      ligne({ etat: 'complete', cree_le: ilYA(30), presente_le: ilYA(30), candidat_id: 'c1' }),
      ligne({ etat: 'revoque', cree_le: ilYA(30) }),
      ligne({ etat: 'repris', cree_le: ilYA(300), presente_le: ilYA(300), candidat_id: 'c2' }),
    ]);
    expect(p.lignes.some((l) => estARelancer(l, p, maintenant))).toBe(false);
  });

  it('compte et filtre les lignes à relancer, parrain par parrain', () => {
    const parrains = regrouperParParrain([
      ligne({ parrain_email: 'paul@example.org', etat: 'attente_parrain', cree_le: ilYA(9) }),
      ligne({ parrain_email: 'paul@example.org', etat: 'complete', cree_le: ilYA(20), presente_le: ilYA(19), candidat_id: 'c1' }),
      ligne({ parrain_email: 'vera@example.org', etat: 'attente_parrain', cree_le: ilYA(1) }),
    ]);
    expect(compterARelancer(parrains, maintenant)).toBe(1);
    const gardes = filtrerParEtat(parrains, A_RELANCER, maintenant);
    expect(gardes.map((p) => p.cle)).toEqual(['paul@example.org']);
    expect(gardes[0].lignes.map((l) => l.etat)).toEqual(['attente_parrain']);
    expect(gardes[0].candidats).toBe(1);
  });

  it('dit l’attente en clair', () => {
    expect(depuis(0)).toBe('depuis aujourd’hui');
    expect(depuis(1)).toBe('depuis 1 jour');
    expect(depuis(12)).toBe('depuis 12 jours');
  });
});

describe('filtrer par référent', () => {
  const lea = 'ref-lea';
  const max = 'ref-max';
  const parrains = regrouperParParrain([
    // Léa a invité Paul, qui n'a pas répondu.
    ligne({ parrain_email: 'paul@example.org', envoye_par_id: lea, envoye_par_nom: 'Léa Lefèvre' }),
    // Léa a invité Paul, qui a présenté un candidat que Max suit.
    ligne({
      parrain_email: 'paul@example.org',
      envoye_par_id: lea,
      envoye_par_nom: 'Léa Lefèvre',
      candidat_id: 'c1',
      presente_le: '2026-10-02T09:00:00Z',
      candidat_referent_id: max,
      candidat_referent_nom: 'Max Arnaud',
    }),
    // Vera, invitée par Max.
    ligne({ parrain_email: 'vera@example.org', envoye_par_id: max, envoye_par_nom: 'Max Arnaud' }),
  ]);

  it('une ligne est à qui a invité le parrain, ou à qui suit le candidat', () => {
    const suivie = parrains.find((p) => p.cle === 'paul@example.org')!.lignes.find((l) => l.candidat_id)!;
    expect(estALuiLaLigne(suivie, lea)).toBe(true);
    expect(estALuiLaLigne(suivie, max)).toBe(true);
    expect(estALuiLaLigne(suivie, 'autre')).toBe(false);
  });

  it('garde les lignes de Léa : ses deux invitations, pas celle de Max', () => {
    const gardes = filtrerParReferent(parrains, lea);
    expect(gardes.map((p) => p.cle)).toEqual(['paul@example.org']);
    expect(gardes[0].lignes).toHaveLength(2);
  });

  it('garde les lignes de Max : le candidat qu’il suit, et Vera qu’il a invitée', () => {
    const gardes = filtrerParReferent(parrains, max);
    expect(gardes.map((p) => p.cle).sort()).toEqual(['paul@example.org', 'vera@example.org']);
    expect(gardes.find((p) => p.cle === 'paul@example.org')!.lignes).toHaveLength(1);
  });

  it('rend tout sans référent choisi', () => {
    expect(filtrerParReferent(parrains, null)).toEqual(parrains);
  });

  it('liste les référents une fois chacun, par ordre alphabétique, sans moi', () => {
    expect(referentsDuTableau(parrains)).toEqual([
      { id: lea, nom: 'Léa Lefèvre' },
      { id: max, nom: 'Max Arnaud' },
    ]);
    expect(referentsDuTableau(parrains, lea)).toEqual([{ id: max, nom: 'Max Arnaud' }]);
  });

  it('ne prend pas pour à relancer un lien expiré dont la nouvelle invitation est cachée', () => {
    const maintenant = Date.parse('2026-12-09T12:00:00Z');
    const [paul] = regrouperParParrain([
      ligne({ etat: 'expire', cree_le: '2026-10-01T09:00:00Z', envoye_par_id: lea }),
      ligne({ etat: 'attente_parrain', cree_le: '2026-12-08T09:00:00Z', envoye_par_id: max }),
    ]);
    const [deLea] = filtrerParReferent([paul], lea);
    expect(deLea.lignes).toHaveLength(1);
    expect(estARelancer(deLea.lignes[0], deLea, maintenant)).toBe(false);
  });
});

describe('filtrer par loge', () => {
  const parrains = regrouperParParrain([
    ligne({ parrain_email: 'paul@example.org', loge_id: 'loge-samatan', loge_nom: 'Samatan' }),
    ligne({ parrain_email: 'paul@example.org', loge_id: 'loge-lombez', loge_nom: 'Lombez' }),
    ligne({ parrain_email: 'vera@example.org', loge_id: 'loge-lombez', loge_nom: 'Lombez' }),
    // La loge écrite à la main par le parrain ne compte pas.
    ligne({ parrain_email: 'ugo@example.org', loge_id: 'loge-auch', loge_nom: 'Auch', parrain_loge: 'Lombez' }),
  ]);

  it('liste les loges des dossiers, une fois chacune, par ordre alphabétique', () => {
    expect(logesDuTableau(parrains)).toEqual([
      { id: 'loge-auch', nom: 'Auch' },
      { id: 'loge-lombez', nom: 'Lombez' },
      { id: 'loge-samatan', nom: 'Samatan' },
    ]);
  });

  it('ne garde que les lignes des dossiers de la loge, pas la loge déclarée par le parrain', () => {
    const gardes = filtrerParLoge(parrains, 'loge-lombez');
    expect(gardes.map((p) => p.cle).sort()).toEqual(['paul@example.org', 'vera@example.org']);
    expect(gardes.find((p) => p.cle === 'paul@example.org')!.lignes).toHaveLength(1);
  });

  it('rend tout sans loge choisie', () => {
    expect(filtrerParLoge(parrains, null)).toEqual(parrains);
  });
});

describe("trier par compte HERACLES et par connexions", () => {
  const parrains = regrouperParParrain([
    ligne({ parrain_email: "sans@example.org", a_un_compte: false, cree_le: "2026-10-03T09:00:00Z" }),
    ligne({ parrain_email: "peu@example.org", a_un_compte: true, connexions: 1, cree_le: "2026-10-02T09:00:00Z" }),
    ligne({ parrain_email: "beaucoup@example.org", a_un_compte: true, connexions: 9, cree_le: "2026-10-01T09:00:00Z" }),
  ]);
  const cles = (liste: { cle: string }[]) => liste.map((p) => p.cle);

  it("met les « Oui » en tête au premier clic, les « Non » au second", () => {
    expect(cles(trierLesParrains(parrains, "compte", PREMIER_SENS.compte)).at(-1)).toBe("sans@example.org");
    expect(cles(trierLesParrains(parrains, "compte", "croissant"))[0]).toBe("sans@example.org");
  });

  it("met le plus de connexions en tête, et le parrain sans compte en bas dans les deux sens", () => {
    expect(cles(trierLesParrains(parrains, "connexions", PREMIER_SENS.connexions))).toEqual([
      "beaucoup@example.org",
      "peu@example.org",
      "sans@example.org",
    ]);
    expect(cles(trierLesParrains(parrains, "connexions", "croissant"))).toEqual([
      "peu@example.org",
      "beaucoup@example.org",
      "sans@example.org",
    ]);
  });
});

describe("lignes de l’exercice", () => {
  const exercice = { debut: "2026-08-01", fin: "2027-07-31" };

  it("garde une ligne invitée pendant l’exercice", () => {
    expect(lignesDeLExercice([ligne({ cree_le: "2026-09-15T09:00:00Z" })], exercice)).toHaveLength(1);
  });

  it("écarte une ligne qui n’a rien vécu pendant l’exercice", () => {
    expect(
      lignesDeLExercice(
        [ligne({ cree_le: "2026-03-01T09:00:00Z", presente_le: "2026-03-05T09:00:00Z", modifie_le: "2026-04-01T09:00:00Z" })],
        exercice,
      ),
    ).toEqual([]);
  });

  it("garde une invitation d’avant l’exercice, relancée, présentée ou modifiée pendant", () => {
    const avant = "2026-06-01T09:00:00Z";
    const pendant = "2026-10-01T09:00:00Z";
    expect(
      lignesDeLExercice(
        [
          ligne({ cree_le: avant, relance_le: pendant }),
          ligne({ cree_le: avant, presente_le: pendant }),
          ligne({ cree_le: avant, candidature_completee_le: pendant }),
          ligne({ cree_le: avant, modifie_le: pendant }),
        ],
        exercice,
      ),
    ).toHaveLength(4);
  });

  it("compte les bornes en jours de Paris, bornes comprises", () => {
    // 31 juillet 2026 à 23 h 30 à Paris : encore la veille du début.
    expect(lignesDeLExercice([ligne({ cree_le: "2026-07-31T21:30:00Z" })], exercice)).toEqual([]);
    // 1er août 2026 à 0 h 30 à Paris, le 31 juillet en UTC : déjà dedans.
    expect(lignesDeLExercice([ligne({ cree_le: "2026-07-31T22:30:00Z" })], exercice)).toHaveLength(1);
    // 31 juillet 2027 à 23 h 30 à Paris : encore dedans.
    expect(lignesDeLExercice([ligne({ cree_le: "2027-07-31T21:30:00Z" })], exercice)).toHaveLength(1);
  });

  it("rend tout quand l’exercice n’est pas réglé", () => {
    const lignes = [ligne({ cree_le: "2020-01-01T09:00:00Z" })];
    expect(lignesDeLExercice(lignes, { debut: null, fin: null })).toHaveLength(1);
    expect(lignesDeLExercice(lignes, { debut: "2026-08-01", fin: null })).toHaveLength(1);
  });
});
