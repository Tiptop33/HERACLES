import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  EntrerEnVisio,
  estPleine,
  estUnCompte,
  estUneSalle,
  grillePour,
  initialesDuNom,
  libelleDeLaSalle,
  lireLeLaissezPasser,
  lireLesCodes,
  lireLesPresents,
  lireLesSalles,
  lireMonEntree,
  nomDuFrere,
  nomSurLeServeurVideo,
  phraseDEchecDEntree,
  phraseDePresence,
  phraseDeSortie,
  phraseDuSouciDAppareil,
  PLACES_PAR_SALLE,
  presentsAvecMoi,
  placesPour,
  publicDeLaSalle,
  qualitePour,
  quiEstALEcran,
  raisonDEchec,
  SALLES_DE_VISIO,
  VALIDITE_DU_LAISSEZ_PASSER_S,
  type AuTableau,
  type PresentEnVisio,
} from '../src/lib/accompagnants-visio';
import {
  FRAICHEUR_MS,
  laissezPasser,
  oublierLaPresence,
  presenceDansLesSalles,
  reglagesDeVisio,
  signer,
  visioInstallee,
  type ReglagesDeVisio,
} from '../src/lib/accompagnants-visio-serveur';
import {
  annoncerLaReunion,
  demanderAEntrer,
  reunionEnCours,
  suivreLaReunion,
  tenirLaPorte,
} from '../src/lib/accompagnants-visio-reunion';
import { DEPARTEMENTS_ACCOMPAGNANTS } from '../src/lib/accompagnants';

const PAUL = 'aaaaaaaa-0000-4000-8000-000000000001';
const LEA = 'aaaaaaaa-0000-4000-8000-000000000002';
const MARC = 'aaaaaaaa-0000-4000-8000-000000000003';

const frere = (id: string, nom: string, a_photo = false): PresentEnVisio => ({ id, nom, a_photo });

/** Ce qu'un jeton porte, lu sans passer par le module testé. */
function lireJeton(jeton: string): { entete: Record<string, unknown>; charge: Record<string, unknown>; signature: string } {
  const [entete, charge, signature] = jeton.split('.');
  const lire = (partie: string) => JSON.parse(Buffer.from(partie, 'base64url').toString('utf8'));
  return { entete: lire(entete), charge: lire(charge), signature };
}

describe('les salles de visio', () => {
  it('sont la commission, puis une par département, dans l’ordre de l’écran', () => {
    expect(SALLES_DE_VISIO).toEqual(['commission', ...Object.keys(DEPARTEMENTS_ACCOMPAGNANTS)]);
    expect(SALLES_DE_VISIO.map(libelleDeLaSalle)).toEqual([
      'Commission',
      'Gironde',
      'Landes',
      'Lot-et-Garonne',
      'Pays Basque',
      'Béarn',
    ]);
  });

  it('ne reconnaît que ses codes, à la casse près', () => {
    expect(estUneSalle('commission')).toBe(true);
    expect(estUneSalle('64pb')).toBe(true);
    for (const autre of ['COMMISSION', '75', '', ' 33', null, undefined, 33, {}]) expect(estUneSalle(autre)).toBe(false);
  });

  it('dit à qui chaque salle s’ouvre', () => {
    expect(publicDeLaSalle('commission')).toMatch(/Tous les frères/);
    expect(publicDeLaSalle('40')).toMatch(/département/);
  });

  it('porte un nom propre sur le serveur vidéo, sans collision entre salles', () => {
    const noms = SALLES_DE_VISIO.map(nomSurLeServeurVideo);
    expect(noms).toContain('accompagnants-commission');
    expect(noms).toContain('accompagnants-64pb');
    expect(new Set(noms).size).toBe(SALLES_DE_VISIO.length);
  });

  it('valide la demande d’entrée', () => {
    expect(EntrerEnVisio.safeParse({ salle: '33' }).success).toBe(true);
    for (const corps of [{ salle: '75' }, { salle: 'accompagnants-33' }, { salle: null }, {}, null, 'commission']) {
      const lu = EntrerEnVisio.safeParse(corps);
      expect(lu.success).toBe(false);
    }
    // En français, quoi qu'on envoie : la phrase part telle quelle vers l'écran.
    const message = (corps: unknown) => {
      const lu = EntrerEnVisio.safeParse(corps);
      return lu.success ? '' : lu.error.issues[0]?.message;
    };
    expect(message({ salle: 'ailleurs' })).toBe('Salle inconnue.');
    expect(message({})).toBe('Salle inconnue.');
    expect(message(null)).toBe('Demande invalide.');
    expect(message('commission')).toBe('Demande invalide.');
  });
});

