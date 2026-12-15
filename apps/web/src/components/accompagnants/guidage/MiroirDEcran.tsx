'use client';

import { useEffect, useRef, useState } from 'react';
import 'rrweb/dist/style.css';
import {
  anneauArrive,
  lireGuidage,
  MARQUE_MS,
  pointDansLeCadre,
  positionDans,
  SE_CLIQUE,
  TYPE_INSTANTANE,
  TYPE_META,
  type Guidage,
} from '@/lib/accompagnants-guidage';

/** Le guide lit la suite une fois par seconde : c'est aussi son signe de vie. */
const INTERVALLE_MS = 1_000;
/** Au-delà de ce retard, l'horloge du miroir est recalée. */
const RETARD_MAX_MS = 3_000;

type Evenement = { type: number; timestamp: number; [cle: string]: unknown };
type Rejoueur = {
  startLive: (depuis?: number) => void;
  addEvent: (evenement: unknown) => void;
  on: (nom: string, suite: (donnee: unknown) => void) => unknown;
  destroy: () => void;
  /** Le numéro que rrweb a donné à chaque élément : le même que chez le frère. */
  getMirror: () => { getId: (noeud: Node | null) => number };
};

/**
 * Le miroir : l'écran d'un frère, rejoué chez celui qui le guide (migration
 * 0150). rrweb redessine la page du frère dans un cadre isolé
 * (`sandbox="allow-same-origin"`, imposé par rrweb) : aucun script n'y
 * tourne, rien n'y est cliquable — on regarde, on n'agit pas à sa place.
 *
 * Un clic dans le miroir ne clique rien chez le frère : il lui MONTRE
 * l'endroit (demande de Ludo, 14 décembre 2026). On cherche l'élément touché
 * dans la page rejouée, et l'on envoie son numéro : chez le frère, un anneau
 * se pose dessus. Cet anneau fait partie de sa page, il revient donc dans le
 * miroir — c'est la preuve qu'il est arrivé. Il y revient avec le retard du
 * miroir lui-même (une à deux secondes), que lire plus souvent ne réduit pas :
 * le rejeu suit l'horloge du frère, avec une seconde de réserve pour rester
 * fluide.
 *
 * En attendant, le guide voit tout de suite où il a cliqué : une marque se
 * pose à cet endroit du miroir, dans SA page (rien de plus ne part chez le
 * frère). Elle s'efface dès que l'anneau du frère paraît dans le miroir ; s'il
 * ne paraît pas — repère perdu, frère absent —, elle s'efface seule.
 *
 * Le cadre a la taille de l'écran du frère ; il est réduit pour tenir dans la
 * largeur disponible, jamais agrandi. Un téléphone s'affiche donc en petit
 * sur un ordinateur, et un ordinateur en réduction sur un téléphone.
 *
 * Les images du cadre sont demandées par le navigateur du guide, avec SA
 * session : une image que le guide n'a pas le droit de voir reste vide.
 */
