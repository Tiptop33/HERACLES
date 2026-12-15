import { redirect } from 'next/navigation';
import OngletGuider from '@/components/accompagnants/guidage/OngletGuider';
import { exigerProfil } from '@/lib/profil';
import { accueilDuRole } from '@/lib/roles';

export const metadata = { title: 'Guider un frère — HERACLES' };

// La liste dit qui est connecté en ce moment : jamais servie d'un cache.
export const dynamic = 'force-dynamic';

/**
 * « Guider un frère », dans EMPLOI (demande de Ludo, 15 décembre 2026,
 * migration 0155) : la fonction d'ACCOMPAGNANTS, dans la famille Pilotage.
 * L'administrateur choisit un frère connecté ; le frère accepte ; son écran
 * de l'espace Emploi s'affiche ici, jusqu'à ce que l'un des deux arrête
 * (`docs/guidage.md`).
 *
 * Réservé aux administrateurs. La redirection ci-dessous évite d'afficher une
 * porte fermée ; le contrôle, lui, est en base — `emploi_freres_a_guider()`
 * ne rend rien à qui n'est pas administrateur, et `emploi_demander_guidage()`
 * le refuse.
 *
 * L'écran est celui d'ACCOMPAGNANTS, sans rien de plus : la liste, l'attente
 * de l'accord, puis le miroir où un clic montre au frère où cliquer.
 */
export default async function GuiderUnFrere() {
  const profil = await exigerProfil();
  if (profil.role !== 'admin') redirect(accueilDuRole(profil.role));

  return <OngletGuider espace="emploi" />;
}
