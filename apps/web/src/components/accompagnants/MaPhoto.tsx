'use client';

import { useRef, useState } from 'react';
import { EVENEMENT_PHOTO } from './FreresConnectes';

/**
 * « Ma photo » : la photo du frère, celle que les autres frères voient sous
 * le logo du menu (0139). Déposée dès qu'elle est choisie, sans bouton
 * « Enregistrer » ; « Retirer » la reprend.
 *
 * Sert à deux endroits : Paramètres › Ma photo, et la dernière étape de
 * l'ouverture du compte d'un frère invité (demande de Ludo, 14 décembre 2026).
 */
export default function MaPhoto({
  moi,
  aPhotoAuDepart = true,
}: {
  /** Le compte du frère connecté. */
  moi: string;
  /** Faux pour un compte qui vient de naître : rien à afficher encore. */
  aPhotoAuDepart?: boolean;
}) {
  const [aPhoto, setAPhoto] = useState(aPhotoAuDepart);
  const [version, setVersion] = useState(0);
  const [photoEnCours, setPhotoEnCours] = useState(false);
  const [erreurPhoto, setErreurPhoto] = useState<string | null>(null);
  const selecteur = useRef<HTMLInputElement>(null);

  // La photo : déposée dès qu'elle est choisie, sans bouton « Enregistrer ».
  async function changerPhoto(requete: Promise<Response>) {
    setPhotoEnCours(true);
    setErreurPhoto(null);
    try {
      const r = await requete;
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErreurPhoto(resultat.erreur ?? 'L’opération a échoué. Réessayez.');
        return false;
      }
      setVersion(Date.now());
      window.dispatchEvent(new Event(EVENEMENT_PHOTO));
      return true;
    } catch {
      setErreurPhoto('La connexion au serveur a échoué. Réessayez.');
      return false;
    } finally {
      setPhotoEnCours(false);
    }
  }

  function deposerPhoto(fichier: File | undefined) {
    if (!fichier) return;
    if (fichier.size > 2 * 1024 * 1024) {
      setErreurPhoto('La photo dépasse 2 Mo.');
      return;
    }
    const corps = new FormData();
    corps.set('photo', fichier);
    changerPhoto(fetch('/api/accompagnants/photo', { method: 'POST', body: corps })).then(
      (ok) => ok && setAPhoto(true),
    );
  }

  function retirerPhoto() {
    changerPhoto(fetch('/api/accompagnants/photo', { method: 'DELETE' })).then((ok) => ok && setAPhoto(false));
  }

  return (
    <div className="fenetre-parametres-reglage">
      <div className="fenetre-parametres-photo">
        {aPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/accompagnants/photo/${moi}?v=${version}`}
            alt="Votre photo"
            width={72}
            height={72}
            onError={() => setAPhoto(false)}
          />
        ) : (
          <span className="maigre">Pas de photo : les frères voient vos initiales.</span>
        )}
      </div>
      <input
        ref={selecteur}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="visuellement-cache"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          deposerPhoto(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <span className="accompagnants-gestes">
        <button
          type="button"
          className="bouton bouton--petit"
          onClick={() => selecteur.current?.click()}
          disabled={photoEnCours}
        >
          {photoEnCours ? 'Envoi…' : aPhoto ? 'Changer' : 'Choisir une photo'}
        </button>
        {aPhoto && (
          <button
            type="button"
            className="bouton bouton--petit bouton--danger"
            onClick={retirerPhoto}
            disabled={photoEnCours}
          >
            Retirer
          </button>
        )}
      </span>
      <p className="aide">JPEG, PNG ou WebP, 2 Mo au plus. Seuls les frères de la commission la voient.</p>
      {erreurPhoto && (
        <p className="erreur" role="alert">
          {erreurPhoto}
        </p>
      )}
    </div>
  );
}
