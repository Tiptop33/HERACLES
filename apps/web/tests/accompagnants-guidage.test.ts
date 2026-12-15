import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  anneauArrive,
  boiteDuRepere,
  dansLEcran,
  DIAMETRE_DU_REPERE,
  ENVOI_MAX_EVENEMENTS,
  EnvoiDEcran,
  estVivant,
  GesteDeGuidage,
  initialesDe,
  lireGuidage,
  lireLaSuite,
  lireRepere,
  MARGE_DU_REPERE,
  MARQUE_MS,
  NOEUD_MAX,
  nomDe,
  phraseDeFinPourLeFrere,
  phraseDeFinPourLeGuide,
  placeDeLEtiquette,
  pointDansLeCadre,
  PoseDeRepere,
  positionDans,
  SE_CLIQUE,
  TYPE_INSTANTANE,
  TYPE_META,
  type Evenement,
  type Guidage,
  type LieuDeRepere,
} from '../src/lib/accompagnants-guidage';
import {
  debutDuDernierInstantane,
  deposer,
  designer,
  lire,
  MUET_APRES_MS,
  OUBLI_APRES_MS,
  oublier,
  REPERE_PERIME_MS,
  repereApres,
  TAMPON_MAX_OCTETS,
  viderLeRelais,
} from '../src/lib/accompagnants-guidage-relais';

const source = (chemin: string): string => readFileSync(resolve(__dirname, '..', chemin), 'utf8');

const ID = 'aaaaaaaa-0000-4000-8000-000000000001';
const AUTRE = 'aaaaaaaa-0000-4000-8000-000000000002';

const guidage = (plus: Partial<Guidage> = {}): Guidage => ({
  id: ID,
  cote: 'guide',
  etat: 'accepte',
  clos_par_moi: false,
  autre: AUTRE,
  prenom: 'Colette',
  nom: 'Coach',
  a_photo: false,
  ...plus,
});

const meta = (t = 1): Evenement => ({ type: TYPE_META, timestamp: t });
const page = (t = 2): Evenement => ({ type: TYPE_INSTANTANE, timestamp: t });
const suite = (t: number): Evenement => ({ type: 3, timestamp: t });

