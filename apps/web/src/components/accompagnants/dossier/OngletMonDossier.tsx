import { monDossier } from '@/lib/accompagnants-serveur';
import FormulaireDossier from './FormulaireDossier';
import LectureDossier from './LectureDossier';

/**
 * L'onglet « Mon dossier » du candidat ACCOMPAGNANTS : le dossier
 * d'engagement à remplir et la charte à signer tant qu'il est en cours ; en
 * lecture seule une fois envoyé au pilote ou validé.
 */
export default async function OngletMonDossier() {
  const dossier = await monDossier();

  return (
    <main className="corps">
      <div className="accompagnants-entete">
        <h1>Mon dossier d’engagement</h1>
      </div>

      {!dossier ? (
        <p className="erreur" role="alert">
          Votre dossier n’a pas pu être ouvert. Réessayez dans un instant.
        </p>
      ) : dossier.etat === 'dossier' ? (
        <>
          {dossier.motif_renvoi && (
            <p className="encart" role="status">
              <strong>Le pilote vous a renvoyé votre dossier :</strong> {dossier.motif_renvoi}
            </p>
          )}
          <FormulaireDossier dossier={dossier} />
        </>
      ) : (
        <>
          <p className="encart" role="status">
            {dossier.etat === 'a_valider'
              ? 'Votre dossier est envoyé : le pilote de votre département va l’examiner. Il ne se modifie plus, sauf s’il vous le renvoie.'
              : 'Votre dossier est validé : votre Team d’accompagnants va se former.'}
          </p>
          <LectureDossier dossier={dossier} />
        </>
      )}
    </main>
  );
}
