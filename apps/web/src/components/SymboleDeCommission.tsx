import type { Commission } from '@/lib/commissions';

/**
 * Le symbole de chaque commission, sur sa tuile du portail (12 décembre 2026,
 * à la demande) : on reconnaît la sienne avant de lire son nom.
 *
 * Dessinés au trait, comme les autres icônes de l'application : rien à
 * charger, et ils suivent la couleur du texte, de jour comme de nuit.
 * `aria-hidden` : le nom de la commission est écrit juste à côté.
 */
const TRACES: Record<Commission, React.ReactNode> = {
  // Emploi : la mallette.
  emploi: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
      <path d="M3 13h18" />
    </>
  ),
  // Santé : le cœur et son battement.
  sante: (
    <>
      <path d="M12 20.5s-8-4.9-8-11A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5c0 6.1-8 11-8 11Z" />
      <path d="M6.5 12.5h3l1.5-2.5 2 5 1.5-2.5h3" />
    </>
  ),
  // Juridique : la balance.
  juridique: (
    <>
      <path d="M12 3v18" />
      <path d="M7 21h10" />
      <path d="M5 7h14" />
      <path d="M5 7l-3 7a3 3 0 0 0 6 0Z" />
      <path d="M19 7l-3 7a3 3 0 0 0 6 0Z" />
    </>
  ),
  // Logement : la maison.
  logement: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5 10v10h14V10" />
      <path d="M10 20v-6h4v6" />
    </>
  ),
  // Aidants : la main qui porte un cœur.
  aidants: (
    <>
      <path d="M12 10.5s-3.5-2.1-3.5-4.7A2 2 0 0 1 12 4.6a2 2 0 0 1 3.5 1.2c0 2.6-3.5 4.7-3.5 4.7Z" />
      <path d="M2 15h3l3.5-1.5c1-.4 2 0 2.5.8l.3.7H15a2 2 0 0 1 2 2h-6" />
      <path d="M17 17l3.6-1.8a1.5 1.5 0 0 1 1.4 2.6L16 21H9l-4-1.5H2" />
    </>
  ),
  // Accompagnants : deux personnes côte à côte.
  accompagnants: (
    <>
      <circle cx="8" cy="7" r="3" />
      <circle cx="17" cy="8" r="2.5" />
      <path d="M2 20v-1.5A4.5 4.5 0 0 1 6.5 14h3a4.5 4.5 0 0 1 4.5 4.5V20" />
      <path d="M16 14h1.5a4.5 4.5 0 0 1 4.5 4.5V20" />
    </>
  ),
};

export default function SymboleDeCommission({ commission }: { commission: Commission }) {
  return (
    <svg
      className="symbole-de-commission"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {TRACES[commission]}
    </svg>
  );
}