describe('guidage : ce que les écrans et les routes partagent', () => {
  it('lit la ligne que la base rend, et tient pour rien ce qui est mal formé', () => {
    expect(lireGuidage([guidage()])).toEqual(guidage());
    expect(lireGuidage(guidage({ etat: 'demande' }))?.etat).toBe('demande');
    expect(lireGuidage([])).toBeNull();
    expect(lireGuidage(null)).toBeNull();
    expect(lireGuidage([{ ...guidage(), cote: 'autre' }])).toBeNull();
    expect(lireGuidage([{ ...guidage(), etat: 'inconnu' }])).toBeNull();
    expect(lireGuidage([{ ...guidage(), id: 12 }])).toBeNull();
    // Des champs en trop ou d'un mauvais type ne passent pas tels quels.
    expect(lireGuidage([{ ...guidage(), prenom: 3, a_photo: 'oui', clos_par_moi: 1 }])).toEqual(
      guidage({ prenom: null, a_photo: false, clos_par_moi: false }),
    );
  });

  it('distingue un guidage vivant d’un guidage clos', () => {
    expect(estVivant(guidage({ etat: 'demande' }))).toBe(true);
    expect(estVivant(guidage({ etat: 'accepte' }))).toBe(true);
    for (const etat of ['refuse', 'annule', 'termine', 'expire'] as const) {
      expect(estVivant(guidage({ etat }))).toBe(false);
    }
    expect(estVivant(null)).toBe(false);
  });

  it('nomme une personne, même sans prénom ni nom', () => {
    expect(nomDe({ prenom: 'Colette', nom: 'Coach' })).toBe('Colette Coach');
    expect(nomDe({ prenom: null, nom: 'Coach' })).toBe('Coach');
    expect(nomDe({ prenom: null, nom: null })).toBe('Un frère');
    expect(initialesDe({ prenom: 'colette', nom: 'coach' })).toBe('CC');
    expect(initialesDe({ prenom: null, nom: null })).toBe('?');
  });

  it('dit au guide pourquoi le partage s’est arrêté — sauf s’il l’a arrêté lui-même', () => {
    expect(phraseDeFinPourLeGuide(guidage({ etat: 'refuse' }))).toContain('n’a pas souhaité');
    expect(phraseDeFinPourLeGuide(guidage({ etat: 'termine' }))).toContain('a arrêté');
    expect(phraseDeFinPourLeGuide(guidage({ etat: 'expire' }))).toContain('s’est arrêté');
    expect(phraseDeFinPourLeGuide(guidage({ etat: 'termine', clos_par_moi: true }))).toBeNull();
    expect(phraseDeFinPourLeGuide(guidage({ etat: 'annule', clos_par_moi: true }))).toBeNull();
    expect(phraseDeFinPourLeGuide(guidage({ etat: 'accepte' }))).toBeNull();
    expect(phraseDeFinPourLeGuide(guidage({ etat: 'termine', cote: 'frere' }))).toBeNull();
  });

  it('ne dit rien au frère quand rien n’a été partagé', () => {
    const cote = 'frere' as const;
    expect(phraseDeFinPourLeFrere(guidage({ cote, etat: 'annule' }), false)).toBeNull();
    expect(phraseDeFinPourLeFrere(guidage({ cote, etat: 'expire' }), false)).toBeNull();
    expect(phraseDeFinPourLeFrere(guidage({ cote, etat: 'termine' }), true)).toBe('Colette Coach ne voit plus votre écran.');
    expect(phraseDeFinPourLeFrere(guidage({ cote, etat: 'termine', clos_par_moi: true }), true)).toBe(
      'Le partage de votre écran est arrêté.',
    );
    expect(phraseDeFinPourLeFrere(guidage({ cote, etat: 'expire' }), true)).toBe('Le partage de votre écran est arrêté.');
    expect(phraseDeFinPourLeFrere(guidage({ cote, etat: 'accepte' }), true)).toBeNull();
  });

  it('valide les gestes : demander, répondre, arrêter — rien d’autre', () => {
    expect(GesteDeGuidage.safeParse({ geste: 'demander', frere: AUTRE }).success).toBe(true);
    expect(GesteDeGuidage.safeParse({ geste: 'demander', frere: 'pas-un-uuid' }).success).toBe(false);
    expect(GesteDeGuidage.safeParse({ geste: 'demander' }).success).toBe(false);
    expect(GesteDeGuidage.safeParse({ geste: 'repondre', id: ID, accepte: true }).success).toBe(true);
    expect(GesteDeGuidage.safeParse({ geste: 'repondre', id: ID, accepte: 'oui' }).success).toBe(false);
    expect(GesteDeGuidage.safeParse({ geste: 'terminer' }).success).toBe(true);
    expect(GesteDeGuidage.safeParse({ geste: 'espionner', frere: AUTRE }).success).toBe(false);
    expect(GesteDeGuidage.safeParse(null).success).toBe(false);
  });

  it('valide un envoi d’écran : le type et l’instant contrôlés, le reste relayé tel quel', () => {
    const envoi = EnvoiDEcran.parse({ id: ID, evenements: [{ type: 3, timestamp: 12, data: { source: 2 } }] });
    expect(envoi.evenements[0]).toEqual({ type: 3, timestamp: 12, data: { source: 2 } });
    // Un envoi vide est un signe de vie.
    expect(EnvoiDEcran.safeParse({ id: ID, evenements: [] }).success).toBe(true);
    expect(EnvoiDEcran.safeParse({ id: 'x', evenements: [] }).success).toBe(false);
    expect(EnvoiDEcran.safeParse({ id: ID }).success).toBe(false);
    expect(EnvoiDEcran.safeParse({ id: ID, evenements: [{ type: 'x', timestamp: 1 }] }).success).toBe(false);
    expect(EnvoiDEcran.safeParse({ id: ID, evenements: [{ type: 99, timestamp: 1 }] }).success).toBe(false);
    expect(EnvoiDEcran.safeParse({ id: ID, evenements: [{ type: 3 }] }).success).toBe(false);
    const trop = Array.from({ length: ENVOI_MAX_EVENEMENTS + 1 }, (_, i) => suite(i));
    expect(EnvoiDEcran.safeParse({ id: ID, evenements: trop }).success).toBe(false);
  });

  it('lit la demande de suite du guide, et refuse ce qui n’en est pas une', () => {
    const p = (q: string) => lireLaSuite(new URLSearchParams(q));
    expect(p(`id=${ID}`)).toEqual({ id: ID, apres: 0, incarnation: '' });
    expect(p(`id=${ID}&apres=41&incarnation=abc-123`)).toEqual({ id: ID, apres: 41, incarnation: 'abc-123' });
    expect(p('apres=1')).toBeNull();
    expect(p(`id=${ID}&apres=-1`)).toBeNull();
    expect(p(`id=${ID}&apres=1e3`)).toBeNull();
    expect(p(`id=${ID}&incarnation=${encodeURIComponent('<script>')}`)).toBeNull();
  });
});

