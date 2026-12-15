'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  estPleine,
  initialesDuNom,
  libelleDeLaSalle,
  lireLesSalles,
  phraseDePresence,
  presentsAvecMoi,
  publicDeLaSalle,
  type EtatDeSalle,
} from '@/lib/accompagnants-visio';
import { demanderAEntrer, reunionEnCours, suivreLaReunion } from '@/lib/accompagnants-visio-reunion';
import PhotoDuParrain from '../PhotoDuParrain';

/** Qui est en réunion se relit toutes les dix secondes, tant que l'onglet est à l'écran. */
const INTERVALLE_MS = 10_000;
/** Après être entré ou sorti : le temps que le serveur vidéo le sache, puis celui de sa mémoire. */
const RELECTURES_MS = [1_500, 6_000];

const ADRESSE = '/api/accompagnants/visio/salles';

/**
 * L'onglet « Visio » de la commission ACCOMPAGNANTS (demande du 14 décembre
 * 2026, migration 0154, `docs/visio.md`) : les salles ouvertes au frère — la
 * commission, et son département ; toutes, pour qui dirige — et qui s'y trouve.
 *
 * « Rejoindre » ne fait rien ici : il demande à la fenêtre de la réunion, qui
 * flotte au-dessus de l'espace et reste ouverte d'un onglet à l'autre, d'entrer
 * dans la salle. On ne planifie rien et l'on n'invite personne : on entre, on
 * sort, et l'écran dit qui est là.
 */
export default function OngletVisio() {
  const [salles, setSalles] = useState<EtatDeSalle[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const reunion = useSyncExternalStore(suivreLaReunion, reunionEnCours, () => null);

  const lire = useCallback(async () => {
    if (document.visibilityState === 'hidden') return;
    try {
      const r = await fetch(ADRESSE, { cache: 'no-store' });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErreur(typeof resultat.erreur === 'string' ? resultat.erreur : 'La visio est indisponible.');
        return;
      }
      setSalles(lireLesSalles(resultat));
      setErreur(null);
    } catch {
      setErreur('La connexion au serveur a échoué. Nouvel essai dans un instant.');
    }
  }, []);

  // Une lecture tout de suite, puis toutes les dix secondes, et au retour sur l'onglet.
  useEffect(() => {
    const premier = setTimeout(lire, 0);
    const minuterie = setInterval(lire, INTERVALLE_MS);
    const auRetour = () => {
      if (document.visibilityState === 'visible') lire();
    };
    document.addEventListener('visibilitychange', auRetour);
    return () => {
      clearTimeout(premier);
      clearInterval(minuterie);
      document.removeEventListener('visibilitychange', auRetour);
    };
  }, [lire]);

  // Entrer ou sortir change la présence : on n'attend pas le prochain tour.
  useEffect(() => {
    const relectures = RELECTURES_MS.map((delai) => setTimeout(lire, delai));
    return () => relectures.forEach(clearTimeout);
  }, [reunion, lire]);

  return (
    // `accompagnants-visio-onglet` : la page se pousse pour laisser sa place à la
    // fenêtre de la réunion, tant qu'elle est là où elle est née (`globals.css`).
    <main className="corps accompagnants-visio-onglet">
      <div className="accompagnants-entete">
        <h1>Visio</h1>
      </div>

      <section className="carte accompagnants-visio-salles">
        <h2>Salles de réunion</h2>
        <p className="maigre">
          Entrez dans une salle pour retrouver les frères qui s’y trouvent. Rien n’est planifié ni enregistré ; votre
          micro et votre caméra sont coupés à l’entrée.
        </p>
        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        {salles === null && !erreur && <p className="maigre">Chargement…</p>}
        {salles?.length === 0 && <p className="maigre">Aucune salle ne vous est ouverte.</p>}

        {salles && salles.length > 0 && (
          <ul className="accompagnants-visio-liste">
            {salles.map((s) => {
              const ici = reunion?.salle === s.code;
              const ailleurs = reunion !== null && !ici;
              // Là où l'on est, on se compte tout de suite parmi les présents.
              const presents = ici ? presentsAvecMoi(s.presents, reunion?.moi) : s.presents;
              const pleine = estPleine(presents) && !ici;
              const libelle = libelleDeLaSalle(s.code);
              return (
                <li key={s.code} className={`accompagnants-visio-salle${ici ? ' accompagnants-visio-salle--ici' : ''}`}>
                  <div className="accompagnants-visio-salle-titre">
                    <h3>{libelle}</h3>
                    <p className="maigre">{publicDeLaSalle(s.code)}</p>
                  </div>
                  <div className="accompagnants-visio-salle-presence">
                    <p>{phraseDePresence(presents)}</p>
                    {presents && presents.length > 0 && (
                      <ul className="accompagnants-visio-presents" aria-label={`En réunion — ${libelle}`}>
                        {presents.map((p) => (
                          <li key={p.id}>
                            <span className="accompagnants-visio-pastille" aria-hidden="true">
                              {initialesDuNom(p.nom)}
                              <PhotoDuParrain profilId={p.id} cote={28} aPhoto={p.a_photo} />
                            </span>
                            {p.nom}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <button
                    type="button"
                    className={`bouton bouton--petit${ici ? '' : ' bouton--fort'}`}
                    disabled={pleine || reunion?.etat === 'entree'}
                    onClick={() => demanderAEntrer(s.code)}
                    aria-label={
                      ici
                        ? `Revenir à la réunion — ${libelle}`
                        : ailleurs
                          ? `Quitter la réunion en cours et rejoindre la salle ${libelle}`
                          : `Rejoindre la salle ${libelle}`
                    }
                  >
                    {ici ? (reunion?.etat === 'entree' ? 'Connexion…' : 'Vous y êtes') : ailleurs ? 'Changer de salle' : 'Rejoindre'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
