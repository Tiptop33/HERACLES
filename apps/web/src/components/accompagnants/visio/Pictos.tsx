/**
 * Les pictogrammes de la visio des frères (migration 0154) : le trait du chat
 * et de l'aide, à la couleur du texte. Décoratifs — c'est le bouton qui porte
 * le libellé que lit un lecteur d'écran.
 */

const TRAIT = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

/** Le micro ; barré quand il est coupé. */
export function Micro({ coupe = false }: { coupe?: boolean }) {
  return (
    <svg {...TRAIT}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      {coupe && <path d="M4 4l16 16" />}
    </svg>
  );
}

/** La caméra ; barrée quand elle est éteinte. */
export function Camera({ coupee = false }: { coupee?: boolean }) {
  return (
    <svg {...TRAIT}>
      <rect x="3" y="6" width="12" height="12" rx="2" />
      <path d="M15 10.5l6-3.5v10l-6-3.5" />
      {coupee && <path d="M4 4l16 16" />}
    </svg>
  );
}

/** Partager son écran. */
export function Ecran() {
  return (
    <svg {...TRAIT}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}

/** Quitter la réunion : la porte qu'on passe. */
export function Sortie() {
  return (
    <svg {...TRAIT}>
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="M15 8l4 4-4 4M19 12H9" />
    </svg>
  );
}

/** Agrandir la fenêtre. */
export function Agrandir() {
  return (
    <svg {...TRAIT}>
      <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
    </svg>
  );
}

/** La ramener à sa taille. */
export function Retrecir() {
  return (
    <svg {...TRAIT}>
      <path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5" />
    </svg>
  );
}

/** La réduire à une barre. */
export function Reduire() {
  return (
    <svg {...TRAIT}>
      <path d="M5 18h14" />
    </svg>
  );
}

/** La rouvrir depuis sa barre. */
export function Rouvrir() {
  return (
    <svg {...TRAIT}>
      <path d="M6 15l6-6 6 6" />
    </svg>
  );
}