describe('guidage : le relais en mémoire', () => {
  beforeEach(() => viderLeRelais());

  it('repère où commence la dernière page entière d’un envoi', () => {
    expect(debutDuDernierInstantane([suite(1), suite(2)])).toBe(-1);
    expect(debutDuDernierInstantane([meta(), page(), suite(3)])).toBe(0);
    expect(debutDuDernierInstantane([suite(1), meta(), page(), suite(3)])).toBe(1);
    expect(debutDuDernierInstantane([suite(1), page(), suite(3)])).toBe(1);
    expect(debutDuDernierInstantane([meta(), page(), suite(3), meta(), page()])).toBe(3);
  });

  it('demande la page entière tant qu’il ne l’a pas, et ne garde rien d’inutilisable', () => {
    expect(deposer(ID, [suite(1)], 10)).toEqual({ instantane: true });
    expect(deposer(ID, [], 0)).toEqual({ instantane: true });
    expect(lire(ID, 0, '').evenements).toEqual([]);
    expect(lire(ID, 0, '').incarnation).toBeNull();
  });

  it('rend au guide qui arrive tout depuis la page entière, puis seulement la suite', () => {
    expect(deposer(ID, [meta(), page(), suite(3)], 100)).toEqual({ instantane: false });
    const tout = lire(ID, 0, '');
    expect(tout.reprise).toBe(true);
    expect(tout.premier).toBe(1);
    expect(tout.evenements.map((e) => e.type)).toEqual([TYPE_META, TYPE_INSTANTANE, 3]);

    // Rien de neuf : rien à rendre, et ce n'est pas une reprise.
    const rien = lire(ID, 3, tout.incarnation!);
    expect(rien).toMatchObject({ evenements: [], reprise: false, premier: 4 });

    deposer(ID, [suite(4), suite(5)], 20);
    const apres = lire(ID, 3, tout.incarnation!);
    expect(apres.reprise).toBe(false);
    expect(apres.premier).toBe(4);
    expect(apres.evenements.map((e) => e.timestamp)).toEqual([4, 5]);
  });

  it('une nouvelle page entière chasse ce qui la précède, sans faire reculer les numéros', () => {
    deposer(ID, [meta(), page(), suite(3)], 100);
    const { incarnation } = lire(ID, 0, '');
    // Le frère recharge : un envoi qui finit l'ancienne page et commence la nouvelle.
    deposer(ID, [suite(4), meta(10), page(11), suite(12)], 100);

    // Le guide qui avait tout reçu jusqu'au n° 3 a manqué le n° 4 : il repart de la page.
    const repris = lire(ID, 3, incarnation!);
    expect(repris.reprise).toBe(true);
    expect(repris.premier).toBe(5);
    expect(repris.evenements.map((e) => e.timestamp)).toEqual([10, 11, 12]);

    // Celui qui était à jour jusqu'au n° 4 reçoit la nouvelle page comme une suite.
    const suivi = lire(ID, 4, incarnation!);
    expect(suivi.reprise).toBe(false);
    expect(suivi.premier).toBe(5);
    expect(suivi.evenements).toHaveLength(3);
  });

  it('rend tout quand le guide annonce une incarnation ou un numéro qui ne sont pas les siens', () => {
    deposer(ID, [meta(), page()], 100);
    const { incarnation } = lire(ID, 0, '');
    expect(lire(ID, 2, 'une-autre').reprise).toBe(true);
    expect(lire(ID, 999, incarnation!).reprise).toBe(true);
    expect(lire(ID, 999, incarnation!).evenements).toHaveLength(2);
  });

  it('demande une page entière quand le tampon a trop grossi', () => {
    deposer(ID, [meta(), page()], 1000);
    expect(deposer(ID, [suite(3)], TAMPON_MAX_OCTETS)).toEqual({ instantane: true });
    // La page entière qui suit remet le compteur à sa taille.
    expect(deposer(ID, [meta(), page()], 1000)).toEqual({ instantane: false });
    expect(deposer(ID, [suite(9)], 10)).toEqual({ instantane: false });
  });

  it('dit l’écran muet quand le frère n’envoie plus rien, et le signe de vie le réveille', () => {
    const t0 = 1_000_000;
    deposer(ID, [meta(), page()], 100, t0);
    expect(lire(ID, 0, '', t0 + 1000).muet).toBe(false);
    expect(lire(ID, 0, '', t0 + MUET_APRES_MS + 1).muet).toBe(true);
    deposer(ID, [], 0, t0 + MUET_APRES_MS + 2);
    expect(lire(ID, 0, '', t0 + MUET_APRES_MS + 3).muet).toBe(false);
    // Un guidage inconnu du relais : muet, et rien à lire.
    expect(lire(AUTRE, 0, '')).toMatchObject({ incarnation: null, evenements: [], muet: true });
  });

  it('oublie un écran à la fin du guidage, et ceux que plus personne ne touche', () => {
    const t0 = 2_000_000;
    deposer(ID, [meta(), page()], 100, t0);
    oublier(ID);
    expect(lire(ID, 0, '').incarnation).toBeNull();

    deposer(ID, [meta(), page()], 100, t0);
    // Un autre guidage dépose bien plus tard : le premier, abandonné, part au ménage.
    deposer(AUTRE, [meta(), page()], 100, t0 + OUBLI_APRES_MS + 1);
    expect(lire(ID, 0, '', t0 + OUBLI_APRES_MS + 2).incarnation).toBeNull();
    expect(lire(AUTRE, 0, '', t0 + OUBLI_APRES_MS + 2).evenements).toHaveLength(2);
  });

  it('tient les guidages séparés : l’écran de l’un n’est jamais rendu pour l’autre', () => {
    deposer(ID, [meta(), page(), suite(3)], 100);
    deposer(AUTRE, [meta(50), page(51)], 100);
    expect(lire(ID, 0, '').evenements.map((e) => e.timestamp)).toEqual([1, 2, 3]);
    expect(lire(AUTRE, 0, '').evenements.map((e) => e.timestamp)).toEqual([50, 51]);
  });
});