describe('la lecture tolérante', () => {
  it('lit les salles que la base ouvre, dans son ordre, sans doublon ni inconnue', () => {
    expect(lireLesCodes([{ code: 'commission' }, { code: '40' }, { code: '40' }, { code: '75' }, null, 'x'])).toEqual([
      'commission',
      '40',
    ]);
    expect(lireLesCodes(['33', '64b'])).toEqual(['33', '64b']);
    for (const rien of [null, undefined, {}, 'commission', 3]) expect(lireLesCodes(rien)).toEqual([]);
  });

  it('lit la ligne de qui entre, ou rien', () => {
    expect(lireMonEntree([{ profil_id: PAUL, prenom: 'Paul', nom: 'Parrain', a_photo: true }])).toEqual({
      id: PAUL,
      nom: 'Paul Parrain',
      a_photo: true,
    });
    expect(lireMonEntree({ profil_id: PAUL, prenom: null, nom: null, a_photo: null })).toEqual({
      id: PAUL,
      nom: 'Un frère',
      a_photo: false,
    });
    for (const rien of [[], null, undefined, [{ prenom: 'Paul' }], [{ profil_id: 'pas-un-identifiant' }], 'x']) {
      expect(lireMonEntree(rien)).toBeNull();
    }
  });

  it('ne prend pour un compte qu’un identifiant de compte', () => {
    expect(estUnCompte(PAUL)).toBe(true);
    expect(estUnCompte(PAUL.toUpperCase())).toBe(true);
    // Rien d'autre ne doit entrer dans l'adresse d'une photo, ni compter parmi les frères.
    for (const autre of ['', 'paul', `${PAUL}/../x`, ` ${PAUL}`, `${PAUL}?taille=2`, 'EG_enregistreur', null, undefined, 7, {}]) {
      expect(estUnCompte(autre)).toBe(false);
    }
  });

  it('compose le nom et les initiales', () => {
    expect(nomDuFrere({ prenom: ' Léa ', nom: 'Landes' })).toBe('Léa Landes');
    expect(nomDuFrere({ prenom: '', nom: 'Landes' })).toBe('Landes');
    expect(nomDuFrere({})).toBe('Un frère');
    expect(initialesDuNom('Léa Landes')).toBe('LL');
    expect(initialesDuNom('jean-marc de la tour')).toBe('JD');
    expect(initialesDuNom('Élodie')).toBe('É');
    expect(initialesDuNom('  ')).toBe('?');
  });

  it('lit les présents que le serveur vidéo liste : des comptes, une fois chacun, par nom', () => {
    const reponse = {
      participants: [
        { identity: PAUL, name: 'Paul Parrain', state: 'ACTIVE', attributes: { photo: '1' } },
        { identity: LEA, name: 'Léa Landes', state: 'JOINED', attributes: { photo: '0' } },
        { identity: LEA, name: 'Léa Landes', state: 'ACTIVE' },
        { identity: MARC, name: 'Marc', state: 'DISCONNECTED' },
        { identity: 'heracles', name: 'un intrus', state: 'ACTIVE' },
        { identity: '../../etc', name: 'un chemin', state: 'ACTIVE' },
        { name: 'sans identité' },
        null,
      ],
    };
    expect(lireLesPresents(reponse)).toEqual([frere(LEA, 'Léa Landes'), frere(PAUL, 'Paul Parrain', true)]);
    expect(lireLesPresents({ participants: [{ identity: PAUL, name: '  ' }] })).toEqual([frere(PAUL, 'Un frère')]);
    for (const rien of [null, {}, { participants: 'x' }, [], 'x']) expect(lireLesPresents(rien)).toEqual([]);
  });

  it('lit ce que la route des salles rend à l’écran', () => {
    const lu = lireLesSalles({
      salles: [
        { code: 'commission', presents: [frere(PAUL, 'Paul Parrain', true), { id: 'x', nom: 'intrus' }, null] },
        { code: '33', presents: null },
        { code: '33', presents: [] },
        { code: 'ailleurs', presents: [] },
        { code: '40' },
      ],
    });
    expect(lu).toEqual([
      { code: 'commission', presents: [frere(PAUL, 'Paul Parrain', true)] },
      { code: '33', presents: null },
      { code: '40', presents: null },
    ]);
    for (const rien of [null, {}, { salles: 'x' }, []]) expect(lireLesSalles(rien)).toEqual([]);
  });

  it('lit le laissez-passer, ou rien s’il est mal formé', () => {
    const bon = { url: 'wss://exemple.invalid/livekit', jeton: 'a.b.c', salle: '33', moi: frere(PAUL, 'Paul Parrain') };
    expect(lireLeLaissezPasser(bon)).toEqual(bon);
    expect(lireLeLaissezPasser({ ...bon, url: 'ws://127.0.0.1:7880' })?.url).toBe('ws://127.0.0.1:7880');
    for (const mauvais of [
      null,
      {},
      { ...bon, url: 'https://exemple.invalid' },
      { ...bon, url: 'javascript:alert(1)' },
      { ...bon, jeton: 'pas-un-jeton' },
      { ...bon, salle: '75' },
      { ...bon, moi: { id: 'x', nom: 'Paul' } },
      { ...bon, moi: null },
    ]) {
      expect(lireLeLaissezPasser(mauvais)).toBeNull();
    }
  });
});

