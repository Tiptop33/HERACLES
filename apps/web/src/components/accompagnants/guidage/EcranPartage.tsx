'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  boiteDuRepere,
  dansLEcran,
  lireGuidage,
  lireRepere,
  nomDe,
  phraseDeFinPourLeFrere,
  placeDeLEtiquette,
  type Guidage,
  type LieuDeRepere,
} from '@/lib/accompagnants-guidage';
import { ESPACES_DE_GUIDAGE, type CodeDEspace } from '@/lib/guidage-espaces';

/** Hors partage : une question toutes les cinq secondes, pour voir arriver une demande. */
const INTERVALLE_MS = 5_000;
/** En partage : ce qui a changé part au plus tard après ce délai. */
const ENVOI_MS = 400;
/**
 * En partage, sans rien de neuf : un signe de vie, pour que le guide sache
 * l'écran toujours là. C'est aussi par sa réponse qu'arrive le repère du
 * guide : une seconde, pour qu'il ne se fasse pas attendre sur un écran
 * immobile — celui d'un frère qui attend justement qu'on lui montre.
 */
const SIGNE_DE_VIE_MS = 1_000;
/** Après un envoi raté, on attend avant de recommencer par la page entière. */
const REPRISE_MS = 3_000;
/** Le message de fin s'efface de lui-même. */
const FIN_MS = 8_000;
/** Le repère du guide s'efface de lui-même — ou au premier clic du frère. */
const REPERE_MS = 6_000;

/** Le repère à l'écran : l'élément que le guide a désigné, retrouvé dans la page. */
type RepereAffiche = LieuDeRepere & { numero: number; cible: Element };

const JSON_ = { 'Content-Type': 'application/json' };

/**
 * Le côté du frère dans un guidage (demande de Ludo, 14 décembre 2026,
 * migration 0150). Posé sur tous les écrans de l'espace ACCOMPAGNANTS, pour
 * tous les frères ; il n'affiche rien tant que personne ne demande rien.
 *
 * Depuis le 15 décembre 2026 (migration 0155), posé aussi sur tous les écrans
 * de l'espace EMPLOI, pour les référents et les administrateurs : `espace` dit
 * lequel. Ce qui suit vaut pour les deux, chacun dans son espace.
 *
 *   * une demande arrive : une fenêtre flottante, non modale, dit qui veut
 *     voir l'écran et ce qu'il verra — « Accepter » ou « Refuser ». Sans
 *     réponse, la demande expire en deux minutes ;
 *   * acceptée : l'écran de l'espace est enregistré (rrweb : la page et ses
 *     changements, pas une vidéo) et envoyé au serveur, qui le garde en
 *     mémoire le temps que le guide le lise. Un bandeau « … voit votre écran »
 *     reste affiché, avec « Arrêter », tant que le partage dure ;
 *   * le guide peut montrer où cliquer : un anneau se pose sur l'élément qu'il
 *     désigne, avec « … vous montre ici ». Personne ne clique à la place du
 *     frère : le repère ne prend aucun clic, et s'efface au sien ;
 *   * rien n'est enregistré hors de l'espace : ce composant n'existe que
 *     là. Quitter l'espace suspend l'envoi ; y revenir le reprend tant que le
 *     guidage vit.
 *
 * Les mots de passe sont masqués à l'enregistrement. Le reste — ce qui est
 * affiché, ce qui est tapé — est vu par le guide : la fenêtre de demande le
 * dit avant l'accord.
 */
