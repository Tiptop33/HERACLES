'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { appliquerLeFond } from '@/lib/fond-d-ecran';
import HistoriqueDesConnexions from './HistoriqueDesConnexions';
import MaPhoto from './MaPhoto';

/**
 * L'onglet « Paramètres », tout en bas du menu de la commission ACCOMPAGNANTS,
 * et la fenêtre qu'il ouvre (demande de Ludo, 12 décembre 2026).
 *
 * La fenêtre est flottante, non modale et déplaçable par sa barre de titre,
 * comme « Inviter un frère ». Elle est coupée en deux verticalement :
 *
 *   * à gauche, les rubriques : « Fond d'écran », et pour un frère « Ma
 *     photo », celle que les autres frères voient sous le logo du menu ;
 *   * à droite, le réglage de la rubrique : « Clair » ou « Sombre », ou la
 *     photo à choisir ou retirer.
 *
 * Le choix s'applique au clic, sans bouton « Appliquer » : c'est le réglage
 * « Fond d'écran » qui existe déjà dans HERACLES (`lib/fond-d-ecran.ts`), un
 * cookie de ce navigateur, sans rien écrire en base. Il ne touche aucune
 * donnée, ni de la commission, ni d'EMPLOI.
 */

type Position = { x: number; y: number };
type Theme = 'clair' | 'sombre';

/** Largeur de la fenêtre : celle du CSS, pour la centrer à l'ouverture. */
const LARGEUR = 480;
/** L'écart minimal avec les bords de l'écran. */
const MARGE = 16;

type Rubrique = 'fond' | 'photo' | 'connexions';

/** La position, ramenée dans l'écran : la fenêtre y reste entière. */
function bornee(p: Position, largeur: number, hauteur: number): Position {
  const maxX = Math.max(MARGE, window.innerWidth - largeur - MARGE);
  const maxY = Math.max(MARGE, window.innerHeight - hauteur - MARGE);
  return {
    x: Math.min(Math.max(MARGE, p.x), maxX),
    y: Math.min(Math.max(MARGE, p.y), maxY),
  };
}

/** Le thème affiché en ce moment : celui choisi, sinon celui de l'appareil. */
function themeActuel(): Theme {
  const pose = document.documentElement.getAttribute('data-fond');
  if (pose === 'clair' || pose === 'sombre') return pose;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair';
}

