import Link from 'next/link';
import { LIBELLE_ROLE_ACCOMPAGNANTS, libelleDepartement } from '@/lib/accompagnants';
import type { FrereRetire } from '@/lib/accompagnants-serveur';

/**
 * La fenêtre de confirmation avant d'effacer définitivement un frère retiré.
 * Même façon de faire que la fenêtre de retrait : rendue par le serveur sur
 * la foi de l'adresse, refermée par « Annuler », un clic à côté ou le retour
 * du navigateur.
 *
 * Elle dit ce qui part : la trace de son rôle, et son compte s'il ne sert à
 * rien d'autre (décision de Ludo, 12 décembre 2026). Un compte qui a EMPLOI
 * ou une autre commission reste toujours.
 */
export default function FenetreDEffacement({ frere, fermer }: { frere: FrereRetire; fermer: string }) {
  const nom = [frere.prenom, frere.nom].filter(Boolean).join(' ') || frere.email;
  const quoi = `${LIBELLE_ROLE_ACCOMPAGNANTS[frere.role]} — ${libelleDepartement(frere.departement)}`;

  return (
    <div className="fenetre-fond">
      <Link href={fermer} className="fenetre-voile" aria-label="Fermer sans rien effacer" scroll={false} />

      <div className="fenetre" role="dialog" aria-modal="true" aria-labelledby="effacement-titre">
        <h2 id="effacement-titre">Effacer définitivement {nom}&nbsp;?</h2>
        {frere.nature === 'invitee' ? (
          <p>
            Son invitation annulée (<strong>{quoi}</strong>) disparaît de la liste des frères retirés. Pour le faire
            venir, il faudra l’inviter de nouveau.
          </p>
        ) : (
          <p>
            Son rôle <strong>{quoi}</strong> disparaît de la liste des frères retirés. Il ne pourra plus être réactivé :
            pour le faire revenir, il faudra l’inviter de nouveau.
          </p>
        )}
        <p className="aide">
          Si son compte HERACLES ne lui sert à rien d’autre (aucune autre commission), il est supprimé lui aussi. S’il a
          EMPLOI ou une autre commission, son compte reste intact.
        </p>

        <div className="fenetre-gestes">
          <Link href={fermer} className="bouton" scroll={false}>
            Annuler
          </Link>
          <form method="post" action="/api/accompagnants/effacer">
            <input type="hidden" name="id" value={frere.id} />
            <input type="hidden" name="nature" value={frere.nature} />
            <button className="bouton bouton--danger" type="submit">
              Effacer définitivement
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
