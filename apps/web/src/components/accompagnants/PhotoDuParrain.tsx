'use client';

import { useCallback, useEffect, useState } from 'react';
import { EVENEMENT_PHOTO } from './FreresConnectes';

/**
 * La photo d'un parrain, posée par-dessus ses initiales dans le rond de
 * l'onglet « Parrains » (0151).
 *
 * Elle ne se charge qu'à l'approche de l'écran : la liste peut être longue, et
 * chaque photo passe par la route qui vérifie le droit de la voir.
 *
 * Si elle ne se charge pas — photo retirée entre-temps, réseau coupé, session
 * expirée —, elle s'efface : les initiales, dessous, restent seules, au lieu de
 * l'icône d'image cassée du navigateur.
 *
 * Sur sa propre ligne (`aMoi`), elle suit ce que le frère fait de sa photo dans
 * sa fiche, ouverte par-dessus l'onglet (le stylo, 0148) : déposée, changée ou
 * retirée, le rond le montre aussitôt, sans attendre que la minute de mémoire
 * du navigateur soit passée. C'est le signal qu'écoutent déjà les frères
 * connectés du menu.
 */
export default function PhotoDuParrain({
  profilId,
  cote,
  aPhoto = true,
  aMoi = false,
}: {
  profilId: string;
  cote: number;
  /** Ce que la base en disait au rendu de la page. */
  aPhoto?: boolean;
  /** La ligne de la personne connectée : sa photo peut changer sous ses yeux. */
  aMoi?: boolean;
}) {
  const [echec, setEchec] = useState(false);
  // 0 tant que rien n'a changé ; ensuite l'instant du changement, qui donne à
  // la photo une adresse neuve : le navigateur ne ressert pas l'ancienne.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!aMoi) return;
    const nouvellePhoto = () => {
      setVersion(Date.now());
      setEchec(false);
    };
    window.addEventListener(EVENEMENT_PHOTO, nouvellePhoto);
    return () => window.removeEventListener(EVENEMENT_PHOTO, nouvellePhoto);
  }, [aMoi]);

  // Une image peut avoir échoué avant que React n'écoute ses événements (elle
  // est dans la page dès le premier rendu) : son état se lit à l'éveil. Une
  // photo est toujours un JPEG, un PNG ou un WebP : chargée, elle a une
  // largeur. Une image qui attend encore son tour n'est pas « complète ».
  const aLEveil = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth === 0) setEchec(true);
  }, []);

  // Rien à montrer : la base ne connaît pas de photo et rien n'a changé depuis,
  // ou la photo ne se charge pas (retirée : la route répond qu'il n'y en a plus).
  if (echec || (!aPhoto && version === 0)) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      // Une image neuve à chaque changement : son chargement repart de zéro.
      key={version}
      ref={aLEveil}
      src={`/api/accompagnants/photo/${profilId}${version ? `?v=${version}` : ''}`}
      alt=""
      width={cote}
      height={cote}
      loading="lazy"
      decoding="async"
      onError={() => setEchec(true)}
    />
  );
}