export default function MiroirDEcran({
  id,
  quand,
  adresse,
}: {
  /** Le guidage accepté dont on lit l'écran. */
  id: string;
  /** Les routes de l'espace où l'on guide (`ESPACES_DE_GUIDAGE`) : l'écran se lit et le repère se pose dessous. */
  adresse: string;
  /** Appelé à chaque lecture : l'état du guidage, et si l'écran du frère est muet. */
  quand: (guidage: Guidage | null, muet: boolean) => void;
}) {
  const cadre = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const [pret, setPret] = useState(false);
  // Là où le guide vient de cliquer, en pourcentage du cadre.
  const [marque, setMarque] = useState<{ x: number; y: number; cle: number } | null>(null);
  const suite = useRef(quand);
  useEffect(() => {
    suite.current = quand;
  }, [quand]);

  useEffect(() => {
    let arrete = false;
    let rejoueur: Rejoueur | null = null;
    let Rejouer: (new (evenements: unknown[], reglages: object) => Rejoueur) | null = null;
    let apres = 0;
    let incarnation = '';
    let decalage: number | null = null;
    let enVol = false;
    let taille = { width: 0, height: 0 };
    let affiche = false;
    // Avant le premier envoi du frère, le relais n'a rien : ce n'est pas
    // encore un silence. On laisse à l'écran le temps d'arriver.
    const patienceJusqu = Date.now() + 8_000;

    // Le cadre du frère, réduit à la largeur disponible.
    const ajuster = () => {
      const boite = cadre.current;
      const plan = scene.current;
      if (!boite || !plan || taille.width === 0) return;
      const echelle = Math.min(1, boite.clientWidth / taille.width);
      plan.style.width = `${taille.width}px`;
      plan.style.height = `${taille.height}px`;
      plan.style.transform = `scale(${echelle})`;
      // Plus étroit que la place disponible (un téléphone vu d'un ordinateur) : centré.
      plan.style.left = `${Math.max(0, Math.round((boite.clientWidth - taille.width * echelle) / 2))}px`;
      boite.style.height = `${Math.round(taille.height * echelle)}px`;
    };
    const observateur = new ResizeObserver(ajuster);
    if (cadre.current) observateur.observe(cadre.current);

    // La marque du guide : posée à son clic, ôtée quand l'anneau du frère
    // paraît dans le miroir, ou seule au bout de MARQUE_MS.
    let cle = 0;
    let attente: { cle: number; fin: ReturnType<typeof setTimeout>; veille: ReturnType<typeof setInterval> } | null =
      null;
    // `laquelle` : une réponse en retard n'ôte pas la marque d'un clic plus récent.
    const oter = (laquelle?: number) => {
      if (!attente || (laquelle !== undefined && attente.cle !== laquelle)) return;
      clearTimeout(attente.fin);
      clearInterval(attente.veille);
      attente = null;
      setMarque(null);
    };
    // Le numéro de l'anneau que le miroir affiche ; 0 s'il n'y en a pas.
    const anneauDuMiroir = () => {
      const anneau = scene.current?.querySelector('iframe')?.contentDocument?.querySelector('.accompagnants-repere');
      return anneau && rejoueur ? Math.max(0, rejoueur.getMirror().getId(anneau)) : 0;
    };
    const marquer = (clic: MouseEvent): number | null => {
      const boite = cadre.current;
      if (!boite) return null;
      // Les enfants du cadre se placent à l'intérieur de sa bordure.
      const bord = boite.getBoundingClientRect();
      const { fx, fy } = positionDans(
        { x: clic.clientX, y: clic.clientY },
        { left: bord.left + boite.clientLeft, top: bord.top + boite.clientTop, width: boite.clientWidth, height: boite.clientHeight },
      );
      const avant = anneauDuMiroir();
      oter();
      cle += 1;
      const laMienne = cle;
      setMarque({ x: fx * 100, y: fy * 100, cle: laMienne });
      attente = {
        cle: laMienne,
        fin: setTimeout(() => oter(laMienne), MARQUE_MS),
        veille: setInterval(() => {
          if (anneauArrive(avant, anneauDuMiroir())) oter(laMienne);
        }, 100),
      };
      return laMienne;
    };

    // Montrer où cliquer : le clic du guide devient un repère chez le frère.
    const designer = (clic: MouseEvent) => {
      const vue = scene.current?.querySelector('iframe');
      const page = vue?.contentDocument;
      if (!rejoueur || !vue || !page || !affiche) return;
      // Le cadre est réduit à l'écran du guide ; la page rejouée, elle, a la
      // taille de l'écran du frère.
      const point = pointDansLeCadre(
        { x: clic.clientX, y: clic.clientY },
        vue.getBoundingClientRect(),
        { width: vue.offsetWidth, height: vue.offsetHeight },
      );
      if (!point) return;
      const touche = page.elementFromPoint(point.x, point.y);
      if (!touche) return;
      // Un bouton, un lien, un champ : c'est lui qu'on désigne, en entier,
      // même si le clic est tombé sur son texte ou son icône.
      const cliquable = touche.closest(SE_CLIQUE);
      const numeros = rejoueur.getMirror();
      let cible: Element | null = cliquable ?? touche;
      while (cible && numeros.getId(cible) <= 0) cible = cible.parentElement;
      if (!cible) return;
      const { fx, fy } = positionDans(point, cible.getBoundingClientRect());
      const laMienne = marquer(clic);
      // Le repère n'est pas parti (réseau coupé), ou le relais ne l'a pas
      // pris : la marque s'en va, le guide recliquera.
      const perdu = () => {
        if (laMienne !== null) oter(laMienne);
      };
      fetch(`${adresse}/repere`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, noeud: numeros.getId(cible), fx, fy, entier: cible === cliquable }),
      })
        .then(async (r) => {
          const resultat = await r.json().catch(() => ({}));
          if (!r.ok || resultat.pose !== true) perdu();
        })
        .catch(perdu);
    };
    const boiteDuMiroir = cadre.current;
    boiteDuMiroir?.addEventListener('click', designer);

    const recommencer = (depuis: number) => {
      rejoueur?.destroy();
      rejoueur = null;
      if (!Rejouer || !scene.current) return;
      scene.current.replaceChildren();
      rejoueur = new Rejouer([], {
        root: scene.current,
        liveMode: true,
        mouseTail: false,
        showWarning: false,
        // Le cadre reste inerte : pas de canvas rejoué (il exigerait des scripts).
        UNSAFE_replayCanvas: false,
      });
      rejoueur.on('resize', (dimension) => {
        const d = dimension as { width?: number; height?: number };
        if (typeof d.width === 'number' && typeof d.height === 'number') {
          taille = { width: d.width, height: d.height };
          ajuster();
        }
      });
      rejoueur.startLive(depuis);
    };

    const jouer = (evenements: Evenement[], reprise: boolean) => {
      if (evenements.length === 0) return;
      // L'horloge du frère n'est pas celle du guide : on cale le dernier
      // événement reçu sur « maintenant », et on garde les écarts entre eux.
      const dernier = evenements[evenements.length - 1].timestamp;
      const maintenant = Date.now();
      if (decalage === null || Math.abs(dernier + decalage - maintenant) > RETARD_MAX_MS) {
        decalage = maintenant - dernier;
      }
      const cales = evenements.map((e) => ({ ...e, timestamp: e.timestamp + (decalage as number) }));

      // Une page entière arrive (le frère a rechargé, ou le guide a manqué la
      // suite) : le miroir repart d'elle, et oublie ce qui précède.
      let debut = 0;
      for (let i = cales.length - 1; i >= 0; i -= 1) {
        if (cales[i].type === TYPE_INSTANTANE) {
          debut = i > 0 && cales[i - 1].type === TYPE_META ? i - 1 : i;
          recommencer(cales[debut].timestamp - 1_000);
          break;
        }
      }
      if (!rejoueur) {
        // Une suite sans page entière et sans miroir : inutilisable. On
        // redemandera tout au prochain tour.
        if (!reprise) incarnation = '';
        return;
      }
      for (const e of cales.slice(debut)) rejoueur.addEvent(e);
      affiche = true;
      setPret(true);
    };

    const lire = async () => {
      if (arrete || enVol || !Rejouer) return;
      enVol = true;
      try {
        const r = await fetch(
          `${adresse}/ecran?id=${id}&apres=${apres}&incarnation=${encodeURIComponent(incarnation)}`,
          { cache: 'no-store' },
        );
        if (arrete) return;
        const resultat = await r.json().catch(() => ({}));
        if (r.status === 409) {
          suite.current(lireGuidage(resultat.guidage), false);
          return;
        }
        if (!r.ok) return;
        const evenements: Evenement[] = Array.isArray(resultat.evenements) ? resultat.evenements : [];
        if (typeof resultat.incarnation === 'string') {
          incarnation = resultat.incarnation;
          if (evenements.length > 0) apres = Number(resultat.premier) + evenements.length - 1;
          else if (resultat.reprise !== true && Number(resultat.premier) > 0) apres = Number(resultat.premier) - 1;
        } else {
          // Le relais n'a rien pour ce guidage : on repartira de zéro.
          incarnation = '';
          apres = 0;
        }
        jouer(evenements, resultat.reprise === true);
        suite.current(
          lireGuidage(resultat.guidage),
          resultat.muet === true && (affiche || Date.now() > patienceJusqu),
        );
      } catch {
        // Réseau coupé : le prochain tour réessaie.
      } finally {
        enVol = false;
      }
    };

    const minuterie = setInterval(lire, INTERVALLE_MS);
    import('rrweb')
      .then(({ Replayer }) => {
        if (arrete) return;
        Rejouer = Replayer as unknown as typeof Rejouer;
        lire();
      })
      .catch(() => {
        // Sans la bibliothèque, pas de miroir : l'écran reste sur son attente.
      });

    return () => {
      arrete = true;
      clearInterval(minuterie);
      boiteDuMiroir?.removeEventListener('click', designer);
      oter();
      observateur.disconnect();
      rejoueur?.destroy();
    };
  }, [id, adresse]);

  return (
    <div className="accompagnants-miroir" ref={cadre} aria-busy={!pret}>
      {!pret && <p className="accompagnants-miroir-attente">L’écran arrive…</p>}
      <div className="accompagnants-miroir-scene" ref={scene} aria-hidden="true" />
      {marque && (
        <span
          key={marque.cle}
          className="accompagnants-miroir-marque"
          style={{ left: `${marque.x}%`, top: `${marque.y}%` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