describe('les phrases de l’écran', () => {
  const foule = (n: number) => Array.from({ length: n }, (_, i) => frere(`aaaaaaaa-0000-4000-8000-${String(i).padStart(12, '0')}`, `Frère ${i}`));

  it('disent qui est en réunion, en nombre', () => {
    expect(phraseDePresence(null)).toBe('Présence indisponible pour l’instant.');
    expect(phraseDePresence([])).toBe('Personne pour l’instant.');
    expect(phraseDePresence(foule(1))).toBe('1 frère en réunion.');
    expect(phraseDePresence(foule(7))).toBe('7 frères en réunion.');
    expect(phraseDePresence(foule(PLACES_PAR_SALLE))).toBe(`Salle pleine : ${PLACES_PAR_SALLE} frères en réunion.`);
  });

  it('comptent tout de suite parmi les présents le frère qui vient d’entrer', () => {
    const [moi, lui] = foule(2);
    expect(presentsAvecMoi([], moi)).toEqual([moi]);
    expect(phraseDePresence(presentsAvecMoi([], moi))).toBe('1 frère en réunion.');
    // Par nom, comme le reste de la liste ; et une fois seulement.
    expect(presentsAvecMoi([lui], moi)).toEqual([moi, lui]);
    expect(presentsAvecMoi([lui, moi], moi)).toEqual([lui, moi]);
    // Sans savoir qui l'on est, ou sans présence connue, rien ne s'invente.
    expect(presentsAvecMoi([lui], undefined)).toEqual([lui]);
    expect(presentsAvecMoi(null, moi)).toBeNull();
  });

  it('savent quand la salle est pleine', () => {
    expect(estPleine(null)).toBe(false);
    expect(estPleine(foule(PLACES_PAR_SALLE - 1))).toBe(false);
    expect(estPleine(foule(PLACES_PAR_SALLE))).toBe(true);
  });

  it('expliquent une sortie qu’on n’a pas voulue', () => {
    expect(phraseDeSortie('DUPLICATE_IDENTITY')).toMatch(/autre appareil/);
    expect(phraseDeSortie('PARTICIPANT_REMOVED')).toMatch(/sorti de la réunion/);
    expect(phraseDeSortie('SERVER_SHUTDOWN')).toMatch(/redémarre/);
    expect(phraseDeSortie('ROOM_DELETED')).toMatch(/redémarre/);
    expect(phraseDeSortie(undefined)).toBe('La connexion à la réunion est perdue.');
    expect(phraseDeSortie('SIGNAL_CLOSE')).toBe('La connexion à la réunion est perdue.');
  });

  it('expliquent une entrée qui échoue alors que le laissez-passer était délivré', () => {
    expect(phraseDEchecDEntree('NotAllowed')).toMatch(/a refusé l’entrée/);
    // Le serveur a répondu sans ouvrir (il redémarre, ou la salle vient de se
    // remplir) : la connexion du frère n'y est pour rien, on ne l'en accuse pas.
    for (const ferme of ['WebSocket', 'LeaveRequest']) {
      expect(phraseDEchecDEntree(ferme)).toBe('Le serveur vidéo n’a pas ouvert la salle. Réessayez dans un instant.');
    }
    // Rien n'a répondu : là, c'est peut-être elle.
    for (const muet of ['ServerUnreachable', 'ServiceNotFound', 'Timeout']) {
      expect(phraseDEchecDEntree(muet)).toBe('Le serveur vidéo ne répond pas. Vérifiez votre connexion, puis réessayez.');
    }
    // La salle a répondu, la liaison vidéo ne s'établit pas : c'est le réseau du frère.
    expect(phraseDEchecDEntree('InternalError', 'could not establish pc connection')).toMatch(/autre réseau/);
    expect(phraseDEchecDEntree('InternalError', 'PeerConnection failed')).toMatch(/autre réseau/);
    // Sans cet indice, on ne l'accuse pas.
    const vague = 'L’entrée dans la salle a échoué. Réessayez dans un instant.';
    expect(phraseDEchecDEntree('InternalError', 'autre chose')).toBe(vague);
    expect(phraseDEchecDEntree('InternalError')).toBe(vague);
    expect(phraseDEchecDEntree('Cancelled')).toBe(vague);
    expect(phraseDEchecDEntree(undefined, 'could not establish pc connection')).toBe(vague);
  });

  it('lisent la cause d’une entrée refusée à son numéro, pas à son nom', () => {
    // L'énumération de la bibliothèque vidéo, telle qu'elle se lit dans les deux sens.
    const noms = { 0: 'NotAllowed', 1: 'ServerUnreachable', 4: 'LeaveRequest', 6: 'WebSocket' };
    // Ce qu'elle rend quand la salle ne s'ouvre pas : le nom d'un serveur
    // injoignable, le numéro de la vraie cause.
    expect(raisonDEchec({ reason: 6, reasonName: 'ServerUnreachable' }, noms)).toBe('WebSocket');
    expect(raisonDEchec({ reason: 0, reasonName: 'ServerUnreachable' }, noms)).toBe('NotAllowed');
    expect(raisonDEchec({ reason: 1, reasonName: 'ServerUnreachable' }, noms)).toBe('ServerUnreachable');
    // Un numéro que l'énumération ne connaît pas, ou pas d'énumération : le nom, faute de mieux.
    expect(raisonDEchec({ reason: 42, reasonName: 'InternalError' }, noms)).toBe('InternalError');
    expect(raisonDEchec({ reason: 6, reasonName: 'ServerUnreachable' })).toBe('ServerUnreachable');
    // Une erreur qui n'est pas de la bibliothèque (le réseau, par exemple) n'a pas de cause à lire.
    expect(raisonDEchec(new TypeError('Failed to fetch'), noms)).toBeUndefined();
    expect(raisonDEchec(null, noms)).toBeUndefined();
    expect(raisonDEchec('panne', noms)).toBeUndefined();
    // De bout en bout : la salle pleine ne se lit plus « vérifiez votre connexion ».
    expect(phraseDEchecDEntree(raisonDEchec({ reason: 6, reasonName: 'ServerUnreachable' }, noms)!)).toBe(
      'Le serveur vidéo n’a pas ouvert la salle. Réessayez dans un instant.',
    );
  });

  it('expliquent un micro, une caméra ou un partage qui ne démarre pas', () => {
    expect(phraseDuSouciDAppareil('micro', 'NotAllowedError')).toMatch(/^Le micro est bloqué par le navigateur\. Autorisez-le/);
    expect(phraseDuSouciDAppareil('camera', 'NotAllowedError')).toMatch(
      /^La caméra est bloquée par le navigateur\. Autorisez-la/,
    );
    expect(phraseDuSouciDAppareil('micro', 'NotFoundError')).toBe('Aucun micro n’a été trouvé sur cet appareil.');
    expect(phraseDuSouciDAppareil('camera', 'NotFoundError')).toBe('Aucune caméra n’a été trouvée sur cet appareil.');
    expect(phraseDuSouciDAppareil('camera', 'NotReadableError')).toMatch(/autre application/);
    expect(phraseDuSouciDAppareil('micro', undefined)).toBe('Le micro n’a pas démarré. Réessayez.');
    // Renoncer au choix de l'écran n'est pas une panne.
    expect(phraseDuSouciDAppareil('ecran', 'NotAllowedError')).toBeNull();
    expect(phraseDuSouciDAppareil('ecran', 'AbortError')).toBe('Le partage d’écran n’a pas démarré.');
    expect(phraseDuSouciDAppareil('ecran', 'Autre')).toBe('Le partage d’écran n’a pas démarré. Réessayez.');
  });
});

