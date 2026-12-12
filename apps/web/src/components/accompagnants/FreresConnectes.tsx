'use client';

import { useCallback, useEffect, useState } from 'react';

type FrereConnecte = { profil_id: string; prenom: string | null; nom: string | null; a_photo: boolean; moi: boolean };

/** Un signe de vie par minute ; la base compte connecté qui en a donné un depuis moins de deux. */
const INTERVALLE_MS = 60_000;
/** Au-delà, un « +N » résume le reste : la colonne du menu reste propre. */
const MAX_VISIBLES = 12;

/** L'événement que Paramètres › Ma photo envoie après un changement de photo. */
export const EVENEMENT_PHOTO = 'accompagnants-photo';

const nomComplet = (f: FrereConnecte) => [f.prenom, f.nom].filter(Boolean).join(' ') || 'Frère';
const initiales = (f: FrereConnecte) =>
  (
    [f.prenom, f.nom]
      .filter(Boolean)
      .map((m) => m!.trim().charAt(0).toUpperCase())
      .join('') || '?'
  ).slice(0, 2);

/**
 * Les frères connectés, en photo sous le logo du menu (demande de Ludo,
 * 12 décembre 2026). Au survol — ou au toucher sur téléphone et tablette,
 * qui donne le focus —, une bulle donne le prénom et le nom. Sans photo, les
 * initiales.
 *
 * L'appel qui lit la liste signale aussi la présence : tant que l'écran est
 * ouvert et visible, une fois par minute. Onglet caché, plus rien ne part.
 * Rien n'est lu d'EMPLOI : la liste vient de la base de la commission (0139),
 * et ne contient que les frères — pas les candidats.
 */
export default function FreresConnectes() {
  const [connectes, setConnectes] = useState<FrereConnecte[]>([]);
  const [version, setVersion] = useState(0);

  const actualiser = useCallback(async () => {
    if (document.visibilityState === 'hidden') return;
    try {
      const r = await fetch('/api/accompagnants/connectes', { method: 'POST' });
      if (!r.ok) return;
      const resultat = await r.json().catch(() => ({}));
      if (Array.isArray(resultat.connectes)) setConnectes(resultat.connectes);
    } catch {
      // Réseau coupé : la liste garde son dernier état, le prochain tour réessaie.
    }
  }, []);

  useEffect(() => {
    const premier = setTimeout(actualiser, 0);
    const minuterie = setInterval(actualiser, INTERVALLE_MS);
    const auRetour = () => {
      if (document.visibilityState === 'visible') actualiser();
    };
    const nouvellePhoto = () => {
      setVersion(Date.now());
      actualiser();
    };
    document.addEventListener('visibilitychange', auRetour);
    window.addEventListener(EVENEMENT_PHOTO, nouvellePhoto);
    return () => {
      clearTimeout(premier);
      clearInterval(minuterie);
      document.removeEventListener('visibilitychange', auRetour);
      window.removeEventListener(EVENEMENT_PHOTO, nouvellePhoto);
    };
  }, [actualiser]);

  if (connectes.length === 0) return null;
  const visibles = connectes.slice(0, MAX_VISIBLES);
  const reste = connectes.slice(MAX_VISIBLES);

  return (
    <section className="accompagnants-connectes" aria-label="Frères connectés">
      <ul>
        {visibles.map((f) => (
          <li key={f.profil_id}>
            <button
              type="button"
              className={`accompagnants-connecte${f.moi ? ' accompagnants-connecte--moi' : ''}`}
              aria-label={`${nomComplet(f)}${f.moi ? ' (vous)' : ''}, connecté`}
            >
              {f.a_photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/accompagnants/photo/${f.profil_id}?v=${version}`} alt="" width={36} height={36} />
              ) : (
                <span aria-hidden="true">{initiales(f)}</span>
              )}
              <span className="accompagnants-connecte-bulle" aria-hidden="true">
                {nomComplet(f)}
                {f.moi ? ' (vous)' : ''}
              </span>
            </button>
          </li>
        ))}
        {reste.length > 0 && (
          <li>
            <button type="button" className="accompagnants-connecte accompagnants-connecte--reste">
              <span aria-hidden="true">+{reste.length}</span>
              <span className="accompagnants-connecte-bulle">{reste.map(nomComplet).join(', ')}</span>
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
