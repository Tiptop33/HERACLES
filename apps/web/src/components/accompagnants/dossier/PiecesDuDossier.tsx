'use client';

import { useRef, useState } from 'react';
import {
  ACCEPTE_PIECE,
  GENRES_DE_PIECE,
  LIBELLE_PIECE,
  TAILLE_MAX_PIECE,
  tailleLisible,
  type GenreDePiece,
  type PieceJointe,
} from '@/lib/accompagnants-dossier';

/**
 * Le CV (obligatoire) et la lettre de motivation (facultative) que le candidat
 * joint à son dossier d'engagement (migration 0138). Le dépôt part dès que le
 * fichier est choisi, sans bouton « Enregistrer » ; un nouveau fichier
 * remplace le précédent. Chaque changement renvoie ce qui manque encore avant
 * l'envoi, que le formulaire affiche à côté.
 */
export default function PiecesDuDossier({
  pieces: initiales,
  surChangement,
}: {
  pieces: PieceJointe[];
  /** Appelé après chaque dépôt ou retrait, avec ce qui manque encore. */
  surChangement: (manques: string[]) => void;
}) {
  const [pieces, setPieces] = useState<PieceJointe[]>(initiales);
  const [enCours, setEnCours] = useState<GenreDePiece | null>(null);
  const [erreur, setErreur] = useState<{ genre: GenreDePiece; texte: string } | null>(null);

  async function appliquer(genre: GenreDePiece, reponse: Promise<Response>) {
    setEnCours(genre);
    setErreur(null);
    try {
      const r = await reponse;
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErreur({ genre, texte: resultat.erreur ?? 'L’opération a échoué. Réessayez.' });
        return;
      }
      setPieces(resultat.pieces ?? []);
      surChangement(resultat.manques ?? []);
    } catch {
      setErreur({ genre, texte: 'La connexion au serveur a échoué. Réessayez.' });
    } finally {
      setEnCours(null);
    }
  }

  function deposer(genre: GenreDePiece, fichier: File | undefined) {
    if (!fichier) return;
    if (fichier.size > TAILLE_MAX_PIECE) {
      setErreur({ genre, texte: 'Ce fichier dépasse 10 Mo.' });
      return;
    }
    const corps = new FormData();
    corps.set('genre', genre);
    corps.set('fichier', fichier);
    appliquer(genre, fetch('/api/accompagnants/dossier/pieces', { method: 'POST', body: corps }));
  }

  function retirer(piece: PieceJointe) {
    appliquer(piece.genre, fetch(`/api/accompagnants/dossier/pieces/${piece.id}`, { method: 'DELETE' }));
  }

  return (
    <section className="carte dossier-bloc">
      <h2>CV et lettre de motivation</h2>
      <p className="maigre">Le CV est obligatoire, la lettre conseillée. PDF, Word ou image, 10 Mo au plus.</p>
      {GENRES_DE_PIECE.map((genre) => (
        <Piece
          key={genre}
          genre={genre}
          piece={pieces.find((p) => p.genre === genre)}
          enCours={enCours === genre}
          occupe={enCours !== null}
          erreur={erreur?.genre === genre ? erreur.texte : null}
          deposer={(f) => deposer(genre, f)}
          retirer={retirer}
        />
      ))}
    </section>
  );
}

function Piece({
  genre,
  piece,
  enCours,
  occupe,
  erreur,
  deposer,
  retirer,
}: {
  genre: GenreDePiece;
  piece: PieceJointe | undefined;
  enCours: boolean;
  occupe: boolean;
  erreur: string | null;
  deposer: (f: File | undefined) => void;
  retirer: (p: PieceJointe) => void;
}) {
  const selecteur = useRef<HTMLInputElement>(null);
  const libelle = LIBELLE_PIECE[genre] + (genre === 'cv' ? '' : ' (facultative)');

  return (
    <div className="dossier-piece">
      <p className="dossier-piece-titre">{libelle}</p>
      {piece ? (
        <p className="dossier-piece-fichier">
          <a href={`/api/accompagnants/dossier/pieces/${piece.id}`}>{piece.nom}</a>{' '}
          <span className="maigre">· {tailleLisible(piece.taille)}</span>
        </p>
      ) : (
        <p className="maigre dossier-piece-fichier">Aucun fichier.</p>
      )}
      <input
        ref={selecteur}
        type="file"
        accept={ACCEPTE_PIECE}
        className="visuellement-cache"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          deposer(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <span className="dossier-piece-gestes">
        <button
          type="button"
          className="bouton bouton--petit"
          onClick={() => selecteur.current?.click()}
          disabled={occupe}
        >
          {enCours ? 'Envoi…' : piece ? 'Remplacer' : 'Joindre'}
        </button>
        {piece && (
          <button
            type="button"
            className="bouton bouton--petit bouton--danger"
            onClick={() => retirer(piece)}
            disabled={occupe}
            aria-label={`Retirer ${LIBELLE_PIECE[genre]}`}
          >
            Retirer
          </button>
        )}
      </span>
      {erreur && (
        <p className="erreur" role="alert">
          {erreur}
        </p>
      )}
    </div>
  );
}