// ---------------------------------------------------------------------------
// Montrer où cliquer (demande du 14 décembre 2026) : le guide désigne, il ne
// clique pas à la place du frère.
// ---------------------------------------------------------------------------

const LIEU: LieuDeRepere = { noeud: 42, fx: 0.5, fy: 0.5, entier: true };

describe('guidage : le repère que le guide pose', () => {
  beforeEach(() => viderLeRelais());

  it('valide une pose : un élément, une position entre 0 et 1, rien d’autre', () => {
    expect(PoseDeRepere.safeParse({ id: ID, ...LIEU }).success).toBe(true);
    expect(PoseDeRepere.safeParse({ id: ID, ...LIEU, fx: 0, fy: 1, entier: false }).success).toBe(true);
    expect(PoseDeRepere.safeParse({ id: ID, ...LIEU, noeud: NOEUD_MAX }).success).toBe(true);
    for (const faux of [
      { ...LIEU },
      { id: 'pas-un-uuid', ...LIEU },
      { id: ID, ...LIEU, noeud: 0 },
      { id: ID, ...LIEU, noeud: -3 },
      { id: ID, ...LIEU, noeud: 1.5 },
      { id: ID, ...LIEU, noeud: NOEUD_MAX + 1 },
      { id: ID, ...LIEU, noeud: '42' },
      { id: ID, ...LIEU, fx: -0.01 },
      { id: ID, ...LIEU, fy: 1.01 },
      { id: ID, ...LIEU, fx: Number.NaN },
      { id: ID, ...LIEU, entier: 'oui' },
      { id: ID, noeud: 42 },
    ]) {
      expect(PoseDeRepere.safeParse(faux).success, JSON.stringify(faux)).toBe(false);
    }
    // Le frère annonce le dernier repère qu'il a affiché ; à défaut, aucun.
    expect(EnvoiDEcran.safeParse({ id: ID, evenements: [], repere_vu: 1_765_000_000_000 }).success).toBe(true);
    expect(EnvoiDEcran.safeParse({ id: ID, evenements: [] }).success).toBe(true);
    expect(EnvoiDEcran.safeParse({ id: ID, evenements: [], repere_vu: -1 }).success).toBe(false);
    expect(EnvoiDEcran.safeParse({ id: ID, evenements: [], repere_vu: 'x' }).success).toBe(false);
  });

  it('ne rend au frère qu’un repère bien formé : tout le reste vaut « rien »', () => {
    expect(lireRepere({ numero: 7, ...LIEU })).toEqual({ numero: 7, ...LIEU });
    // Ce qui dépasse est écarté : le frère ne garde que ce qu'il sait dessiner.
    expect(lireRepere({ numero: 7, ...LIEU, script: 'alert(1)' })).toEqual({ numero: 7, ...LIEU });
    for (const faux of [null, undefined, 'x', 3, [], {}, { ...LIEU }, { numero: 0, ...LIEU }, { numero: 1.5, ...LIEU },
      { numero: '7', ...LIEU }, { numero: 7, ...LIEU, noeud: 0 }, { numero: 7, ...LIEU, fx: 2 }, { numero: 7, noeud: 42 }]) {
      expect(lireRepere(faux), JSON.stringify(faux)).toBeNull();
    }
  });

  it('ne pose rien tant que l’écran du frère n’est pas arrivé', () => {
    expect(designer(ID, LIEU)).toBe(false);
    expect(repereApres(ID, 0)).toBeNull();
    deposer(ID, [meta(), page()], 100);
    expect(designer(ID, LIEU)).toBe(true);
    expect(repereApres(ID, 0)).toMatchObject(LIEU);
  });

  it('rend le repère une fois : le frère qui l’a vu ne le reçoit plus', () => {
    const t0 = 1_800_000_000_000;
    deposer(ID, [meta(), page()], 100, t0);
    expect(repereApres(ID, 0, t0)).toBeNull();
    designer(ID, LIEU, t0 + 10);
    const premier = repereApres(ID, 0, t0 + 20);
    expect(premier).toEqual({ numero: t0 + 10, ...LIEU });
    expect(repereApres(ID, premier!.numero, t0 + 30)).toBeNull();
    // Le suivant remplace le premier, et son numéro ne recule jamais — même
    // posé dans la même milliseconde, ou si l'horloge du serveur a reculé.
    designer(ID, { ...LIEU, noeud: 43 }, t0 + 10);
    const second = repereApres(ID, premier!.numero, t0 + 40);
    expect(second).toMatchObject({ noeud: 43 });
    expect(second!.numero).toBeGreaterThan(premier!.numero);
    designer(ID, { ...LIEU, noeud: 44 }, t0 - 5_000);
    expect(repereApres(ID, second!.numero, t0 - 4_000)).toMatchObject({ noeud: 44 });
  });

  it('laisse tomber un repère que le frère n’est pas venu chercher : l’écran a pu changer', () => {
    const t0 = 1_800_000_000_000;
    deposer(ID, [meta(), page()], 100, t0);
    designer(ID, LIEU, t0);
    expect(repereApres(ID, 0, t0 + REPERE_PERIME_MS)).not.toBeNull();
    expect(repereApres(ID, 0, t0 + REPERE_PERIME_MS + 1)).toBeNull();
  });

  it('tient les repères séparés, et les oublie avec l’écran', () => {
    deposer(ID, [meta(), page()], 100);
    deposer(AUTRE, [meta(), page()], 100);
    designer(ID, LIEU);
    expect(repereApres(AUTRE, 0)).toBeNull();
    expect(repereApres(ID, 0)).not.toBeNull();
    // Une nouvelle page entière du frère ne fait pas perdre le repère en route.
    deposer(ID, [meta(), page()], 100);
    expect(repereApres(ID, 0)).not.toBeNull();
    oublier(ID);
    expect(repereApres(ID, 0)).toBeNull();
    expect(designer(ID, LIEU)).toBe(false);
  });

  it('retrouve, dans l’écran du frère, le point touché dans le miroir réduit', () => {
    // Un écran de 1280 × 800 montré à 40 %, posé à (100, 50) chez le guide.
    const cadre = { left: 100, top: 50, width: 512, height: 320 };
    const taille = { width: 1280, height: 800 };
    expect(pointDansLeCadre({ x: 100, y: 50 }, cadre, taille)).toEqual({ x: 0, y: 0 });
    expect(pointDansLeCadre({ x: 356, y: 210 }, cadre, taille)).toEqual({ x: 640, y: 400 });
    expect(pointDansLeCadre({ x: 612, y: 370 }, cadre, taille)).toEqual({ x: 1280, y: 800 });
    // Hors du cadre, ou un cadre sans surface : rien.
    expect(pointDansLeCadre({ x: 99, y: 60 }, cadre, taille)).toBeNull();
    expect(pointDansLeCadre({ x: 300, y: 371 }, cadre, taille)).toBeNull();
    expect(pointDansLeCadre({ x: 300, y: 100 }, { ...cadre, width: 0 }, taille)).toBeNull();
    expect(pointDansLeCadre({ x: 300, y: 100 }, cadre, { width: 0, height: 0 })).toBeNull();
    // Un téléphone montré à sa taille sur un ordinateur : un point pour un point.
    expect(pointDansLeCadre({ x: 420, y: 90 }, { left: 400, top: 80, width: 375, height: 760 }, { width: 375, height: 760 })).toEqual({ x: 20, y: 10 });
  });

  it('situe le point dans l’élément, de 0 à 1, sans jamais en sortir', () => {
    const boite = { left: 200, top: 100, width: 100, height: 40 };
    expect(positionDans({ x: 250, y: 120 }, boite)).toEqual({ fx: 0.5, fy: 0.5 });
    expect(positionDans({ x: 200, y: 140 }, boite)).toEqual({ fx: 0, fy: 1 });
    expect(positionDans({ x: 10, y: 900 }, boite)).toEqual({ fx: 0, fy: 1 });
    expect(positionDans({ x: 250, y: 120 }, { ...boite, width: 0, height: 0 })).toEqual({ fx: 0.5, fy: 0.5 });
  });

  it('entoure ce qui se clique, et pose un rond ailleurs', () => {
    const boite = { left: 200, top: 100, width: 100, height: 40 };
    expect(boiteDuRepere(boite, { fx: 0.1, fy: 0.9, entier: true })).toEqual({
      left: 200 - MARGE_DU_REPERE,
      top: 100 - MARGE_DU_REPERE,
      width: 100 + 2 * MARGE_DU_REPERE,
      height: 40 + 2 * MARGE_DU_REPERE,
    });
    expect(boiteDuRepere(boite, { fx: 0.25, fy: 0.5, entier: false })).toEqual({
      left: 225 - DIAMETRE_DU_REPERE / 2,
      top: 120 - DIAMETRE_DU_REPERE / 2,
      width: DIAMETRE_DU_REPERE,
      height: DIAMETRE_DU_REPERE,
    });
    // Ce qui se clique, pour le miroir : boutons, liens, champs, et leurs rôles.
    for (const mot of ['button', 'a[href]', 'input', 'select', 'textarea', 'label', '[role="button"]', '[role="tab"]']) {
      expect(SE_CLIQUE, mot).toContain(mot);
    }
  });

  it('garde l’anneau dans l’écran, et le dit sorti quand le frère a fait défiler', () => {
    const ecran = { width: 375, height: 760 };
    // Une entrée du menu collée au bord gauche : le trait rentre dans l'écran.
    expect(dansLEcran({ left: -6, top: 94, width: 227, height: 52 }, ecran)).toEqual({ left: 2, top: 94, width: 219, height: 52 });
    expect(dansLEcran({ left: 300, top: 740, width: 100, height: 60 }, ecran)).toEqual({ left: 300, top: 740, width: 73, height: 18 });
    expect(dansLEcran({ left: 20, top: 30, width: 100, height: 40 }, ecran)).toEqual({ left: 20, top: 30, width: 100, height: 40 });
    // Sorti par le haut, par le bas, ou réduit à moins qu'un trait : plus rien à entourer.
    expect(dansLEcran({ left: 20, top: -200, width: 100, height: 40 }, ecran)).toBeNull();
    expect(dansLEcran({ left: 20, top: 900, width: 100, height: 40 }, ecran)).toBeNull();
    expect(dansLEcran({ left: 20, top: -35, width: 100, height: 40 }, ecran)).toBeNull();
  });

  it('pose l’étiquette sous l’anneau, au-dessus faute de place, jamais hors de l’écran', () => {
    const ecran = { width: 375, height: 760 };
    const mot = { width: 160, height: 28 };
    // Dessous, centrée.
    expect(placeDeLEtiquette({ left: 100, top: 100, width: 120, height: 50 }, mot, ecran)).toEqual({ left: 80, top: 158 });
    // Contre le bord droit, puis le gauche : elle reste entière.
    expect(placeDeLEtiquette({ left: 300, top: 100, width: 70, height: 50 }, mot, ecran).left).toBe(375 - 160 - 8);
    expect(placeDeLEtiquette({ left: 2, top: 100, width: 40, height: 50 }, mot, ecran).left).toBe(8);
    // Tout en bas : elle passe au-dessus.
    expect(placeDeLEtiquette({ left: 100, top: 700, width: 120, height: 50 }, mot, ecran)).toEqual({ left: 80, top: 664 });
    // Un anneau qui prend tout l'écran : dessous n'existe pas, dessus non plus — elle reste dans l'écran.
    const pleine = placeDeLEtiquette({ left: 2, top: 2, width: 371, height: 756 }, mot, ecran);
    expect(pleine.top).toBeGreaterThanOrEqual(8);
    expect(pleine.top + mot.height).toBeLessThanOrEqual(760 - 8);
    // Une étiquette plus large que l'écran ne part pas à gauche du bord.
    expect(placeDeLEtiquette({ left: 100, top: 100, width: 120, height: 50 }, { width: 500, height: 28 }, ecran).left).toBe(8);
  });

  it('chez le guide, ôte la marque du clic quand l’anneau de CE repère paraît dans le miroir', () => {
    // Pas d'anneau au clic, puis un : c'est le sien.
    expect(anneauArrive(0, 412)).toBe(true);
    // Toujours rien : la marque reste.
    expect(anneauArrive(0, 0)).toBe(false);
    // L'anneau du repère précédent est encore là : ce n'est pas le sien.
    expect(anneauArrive(412, 412)).toBe(false);
    // Il s'efface avant que le nouveau n'arrive : la marque reste encore.
    expect(anneauArrive(412, 0)).toBe(false);
    // Le nouvel anneau porte un numéro neuf.
    expect(anneauArrive(412, 431)).toBe(true);
    // Sans anneau, la marque ne dure pas plus qu'un repère chez le frère, et couvre le retour du miroir.
    expect(MARQUE_MS).toBeGreaterThanOrEqual(3_000);
    expect(MARQUE_MS).toBeLessThanOrEqual(6_000);
  });
});