describe('la taille de la fenêtre', () => {
  it('donne quatre vignettes à la fenêtre ordinaire, neuf à la fenêtre agrandie, aucune à la barre', () => {
    expect(placesPour('ordinaire', false)).toBe(4);
    expect(placesPour('agrandie', false)).toBe(9);
    expect(placesPour('reduite', false)).toBe(0);
    expect(placesPour('reduite', true)).toBe(0);
  });

  it('ne garde qu’une bande de quatre vignettes quand un écran partagé tient la scène', () => {
    expect(placesPour('ordinaire', true)).toBe(4);
    expect(placesPour('agrandie', true)).toBe(4);
  });

  it('demande d’autant moins d’image que les vignettes sont nombreuses', () => {
    expect(qualitePour(1, 'agrandie', false)).toBe('haute');
    expect(qualitePour(2, 'agrandie', false)).toBe('moyenne');
    expect(qualitePour(4, 'agrandie', false)).toBe('moyenne');
    expect(qualitePour(5, 'agrandie', false)).toBe('basse');
    expect(qualitePour(9, 'agrandie', false)).toBe('basse');
    expect(qualitePour(1, 'ordinaire', false)).toBe('moyenne');
    expect(qualitePour(2, 'ordinaire', false)).toBe('basse');
    expect(qualitePour(4, 'ordinaire', false)).toBe('basse');
  });

  it('demande l’image la plus légère aux caméras quand un écran partagé tient la scène', () => {
    expect(qualitePour(1, 'agrandie', true)).toBe('basse');
    expect(qualitePour(4, 'ordinaire', true)).toBe('basse');
  });
});

describe('qui est à l’écran', () => {
  const f = (id: string, plus: Partial<AuTableau> = {}): AuTableau => ({ id, camera: false, aParle: 0, moi: false, ...plus });

  it('n’affiche personne sans place', () => {
    expect(quiEstALEcran([], [f('a')], 0)).toEqual([]);
    expect(quiEstALEcran(['a'], [f('a')], -1)).toEqual([]);
  });

  it('donne une vignette à chacun quand il y a la place, dans l’ordre d’arrivée', () => {
    expect(quiEstALEcran([], [f('a'), f('b'), f('c')], 4)).toEqual(['a', 'b', 'c']);
  });

  it('garde chacun à sa place d’un tour à l’autre, et retire qui est parti', () => {
    expect(quiEstALEcran(['c', 'a', 'b'], [f('a'), f('b'), f('c')], 4)).toEqual(['c', 'a', 'b']);
    expect(quiEstALEcran(['c', 'a', 'b'], [f('a'), f('b'), f('d')], 4)).toEqual(['a', 'b', 'd']);
    // Une liste d'avant qui se répète ne dédouble personne.
    expect(quiEstALEcran(['a', 'a', 'b'], [f('a'), f('b')], 4)).toEqual(['a', 'b']);
  });

  it('remplit les places libres par les caméras, puis par qui vient de parler', () => {
    const freres = [f('a'), f('b', { aParle: 50 }), f('c', { camera: true }), f('d', { camera: true, aParle: 10 })];
    expect(quiEstALEcran([], freres, 3)).toEqual(['d', 'c', 'b']);
  });

  it('fait passer une caméra allumée devant une caméra éteinte', () => {
    const avant = ['a', 'b'];
    const freres = [f('a', { aParle: 100 }), f('b', { aParle: 5 }), f('c', { camera: true })];
    // « b » s'est tu depuis le plus longtemps : il cède sa place, « a » ne bouge pas.
    expect(quiEstALEcran(avant, freres, 2)).toEqual(['a', 'c']);
  });

  it('à caméras égales, fait entrer qui vient de parler à la place de qui s’est tu depuis le plus longtemps', () => {
    const avant = ['a', 'b', 'c'];
    const freres = [
      f('a', { camera: true, aParle: 300 }),
      f('b', { camera: true, aParle: 100 }),
      f('c', { camera: true, aParle: 200 }),
      f('d', { camera: true, aParle: 250 }),
    ];
    expect(quiEstALEcran(avant, freres, 3)).toEqual(['a', 'd', 'c']);
    // Qui n'a rien dit de plus récent n'entre pas : l'écran ne danse pas.
    const calme = freres.map((x) => (x.id === 'd' ? { ...x, aParle: 50 } : x));
    expect(quiEstALEcran(avant, calme, 3)).toEqual(['a', 'b', 'c']);
  });

  it('ne retire jamais sa propre image quand sa caméra est allumée', () => {
    const avant = ['a', 'b'];
    const freres = [
      f('a', { camera: true, aParle: 300 }),
      f('b', { camera: true, aParle: 200 }),
      f('moi', { camera: true, moi: true }),
      f('d', { camera: true, aParle: 400 }),
    ];
    // J'entre à la place du moins récent ; puis « d », qui vient de parler, prend la place de « a »
    // — pas la mienne, alors que je n'ai rien dit.
    const ecran = quiEstALEcran(avant, freres, 2);
    expect(ecran).toContain('moi');
    expect(ecran).toEqual(['d', 'moi']);
    expect(quiEstALEcran(ecran, freres, 2)).toEqual(['d', 'moi']);
  });

  it('laisse sa propre vignette céder quand sa caméra est éteinte', () => {
    const freres = [f('moi', { moi: true }), f('a', { camera: true }), f('b', { camera: true })];
    expect(quiEstALEcran(['moi', 'a'], freres, 2)).toEqual(['b', 'a']);
  });

  it('tient à vingt-cinq dans neuf vignettes, sans boucler', () => {
    const freres = Array.from({ length: 25 }, (_, i) => f(`f${i}`, { camera: i % 2 === 0, aParle: i }));
    const ecran = quiEstALEcran([], freres, 9);
    expect(ecran).toHaveLength(9);
    expect(new Set(ecran).size).toBe(9);
    // Rien que des caméras allumées : il y en a treize pour neuf places.
    expect(ecran.every((id) => freres.find((x) => x.id === id)?.camera)).toBe(true);
    // Stable : rejoué sans changement, l'écran ne bouge pas.
    expect(quiEstALEcran(ecran, freres, 9)).toEqual(ecran);
  });
});

