'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Le métier du candidat, modifiable sur place dans le bloc « Sa recherche »
 * de l'onglet « Profil » — pour qui peut corriger la fiche (son référent, son
 * parrain, l'administration ; la RLS en décide, pas cet écran).
 *
 * Pas de bouton : le métier s'enregistre en quittant le champ ou sur Entrée,
 * Échap rend l'ancienne valeur. La route écrit les deux colonnes qui portent
 * le métier (`emploi_recherche` et `metier_libelle`, celle reprise de Bubble),
 * pour que l'en-tête, la liste et les documents disent tous la même chose.
 */
export default function MetierDeLaFiche({ candidat, initial }: { candidat: string; initial: string | null }) {
  const router = useRouter();
  const [valeur, setValeur] = useState(initial ?? '');
  // La dernière valeur enregistrée : on ne renvoie rien si elle n'a pas changé.
  const [enregistree, setEnregistree] = useState((initial ?? '').trim());
  const [etat, setEtat] = useState<'repos' | 'envoi' | 'enregistre'>('repos');
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer() {
    const propre = valeur.trim();
    if (propre === enregistree) return;
    if (propre.length > 200) {
      setErreur('Le métier tient en 200 caractères au plus.');
      return;
    }

    setErreur(null);
    setEtat('envoi');
    try {
      const reponse = await fetch(`/api/candidats/${candidat}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emploi_recherche: propre }),
      });
      const lu = (await reponse.json().catch(() => null)) as { erreur?: string } | null;
      if (!reponse.ok) {
        setErreur(lu?.erreur ?? 'L’enregistrement a échoué. Réessayez.');
        setEtat('repos');
        return;
      }
      setEnregistree(propre);
      setValeur(propre);
      setEtat('enregistre');
      // L'en-tête et la liste relisent le métier.
      router.refresh();
    } catch {
      setErreur('Le serveur ne répond pas. Ce changement n’est pas enregistré.');
      setEtat('repos');
    }
  }

  return (
    <dd className="metier-sur-place" data-aide="metier-de-la-fiche">
      <input
        type="text"
        value={valeur}
        maxLength={200}
        placeholder="non renseigné"
        aria-labelledby="intitule-metier"
        aria-invalid={erreur ? true : undefined}
        disabled={etat === 'envoi'}
        onChange={(e) => {
          setValeur(e.target.value);
          if (etat === 'enregistre') setEtat('repos');
        }}
        onBlur={enregistrer}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setValeur(enregistree);
            setErreur(null);
          }
        }}
      />
      {/* Sur le papier, le texte seul : un champ imprimé n'ajoute rien. */}
      <span className="metier-imprime">{enregistree || 'non renseigné'}</span>
      {etat === 'enregistre' && (
        <span className="metier-etat" role="status">
          Enregistré
        </span>
      )}
      {erreur && (
        <span className="erreur metier-etat" role="alert">
          {erreur}
        </span>
      )}
    </dd>
  );
}