export default function EcranPartage({ espace = 'accompagnants' }: { espace?: CodeDEspace }) {
  const { adresse, nom: nomDeLEspace } = ESPACES_DE_GUIDAGE[espace];
  const [guidage, setGuidage] = useState<Guidage | null>(null);
  const [fin, setFin] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [repere, setRepere] = useState<RepereAffiche | null>(null);
  const effacerLeRepere = useCallback(() => setRepere(null), []);
  // Le guidage dont l'écran a réellement été partagé : la phrase de fin n'a
  // de sens que pour lui.
  const partage = useRef<string | null>(null);

  const appliquer = useCallback((g: Guidage | null) => {
    if (g && g.cote === 'frere' && (g.etat === 'demande' || g.etat === 'accepte')) {
      if (g.etat === 'accepte') partage.current = g.id;
      setGuidage((avant) => (avant && avant.id === g.id && avant.etat === g.etat ? avant : g));
      return;
    }
    if (partage.current) {
      const phrase = g && g.id === partage.current ? phraseDeFinPourLeFrere(g, true) : null;
      setFin(phrase ?? 'Le partage de votre écran est arrêté.');
      partage.current = null;
    }
    setGuidage(null);
    setErreur(null);
  }, []);

  const partageId = guidage?.etat === 'accepte' ? guidage.id : null;

  // Hors partage : voir arriver une demande. Onglet masqué, rien ne part.
  useEffect(() => {
    if (partageId) return;
    let vivant = true;
    const lire = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const r = await fetch(adresse, { cache: 'no-store' });
        if (!r.ok || !vivant) return;
        const resultat = await r.json().catch(() => ({}));
        if (vivant) appliquer(lireGuidage(resultat.guidage));
      } catch {
        // Réseau coupé : le prochain tour réessaie.
      }
    };
    const premier = setTimeout(lire, 0);
    const minuterie = setInterval(lire, INTERVALLE_MS);
    const auRetour = () => {
      if (document.visibilityState === 'visible') lire();
    };
    document.addEventListener('visibilitychange', auRetour);
    return () => {
      vivant = false;
      clearTimeout(premier);
      clearInterval(minuterie);
      document.removeEventListener('visibilitychange', auRetour);
    };
  }, [partageId, appliquer, adresse]);

  // En partage : enregistrer l'écran et l'envoyer.
  useEffect(() => {
    if (!partageId) return;
    let arrete = false;
    let cesser: (() => void) | undefined;
    let pageEntiere: (() => void) | undefined;
    let file: unknown[] = [];
    let enVol = false;
    let dernierEnvoi = 0;
    // Un envoi a été perdu : la suite ne vaut rien sans lui, on repartira de
    // la page entière, après une pause.
    let aReprendre = false;
    let pasAvant = 0;
    // Le numéro du dernier repère affiché : le serveur ne rend que les suivants.
    let repereVu = 0;
    // L'élément que rrweb a numéroté ainsi — le même numéro que chez le guide.
    let noeudDe: ((numero: number) => Node | null) | undefined;

    const envoyer = async () => {
      if (arrete || enVol) return;
      const maintenant = Date.now();
      if (maintenant < pasAvant) return;
      if (aReprendre) {
        aReprendre = false;
        file = [];
        pageEntiere?.();
      }
      if (file.length === 0 && maintenant - dernierEnvoi < SIGNE_DE_VIE_MS) return;
      const lot = file;
      file = [];
      enVol = true;
      dernierEnvoi = maintenant;
      try {
        const r = await fetch(`${adresse}/ecran`, {
          method: 'POST',
          headers: JSON_,
          body: JSON.stringify({ id: partageId, evenements: lot, repere_vu: repereVu }),
        });
        if (arrete) return;
        if (r.status === 409 || r.status === 401) {
          // Le partage n'a plus cours (arrêté par le guide, expiré) : on cesse.
          const resultat = await r.json().catch(() => ({}));
          appliquer(lireGuidage(resultat.guidage));
          return;
        }
        if (!r.ok) throw new Error(String(r.status));
        const resultat = await r.json().catch(() => ({}));
        if (resultat.instantane) pageEntiere?.();
        // Le guide montre un endroit : on ne dessine que si l'élément est bien
        // là. Rien de ce qui arrive n'est exécuté, ni cliqué.
        const montre = lireRepere(resultat.repere);
        if (montre && montre.numero > repereVu) {
          repereVu = montre.numero;
          const cible = noeudDe?.(montre.noeud);
          if (cible instanceof Element && cible.isConnected) setRepere({ ...montre, cible });
        }
      } catch {
        aReprendre = true;
        pasAvant = Date.now() + REPRISE_MS;
      } finally {
        enVol = false;
      }
    };

    const minuterie = setInterval(envoyer, ENVOI_MS);
    import('rrweb')
      .then(({ record }) => {
        if (arrete) return;
        cesser = record({
          emit: (evenement) => {
            file.push(evenement);
          },
          // Un mot de passe ne part jamais, même masqué à l'écran.
          maskInputOptions: { password: true },
          sampling: { mousemove: 80, scroll: 150, input: 'last' },
          inlineStylesheet: true,
          recordCanvas: false,
          collectFonts: false,
        });
        pageEntiere = () => {
          try {
            record.takeFullSnapshot();
          } catch {
            // L'enregistrement vient de cesser : rien à reprendre.
          }
        };
        noeudDe = (numero) => record.mirror.getNode(numero);
      })
      .catch(() => {
        if (!arrete) setErreur('Le partage n’a pas pu démarrer sur cet appareil.');
      });

    return () => {
      arrete = true;
      clearInterval(minuterie);
      cesser?.();
      setRepere(null);
    };
  }, [partageId, appliquer, adresse]);

  // Le message de fin s'efface seul.
  useEffect(() => {
    if (!fin) return;
    const minuterie = setTimeout(() => setFin(null), FIN_MS);
    return () => clearTimeout(minuterie);
  }, [fin]);

  const geste = useCallback(
    async (corps: object) => {
      setEnCours(true);
      setErreur(null);
      try {
        const r = await fetch(adresse, { method: 'POST', headers: JSON_, body: JSON.stringify(corps) });
        const resultat = await r.json().catch(() => ({}));
        if (!r.ok) {
          setErreur(typeof resultat.erreur === 'string' ? resultat.erreur : 'Cela n’a pas abouti. Réessayez.');
          return;
        }
        appliquer(lireGuidage(resultat.guidage));
      } catch {
        setErreur('Connexion coupée. Réessayez.');
      } finally {
        setEnCours(false);
      }
    },
    [appliquer, adresse],
  );

  if (guidage?.etat === 'demande') {
    return (
      <section className="accompagnants-partage accompagnants-partage--demande" role="dialog" aria-modal="false" aria-label="Demande de partage d’écran">
        <h2>{nomDe(guidage)} souhaite voir votre écran</h2>
        <p>
          Pour vous guider : tout ce que vous affichez et tapez dans l’espace {nomDeLEspace} lui sera visible, et
          rien d’autre. Vous arrêtez quand vous voulez.
        </p>
        <p>Un repère pourra vous montrer où cliquer : personne ne clique à votre place.</p>
        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        <div className="accompagnants-partage-gestes">
          <button
            type="button"
            className="bouton bouton--fort"
            disabled={enCours}
            onClick={() => geste({ geste: 'repondre', id: guidage.id, accepte: true })}
          >
            Accepter
          </button>
          <button
            type="button"
            className="bouton"
            disabled={enCours}
            onClick={() => geste({ geste: 'repondre', id: guidage.id, accepte: false })}
          >
            Refuser
          </button>
        </div>
      </section>
    );
  }

  if (guidage?.etat === 'accepte') {
    return (
      <>
        <section className="accompagnants-partage accompagnants-partage--actif" role="status" aria-label="Partage d’écran en cours">
          <span className="accompagnants-partage-voyant" aria-hidden="true" />
          <span className="accompagnants-partage-texte">
            <strong>{nomDe(guidage)}</strong> voit votre écran
            {erreur && <span className="accompagnants-partage-souci"> — {erreur}</span>}
          </span>
          <button type="button" className="bouton bouton--petit" disabled={enCours} onClick={() => geste({ geste: 'terminer' })}>
            Arrêter
          </button>
        </section>
        {repere && (
          <RepereDuGuide
            key={repere.numero}
            repere={repere}
            qui={guidage.prenom?.trim() || nomDe(guidage)}
            effacer={effacerLeRepere}
          />
        )}
      </>
    );
  }

  if (fin) {
    return (
      <section className="accompagnants-partage accompagnants-partage--fin" role="status">
        <span className="accompagnants-partage-texte">{fin}</span>
      </section>
    );
  }

  return null;
}

