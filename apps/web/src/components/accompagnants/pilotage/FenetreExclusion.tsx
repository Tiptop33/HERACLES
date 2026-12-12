import Link from 'next/link';
import type { LigneDeBord } from '@/lib/accompagnants-pilotage';

/**
 * La proposition d'exclusion, par le pilote du département (0142). Elle ne
 * retire rien : la commission décide en réunion, son responsable enregistre.
 */
export default function FenetreExclusion({ ligne, fermer }: { ligne: LigneDeBord; fermer: string }) {
  const nom = [ligne.prenom, ligne.nom].filter(Boolean).join(' ') || 'ce candidat';
  return (
    <div className="fenetre-fond">
      <Link href={fermer} className="fenetre-voile" aria-label="Fermer sans rien proposer" scroll={false} />
      <form
        method="post"
        action="/api/accompagnants/pilotage"
        className="fenetre pilotage-fenetre"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exclusion-titre"
      >
        <h2 id="exclusion-titre">Proposer l’exclusion de {nom}&nbsp;?</h2>
        <p>
          La proposition est transmise à la commission. Rien ne change pour le candidat tant que la commission n’a pas
          décidé et que son responsable n’a pas enregistré la décision.
        </p>
        <input type="hidden" name="geste" value="proposer" />
        <input type="hidden" name="acc" value={ligne.id} />
        <label className="champ">
          <span>Motif</span>
          <textarea name="motif" rows={4} maxLength={2000} required />
        </label>
        <div className="fenetre-gestes">
          <Link href={fermer} className="bouton" scroll={false}>
            Annuler
          </Link>
          <button className="bouton bouton--danger" type="submit">
            Proposer l’exclusion
          </button>
        </div>
      </form>
    </div>
  );
}
