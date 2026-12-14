'use client';

import { useRouter } from 'next/navigation';
import { useOptimistic, useTransition } from 'react';
import {
  LIBELLES_DES_VUES,
  retenirLaVueDesParrains,
  VUES_DES_PARRAINS,
  type VueDesParrains,
} from '@/lib/accompagnants-parrains';

/** Trois lignes pour la liste, quatre cases pour les cartes. */
function Dessin({ vue }: { vue: VueDesParrains }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      {vue === 'liste' ? (
        <path d="M2 4h12M2 8h12M2 12h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <path
          d="M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

/**
 * « Liste | Cartes », à droite du titre « Les parrains » (demande de Ludo,
 * 14 décembre 2026). Le choix s'applique tout de suite, sans bouton
 * « Appliquer » : il s'écrit dans un cookie de ce navigateur, et le serveur
 * rend aussitôt l'autre vue — c'est lui qui lit le cookie, à chaque page, pour
 * ne jamais montrer la liste avant de passer aux cartes.
 *
 * Le bouton choisi change sur-le-champ ; si la nouvelle vue n'arrive pas
 * (réseau coupé), il revient de lui-même à ce que l'écran montre vraiment.
 */
export default function ChoixDeLaVueDesParrains({ vue }: { vue: VueDesParrains }) {
  const router = useRouter();
  const [, demarrer] = useTransition();
  const [choisie, annoncer] = useOptimistic(vue);

  function choisir(voulue: VueDesParrains) {
    if (voulue === choisie) return;
    retenirLaVueDesParrains(voulue);
    demarrer(() => {
      annoncer(voulue);
      router.refresh();
    });
  }

  return (
    <div className="parrains-vues" role="group" aria-label="Affichage des parrains">
      {VUES_DES_PARRAINS.map((v) => (
        <button
          key={v}
          type="button"
          className="parrains-vue"
          aria-pressed={choisie === v}
          onClick={() => choisir(v)}
        >
          <Dessin vue={v} />
          {LIBELLES_DES_VUES[v]}
        </button>
      ))}
    </div>
  );
}