describe('la grille des vignettes', () => {
  it('prend toute la place pour une seule vignette', () => {
    expect(grillePour(1, 400, 300)).toEqual({ colonnes: 1, lignes: 1 });
  });

  it('met deux vignettes côte à côte dans un cadre large, l’une sous l’autre dans un cadre haut', () => {
    expect(grillePour(2, 800, 300)).toEqual({ colonnes: 2, lignes: 1 });
    expect(grillePour(2, 360, 640)).toEqual({ colonnes: 1, lignes: 2 });
  });

  it('range quatre vignettes en carré et neuf en trois par trois', () => {
    expect(grillePour(4, 400, 300)).toEqual({ colonnes: 2, lignes: 2 });
    expect(grillePour(9, 1200, 900)).toEqual({ colonnes: 3, lignes: 3 });
  });

  it('s’adapte à un écran de poche tenu debout', () => {
    // Deux par deux, et non quatre bandeaux qui couperaient le front et le menton.
    expect(grillePour(4, 360, 560)).toEqual({ colonnes: 2, lignes: 2 });
    expect(grillePour(6, 360, 620)).toEqual({ colonnes: 2, lignes: 3 });
    // À neuf, deux colonnes de vignettes couchées (180 × 124) valent mieux que trois colonnes étroites.
    expect(grillePour(9, 360, 620)).toEqual({ colonnes: 2, lignes: 5 });
  });

  it('suit le rapport qu’on lui demande', () => {
    // Pour des images larges (un écran partagé en 16/9), deux l'une sous l'autre plutôt que côte à côte.
    expect(grillePour(2, 800, 600, 16 / 9)).toEqual({ colonnes: 1, lignes: 2 });
    expect(grillePour(2, 800, 600)).toEqual({ colonnes: 2, lignes: 1 });
  });

  it('donne toujours assez de cases, et une grille même sans mesure', () => {
    for (let n = 1; n <= 9; n++) {
      const { colonnes, lignes } = grillePour(n, 640, 360);
      expect(colonnes * lignes).toBeGreaterThanOrEqual(n);
      expect(colonnes * (lignes - 1)).toBeLessThan(n);
    }
    expect(grillePour(0, 400, 300)).toEqual({ colonnes: 1, lignes: 1 });
    expect(grillePour(3, 0, 0)).toEqual({ colonnes: 1, lignes: 1 });
    expect(grillePour(3, Number.NaN, 300)).toEqual({ colonnes: 1, lignes: 1 });
  });
});

describe('les réglages de la visio', () => {
  const complet = { VISIO_URL: 'wss://exemple.invalid/livekit', VISIO_CLE: 'cle', VISIO_SECRET: 'secret' };

  it('n’existent que si les trois variables sont là', () => {
    expect(reglagesDeVisio(complet)).toEqual({
      url: 'wss://exemple.invalid/livekit',
      adresseHttp: 'https://exemple.invalid/livekit',
      cle: 'cle',
      secret: 'secret',
    });
    expect(visioInstallee(complet)).toBe(true);
    for (const manque of ['VISIO_URL', 'VISIO_CLE', 'VISIO_SECRET'] as const) {
      expect(reglagesDeVisio({ ...complet, [manque]: '' })).toBeNull();
      expect(reglagesDeVisio({ ...complet, [manque]: '   ' })).toBeNull();
      expect(reglagesDeVisio({ ...complet, [manque]: undefined })).toBeNull();
    }
    expect(visioInstallee({})).toBe(false);
  });

  it('retirent la barre finale, et admettent `ws:` pour un poste de développement', () => {
    expect(reglagesDeVisio({ ...complet, VISIO_URL: ' wss://exemple.invalid/livekit/ ' })?.url).toBe(
      'wss://exemple.invalid/livekit',
    );
    expect(reglagesDeVisio({ ...complet, VISIO_URL: 'ws://127.0.0.1:7880' })?.adresseHttp).toBe('http://127.0.0.1:7880');
  });

  it('refusent une adresse qui n’en est pas une', () => {
    for (const adresse of [
      'exemple.invalid',
      'https://exemple.invalid',
      'wss://exemple.invalid/livekit?jeton=1',
      'wss://exemple.invalid/#x',
      'wss://qui:secret@exemple.invalid',
      'wss://',
    ]) {
      expect(reglagesDeVisio({ ...complet, VISIO_URL: adresse })).toBeNull();
    }
  });
});

describe('le laissez-passer', () => {
  const reglages: ReglagesDeVisio = {
    url: 'wss://exemple.invalid/livekit',
    adresseHttp: 'https://exemple.invalid/livekit',
    cle: 'la-cle',
    secret: 'un-secret-de-test-qui-ne-sert-nulle-part',
  };
  const INSTANT = Date.UTC(2026, 11, 14, 21, 0, 0);

  it('est un JWT signé en HS256 avec le secret', () => {
    const jeton = signer({ a: 1, texte: 'Béarn — Élodie' }, reglages.secret);
    const [entete, charge, signature] = jeton.split('.');
    expect(lireJeton(jeton).entete).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(lireJeton(jeton).charge).toEqual({ a: 1, texte: 'Béarn — Élodie' });
    // Recalculé ici, sans le module : même signature.
    expect(signature).toBe(createHmac('sha256', reglages.secret).update(`${entete}.${charge}`).digest('base64url'));
    // Un autre secret signe autrement ; et rien dans le jeton n'est le secret.
    expect(signer({ a: 1 }, 'autre').split('.')[2]).not.toBe(signer({ a: 1 }, reglages.secret).split('.')[2]);
    expect(Buffer.from(charge, 'base64url').toString('utf8')).not.toContain(reglages.secret);
    expect(jeton).not.toMatch(/[+/=]/);
  });

  it('ouvre UNE salle, cinq minutes, au nom que la base connaît', () => {
    const { charge } = lireJeton(laissezPasser(reglages, '64pb', frere(PAUL, 'Paul Parrain', true), INSTANT));
    expect(charge.iss).toBe('la-cle');
    expect(charge.sub).toBe(PAUL);
    expect(charge.name).toBe('Paul Parrain');
    expect(charge.attributes).toEqual({ photo: '1' });
    expect(charge.nbf).toBe(INSTANT / 1000);
    expect(charge.exp).toBe(INSTANT / 1000 + VALIDITE_DU_LAISSEZ_PASSER_S);
    expect(VALIDITE_DU_LAISSEZ_PASSER_S).toBe(300);
    expect(charge.video).toEqual({
      room: 'accompagnants-64pb',
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishSources: ['camera', 'microphone', 'screen_share'],
      canPublishData: false,
      canUpdateOwnMetadata: false,
    });
  });

  it('ne donne aucun pouvoir sur la salle ni sur le serveur vidéo', () => {
    const { charge } = lireJeton(laissezPasser(reglages, 'commission', frere(LEA, 'Léa Landes'), INSTANT));
    const video = charge.video as Record<string, unknown>;
    for (const pouvoir of ['roomAdmin', 'roomCreate', 'roomList', 'roomRecord', 'ingressAdmin', 'hidden', 'recorder', 'agent']) {
      expect(video[pouvoir]).toBeUndefined();
    }
    expect(charge.attributes).toEqual({ photo: '0' });
    expect(charge.metadata).toBeUndefined();
  });
});

