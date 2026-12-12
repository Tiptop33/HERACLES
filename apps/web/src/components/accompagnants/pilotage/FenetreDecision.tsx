import Link from 'next/link';
import type { LigneDeBord } from '@/lib/accompagnants-pilotage';

/** Aujourd'hui à Paris, au format des champs de date (AAAA-MM-JJ). */
const aujourdhui = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

/**
 * L'enregistrement de la décision de la commission sur une proposition
 * d'exclusion (0142), par son responsable : exclu ou maintenu, et la date de
 * la réunion où elle a été prise.
 */
export default function FenetreDecision({ ligne, fermer }: { ligne: LigneDeBord; fermer: string }) {
  const nom = [ligne.prenom, ligne.nom].filter(Boolean).join(' ') || 'ce candidat';
  const jour = aujourdhui();
  return (
    <div className="fenetre-fond">
      <Link href={fermer} className="fenetre-voile" aria-label="Fermer sans rien enregistrer" scroll={false} />
      <form
        method="post"
        action="/api/accompagnants/pilotage"
        className="fenetre pilotage-fenetre"
        role="dialog"
        aria-modal="true"
        aria-labelledby="decision-titre"
      >
        <h2 id="decision-titre">Décision de la commission pour {nom}</h2>
        {ligne.exclusion_motif && (
          <p className="pilotage-motif">
            <strong>Motif proposé par le pilote :</strong> {ligne.exclusion_motif}
          </p>
        )}
        <input type="hidden" name="geste" value="decider" />
        <input type="hidden" name="acc" value={ligne.id} />
        <fieldset className="pilotage-choix">
          <legend>La commission a décidé</legend>
          <label>
            <input type="radio" name="decision" value="maintenu" required /> de maintenir le candidat
          </label>
          <label>
            <input type="radio" name="decision" value="exclu" required /> d’exclure le candidat
          </label>
        </fieldset>
        <label className="champ">
          <span>Date de la réunion</span>
          <input type="date" name="reunion" max={jour} defaultValue={jour} required />
        </label>
        <p className="aide">Une exclusion ferme le suivi : la Team et les experts n’y ont plus accès.</p>
        <div className="fenetre-gestes">
          <Link href={fermer} className="bouton" scroll={false}>
            Annuler
          </Link>
          <button className="bouton bouton--marque" type="submit">
            Enregistrer
          </button>
        </div>
      </form>
    </div>
  );
}
