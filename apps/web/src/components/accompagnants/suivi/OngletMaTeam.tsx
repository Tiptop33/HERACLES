import { monSuivi } from '@/lib/accompagnants-serveur';
import Livret from './Livret';

/**
 * L'onglet « Ma Team » du candidat : une fois son dossier validé, sa Team, son
 * livret (il y écrit le résumé de ses attentes), son plan d'actions, ses
 * rendez-vous et les experts sollicités (migration 0140).
 */
export default async function OngletMaTeam({ moi }: { moi: string }) {
  const suivi = await monSuivi();
  return (
    <main className="corps">
      <div className="accompagnants-entete">
        <h1>Ma Team</h1>
      </div>
      {suivi ? (
        <Livret initial={suivi} designables={[]} moi={moi} />
      ) : (
        <p className="encart" role="status">
          Votre Team se formera quand le pilote de votre département aura validé votre dossier d’engagement.
        </p>
      )}
    </main>
  );
}