/**
 * Le repère du guide (demande de Ludo, 14 décembre 2026) : un anneau sur
 * l'élément qu'il désigne dans le miroir, et qui le montre. Il ne prend aucun
 * clic — c'est le frère qui clique, au travers. Il suit l'élément si la page
 * défile, l'amène dans la vue s'il en était sorti, et s'efface de lui-même,
 * au premier clic du frère, ou si l'élément quitte la page.
 *
 * Il fait partie de la page : le guide le voit donc dans son miroir, et sait
 * que son repère est arrivé.
 */
function RepereDuGuide({ repere, qui, effacer }: { repere: RepereAffiche; qui: string; effacer: () => void }) {
  const anneau = useRef<HTMLDivElement>(null);
  const etiquette = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const { cible } = repere;
    let image = 0;
    let derniere = '';

    // Hors de la vue : l'écran défile jusqu'à l'élément.
    const b = boiteDuRepere(cible.getBoundingClientRect(), repere);
    const horsVue =
      b.left + b.width / 2 < 0 ||
      b.top + b.height / 2 < 0 ||
      b.left + b.width / 2 > window.innerWidth ||
      b.top + b.height / 2 > window.innerHeight;
    if (horsVue) {
      const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      cible.scrollIntoView({ block: 'center', inline: 'nearest', behavior: calme ? 'auto' : 'smooth' });
    }

    const placer = () => {
      image = requestAnimationFrame(placer);
      const trait = anneau.current;
      const mot = etiquette.current;
      if (!trait || !mot) return;
      const boite = cible.getBoundingClientRect();
      // L'élément a quitté la page, ou n'y occupe plus rien : il n'y a plus rien à montrer.
      if (!cible.isConnected || (boite.width === 0 && boite.height === 0)) {
        effacer();
        return;
      }
      const ecran = { width: window.innerWidth, height: window.innerHeight };
      const entiere = boiteDuRepere(boite, repere);
      // Ce qui en reste à l'écran ; rien, si le frère a fait défiler la page.
      const visible = dansLEcran(entiere, ecran);
      // Autour d'un élément, le trait se range dans l'écran ; le rond, lui, garde sa forme.
      const place = visible && repere.entier ? visible : entiere;
      const ou = placeDeLEtiquette(place, { width: mot.offsetWidth, height: mot.offsetHeight }, ecran);
      // On n'écrit que ce qui a changé : chaque écriture part aussi chez le guide.
      const cle = [place.left, place.top, place.width, place.height, ou.left, ou.top, visible ? 1 : 0]
        .map(Math.round)
        .join('|');
      if (cle === derniere) return;
      derniere = cle;
      trait.style.visibility = visible ? 'visible' : 'hidden';
      mot.style.visibility = visible ? 'visible' : 'hidden';
      trait.style.left = `${Math.round(place.left)}px`;
      trait.style.top = `${Math.round(place.top)}px`;
      trait.style.width = `${Math.round(place.width)}px`;
      trait.style.height = `${Math.round(place.height)}px`;
      mot.style.left = `${Math.round(ou.left)}px`;
      mot.style.top = `${Math.round(ou.top)}px`;
    };
    placer();

    const fin = setTimeout(effacer, REPERE_MS);
    // Le frère clique : il a vu. Le clic, lui, va à ce qu'il visait.
    document.addEventListener('pointerdown', effacer, true);
    return () => {
      cancelAnimationFrame(image);
      clearTimeout(fin);
      document.removeEventListener('pointerdown', effacer, true);
    };
  }, [repere, effacer]);

  return (
    <>
      <div
        ref={anneau}
        className={`accompagnants-repere${repere.entier ? '' : ' accompagnants-repere--rond'}`}
        aria-hidden="true"
      />
      <div ref={etiquette} className="accompagnants-repere-mot" role="status">
        {qui} vous montre ici
      </div>
    </>
  );
}