export default function ParametresAccompagnants({
  moi,
  dirige = false,
}: {
  /** Le compte du frère connecté ; absent pour un candidat. */ moi?: string;
  /** Responsable, ou administrateur qui a la case : la rubrique « Connexions » (0143). */
  dirige?: boolean;
}) {
  const [ouverte, setOuverte] = useState(false);
  const [rubrique, setRubrique] = useState<Rubrique>('fond');
  const [position, setPosition] = useState<Position>({ x: MARGE, y: 80 });
  const [theme, setTheme] = useState<Theme>('clair');

  const fenetre = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const prise = useRef<Position | null>(null);

  const dimensions = () => {
    const r = fenetre.current?.getBoundingClientRect();
    return { largeur: r?.width ?? LARGEUR, hauteur: r?.height ?? 260 };
  };

  function basculer() {
    if (ouverte) {
      fermer();
      return;
    }
    const largeur = Math.min(LARGEUR, window.innerWidth - 2 * MARGE);
    setPosition(bornee({ x: (window.innerWidth - largeur) / 2, y: window.innerHeight * 0.18 }, largeur, 260));
    setTheme(themeActuel());
    setOuverte(true);
  }

  const fermer = useCallback(() => {
    setOuverte(false);
    bouton.current?.focus();
  }, []);

  // Échap ferme quand le focus est dans la fenêtre ; un changement de taille
  // d'écran la ramène dedans.
  useEffect(() => {
    if (!ouverte) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fenetre.current?.contains(document.activeElement)) fermer();
    };
    const recadrer = () => {
      const { largeur, hauteur } = dimensions();
      setPosition((p) => bornee(p, largeur, hauteur));
    };
    window.addEventListener('keydown', touche);
    window.addEventListener('resize', recadrer);
    return () => {
      window.removeEventListener('keydown', touche);
      window.removeEventListener('resize', recadrer);
    };
  }, [ouverte, fermer]);

  // Le glisser, par la barre de titre. Pointer Events : souris, stylet, doigt.
  function saisir(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    prise.current = { x: e.clientX - position.x, y: e.clientY - position.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function glisser(e: React.PointerEvent<HTMLDivElement>) {
    if (!prise.current) return;
    const { largeur, hauteur } = dimensions();
    setPosition(bornee({ x: e.clientX - prise.current.x, y: e.clientY - prise.current.y }, largeur, hauteur));
  }

  function lacher(e: React.PointerEvent<HTMLDivElement>) {
    prise.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }

  function choisir(nouveau: Theme) {
    setTheme(nouveau);
    appliquerLeFond(nouveau);
  }

  const rubriques: { code: Rubrique; libelle: string }[] = [
    { code: 'fond', libelle: 'Fond d’écran' },
    ...(moi ? [{ code: 'photo' as const, libelle: 'Ma photo' }] : []),
    ...(dirige ? [{ code: 'connexions' as const, libelle: 'Connexions' }] : []),
  ];
  // La rubrique ouverte, si elle existe pour cette personne ; sinon le fond.
  const courante = rubriques.some((r) => r.code === rubrique) ? rubrique : 'fond';

  // La rubrique « Connexions » élargit la fenêtre : on la ramène dans l'écran.
  useEffect(() => {
    if (!ouverte) return;
    const image = requestAnimationFrame(() => {
      const r = fenetre.current?.getBoundingClientRect();
      if (r) setPosition((p) => bornee(p, r.width, r.height));
    });
    return () => cancelAnimationFrame(image);
  }, [ouverte, courante]);

  return (
    <>
      <button
        ref={bouton}
        type="button"
        className={`accompagnants-menu-entree accompagnants-menu-parametres${
          ouverte ? ' accompagnants-menu-entree--courante' : ''
        }`}
        onClick={basculer}
        aria-expanded={ouverte}
      >
        Paramètres
      </button>

      {ouverte && (
        <div
          ref={fenetre}
          className={`flottante fenetre-parametres${courante === 'connexions' ? ' fenetre-parametres--large' : ''}`}
          role="dialog"
          aria-labelledby="fenetre-parametres-titre"
          style={{ left: position.x, top: position.y }}
        >
          <div
            className="flottante-barre fenetre-offre-barre"
            onPointerDown={saisir}
            onPointerMove={glisser}
            onPointerUp={lacher}
            onPointerCancel={lacher}
          >
            <h2 id="fenetre-parametres-titre">Paramètres</h2>
            <button type="button" className="fenetre-offre-fermer" onClick={fermer} aria-label="Fermer les paramètres">
              ✕
            </button>
          </div>

          <div className="fenetre-parametres-corps">
            <ul className="fenetre-parametres-rubriques" aria-label="Rubriques">
              {rubriques.map((r) => (
                <li key={r.code}>
                  <button
                    type="button"
                    className={`fenetre-parametres-rubrique${
                      courante === r.code ? ' fenetre-parametres-rubrique--courante' : ''
                    }`}
                    aria-pressed={courante === r.code}
                    onClick={() => setRubrique(r.code)}
                  >
                    {r.libelle}
                  </button>
                </li>
              ))}
            </ul>

            {courante === 'connexions' ? (
              <div className="fenetre-parametres-reglage fenetre-parametres-connexions">
                <HistoriqueDesConnexions />
              </div>
            ) : courante === 'fond' ? (
              <fieldset className="fenetre-parametres-reglage">
                <legend className="visuellement-cache">Fond d’écran</legend>
                {(['clair', 'sombre'] as const).map((valeur) => (
                  <label key={valeur} className="fenetre-parametres-option">
                    <input
                      type="radio"
                      name="accompagnants-fond"
                      value={valeur}
                      checked={theme === valeur}
                      onChange={() => choisir(valeur)}
                    />
                    {valeur === 'clair' ? 'Clair' : 'Sombre'}
                  </label>
                ))}
              </fieldset>
            ) : (
              moi && <MaPhoto moi={moi} />
            )}
          </div>
        </div>
      )}
    </>
  );
}