describe('guidage : désigner n’est pas agir', () => {
  const PARTAGE = source('src/components/accompagnants/guidage/EcranPartage.tsx');
  const MIROIR = source('src/components/accompagnants/guidage/MiroirDEcran.tsx');
  // Le déroulé des routes est commun aux deux commissions depuis la migration
  // 0155 (`lib/guidage-serveur.ts`) ; chaque fichier de route n'y choisit que
  // son espace. `guidage-emploi.test.ts` éprouve ces routes en les appelant.
  const SERVEUR = source('src/lib/guidage-serveur.ts');
  const ROUTE = SERVEUR.slice(SERVEUR.indexOf('async function poserUnRepere('));
  const ROUTE_ECRAN = SERVEUR.slice(
    SERVEUR.indexOf('async function deposerLEcran('),
    SERVEUR.indexOf('async function lireLEcran('),
  );
  const STYLES = source('src/app/globals.css');

  it('la route du repère vérifie la session, puis que l’appelant guide bien ce partage accepté', () => {
    expect(source('src/app/api/accompagnants/guidage/repere/route.ts')).toContain(
      "export const POST = routesDuGuidage('accompagnants').poserUnRepere;",
    );
    expect(SERVEUR).toContain("guidage: 'accompagnants_guidage',");
    const session = ROUTE.indexOf('supabase.auth.getUser()');
    const droit = ROUTE.indexOf('supabase.rpc(f.guidage');
    const pose = ROUTE.indexOf('designer(ecranDe(guidage.id)');
    expect(session).toBeGreaterThan(0);
    expect(droit).toBeGreaterThan(session);
    expect(pose).toBeGreaterThan(droit);
    expect(ROUTE).toContain("guidage.id !== lu.data.id || guidage.cote !== 'guide' || guidage.etat !== 'accepte'");
    // Sous la session, donc sous la RLS : jamais la clé de service.
    expect(SERVEUR).not.toContain('supabaseAdmin');
    expect(ROUTE).toContain('PoseDeRepere.safeParse');
    // Seul le frère de ce partage reçoit le repère, avec son envoi d'écran.
    expect(source('src/app/api/accompagnants/guidage/ecran/route.ts')).toContain(
      'export const POST = routes.deposerLEcran;',
    );
    expect(ROUTE_ECRAN.indexOf('repereApres(ecranDe(guidage.id)')).toBeGreaterThan(
      ROUTE_ECRAN.indexOf("guidage.cote !== 'frere'"),
    );
  });

  it('chez le frère, le repère ne prend aucun clic et n’en déclenche aucun', () => {
    for (const classe of ['.accompagnants-repere {', '.accompagnants-repere-mot {']) {
      const regle = STYLES.slice(STYLES.indexOf(classe), STYLES.indexOf('}', STYLES.indexOf(classe)));
      expect(regle, classe).toContain('pointer-events: none');
    }
    // Ni clic, ni saisie, ni focus commandés par ce qui arrive du guide.
    expect(PARTAGE).not.toMatch(/\.click\(\)|\.focus\(\)|dispatchEvent|\.submit\(\)|\.value\s*=/);
    // Ce qui arrive est validé avant d'être dessiné, et le nom vient du guidage, pas de l'envoi.
    expect(PARTAGE).toContain('lireRepere(resultat.repere)');
    expect(PARTAGE).toContain('cible instanceof Element && cible.isConnected');
    expect(PARTAGE).toContain('qui={guidage.prenom?.trim() || nomDe(guidage)}');
    expect(PARTAGE).toContain('{qui} vous montre ici');
    // Il s'efface seul, et au clic du frère.
    expect(PARTAGE).toContain('setTimeout(effacer, REPERE_MS)');
    expect(PARTAGE).toContain("document.addEventListener('pointerdown', effacer, true)");
  });

  it('la fenêtre de demande dit, avant l’accord, qu’un repère pourra montrer où cliquer', () => {
    expect(PARTAGE).toContain('Un repère pourra vous montrer où cliquer : personne ne clique à votre place.');
  });

  it('chez le guide, le cadre reste inerte : le clic désigne, il ne traverse pas', () => {
    const scene = STYLES.slice(STYLES.indexOf('.accompagnants-miroir-scene {'));
    expect(scene.slice(0, scene.indexOf('}'))).toContain('pointer-events: none');
    expect(MIROIR).toContain("boiteDuMiroir?.addEventListener('click', designer)");
    // Sous l'adresse de l'espace où l'on guide : `/api/accompagnants/guidage`, par défaut.
    expect(MIROIR).toContain('fetch(`${adresse}/repere`');
    expect(MIROIR).not.toMatch(/enableInteract|\.click\(\)|dispatchEvent/);
    expect(MIROIR).toContain('UNSAFE_replayCanvas: false');
  });

  it('chez le guide, une ligne dit ce que fait un clic dans le miroir', () => {
    const ONGLET = source('src/components/accompagnants/guidage/OngletGuider.tsx');
    const consigne = ONGLET.indexOf('Cliquez dans son écran pour lui montrer où cliquer.');
    // Sous le titre du miroir, avant le miroir.
    expect(consigne).toBeGreaterThan(ONGLET.indexOf('<h2>Écran de {nomDe(partage)}</h2>'));
    expect(consigne).toBeLessThan(ONGLET.indexOf('<MiroirDEcran'));
  });

  it('chez le guide, la marque du clic est dans sa page : elle ne prend aucun clic et n’envoie rien de plus', () => {
    const regle = STYLES.slice(STYLES.indexOf('.accompagnants-miroir-marque {'));
    expect(regle.slice(0, regle.indexOf('}'))).toContain('pointer-events: none');
    // Posée au clic, hors du cadre rejoué : rrweb ne la connaît pas.
    expect(MIROIR.indexOf('className="accompagnants-miroir-marque"')).toBeGreaterThan(
      MIROIR.indexOf('className="accompagnants-miroir-scene"'),
    );
    // Un seul envoi par clic : le repère. La marque n'en ajoute pas.
    expect(MIROIR.match(/fetch\(/g)?.length).toBe(2);
    // Ôtée quand l'anneau du frère paraît, seule sinon, et si le repère n'est pas parti.
    expect(MIROIR).toContain('if (anneauArrive(avant, anneauDuMiroir())) oter(laMienne)');
    expect(MIROIR).toContain('setTimeout(() => oter(laMienne), MARQUE_MS)');
    expect(MIROIR).toContain('if (!r.ok || resultat.pose !== true) perdu()');
    expect(MIROIR).toContain('.catch(perdu)');
  });
});