describe('la présence dans les salles', () => {
  const reglages: ReglagesDeVisio = {
    url: 'wss://exemple.invalid/livekit',
    adresseHttp: 'https://exemple.invalid/livekit',
    cle: 'la-cle',
    secret: 'un-secret-de-test-qui-ne-sert-nulle-part',
  };
  const INSTANT = Date.UTC(2026, 11, 14, 21, 0, 0);

  type Appel = { adresse: string; init: RequestInit };
  /** Un serveur vidéo de théâtre : il note ce qu'on lui demande et répond ce qu'on lui a dit. */
  function serveur(repondre: (salle: string) => Response | Promise<Response>) {
    const appels: Appel[] = [];
    const lire = (async (adresse: RequestInfo | URL, init?: RequestInit) => {
      appels.push({ adresse: String(adresse), init: init ?? {} });
      return repondre(JSON.parse(String(init?.body)).room);
    }) as typeof fetch;
    return { appels, lire };
  }
  const liste = (...presents: { identity: string; name: string }[]) =>
    new Response(JSON.stringify({ participants: presents.map((p) => ({ ...p, state: 'ACTIVE' })) }), { status: 200 });

  beforeEach(() => oublierLaPresence());

  it('demande chaque salle au serveur vidéo, avec un jeton qui ne vaut que pour elle, trente secondes', async () => {
    const { appels, lire } = serveur((salle) =>
      salle === 'accompagnants-33' ? liste({ identity: PAUL, name: 'Paul Parrain' }) : liste(),
    );
    const presence = await presenceDansLesSalles(reglages, ['commission', '33'], { maintenant: INSTANT, lire });
    expect(presence.get('commission')).toEqual([]);
    expect(presence.get('33')).toEqual([frere(PAUL, 'Paul Parrain')]);

    expect(appels).toHaveLength(2);
    for (const { adresse, init } of appels) {
      expect(adresse).toBe('https://exemple.invalid/livekit/twirp/livekit.RoomService/ListParticipants');
      expect(init.method).toBe('POST');
      const entetes = init.headers as Record<string, string>;
      expect(entetes['Content-Type']).toBe('application/json');
      const { charge, signature } = lireJeton(entetes.Authorization.replace(/^Bearer /, ''));
      const [e, c] = entetes.Authorization.replace(/^Bearer /, '').split('.');
      expect(signature).toBe(createHmac('sha256', reglages.secret).update(`${e}.${c}`).digest('base64url'));
      expect(charge.iss).toBe('la-cle');
      expect(charge.exp).toBe(INSTANT / 1000 + 30);
      // Le droit de lire CETTE salle, et rien d'autre.
      expect(charge.video).toEqual({ room: JSON.parse(String(init.body)).room, roomAdmin: true });
    }
  });

  it('garde la réponse quelques secondes, puis redemande', async () => {
    const { appels, lire } = serveur(() => liste({ identity: PAUL, name: 'Paul Parrain' }));
    await presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT, lire });
    await presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT + FRAICHEUR_MS - 1, lire });
    expect(appels).toHaveLength(1);
    const apres = await presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT + FRAICHEUR_MS, lire });
    expect(appels).toHaveLength(2);
    expect(apres.get('33')).toEqual([frere(PAUL, 'Paul Parrain')]);
    // Une autre salle n'est pas servie par la mémoire de la première.
    await presenceDansLesSalles(reglages, ['40'], { maintenant: INSTANT + FRAICHEUR_MS, lire });
    expect(appels).toHaveLength(3);
  });

  it('ne pose qu’une question quand plusieurs frères regardent en même temps', async () => {
    const { appels, lire } = serveur(async () => {
      await new Promise((r) => setTimeout(r, 5));
      return liste({ identity: LEA, name: 'Léa Landes' });
    });
    const [a, b, c] = await Promise.all([
      presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT, lire }),
      presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT + 10, lire }),
      presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT + 20, lire }),
    ]);
    expect(appels).toHaveLength(1);
    for (const presence of [a, b, c]) expect(presence.get('33')).toEqual([frere(LEA, 'Léa Landes')]);
  });

  it('rend « indisponible » — jamais « personne » — quand le serveur vidéo se tait ou refuse', async () => {
    const muet = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect((await presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT, lire: muet })).get('33')).toBeNull();

    for (const statut of [401, 404, 500, 502]) {
      oublierLaPresence();
      const { lire } = serveur(() => new Response('non', { status: statut }));
      expect((await presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT, lire })).get('33')).toBeNull();
    }

    oublierLaPresence();
    const { lire: illisible } = serveur(() => new Response('<html>', { status: 200 }));
    expect((await presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT, lire: illisible })).get('33')).toBeNull();
  });

  it('ne s’acharne pas sur un serveur muet : la panne aussi est gardée quelques secondes', async () => {
    let essais = 0;
    const muet = (async () => {
      essais++;
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    await presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT, lire: muet });
    await presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT + 1000, lire: muet });
    expect(essais).toBe(1);
    await presenceDansLesSalles(reglages, ['33'], { maintenant: INSTANT + FRAICHEUR_MS, lire: muet });
    expect(essais).toBe(2);
  });

  it('ne demande rien quand aucune salle n’est ouverte', async () => {
    const { appels, lire } = serveur(() => liste());
    expect((await presenceDansLesSalles(reglages, [], { maintenant: INSTANT, lire })).size).toBe(0);
    expect(appels).toHaveLength(0);
  });
});

