import { cookies } from 'next/headers';
import { COOKIE_DU_FOND, lireLeFond } from '@/lib/fond-d-ecran';
import { RUBRIQUES } from '@/lib/parametres';
import ChoixDuFond from '@/components/ChoixDuFond';

export const metadata = { title: 'Fond d’écran — Paramètres — HERACLES' };

/**
 * Le fond d'écran : clair, sombre, ou comme l'appareil.
 *
 * Le choix initial se lit dans le cookie, côté serveur, pour que le bouton
 * coché soit le bon dès l'affichage. Le geste lui-même ne passe par aucune
 * route : c'est un réglage de ce navigateur, que le navigateur écrit seul.
 */
export default async function FondDEcran() {
  const fond = lireLeFond((await cookies()).get(COOKIE_DU_FOND)?.value);
  const propos = RUBRIQUES.find((r) => r.vers === '/espace/parametres/fond-d-ecran')?.propos ?? '';

  return (
    <>
      <h2>Fond d’écran</h2>
      <p className="aide">{propos}</p>
      <ChoixDuFond initial={fond} />
    </>
  );
}
