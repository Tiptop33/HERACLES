'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Participant, RemoteTrackPublication, Room, Track } from 'livekit-client';
import {
  estUnCompte,
  grillePour,
  initialesDuNom,
  libelleDeLaSalle,
  lireLeLaissezPasser,
  phraseDEchecDEntree,
  phraseDeSortie,
  phraseDuSouciDAppareil,
  placesPour,
  qualitePour,
  quiEstALEcran,
  raisonDEchec,
  type PresentEnVisio,
  type QualiteVideo,
  type SalleDeVisio,
  type TailleDeFenetre,
} from '@/lib/accompagnants-visio';
import { annoncerLaReunion, tenirLaPorte } from '@/lib/accompagnants-visio-reunion';
import { SIGNAL_FENETRE_FLOTTANTE } from '@/lib/aide/signaux';
import PhotoDuParrain from '../PhotoDuParrain';
import { Agrandir, Camera, Ecran, Micro, Reduire, Retrecir, Rouvrir, Sortie } from './Pictos';

/** La bibliothèque vidéo, chargée à la première entrée en réunion seulement. */
type Bibliotheque = typeof import('livekit-client');

/** Un frère en réunion, tel que la fenêtre le montre. */
type Frere = {
  /** L'identifiant de son compte : c'est son identité en réunion. */
  id: string;
  nom: string;
  aPhoto: boolean;
  /** C'est le frère qui regarde. */
  moi: boolean;
  micro: boolean;
  camera: boolean;
  /** Il partage son écran. */
  ecran: boolean;
  parle: boolean;
  /** L'instant (ms) où il a parlé pour la dernière fois ; 0 s'il n'a rien dit. */
  aParle: number;
  /** L'instant (ms) de son entrée : l'ordre des vignettes à l'arrivée. */
  arrive: number;
  /** L'image de sa caméra, quand elle est allumée et reçue. */
  image: Track | null;
  /** Son écran, quand il le partage et qu'il est reçu. */
  partage: Track | null;
  /** Sa voix — jamais la sienne propre : on ne s'entend pas soi-même. */
  voix: Track | null;
};

/** Où en est la fenêtre. Fermée, elle n'affiche rien et ne fait rien. */
type Phase =
  | { etat: 'fermee' }
  | { etat: 'entree'; salle: SalleDeVisio }
  | { etat: 'reunion'; salle: SalleDeVisio; moi: PresentEnVisio }
  | { etat: 'sortie'; salle: SalleDeVisio; phrase: string; revenir: boolean };

/** Ce que la réunion donne à voir : qui est là, qui a une vignette, qui partage son écran. */
type Vue = { freres: Frere[]; ecran: string[]; partageur: string | null };
const VUE_VIDE: Vue = { freres: [], ecran: [], partageur: null };

type Appareil = 'micro' | 'camera' | 'ecran';
type Position = { x: number; y: number };

/** L'écart minimal avec les bords de l'écran, quand on déplace la fenêtre. */
const MARGE = 16;
/** En deçà de cette largeur — celle d'un téléphone —, la fenêtre ne flotte plus : elle occupe l'écran. */
const ECRAN_ETROIT = '(max-width: 46rem)';
/** Les frères sans vignette montrés en photo, en marge ; au-delà, un nombre. */
const PORTRAITS_EN_MARGE = 10;

const ADRESSE_DU_JETON = '/api/accompagnants/visio/jeton';

const surEcranEtroit = () => window.matchMedia?.(ECRAN_ETROIT).matches ?? false;

/** La position, ramenée dans l'écran : la fenêtre y reste entière. */
function bornee(p: Position, largeur: number, hauteur: number): Position {
  const maxX = Math.max(MARGE, window.innerWidth - largeur - MARGE);
  const maxY = Math.max(MARGE, window.innerHeight - hauteur - MARGE);
  return { x: Math.min(Math.max(MARGE, p.x), maxX), y: Math.min(Math.max(MARGE, p.y), maxY) };
}

const parArrivee = (a: Frere, b: Frere) => a.arrive - b.arrive || a.id.localeCompare(b.id);

/**
 * La fenêtre de la réunion en visio des frères (demande du 14 décembre 2026,
 * migration 0154, `docs/visio.md`). Posée sur tout l'espace ACCOMPAGNANTS,
 * hors du corps de page : elle reste ouverte, et la réunion continue, quand on
 * passe d'un onglet à l'autre — c'est fait pour consulter un dossier en
 * parlant. Quitter l'espace, ou recharger la page, fait quitter la réunion.
 *
 * Elle n'affiche rien tant qu'on n'a pas touché « Rejoindre » dans l'onglet
 * « Visio ». Flottante et non modale, à trois tailles :
 *
 *   * ordinaire — à droite, sous le titre de l'écran, déplaçable par sa
 *     barre ; quatre vignettes. L'onglet « Visio » lui fait de la place tant
 *     qu'on ne l'a pas déplacée (`globals.css`) ;
 *   * agrandie — tout le contenu, à côté du menu ; neuf vignettes ;
 *   * réduite — une barre rangée en bas de l'écran, avec le chat et l'aide :
 *     on entend, on ne voit plus, et le serveur vidéo n'envoie plus aucune
 *     image.
 *
 * Sur un téléphone, « ordinaire » occupe l'écran et « agrandie » n'existe pas.
 *
 * Ce qui tient à la confidentialité et à la charge du serveur, partagé :
 *
 *   * on entre micro et caméra coupés ; rien ne part tant qu'on ne l'a pas
 *     demandé, et la barre réduite montre toujours ce qui part ;
 *   * la fenêtre ne reçoit que les images qu'elle montre, à la finesse de leur
 *     vignette (`qualitePour`) ; onglet du navigateur caché, plus aucune ;
 *   * le navigateur ne parle qu'à notre serveur vidéo : aucun serveur tiers
 *     n'est interrogé pour établir la liaison (`iceServers` vide) ;
 *   * rien n'est enregistré, ici comme sur le serveur.
 */
