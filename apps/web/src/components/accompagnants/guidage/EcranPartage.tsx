'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { lireGuidage, nomDe, phraseDeFinPourLeFrere, type Guidage } from '@/lib/accompagnants-guidage';

/** Hors partage : une question toutes les cinq secondes, pour voir arriver une demande. */
const INTERVALLE_MS = 5_000;
/** En partage : ce qui a changé part au plus tard après ce délai. */
const ENVOI_MS = 400;
/** En partage, sans rien de neuf : un signe de vie, pour que le guide sache l'écran toujours là. */
const SIGNE_DE_VIE_MS = 4_000;
/** Après un envoi raté, on attend avant de recommencer par la page entière. */
const REPRISE_MS = 3_000;
/** Le message de fin s'efface de lui-même. */
const FIN_MS = 8_000;

const ADRESSE = '/api/accompagnants/guidage';
const JSON_ = { 'Content-Type': 'application/json' };

/**
 * Le côté du frère dans un guidage (demande de Ludo, 14 décembre 2026,
 * migration 0148). Posé sur tous les écrans de l'espace ACCOMPAGNANTS, pour
 * tous les frères ; il n'affiche rien tant que personne ne demande rien.
 *
 *   * une demande arrive : une fenêtre flottante, non modale, dit qui veut
 *     voir l'écran et ce qu'il verra — « Accepter » ou « Refuser ». Sans
 *     réponse, la demande expire en deux minutes ;
 *   * acceptée : l'écran de l'espace est enregistré (rrweb : la page et ses
 *     changements, pas une vidéo) et envoyé au serveur, qui le garde en
 *     mémoire le temps que le guide le lise. Un bandeau « … voit votre écran »
 *     reste affiché, avec « Arrêter », tant que le partage dure ;
 *   * rien n'est enregistré hors de l'espace ACCOMPAGNANTS : ce composant
 *     n'existe que là. Quitter l'espace suspend l'envoi ; y revenir le reprend
 *     tant que le guidage vit.
 *
 * Les mots de passe sont masqués à l'enregistrement. Le reste — ce qui est
 * affiché, ce qui est tapé — est vu par le guide : la fenêtre de demande le
 * dit avant l'accord.
 */
export default function EcranPartage() {
  const [guidage, setGuidage] = useState<Guidage | null>(null);
  const [fin, setFin] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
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
        const r = await fetch(ADRESSE, { cache: 'no-store' });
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
  }, [partageId, appliquer]);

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
        const r = await fetch(`${ADRESSE}/ecran`, {
          method: 'POST',
          headers: JSON_,
          body: JSON.stringify({ id: partageId, evenements: lot }),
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
      })
      .catch(() => {
        if (!arrete) setErreur('Le partage n’a pas pu démarrer sur cet appareil.');
      });

    return () => {
      arrete = true;
      clearInterval(minuterie);
      cesser?.();
    };
  }, [partageId, appliquer]);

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
        const r = await fetch(ADRESSE, { method: 'POST', headers: JSON_, body: JSON.stringify(corps) });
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
    [appliquer],
  );

  if (guidage?.etat === 'demande') {
    return (
      <section className="accompagnants-partage accompagnants-partage--demande" role="dialog" aria-modal="false" aria-label="Demande de partage d’écran">
        <h2>{nomDe(guidage)} souhaite voir votre écran</h2>
        <p>
          Pour vous guider : tout ce que vous affichez et tapez dans l’espace Accompagnants lui sera visible, et
          rien d’autre. Vous arrêtez quand vous voulez.
        </p>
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
