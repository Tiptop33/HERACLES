/**
 * Le panneau triangulaire de chantier, celui qu'on croise au bord de la route :
 * fond jaune, liseré rouge, un ouvrier qui pelle.
 *
 * Dessiné ici plutôt que chargé : aucune image à déposer, et il reste net à
 * toutes les tailles. Ses couleurs sont celles de la signalisation, les mêmes
 * de jour comme de nuit — elles ne suivent donc pas le thème de l'écran.
 */
export default function PanneauDeChantier() {
  return (
    <svg
      className="chantier-panneau"
      viewBox="0 0 200 180"
      role="img"
      aria-label="Panneau de chantier : travaux en cours"
    >
      {/* Le triangle : liseré rouge, puis le fond jaune des panneaux temporaires. */}
      <path
        d="M100 10 L190 166 L10 166 Z"
        fill="#d52b1e"
        stroke="#d52b1e"
        strokeWidth="14"
        strokeLinejoin="round"
      />
      <path d="M100 38 L168 154 L32 154 Z" fill="#ffd200" strokeLinejoin="round" />

      {/* L'ouvrier, penché sur sa pelle. */}
      <g fill="none" stroke="#16202e" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="92" cy="80" r="6.5" fill="#16202e" stroke="none" />
        {/* le dos, puis les jambes */}
        <path d="M88 92 L78 118" />
        <path d="M78 118 L88 146" />
        <path d="M78 118 L66 146" />
        {/* les bras, tendus vers le manche */}
        <path d="M87 97 L106 108" />
        {/* la pelle */}
        <path d="M98 100 L122 138" strokeWidth="5" />
      </g>
      {/* le fer de la pelle et le tas */}
      <path d="M116 134 L130 132 L126 146 Z" fill="#16202e" />
      <path d="M126 150 Q138 128 150 150 Z" fill="#16202e" />
    </svg>
  );
}
