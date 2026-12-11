'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import type { ExerciceArchive } from '@/lib/documents/archives';

type Props = {
  exercices: ExerciceArchive[];
  /** L'exercice affiché (« 2024 »), ou une chaîne vide pour tous. */
  choisi: string;
};

/**
 * Le menu « Période » au-dessus des trois colonnes de Paramètres › Archives :
 * il ne propose que les exercices où se trouve au moins un PDF.
 *
 * Le choix s'applique aussitôt, sans bouton, comme le filtre des connexions :
 * il change l'adresse (`?exercice=2024`), et le serveur ne rend que les PDF de
 * cet exercice. Un filtre porté par l'adresse se met en favori et se défait
 * avec « retour ».
 */
export default function FiltreDesExercices({ exercices, choisi }: Props) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();

  function choisir(cle: string) {
    const adresse = cle
      ? `/espace/parametres/archives?exercice=${encodeURIComponent(cle)}`
      : '/espace/parametres/archives';
    demarrer(() => router.replace(adresse, { scroll: false }));
  }

  return (
    <label className="champ" style={{ maxWidth: '22rem' }} data-aide="periode-des-archives">
      <span>Période</span>
      <select
        value={choisi}
        onChange={(evenement) => choisir(evenement.target.value)}
        aria-busy={enCours}
      >
        <option value="">Tous les exercices</option>
        {exercices.map((e) => (
          <option key={e.cle} value={e.cle}>
            {e.libelle}
          </option>
        ))}
      </select>
    </label>
  );
}