export default function FenetreDeVisio() {
  const [phase, setPhase] = useState<Phase>({ etat: 'fermee' });
  const [taille, setTaille] = useState<TailleDeFenetre>('ordinaire');
  const [vue, setVue] = useState<Vue>(VUE_VIDE);
  // La liaison a faibli : la bibliothèque la reprend seule, on le dit.
  const [reprise, setReprise] = useState(false);
  // Le navigateur attend un geste pour diffuser le son (Safari, surtout).
  const [sonBloque, setSonBloque] = useState(false);
  // Le micro, la caméra ou le partage n'a pas démarré : pourquoi.
  const [souci, setSouci] = useState<string | null>(null);
  // L'appareil en train de s'allumer ou de s'éteindre : son bouton attend.
  const [occupe, setOccupe] = useState<Appareil | null>(null);
  // `null` tant qu'on ne l'a pas déplacée : la fenêtre naît à droite, par le CSS.
  const [position, setPosition] = useState<Position | null>(null);
  // Devant ou derrière le chat et l'aide, qui s'ouvrent du même côté.
  const [devant, setDevant] = useState(true);
  // La hauteur du bandeau du guidage (0150), quand il est là : on lui laisse sa place.
  const [bandeau, setBandeau] = useState(0);

  const fenetre = useRef<HTMLDivElement>(null);
  const prise = useRef<Position | null>(null);
  const salle = useRef<Room | null>(null);
  const lk = useRef<Bibliotheque | null>(null);
  // Le numéro de l'entrée en cours : une réponse qui arrive après qu'on a
  // quitté, ou changé de salle, ne doit plus rien toucher.
  const essai = useRef(0);
  // Ce que les rappels de la salle lisent : l'état du moment, pas celui du
  // rendu où ils ont été posés.
  const phaseCourante = useRef<Phase>({ etat: 'fermee' });
  const tailleCourante = useRef<TailleDeFenetre>('ordinaire');
  // Le clavier suit la fenêtre : ce qu'il doit rejoindre au prochain rendu.
  const boutonReduire = useRef<HTMLButtonElement>(null);
  const boutonRouvrir = useRef<HTMLButtonElement>(null);
  const clavierVers = useRef<'fenetre' | 'rouvrir' | 'reduire' | null>(null);
  const estDevant = useRef(true);
  // Qui avait une vignette au tour d'avant : l'écran ne doit pas danser.
  const aLEcran = useRef<string[]>([]);
  const relecture = useRef<ReturnType<typeof setTimeout> | null>(null);

  // -------------------------------------------------------------------------
  // Lire la salle : qui est là, qui a une vignette — et ne recevoir que cela
  // -------------------------------------------------------------------------

  const lireLaSalle = useCallback(() => {
    relecture.current = null;
    const room = salle.current;
    const LK = lk.current;
    if (!room || !LK || phaseCourante.current.etat !== 'reunion') return;
    const { Track: Piste, VideoQuality } = LK;

    const lire = (p: Participant, moi: boolean): Frere => {
      const camera = p.isCameraEnabled;
      const ecran = p.isScreenShareEnabled;
      return {
        id: p.identity,
        nom: p.name?.trim() || 'Un frère',
        aPhoto: p.attributes.photo === '1',
        moi,
        micro: p.isMicrophoneEnabled,
        camera,
        ecran,
        parle: p.isSpeaking,
        aParle: p.lastSpokeAt?.getTime() ?? 0,
        arrive: p.joinedAt?.getTime() ?? 0,
        image: camera ? (p.getTrackPublication(Piste.Source.Camera)?.videoTrack ?? null) : null,
        partage: ecran ? (p.getTrackPublication(Piste.Source.ScreenShare)?.videoTrack ?? null) : null,
        voix: moi ? null : (p.getTrackPublication(Piste.Source.Microphone)?.audioTrack ?? null),
      };
    };
    const distants = [...room.remoteParticipants.values()].filter((p) => estUnCompte(p.identity));
    const freres = [lire(room.localParticipant, true), ...distants.map((p) => lire(p, false)).sort(parArrivee)];

    // L'écran partagé : celui d'un autre d'abord — le sien, on l'a sous les yeux.
    const partageur = freres.find((f) => f.ecran && !f.moi) ?? freres.find((f) => f.ecran) ?? null;
    const dimension = tailleCourante.current;
    const places = placesPour(dimension, partageur !== null);
    const ecran = quiEstALEcran(aLEcran.current, freres, places);
    // Réduite, la fenêtre n'a plus de vignettes ; on garde qui y était, pour
    // les retrouver à leur place en la rouvrant.
    if (places > 0) aLEcran.current = ecran;

    // Ne recevoir que ce qui se voit, à la finesse de sa vignette.
    const rienAVoir = places === 0 || document.visibilityState === 'hidden';
    const qualites = { basse: VideoQuality.LOW, moyenne: VideoQuality.MEDIUM, haute: VideoQuality.HIGH };
    const regler = (image: RemoteTrackPublication | undefined, voulue: boolean, qualite: QualiteVideo) => {
      if (!image || !image.isDesired) return;
      if (image.isEnabled !== voulue) image.setEnabled(voulue);
      if (voulue && image.videoQuality !== qualites[qualite]) image.setVideoQuality(qualites[qualite]);
    };
    const qualite = qualitePour(ecran.length, dimension, partageur !== null);
    for (const p of distants) {
      regler(p.getTrackPublication(Piste.Source.Camera), !rienAVoir && ecran.includes(p.identity), qualite);
      regler(p.getTrackPublication(Piste.Source.ScreenShare), !rienAVoir && partageur?.id === p.identity, 'haute');
    }

    setVue({ freres, ecran, partageur: partageur?.id ?? null });
  }, []);

  // Les événements de la salle arrivent par rafales (vingt frères, trois
  // pistes chacun) : une seule lecture pour toute la rafale.
  const relire = useCallback(() => {
    if (relecture.current === null) relecture.current = setTimeout(lireLaSalle, 0);
  }, [lireLaSalle]);

  // -------------------------------------------------------------------------
  // Entrer, sortir
  // -------------------------------------------------------------------------

  const passerA = useCallback((nouvelle: Phase) => {
    phaseCourante.current = nouvelle;
    setPhase(nouvelle);
    annoncerLaReunion(
      nouvelle.etat === 'reunion'
        ? { salle: nouvelle.salle, etat: 'reunion', moi: nouvelle.moi }
        : nouvelle.etat === 'entree'
          ? { salle: nouvelle.salle, etat: 'entree' }
          : null,
    );
  }, []);

  const changerDeTaille = useCallback(
    (nouvelle: TailleDeFenetre) => {
      // Le bouton qu'on vient d'actionner disparaît avec l'ancienne taille : le
      // clavier, s'il était dans la fenêtre, passe à celui qui le remplace —
      // sans quoi il retombait en haut de la page.
      if (fenetre.current?.contains(document.activeElement)) {
        if (nouvelle === 'reduite') clavierVers.current = 'rouvrir';
        else if (tailleCourante.current === 'reduite') clavierVers.current = 'reduire';
      }
      tailleCourante.current = nouvelle;
      setTaille(nouvelle);
      relire();
      // La fenêtre a changé de dimensions : elle reste entière dans l'écran.
      requestAnimationFrame(() =>
        setPosition((p) => {
          const boite = fenetre.current?.getBoundingClientRect();
          return p && boite ? bornee(p, boite.width, boite.height) : p;
        }),
      );
    },
    [relire],
  );

  // Passer devant le chat et l'aide. Sur un téléphone, la fenêtre ouverte les
  // recouvre entièrement : ils se referment en l'entendant, plutôt que de
  // rester ouverts dessous — le chat y marquerait « lus » des messages que
  // personne ne voit.
  const passerDevant = useCallback(() => {
    estDevant.current = true;
    setDevant(true);
    if (tailleCourante.current !== 'reduite' && surEcranEtroit()) {
      window.dispatchEvent(new CustomEvent(SIGNAL_FENETRE_FLOTTANTE, { detail: 'visio' }));
    }
  }, []);

  /** Lâcher la salle en cours, sans rien afficher : la suite dit quoi montrer. */
  const lacherLaSalle = useCallback(() => {
    if (relecture.current !== null) clearTimeout(relecture.current);
    relecture.current = null;
    const room = salle.current;
    salle.current = null;
    if (!room) return;
    // Sans attendre : la porte est déjà refermée de notre côté. Ce que la salle
    // dira encore en se fermant n'est plus écouté (`vivant`, à l'entrée).
    void room.disconnect().catch(() => {});
  }, []);

  const remettreAZero = useCallback(() => {
    aLEcran.current = [];
    setVue(VUE_VIDE);
    setReprise(false);
    setSonBloque(false);
    setSouci(null);
    setOccupe(null);
  }, []);

  const quitter = useCallback(() => {
    essai.current += 1;
    clavierVers.current = null;
    lacherLaSalle();
    remettreAZero();
    passerA({ etat: 'fermee' });
  }, [lacherLaSalle, remettreAZero, passerA]);

  /** La réunion s'arrête sans qu'on l'ait voulu : la fenêtre se rouvre pour le dire. */
  const sortir = useCallback(
    (laSalle: SalleDeVisio, phrase: string, revenir: boolean) => {
      essai.current += 1;
      lacherLaSalle();
      remettreAZero();
      if (tailleCourante.current !== 'ordinaire') changerDeTaille('ordinaire');
      passerA({ etat: 'sortie', salle: laSalle, phrase, revenir });
    },
    [lacherLaSalle, remettreAZero, changerDeTaille, passerA],
  );

  const entrer = useCallback(
    async (laSalle: SalleDeVisio) => {
      const avant = phaseCourante.current;
      // Le clavier suit : le bouton « Rejoindre » qu'on vient d'actionner se
      // grise le temps d'entrer, et le clavier se perdrait avec lui.
      clavierVers.current = 'fenetre';
      // Déjà dans cette salle, ou en train d'y entrer : la fenêtre se rouvre, c'est tout.
      if ((avant.etat === 'reunion' || avant.etat === 'entree') && avant.salle === laSalle) {
        if (tailleCourante.current === 'reduite') changerDeTaille('ordinaire');
        passerDevant();
        // Rien ne change peut-être à l'écran : la fenêtre est là, on y va tout de suite.
        clavierVers.current = null;
        fenetre.current?.focus({ preventScroll: true });
        return;
      }
      const numero = (essai.current += 1);
      const perime = () => numero !== essai.current;
      lacherLaSalle();
      remettreAZero();
      if (tailleCourante.current === 'reduite') changerDeTaille('ordinaire');
      passerA({ etat: 'entree', salle: laSalle });
      passerDevant();

      try {
        // 1. Le laissez-passer : la route vérifie la session, puis la base dit
        //    si cette salle s'ouvre à ce frère.
        const r = await fetch(ADRESSE_DU_JETON, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ salle: laSalle }),
        });
        const corps = await r.json().catch(() => ({}));
        if (perime()) return;
        if (!r.ok) {
          const phrase = typeof corps.erreur === 'string' ? corps.erreur : 'La salle est indisponible. Réessayez dans un instant.';
          // Une salle fermée à ce frère le restera ; une session expirée demande de se reconnecter.
          sortir(laSalle, phrase, r.status !== 403 && r.status !== 401);
          return;
        }
        const passe = lireLeLaissezPasser(corps);
        if (!passe) {
          sortir(laSalle, 'La salle est indisponible. Réessayez dans un instant.', true);
          return;
        }

        // 2. La bibliothèque vidéo : chargée ici, et nulle part ailleurs dans HERACLES.
        const LK = lk.current ?? (await import('livekit-client'));
        lk.current = LK;
        if (perime()) return;
        if (!LK.isBrowserSupported()) {
          sortir(laSalle, 'Ce navigateur ne permet pas la visio. Mettez-le à jour, ou essayez avec un autre.', false);
          return;
        }

        // 3. La salle. Rien ne part à l'entrée : ni micro, ni caméra.
        const room = new LK.Room({
          // Ce que la fenêtre reçoit est réglé ici, à la main (`lireLaSalle`).
          adaptiveStream: false,
          // Une finesse que personne ne regarde n'est pas envoyée.
          dynacast: true,
          disconnectOnPageLeave: true,
          stopLocalTrackOnUnpublish: true,
          videoCaptureDefaults: { resolution: LK.VideoPresets.h540.resolution },
          publishDefaults: {
            simulcast: true,
            videoSimulcastLayers: [LK.VideoPresets.h180, LK.VideoPresets.h360],
            // Un écran partagé est fait de texte : peu d'images, mais nettes.
            screenShareEncoding: { maxBitrate: 1_000_000, maxFramerate: 8 },
          },
        });
        salle.current = room;
        // Tant qu'on n'est pas entré, une déconnexion est une entrée qui échoue :
        // `connect` la rapporte lui-même, avec sa cause exacte (le `catch`).
        let entre = false;
        // Une salle qu'on a lâchée parle encore un instant en se fermant : la
        // fenêtre ne l'écoute plus. (Ses écouteurs ne sont pas retirés d'un
        // bloc : la bibliothèque en pose aussi sur sa propre salle.)
        const vivant = (suite: () => void) => () => {
          if (!perime()) suite();
        };
        const relireSiVivant = vivant(relire);
        const E = LK.RoomEvent;
        room
          .on(E.ParticipantConnected, relireSiVivant)
          .on(E.ParticipantDisconnected, relireSiVivant)
          .on(E.ParticipantNameChanged, relireSiVivant)
          .on(E.ParticipantAttributesChanged, relireSiVivant)
          .on(E.TrackPublished, relireSiVivant)
          .on(E.TrackUnpublished, relireSiVivant)
          .on(E.TrackSubscribed, relireSiVivant)
          .on(E.TrackUnsubscribed, relireSiVivant)
          .on(E.TrackMuted, relireSiVivant)
          .on(E.TrackUnmuted, relireSiVivant)
          .on(E.LocalTrackPublished, relireSiVivant)
          .on(E.LocalTrackUnpublished, relireSiVivant)
          .on(E.ActiveSpeakersChanged, relireSiVivant)
          .on(E.Reconnecting, vivant(() => setReprise(true)))
          .on(E.SignalReconnecting, vivant(() => setReprise(true)))
          .on(
            E.Reconnected,
            vivant(() => {
              setReprise(false);
              relire();
            }),
          )
          .on(
            E.AudioPlaybackStatusChanged,
            vivant(() => {
              const retenu = !room.canPlaybackAudio;
              setSonBloque(retenu);
              // Le frère n'entend plus rien : réduite, la fenêtre se rouvre pour
              // le dire, et lui tendre le bouton qui rend le son.
              if (retenu && tailleCourante.current === 'reduite') {
                changerDeTaille('ordinaire');
                passerDevant();
              }
            }),
          )
          .on(E.Disconnected, (raison) => {
            if (perime() || !entre) return;
            sortir(laSalle, phraseDeSortie(raison === undefined ? undefined : LK.DisconnectReason[raison]), true);
          });

        await room.connect(passe.url, passe.jeton, {
          // Aucun serveur tiers : sans cette ligne, le navigateur irait demander
          // son adresse publique à un serveur de Google. Notre serveur vidéo a
          // une adresse publique, cela suffit. (À retirer le jour où un relais
          // TURN est installé : c'est lui que le serveur proposerait ici.)
          rtcConfig: { iceServers: [] },
          maxRetries: 1,
        });
        if (perime()) return;
        entre = true;
        passerA({ etat: 'reunion', salle: laSalle, moi: passe.moi });
        // Le son n'est pas « démarré » ici : hors d'un geste du frère, Safari le
        // refuserait, et la bibliothèque se croirait à tort entendue. Elle dit
        // d'elle-même si le navigateur retient le son ; le frère le rend alors
        // d'un geste (« Activer le son »).
        setSonBloque(!room.canPlaybackAudio);
        lireLaSalle();
      } catch (e) {
        if (perime()) return;
        const raison = raisonDEchec(e, lk.current?.ConnectionErrorReason);
        const message = e instanceof Error ? e.message : undefined;
        sortir(
          laSalle,
          raison ? phraseDEchecDEntree(raison, message) : 'La connexion au serveur a échoué. Réessayez dans un instant.',
          true,
        );
      }
    },
    [changerDeTaille, passerDevant, lacherLaSalle, remettreAZero, passerA, sortir, relire, lireLaSalle],
  );

  // L'onglet « Visio » entre par ici.
  useEffect(() => tenirLaPorte((laSalle) => void entrer(laSalle)), [entrer]);

  // On quitte l'espace ACCOMPAGNANTS : on quitte la réunion.
  useEffect(
    () => () => {
      essai.current += 1;
      lacherLaSalle();
      annoncerLaReunion(null);
    },
    [lacherLaSalle],
  );

  // -------------------------------------------------------------------------
  // Micro, caméra, écran
  // -------------------------------------------------------------------------

  const basculer = useCallback(
    async (quoi: Appareil) => {
      const room = salle.current;
      if (!room || phaseCourante.current.etat !== 'reunion') return;
      const numero = essai.current;
      const moi = room.localParticipant;
      setOccupe(quoi);
      setSouci(null);
      try {
        if (quoi === 'micro') await moi.setMicrophoneEnabled(!moi.isMicrophoneEnabled);
        else if (quoi === 'camera') await moi.setCameraEnabled(!moi.isCameraEnabled);
        // Sans le son de l'ordinateur : le laissez-passer ne le permet pas.
        else await moi.setScreenShareEnabled(!moi.isScreenShareEnabled, { audio: false });
      } catch (e) {
        if (numero === essai.current) setSouci(phraseDuSouciDAppareil(quoi, e instanceof Error ? e.name : undefined));
      } finally {
        if (numero === essai.current) {
          setOccupe(null);
          relire();
        }
      }
    },
    [relire],
  );

  const activerLeSon = useCallback(() => {
    const room = salle.current;
    if (!room) return;
    void room
      .startAudio()
      .catch(() => {})
      .finally(() => setSonBloque(!room.canPlaybackAudio));
  }, []);

  // -------------------------------------------------------------------------
  // La fenêtre parmi les autres
  // -------------------------------------------------------------------------

  const ouverte = phase.etat !== 'fermee';

  // L'onglet du navigateur caché, plus aucune image n'est demandée ; revenu, elles reprennent.
  useEffect(() => {
    if (!ouverte) return;
    document.addEventListener('visibilitychange', relire);
    return () => document.removeEventListener('visibilitychange', relire);
  }, [ouverte, relire]);

  // Devant ou derrière : la dernière fenêtre touchée est dessus. Touchée, la
  // réunion passe devant ; dès qu'on touche autre chose, elle repasse derrière
  // les autres fenêtres flottantes — le chat, l'aide, une fiche — qui
  // s'ouvrent du même côté de l'écran : sans cela, elle cacherait celle qu'on
  // vient d'ouvrir. Le signal couvre le chat et l'aide ouverts au clavier.
  useEffect(() => {
    if (!ouverte) return;
    const derriere = () => {
      estDevant.current = false;
      setDevant(false);
    };
    const toucher = (e: PointerEvent) => {
      const cible = e.target instanceof Node ? e.target : null;
      if (cible && fenetre.current?.contains(cible)) {
        if (!estDevant.current) passerDevant();
      } else if (estDevant.current) {
        derriere();
      }
    };
    const entendre = (e: Event) => {
      if ((e as CustomEvent<unknown>).detail !== 'visio') derriere();
    };
    window.addEventListener('pointerdown', toucher, true);
    window.addEventListener(SIGNAL_FENETRE_FLOTTANTE, entendre);
    return () => {
      window.removeEventListener('pointerdown', toucher, true);
      window.removeEventListener(SIGNAL_FENETRE_FLOTTANTE, entendre);
    };
  }, [ouverte, passerDevant]);

  // Le clavier rejoint ce qui l'attend, dès que c'est à l'écran.
  useLayoutEffect(() => {
    const vers = clavierVers.current;
    if (!vers) return;
    const cible =
      (vers === 'rouvrir' ? boutonRouvrir.current : vers === 'reduire' ? boutonReduire.current : null) ?? fenetre.current;
    if (!cible) return;
    clavierVers.current = null;
    cible.focus({ preventScroll: true });
  });

  // Le bandeau du guidage (« … voit votre écran », 0150) doit rester visible :
  // la fenêtre s'arrête au-dessus de lui, quelle que soit sa hauteur.
  useEffect(() => {
    if (!ouverte) return;
    const atelier = fenetre.current?.closest('.accompagnants-atelier');
    if (!atelier || typeof ResizeObserver === 'undefined') return;
    let suivi: ResizeObserver | null = null;
    const mesurer = () => {
      suivi?.disconnect();
      suivi = null;
      const le = atelier.querySelector<HTMLElement>(':scope > .accompagnants-partage');
      if (!le) {
        setBandeau(0);
        return;
      }
      suivi = new ResizeObserver(() => setBandeau(Math.ceil(le.getBoundingClientRect().height)));
      suivi.observe(le);
    };
    const guet = new MutationObserver(mesurer);
    guet.observe(atelier, { childList: true });
    const premier = setTimeout(mesurer, 0);
    return () => {
      clearTimeout(premier);
      guet.disconnect();
      suivi?.disconnect();
    };
  }, [ouverte]);

  // L'écran tourne, la fenêtre du navigateur rétrécit : on la ramène dedans.
  useLayoutEffect(() => {
    const ramener = () =>
      setPosition((p) => {
        const boite = fenetre.current?.getBoundingClientRect();
        return p && boite ? bornee(p, boite.width, boite.height) : p;
      });
    window.addEventListener('resize', ramener);
    return () => window.removeEventListener('resize', ramener);
  }, []);

  // « Échap », quand le clavier est dans la fenêtre agrandie : elle reprend sa
  // taille. Écoutée la première, la touche ne va pas plus loin — elle
  // n'arrête pas une visite de l'aide en cours derrière.
  useEffect(() => {
    if (taille !== 'agrandie') return;
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !fenetre.current?.contains(document.activeElement)) return;
      e.stopPropagation();
      changerDeTaille('ordinaire');
    };
    window.addEventListener('keydown', touche, true);
    return () => window.removeEventListener('keydown', touche, true);
  }, [taille, changerDeTaille]);

  // Le glisser, par la barre de titre. Pointer Events : souris, stylet, doigt.
  function saisir(e: React.PointerEvent<HTMLDivElement>) {
    // Seule la fenêtre ordinaire se déplace, et pas depuis un de ses boutons.
    if (taille !== 'ordinaire' || e.button !== 0 || (e.target as HTMLElement).closest('button') || surEcranEtroit()) return;
    const boite = fenetre.current?.getBoundingClientRect();
    if (!boite) return;
    prise.current = { x: e.clientX - boite.left, y: e.clientY - boite.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function glisser(e: React.PointerEvent<HTMLDivElement>) {
    const boite = fenetre.current?.getBoundingClientRect();
    if (!prise.current || !boite) return;
    setPosition(bornee({ x: e.clientX - prise.current.x, y: e.clientY - prise.current.y }, boite.width, boite.height));
  }

  function lacher(e: React.PointerEvent<HTMLDivElement>) {
    prise.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }

  // -------------------------------------------------------------------------
  // L'écran
  // -------------------------------------------------------------------------

  if (phase.etat === 'fermee') return null;

  const libelle = libelleDeLaSalle(phase.salle);
  const enReunion = phase.etat === 'reunion';
  const moi = vue.freres.find((f) => f.moi);
  const nombre = vue.freres.length;
  const compte = !enReunion ? '' : nombre <= 1 ? 'Vous seul' : `${nombre} frères`;
  const partageur = vue.partageur ? (vue.freres.find((f) => f.id === vue.partageur) ?? null) : null;
  const vignettes = vue.ecran.flatMap((id) => vue.freres.find((f) => f.id === id) ?? []);
  const marge = vue.freres.filter((f) => !vue.ecran.includes(f.id));
  // Le partage d'écran n'existe que sur ordinateur : les navigateurs des
  // téléphones et des tablettes ne le proposent pas.
  const partagePossible = typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  // Ce qu'un lecteur d'écran entend à chaque changement. La réunion arrêtée
  // s'annonce d'elle-même (`role="alert"`, plus bas) : on ne la dit pas deux fois.
  const etat =
    phase.etat === 'entree'
      ? `Connexion à la salle ${libelle}…`
      : phase.etat === 'sortie'
        ? ''
        : `En réunion — ${libelle}, ${compte.toLowerCase()}.`;

  const style = {
    ...(position ? { '--visio-x': `${position.x}px`, '--visio-y': `${position.y}px` } : {}),
    ...(bandeau > 0 ? { '--visio-bandeau': `${bandeau + 8}px` } : {}),
  } as React.CSSProperties;
  const classes = [
    'accompagnants-visio',
    `accompagnants-visio--${taille}`,
    `accompagnants-visio--${phase.etat}`,
    position ? 'accompagnants-visio--placee' : '',
    devant ? 'accompagnants-visio--devant' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={fenetre}
      id="accompagnants-visio"
      className={classes}
      style={style}
      role="dialog"
      aria-label={`Réunion en visio — ${libelle}`}
      tabIndex={-1}
    >
      {/* Pour un lecteur d'écran : où l'on en est, dit une fois à chaque changement. */}
      <p className="visuellement-cache" role="status">
        {etat}
      </p>
      {/* Les voix : hors de la scène, pour s'entendre quelle que soit la taille de la fenêtre. */}
      <div className="visuellement-cache" aria-hidden="true">
        {vue.freres.map((f) => f.voix && <Voix key={f.id} piste={f.voix} />)}
      </div>

      {taille === 'reduite' ? (
        // ——— Réduite : une barre. Ce qui part de soi y reste visible. ———
        <div className="accompagnants-visio-reduite">
          <button
            ref={boutonRouvrir}
            type="button"
            className="accompagnants-visio-rouvrir"
            onClick={() => {
              changerDeTaille('ordinaire');
              passerDevant();
            }}
            aria-label={`Rouvrir la réunion — ${libelle}${compte ? `, ${compte.toLowerCase()}` : ''}`}
            title="Rouvrir la réunion"
          >
            <Rouvrir />
            <span className="accompagnants-visio-rouvrir-texte">{libelle}</span>
            {enReunion && nombre > 1 && <span className="accompagnants-visio-rouvrir-nombre">· {nombre}</span>}
          </button>
          {enReunion && (
            <BoutonRond
              libelle="Micro"
              titre={moi?.micro ? 'Couper le micro' : 'Ouvrir le micro'}
              actif={moi?.micro ?? false}
              occupe={occupe === 'micro'}
              onClick={() => void basculer('micro')}
            >
              <Micro coupe={!moi?.micro} />
            </BoutonRond>
          )}
          {enReunion && moi?.camera && (
            <BoutonRond
              libelle="Caméra"
              titre="Éteindre la caméra"
              actif
              occupe={occupe === 'camera'}
              onClick={() => void basculer('camera')}
            >
              <Camera />
            </BoutonRond>
          )}
          {enReunion && moi?.ecran && (
            <BoutonRond
              libelle="Écran"
              titre="Arrêter le partage d’écran"
              actif
              occupe={occupe === 'ecran'}
              onClick={() => void basculer('ecran')}
            >
              <Ecran />
            </BoutonRond>
          )}
          <button
            type="button"
            className="accompagnants-visio-rond accompagnants-visio-rond--quitter"
            onClick={quitter}
            aria-label="Quitter la réunion"
            title="Quitter la réunion"
          >
            <Sortie />
          </button>
        </div>
      ) : (
        <>
          <div
            className="accompagnants-visio-barre"
            onPointerDown={saisir}
            onPointerMove={glisser}
            onPointerUp={lacher}
            onPointerCancel={lacher}
          >
            <div className="accompagnants-visio-titre">
              <h2>{libelle}</h2>
              <span>{compte ? `Visio · ${compte.toLowerCase()}` : 'Visio'}</span>
            </div>
            {phase.etat === 'sortie' ? (
              <button type="button" className="fenetre-offre-fermer" onClick={quitter} aria-label="Fermer la fenêtre de la visio">
                ✕
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="accompagnants-visio-outil accompagnants-visio-outil--taille"
                  onClick={() => changerDeTaille(taille === 'agrandie' ? 'ordinaire' : 'agrandie')}
                  aria-label={taille === 'agrandie' ? 'Ramener la fenêtre à sa taille' : 'Agrandir la fenêtre'}
                  title={taille === 'agrandie' ? 'Ramener la fenêtre à sa taille' : 'Agrandir'}
                >
                  {taille === 'agrandie' ? <Retrecir /> : <Agrandir />}
                </button>
                <button
                  ref={boutonReduire}
                  type="button"
                  className="accompagnants-visio-outil"
                  onClick={() => changerDeTaille('reduite')}
                  aria-label="Réduire la fenêtre : la réunion continue"
                  title="Réduire : la réunion continue"
                >
                  <Reduire />
                </button>
              </>
            )}
          </div>

          {phase.etat === 'entree' && <p className="accompagnants-visio-attente">Connexion à la salle…</p>}

          {phase.etat === 'sortie' && (
            <div className="accompagnants-visio-sortie">
              <p role="alert">{phase.phrase}</p>
              <div className="accompagnants-visio-sortie-gestes">
                {phase.revenir && (
                  <button type="button" className="bouton bouton--petit bouton--fort" onClick={() => void entrer(phase.salle)}>
                    Rejoindre de nouveau
                  </button>
                )}
                <button type="button" className="bouton bouton--petit" onClick={quitter}>
                  Fermer
                </button>
              </div>
            </div>
          )}

          {enReunion && (
            <>
              <div className={`accompagnants-visio-scene${partageur ? ' accompagnants-visio-scene--partage' : ''}`}>
                {partageur && <EcranEnPartage frere={partageur} />}
                <Grille freres={vignettes} />
              </div>

              {marge.length > 0 && (
                <ul className="accompagnants-visio-marge" aria-label="Aussi en réunion">
                  {marge.slice(0, PORTRAITS_EN_MARGE).map((f) => (
                    <li key={f.id} className={f.parle ? 'accompagnants-visio-marge--parle' : undefined} title={f.nom}>
                      <span className="accompagnants-visio-pastille" aria-hidden="true">
                        {initialesDuNom(f.nom)}
                        <PhotoDuParrain profilId={f.id} cote={28} aPhoto={f.aPhoto} aMoi={f.moi} />
                      </span>
                      <span className="visuellement-cache">{f.moi ? 'Vous' : f.nom}</span>
                    </li>
                  ))}
                  {marge.length > PORTRAITS_EN_MARGE && (
                    <li className="accompagnants-visio-marge-reste">
                      +{marge.length - PORTRAITS_EN_MARGE}
                      <span className="visuellement-cache"> autres frères</span>
                    </li>
                  )}
                </ul>
              )}

              {(reprise || sonBloque || souci || nombre <= 1) && (
                <div className="accompagnants-visio-messages">
                  {reprise && <p role="status">La liaison a faibli : reprise en cours…</p>}
                  {sonBloque && (
                    <p>
                      Le navigateur attend votre accord pour diffuser le son.{' '}
                      <button type="button" className="bouton bouton--petit" onClick={activerLeSon}>
                        Activer le son
                      </button>
                    </p>
                  )}
                  {souci && (
                    <p className="erreur" role="alert">
                      {souci}
                    </p>
                  )}
                  {nombre <= 1 && !reprise && !souci && (
                    <p className="maigre">Vous êtes seul dans la salle pour l’instant : elle reste ouverte.</p>
                  )}
                </div>
              )}
            </>
          )}

          {phase.etat !== 'sortie' && (
            <div className="accompagnants-visio-gestes">
              <Geste
                libelle="Micro"
                titre={moi?.micro ? 'Couper le micro' : 'Ouvrir le micro'}
                actif={moi?.micro ?? false}
                inerte={!enReunion}
                occupe={occupe === 'micro'}
                onClick={() => void basculer('micro')}
              >
                <Micro coupe={!moi?.micro} />
              </Geste>
              <Geste
                libelle="Caméra"
                titre={moi?.camera ? 'Éteindre la caméra' : 'Allumer la caméra'}
                actif={moi?.camera ?? false}
                inerte={!enReunion}
                occupe={occupe === 'camera'}
                onClick={() => void basculer('camera')}
              >
                <Camera coupee={!moi?.camera} />
              </Geste>
              {partagePossible && (
                <Geste
                  libelle="Écran"
                  titre={moi?.ecran ? 'Arrêter le partage d’écran' : 'Partager son écran'}
                  actif={moi?.ecran ?? false}
                  inerte={!enReunion}
                  occupe={occupe === 'ecran'}
                  onClick={() => void basculer('ecran')}
                >
                  <Ecran />
                </Geste>
              )}
              <button
                type="button"
                className="accompagnants-visio-geste accompagnants-visio-geste--quitter"
                onClick={quitter}
                title="Quitter la réunion"
              >
                <Sortie />
                <span>Quitter</span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Un geste de la réunion : son pictogramme, son nom dessous. Enfoncé, l'appareil est allumé. */
function Geste({
  libelle,
  titre,
  actif,
  inerte,
  occupe,
  onClick,
  children,
}: {
  libelle: string;
  /** Ce que fera le bouton : l'infobulle. */
  titre: string;
  actif: boolean;
  /** La réunion n'a pas commencé : le geste n'a pas encore de sens. */
  inerte: boolean;
  /** L'appareil s'allume ou s'éteint : on attend. */
  occupe: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={`accompagnants-visio-geste${actif ? ' accompagnants-visio-geste--actif' : ''}`}
      aria-pressed={actif}
      aria-busy={occupe || undefined}
      disabled={inerte || occupe}
      onClick={onClick}
      title={titre}
    >
      {children}
      <span>{libelle}</span>
    </button>
  );
}

/** Le même geste, dans la barre réduite : le pictogramme seul. */
function BoutonRond({
  libelle,
  titre,
  actif,
  occupe,
  onClick,
  children,
}: {
  libelle: string;
  titre: string;
  actif: boolean;
  occupe: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={`accompagnants-visio-rond${actif ? ' accompagnants-visio-rond--actif' : ''}`}
      aria-label={libelle}
      aria-pressed={actif}
      aria-busy={occupe || undefined}
      disabled={occupe}
      onClick={onClick}
      title={titre}
    >
      {children}
    </button>
  );
}

/**
 * Les vignettes, sur la grille qui leur donne la plus grande taille dans le
 * cadre du moment (`grillePour`). Le cadre est mesuré : la fenêtre change de
 * taille, l'écran tourne, un écran partagé arrive et les repousse en bande.
 */
function Grille({ freres }: { freres: Frere[] }) {
  const liste = useRef<HTMLUListElement>(null);
  const [cadre, setCadre] = useState<{ largeur: number; hauteur: number } | null>(null);

  useEffect(() => {
    const le = liste.current;
    if (!le || typeof ResizeObserver === 'undefined') return;
    const suivi = new ResizeObserver(() => {
      const boite = le.getBoundingClientRect();
      setCadre((avant) =>
        avant && Math.abs(avant.largeur - boite.width) < 1 && Math.abs(avant.hauteur - boite.height) < 1
          ? avant
          : { largeur: boite.width, hauteur: boite.height },
      );
    });
    suivi.observe(le);
    return () => suivi.disconnect();
  }, []);

  const { colonnes, lignes } = grillePour(freres.length, cadre?.largeur ?? 0, cadre?.hauteur ?? 0);
  return (
    <ul
      ref={liste}
      // Tant que le cadre n'est pas mesuré, rien ne se montre : pas de vignettes qui sautent.
      className={`accompagnants-visio-grille${cadre ? '' : ' accompagnants-visio-grille--en-attente'}`}
      style={{ '--colonnes': colonnes, '--lignes': lignes } as React.CSSProperties}
      aria-label="À l’écran"
    >
      {freres.map((f) => (
        <Vignette key={f.id} frere={f} />
      ))}
    </ul>
  );
}

/** Une vignette : l'image de la caméra, ou la photo du frère — ses initiales, à défaut. */
function Vignette({ frere }: { frere: Frere }) {
  const video = useRef<HTMLVideoElement>(null);
  const image = frere.image;

  useEffect(() => {
    const le = video.current;
    if (!le || !image) return;
    image.attach(le);
    return () => {
      image.detach(le);
    };
  }, [image]);

  return (
    <li className={`accompagnants-visio-vignette${frere.parle ? ' accompagnants-visio-vignette--parle' : ''}`}>
      <div className="accompagnants-visio-cadre">
        <span className="accompagnants-visio-portrait" aria-hidden="true">
          {initialesDuNom(frere.nom)}
          <PhotoDuParrain profilId={frere.id} cote={96} aPhoto={frere.aPhoto} aMoi={frere.moi} />
        </span>
        {image && (
          <video
            ref={video}
            // Sa propre image en miroir, comme devant une glace : c'est ainsi qu'on se reconnaît.
            className={frere.moi ? 'accompagnants-visio-video--miroir' : undefined}
            autoPlay
            playsInline
            muted
            aria-hidden="true"
          />
        )}
        <p className="accompagnants-visio-nom">
          {!frere.micro && <Micro coupe />}
          <span>{frere.moi ? 'Vous' : frere.nom}</span>
          {!frere.micro && <span className="visuellement-cache"> — micro coupé</span>}
          {frere.parle && <span className="visuellement-cache"> — parle</span>}
        </p>
      </div>
    </li>
  );
}

/** L'écran qu'un frère partage. Le sien n'est pas rediffusé : on l'a sous les yeux. */
function EcranEnPartage({ frere }: { frere: Frere }) {
  const video = useRef<HTMLVideoElement>(null);
  const image = frere.moi ? null : frere.partage;

  useEffect(() => {
    const le = video.current;
    if (!le || !image) return;
    image.attach(le);
    return () => {
      image.detach(le);
    };
  }, [image]);

  if (frere.moi) {
    return (
      <div className="accompagnants-visio-partage accompagnants-visio-partage--moi">
        <p>Vous partagez votre écran : les frères de la salle le voient.</p>
      </div>
    );
  }
  return (
    <div className="accompagnants-visio-partage">
      {image ? (
        <video ref={video} autoPlay playsInline muted aria-label={`Écran partagé par ${frere.nom}`} />
      ) : (
        <p>L’écran de {frere.nom} arrive…</p>
      )}
      <p className="accompagnants-visio-nom">
        <Ecran />
        <span>Écran de {frere.nom}</span>
      </p>
    </div>
  );
}

/** La voix d'un frère. L'élément ne se voit pas ; il s'entend. */
function Voix({ piste }: { piste: Track }) {
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const le = audio.current;
    if (!le) return;
    piste.attach(le);
    return () => {
      piste.detach(le);
    };
  }, [piste]);

  return <audio ref={audio} autoPlay />;
}
