'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * La fenêtre de confirmation avant de supprimer un parrain (migration 0129).
 *
 * Flottante, non modale et déplaçable, comme le détail d'une offre : pas de
 * voile, le tableau reste lisible dessous. Elle se déplace par sa barre de
 * titre et se referme par la croix, « Annuler » ou « Échap ».
 *
 * Elle dit ce qu'on perd et ce qui reste, plutôt que « êtes-vous sûr ? ».
 */

type Position = { x: number; y: number };

/** L'écart minimal avec les bords de l'écran. */
const MARGE = 16;

/** La position, ramenée dans l'écran : la fenêtre y reste entière. */
function bornee(p: Position, largeur: number, hauteur: number): Position {
  const maxX = Math.max(MARGE, window.innerWidth - largeur - MARGE);
  const maxY = Math.max(MARGE, window.innerHeight - hauteur - MARGE);
  return { x: Math.min(Math.max(MARGE, p.x), maxX), y: Math.min(Math.max(MARGE, p.y), maxY) };
}

export default function FenetreDeSuppressionDuParrain({
  nom,
  lignes,
  candidats,
  enCours,
  erreur,
  confirmer,
  fermer,
}: {
  /** Le nom du parrain, ou son adresse s'il n'a pas donné de nom. */
  nom: string;
  /** Nombre de lignes du tableau sous ce parrain. */
  lignes: number;
  /** Nombre de candidats qu'il a présentés. */
  candidats: number;
  enCours: boolean;
  erreur: string | null;
  confirmer: () => void;
  fermer: () => void;
}) {
  const fenetre = useRef<HTMLDivElement>(null);
  const prise = useRef<Position | null>(null);
  // `null` tant qu'on ne l'a pas déplacée : elle naît en haut à droite, par le CSS.
  const [position, setPosition] = useState<Position | null>(null);

  const dimensions = () => {
    const boite = fenetre.current?.getBoundingClientRect();
    return { largeur: boite?.width ?? 0, hauteur: boite?.height ?? 0 };
  };

  // L'écran tourne, la fenêtre du navigateur rétrécit : on la ramène dedans.
  useLayoutEffect(() => {
    const ramener = () =>
      setPosition((p) => {
        if (!p) return p;
        const { largeur, hauteur } = dimensions();
        return bornee(p, largeur, hauteur);
      });
    window.addEventListener('resize', ramener);
    return () => window.removeEventListener('resize', ramener);
  }, []);

  // « Échap » referme — sauf pendant l'envoi, ou si une autre fenêtre s'en sert déjà.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || enCours) return;
      fermer();
    };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [fermer, enCours]);

  // Le glisser, par la barre de titre. Pointer Events : souris, stylet, doigt.
  function saisir(e: React.PointerEvent<HTMLDivElement>) {
    // Pas depuis la croix : un clic dessus doit fermer, pas déplacer.
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    const boite = fenetre.current?.getBoundingClientRect();
    if (!boite) return;
    prise.current = { x: e.clientX - boite.left, y: e.clientY - boite.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function glisser(e: React.PointerEvent<HTMLDivElement>) {
    if (!prise.current) return;
    const { largeur, hauteur } = dimensions();
    setPosition(bornee({ x: e.clientX - prise.current.x, y: e.clientY - prise.current.y }, largeur, hauteur));
  }

  function lacher(e: React.PointerEvent<HTMLDivElement>) {
    prise.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }

  return (
    <div
      ref={fenetre}
      className="flottante fenetre-suppression-parrain"
      role="dialog"
      aria-labelledby="suppression-parrain-titre"
      style={position ? { left: position.x, top: position.y, right: 'auto' } : undefined}
    >
      <div
        className="flottante-barre fenetre-offre-barre"
        onPointerDown={saisir}
        onPointerMove={glisser}
        onPointerUp={lacher}
        onPointerCancel={lacher}
      >
        <h2 id="suppression-parrain-titre">Supprimer le parrain {nom}&nbsp;?</h2>
        <button
          type="button"
          className="fenetre-offre-fermer"
          onClick={fermer}
          disabled={enCours}
          aria-label="Fermer sans rien supprimer"
        >
          ✕
        </button>
      </div>

      <div className="flottante-corps">
        <p>
          {lignes > 1 ? `Ses ${lignes} lignes disparaîtront` : 'Sa ligne disparaîtra'} du tableau :
          ses invitations, <strong>ses liens</strong>, qui ne s’ouvriront plus, et son rattachement
          aux candidats qu’il a présentés.
        </p>
        <p>
          {candidats > 0
            ? `Les fiches de ${candidats > 1 ? `ses ${candidats} candidats` : 'son candidat'} restent, avec leur présentation.`
            : 'Il n’a présenté aucun candidat.'}{' '}
          Un parrain venu de Bubble ne revient pas à la reprise suivante.
        </p>
        <p className="aide">
          Cela ne se défait pas.
        </p>

        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}

        <div className="flottante-actions">
          <button type="button" className="bouton" onClick={fermer} disabled={enCours}>
            Annuler
          </button>
          <button type="button" className="bouton bouton--danger" onClick={confirmer} disabled={enCours}>
            {enCours ? 'Suppression…' : 'Supprimer le parrain'}
          </button>
        </div>
      </div>
    </div>
  );
}
