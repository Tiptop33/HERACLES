'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { COMMISSIONS, libelleDeCommission, type Commission } from '@/lib/commissions';

type Props = {
  id: string;
  nom: string;
  commissions: Commission[];
  cEstMoi: boolean;
};

/**
 * La cellule « Commissions » d'un compte : une case par commission. Cocher
 * s'applique aussitôt, comme le rôle et la loge juste à côté.
 *
 * L'écran montre d'abord le nouveau choix, puis revient à l'ancien si le
 * serveur refuse — la base reste la seule à dire ce qui est enregistré.
 *
 * Deux cases ne se décochent pas : sa propre case Emploi — l'écran des comptes
 * y vit, on s'enfermerait dehors — et la dernière case cochée d'un compte, qui
 * n'ouvrirait plus rien.
 */
export default function CommissionsDuCompte({ id, nom, commissions, cEstMoi }: Props) {
  const router = useRouter();
  const [cochees, setCochees] = useState<Commission[]>(commissions);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer(commission: Commission, ouverte: boolean) {
    const avant = cochees;
    setCochees(ouverte ? [...avant, commission] : avant.filter((c) => c !== commission));
    setErreur(null);
    setEnvoi(true);

    try {
      const reponse = await fetch('/api/comptes/commissions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, commission, ouverte }),
      });
      const resultat = await reponse.json().catch(() => ({}));
      if (!reponse.ok) {
        setCochees(avant);
        setErreur(resultat.erreur ?? "La commission n'a pas pu être modifiée.");
        return;
      }
      router.refresh();
    } catch {
      setCochees(avant);
      setErreur('La connexion au serveur a échoué. Réessayez.');
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <td className="maigre">
      <div className="commissions-du-compte" role="group" aria-label={`Commissions du compte de ${nom}`}>
        {COMMISSIONS.map((commission) => {
          const cochee = cochees.includes(commission);
          const derniere = cochee && cochees.length === 1;
          const maCaseEmploi = cEstMoi && commission === 'emploi' && cochee;
          return (
            <label
              key={commission}
              title={
                maCaseEmploi
                  ? 'On ne se retire pas la commission Emploi.'
                  : derniere
                    ? 'Un compte garde au moins une commission.'
                    : undefined
              }
            >
              <input
                type="checkbox"
                checked={cochee}
                disabled={envoi || derniere || maCaseEmploi}
                onChange={(e) => enregistrer(commission, e.target.checked)}
              />
              {libelleDeCommission(commission)}
            </label>
          );
        })}
      </div>
      {erreur && (
        <p className="erreur" role="alert" style={{ margin: '0.3rem 0 0' }}>
          {erreur}
        </p>
      )}
    </td>
  );
}
