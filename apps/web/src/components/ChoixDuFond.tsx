'use client';

import { useState } from 'react';
import { FONDS, LIBELLES_DES_FONDS, appliquerLeFond, type Fond } from '@/lib/fond-d-ecran';

/**
 * Trois boutons radio, appliqués au clic : pas de bouton « Enregistrer ».
 *
 * Le clic écrit le cookie (relu au prochain chargement par le script de
 * `layout.tsx`) et pose aussitôt l'attribut sur `<html>` : l'écran change de
 * fond sous le doigt, sans rechargement.
 *
 * Deux écrans le posent, et c'est le même réglage : Paramètres › Fond d'écran
 * et « Mon compte » (demande du 9 décembre 2026). Le cookie est commun, un
 * choix fait à l'un se retrouve coché à l'autre.
 */
export default function ChoixDuFond({ initial }: { initial: Fond }) {
  const [fond, setFond] = useState<Fond>(initial);

  function choisir(nouveau: Fond) {
    setFond(nouveau);
    appliquerLeFond(nouveau);
  }

  return (
    <fieldset className="choix-en-ligne" data-aide="fond-d-ecran">
      <legend>Fond de l’application sur ce navigateur</legend>
      <div className="choix-en-ligne-options">
        {FONDS.map((valeur) => (
          <label key={valeur}>
            <input
              type="radio"
              name="fond-d-ecran"
              value={valeur}
              checked={fond === valeur}
              onChange={() => choisir(valeur)}
            />
            {LIBELLES_DES_FONDS[valeur]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
