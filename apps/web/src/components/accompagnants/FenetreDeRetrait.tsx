import Link from 'next/link';
import { LIBELLE_ROLE_ACCOMPAGNANTS, libelleDepartement } from '@/lib/accompagnants';
import type { MembreVisible } from '@/lib/accompagnants-serveur';

/**
 * La fenêtre de confirmation avant de retirer un frère de la commission, ou
 * d'annuler son invitation. Même façon de faire que les autres fenêtres
 * d'HERACLES : rendue par le serveur sur la foi de l'adresse, refermée par
 * « Annuler », un clic à côté ou le retour du navigateur.
 *
 * Elle dit ce qui part et ce qui reste : seul l'accès à la commission
 * Accompagnants est retiré, jamais le compte ni ses autres commissions.
 */
export default function FenetreDeRetrait({ membre, fermer }: { membre: MembreVisible; fermer: string }) {
  const nom = [membre.prenom, membre.nom].filter(Boolean).join(' ') || membre.email;
  const quoi = `${LIBELLE_ROLE_ACCOMPAGNANTS[membre.role]} — ${libelleDepartement(membre.departement)}`;
  const invitation = membre.nature === 'invitee';

  return (
    <div className="fenetre-fond">
      <Link href={fermer} className="fenetre-voile" aria-label="Fermer sans rien retirer" scroll={false} />

      <div className="fenetre" role="dialog" aria-modal="true" aria-labelledby="retrait-titre">
        <h2 id="retrait-titre">
          {invitation ? `Annuler l’invitation de ${nom}` : `Retirer ${nom} de la commission`}&nbsp;?
        </h2>

        {invitation ? (
          <p>
            Le lien qu’il a reçu ne fonctionnera plus. Il passe dans la liste des frères retirés, d’où vous pourrez
            l’inviter de nouveau.
          </p>
        ) : (
          <>
            <p>
              {nom} perd son rôle <strong>{quoi}</strong>. S’il n’a plus aucun rôle dans la commission, il n’y a plus
              accès.
            </p>
            <p className="aide">
              Seul l’accès à la commission Accompagnants est retiré : son compte et ses autres commissions restent
              intacts. Une nouvelle invitation le fera revenir.
            </p>
          </>
        )}

        <div className="fenetre-gestes">
          <Link href={fermer} className="bouton" scroll={false}>
            Annuler
          </Link>
          <form method="post" action="/api/accompagnants/retirer">
            <input type="hidden" name="id" value={membre.id} />
            <button className="bouton bouton--danger" type="submit">
              {invitation ? 'Annuler l’invitation' : 'Retirer de la commission'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
