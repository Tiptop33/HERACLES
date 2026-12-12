import Link from 'next/link';
import { redirect } from 'next/navigation';
import Barre from '@/components/Barre';
import SymboleDeCommission from '@/components/SymboleDeCommission';
import {
  cheminDeCommission,
  destinationApresConnexion,
  etatDeCommission,
  libelleDeCommission,
  phraseDeCommission,
} from '@/lib/commissions';
import { mesCommissions } from '@/lib/commissions-serveur';
import { cheminMascaron } from '@/lib/logo';
import { exigerProfil } from '@/lib/profil';

export const metadata = { title: 'Mes commissions — HERACLES' };

/**
 * Le portail : une tuile par commission que ce compte peut ouvrir, et celles-là
 * seulement — les autres ne sont pas montrées (décision du 12 décembre 2026).
 *
 * On n'y arrive qu'avec plusieurs commissions. Avec une seule, la connexion
 * mène droit dedans, et cette page renvoie de même : un choix à une seule
 * réponse n'est pas un choix.
 */
export default async function Portail() {
  const profil = await exigerProfil();
  const commissions = await mesCommissions();

  const ailleurs = destinationApresConnexion(profil.role, commissions);
  if (ailleurs !== '/portail') redirect(ailleurs);

  return (
    <>
      <Barre profil={profil} espace="mes commissions" accueil="/portail" />

      <main className="corps portail">
        {/* Le mascaron de l'OAF, en tête : les commissions sont les siennes.
            `<img>` et non `next/image`, comme le logo : le fichier est déposé à
            la main. `alt` dit ce que l'image écrit elle-même. */}
        {cheminMascaron && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="portail-mascaron"
            src={cheminMascaron}
            alt="OAF — Œuvre d’Assistance Fraternelle"
          />
        )}

        <h1 className="portail-titre">Mes commissions</h1>

        {commissions.length === 0 ? (
          <p className="aide" role="status">
            Aucune commission n’est ouverte à ce compte pour l’instant. Adressez-vous à
            l’administration d’HERACLES.
          </p>
        ) : (
          <ul className="portail-tuiles">
            {commissions.map((commission) => (
              <li key={commission}>
                <Link
                  href={cheminDeCommission(commission)}
                  className={`portail-tuile portail-tuile--${etatDeCommission(commission)}`}
                >
                  <SymboleDeCommission commission={commission} />
                  <strong>{libelleDeCommission(commission)}</strong>
                  <span>{phraseDeCommission(commission)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
