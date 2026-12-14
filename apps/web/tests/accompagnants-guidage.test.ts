import { beforeEach, describe, expect, it } from 'vitest';
import {
  ENVOI_MAX_EVENEMENTS,
  EnvoiDEcran,
  estVivant,
  GesteDeGuidage,
  initialesDe,
  lireGuidage,
  lireLaSuite,
  nomDe,
  phraseDeFinPourLeFrere,
  phraseDeFinPourLeGuide,
  TYPE_INSTANTANE,
  TYPE_META,
  type Evenement,
  type Guidage,
} from '../src/lib/accompagnants-guidage';
import {
  debutDuDernierInstantane,
  deposer,
  lire,
  MUET_APRES_MS,
  OUBLI_APRES_MS,
  oublier,
  TAMPON_MAX_OCTETS,
  viderLeRelais,
} from '../src/lib/accompagnants-guidage-relais';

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