describe('ce que l’onglet et la fenêtre se disent', () => {
  beforeEach(() => annoncerLaReunion(null));

  it('n’annonce aucune réunion au départ', () => {
    expect(reunionEnCours()).toBeNull();
  });

  it('prévient les abonnés quand la réunion change, et seulement alors', () => {
    let fois = 0;
    const fin = suivreLaReunion(() => fois++);
    annoncerLaReunion({ salle: '33', etat: 'entree' });
    expect(reunionEnCours()).toEqual({ salle: '33', etat: 'entree' });
    const meme = reunionEnCours();
    // La même annonce ne réveille personne, et rend le même objet.
    annoncerLaReunion({ salle: '33', etat: 'entree' });
    expect(reunionEnCours()).toBe(meme);
    expect(fois).toBe(1);
    annoncerLaReunion({ salle: '33', etat: 'reunion' });
    annoncerLaReunion(null);
    expect(fois).toBe(3);
    fin();
    annoncerLaReunion({ salle: '40', etat: 'reunion' });
    expect(fois).toBe(3);
  });

  it('fait entrer par la porte que tient la fenêtre, et dit quand il n’y en a pas', () => {
    expect(demanderAEntrer('33')).toBe(false);
    const entrees: string[] = [];
    const lacher = tenirLaPorte((salle) => entrees.push(salle));
    expect(demanderAEntrer('64b')).toBe(true);
    expect(entrees).toEqual(['64b']);
    // Une fenêtre remplacée par une autre ne retire pas la porte de la nouvelle.
    const autres: string[] = [];
    const lacherLAutre = tenirLaPorte((salle) => autres.push(salle));
    lacher();
    expect(demanderAEntrer('40')).toBe(true);
    expect(autres).toEqual(['40']);
    lacherLAutre();
    expect(demanderAEntrer('40')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// L'installation (infra/) et l'application : deux mondes que rien ne compile
// ensemble. Ce qui doit rester d'accord entre eux est tenu ici.
// ---------------------------------------------------------------------------

describe('l’installation tient avec l’application', () => {
  const depot = join(__dirname, '..', '..', '..');
  const lire = (chemin: string) => readFileSync(join(depot, chemin), 'utf8');
  const script = lire('infra/essai/installer-visio.sh');
  const composition = lire('infra/docker-compose.visio.yml');
  const reglage = (nom: string) => new RegExp(`^${nom}=(.+)$`, 'm').exec(script)?.[1];

  it('le serveur vidéo accorde autant de places que l’application', () => {
    // L'application refuse la personne de trop, en clair ; le serveur vidéo
    // n'est que le filet. Une limite plus basse chez lui refuserait sans phrase.
    expect(reglage('PLACES')).toBe(String(PLACES_PAR_SALLE));
    expect(script).toContain('max_participants: $PLACES');
  });

  it('les trois réglages que le script pose sont ceux que l’application lit, et ils lui parviennent', () => {
    const application = lire('infra/docker-compose.prod.yml');
    const garde = /GARDE_COURRIEL="\$\(grep -E '\^\(([^)]+)\)=\.'/.exec(lire('infra/essai/deployer.sh'))?.[1].split('|');
    for (const nom of ['VISIO_URL', 'VISIO_CLE', 'VISIO_SECRET']) {
      expect(script).toContain(`regler "$f" ${nom} `);
      // La composition de l'application les transmet à son conteneur…
      expect(application).toContain(`${nom}: \${${nom}:-}`);
      // … et `deployer.sh`, qui réécrit `.env.essai`, ne les perd pas.
      expect(garde).toContain(nom);
    }
    // L'adresse que le script écrit est de celles que l'application accepte.
    expect(script).toContain('regler "$f" VISIO_URL "wss://$APP/livekit"');
    expect(
      reglagesDeVisio({ VISIO_URL: 'wss://exemple.invalid/livekit', VISIO_CLE: 'heracles0123456789ab', VISIO_SECRET: 'a'.repeat(64) }),
    ).toMatchObject({ adresseHttp: 'https://exemple.invalid/livekit' });
    // La dernière vérification du script interroge le serveur vidéo comme l'application.
    expect(script).toContain('url.replace(/^ws/, "http") + "/twirp/livekit.RoomService/ListRooms"');
  });

  it('le chemin /livekit/ est le même pour l’application, Traefik et Nginx', () => {
    expect(composition).toContain('PathPrefix(`/livekit/`)');
    expect(composition).toContain('stripprefix.prefixes=/livekit"');
    expect(script).toContain('location /livekit/ {');
    // La barre finale de proxy_pass retire le préfixe, comme le fait Traefik.
    expect(script).toContain('proxy_pass http://127.0.0.1:$PORT_SIGNAL/;');
    // Le laissez-passer voyage dans l'adresse : Nginx ne l'écrit pas dans son journal.
    expect(/location \/livekit\/ \{[\s\S]*?access_log off;[\s\S]*?\n\}/.test(script)).toBe(true);
  });

  it('les ports que le script annonce sont ceux que la composition publie', () => {
    const [signal, tcp, udp] = ['PORT_SIGNAL', 'PORT_TCP', 'PORT_UDP'].map(reglage);
    expect([signal, tcp, udp]).toEqual(['7880', '7881', '7882']);
    // L'entrée dans les salles ne sort pas de la machine : la façade la sert.
    expect(composition).toContain(`"127.0.0.1:${signal}:${signal}/tcp"`);
    expect(composition).toContain(`loadbalancer.server.port=${signal}"`);
    // L'image et le son, eux, sont publics : ce sont les deux ports à ouvrir.
    expect(composition).toContain(`"${tcp}:${tcp}/tcp"`);
    expect(composition).toContain(`"${udp}:${udp}/udp"`);
  });

  it('le script et la composition parlent du même conteneur, dans son propre projet', () => {
    expect(composition).toContain(`name: ${reglage('PROJET_VISIO')}`);
    expect(composition).toContain(`container_name: ${reglage('CONTENEUR')}`);
    // Un projet à part : `down --remove-orphans` d'une mise en ligne ne l'emporte pas.
    expect(reglage('PROJET_VISIO')).not.toBe('heracles-essai-web');
    expect(lire('infra/essai/mettre-a-jour.sh')).not.toContain('heracles-visio');
  });

  it('la ligne que Nginx inclut est celle que le script cherche et celle du modèle', () => {
    const inclusion = 'include /etc/nginx/heracles-visio*.conf;';
    expect(lire('infra/nginx/heracles.conf.example')).toContain(`    ${inclusion}\n\n    location / {\n`);
    expect(script).toContain(`print "    ${inclusion}"`);
    // Le fichier que le script écrit répond au motif de la ligne.
    expect(reglage('INCLUS_NGINX')).toBe('/etc/nginx/heracles-visio.conf');
  });

  it('le serveur vidéo est épinglé et bridé', () => {
    // Une étiquette se redéplace ; une empreinte, non.
    expect(composition).toMatch(/image: livekit\/livekit-server:v\d+\.\d+\.\d+@sha256:[0-9a-f]{64}\n/);
    expect(composition).toContain('read_only: true');
    expect(composition).toMatch(/cap_drop:\n\s+- ALL\n/);
    expect(composition).toContain('no-new-privileges:true');
    // Le secret vit dans un fichier en 600, jamais dans la composition ni dans ses étiquettes.
    expect(composition).not.toMatch(/SECRET/);
  });

  it('aucun secret dans les exemples : les trois réglages y sont vides', () => {
    for (const exemple of ['.env.example', 'apps/web/.env.example']) {
      const contenu = lire(exemple);
      for (const nom of ['VISIO_URL', 'VISIO_CLE', 'VISIO_SECRET']) {
        expect(contenu, `${exemple} : ${nom}`).toMatch(new RegExp(`^${nom}=$`, 'm'));
      }
    }
  });
});

// ---------------------------------------------------------------------------
// La documentation : c'est elle que suit la personne qui installe la visio sur
// le serveur. Une commande ou un port qui y différerait du script ne se verrait
// qu'au moment de s'en servir.
// ---------------------------------------------------------------------------

describe('la documentation dit ce que fait le code', () => {
  const depot = join(__dirname, '..', '..', '..');
  const lire = (chemin: string) => readFileSync(join(depot, chemin), 'utf8');
  const script = lire('infra/essai/installer-visio.sh');
  const doc = lire('docs/visio.md');
  const reglage = (nom: string) => new RegExp(`^${nom}=(.+)$`, 'm').exec(script)?.[1];

  it('la commande d’installation est celle de l’en-tête du script, et son retrait aussi', () => {
    const commande = `sudo ${reglage('DEPOT_AUTO')}/infra/essai/installer-visio.sh`;
    expect(script).toContain(`#   ${commande}\n`);
    expect(script).toContain(`#   ${commande} --retirer\n`);
    expect(doc).toContain(`\n${commande}\n`);
    expect(doc).toContain(`\n  ${commande} --retirer\n`);
    // Le journal bavard se demande par le réglage que le script lit.
    expect(script).toContain('JOURNAL="${HERACLES_VISIO_JOURNAL:-warn}"');
    expect(doc).toContain(`\n  sudo HERACLES_VISIO_JOURNAL=info ${reglage('DEPOT_AUTO')}/infra/essai/installer-visio.sh\n`);
    expect(doc).toContain('HERACLES_VISIO_IP=<adresse IPv4>');
    expect(script).toContain('ADRESSE="${HERACLES_VISIO_IP:-}"');
  });

  it('les deux ports à ouvrir sont ceux du script, et les places celles de l’onglet', () => {
    expect(doc).toContain(`| ${reglage('PORT_TCP')} | TCP |`);
    expect(doc).toContain(`| ${reglage('PORT_UDP')} | UDP |`);
    expect(doc).toContain(`« Salle pleine : ${PLACES_PAR_SALLE} frères en réunion. »`);
    expect(phraseDePresence(Array.from({ length: PLACES_PAR_SALLE }, (_, i) => ({ id: String(i), nom: 'x', a_photo: false })))).toBe(
      `Salle pleine : ${PLACES_PAR_SALLE} frères en réunion.`,
    );
    // Le laissez-passer : cinq minutes, dans le code comme dans la page.
    expect(VALIDITE_DU_LAISSEZ_PASSER_S).toBe(5 * 60);
    expect(doc.replace(/\s+/g, ' ')).toContain('qui ouvre une salle, une seule, pendant cinq minutes');
  });

  it('les sections que le code et le registre citent existent', () => {
    // La composition du serveur vidéo renvoie à cette section pour ce que portent ses journaux.
    expect(lire('infra/docker-compose.visio.yml')).toContain('docs/visio.md, « Ce que le serveur vidéo retient »');
    expect(doc).toContain('\n## Ce que le serveur vidéo retient\n');
    const registre = lire('docs/rgpd/registre-des-traitements.md');
    expect(registre).toContain('\n## 5 duodecies. La commission Accompagnants : la visio des frères\n');
    expect(registre).toContain('`docs/visio.md`, « Les garde-fous »');
    expect(doc).toContain('\n## Les garde-fous\n');
    expect(registre).toContain('`docs/visio.md`, « Ce que le serveur vidéo retient »');
  });
});
