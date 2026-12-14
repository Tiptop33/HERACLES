'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Rend son contenu au bout de la page (`createPortal` dans `body`).
 *
 * Le corps de la commission ACCOMPAGNANTS isole son empilement (`isolation`,
 * pour le filigrane) : une fenêtre flottante rendue dedans passait sous le
 * menu, et sur un téléphone son titre et sa croix disparaissaient derrière le
 * bandeau collé en haut. Même raison que la fenêtre « Inviter un frère ».
 *
 * Rien n'est rendu avant l'hydratation : `document` n'existe pas côté serveur.
 */
export default function AuBoutDeLaPage({ children }: { children: React.ReactNode }) {
  const [monte, setMonte] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- le portail attend le navigateur
  useEffect(() => setMonte(true), []);
  return monte ? createPortal(children, document.body) : null;
}
