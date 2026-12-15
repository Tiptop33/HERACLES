'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  estVivant,
  initialesDe,
  lireGuidage,
  nomDe,
  phraseDeFinPourLeGuide,
  type FrereAGuider,
  type Guidage,
} from '@/lib/accompagnants-guidage';
import { ESPACES_DE_GUIDAGE, type CodeDEspace } from '@/lib/guidage-espaces';
import MiroirDEcran from './MiroirDEcran';

/** La liste des frères connectés se relit toutes les dix secondes. */
const INTERVALLE_LISTE_MS = 10_000;
/** En attente d'une réponse : une question toutes les deux secondes. */
const INTERVALLE_ETAT_MS = 2_000;

const JSON_ = { 'Content-Type': 'application/json' };

/**
 * L'onglet « Guider un frère » (demande de Ludo, 14 décembre 2026, migration
 * 0150), pour qui dirige la commission et pour les pilotes : la liste des
 * frères connectés qu'on peut guider ; « Voir son écran » lui envoie la
 * demande ; dès qu'il accepte, son écran s'affiche ici, jusqu'à « Arrêter ».
 *
 * Tant que cet onglet est ouvert, le guide donne son signe de vie. S'il le
 * quitte sans arrêter, le partage s'éteint de lui-même au bout de 90
 * secondes : personne n'est regardé par un écran que nul ne regarde.
 *
 * C'est aussi l'écran « Guider un frère » d'EMPLOI (famille Pilotage,
 * migration 0155), pour les administrateurs : `espace` dit lequel. La liste
 * est celle que la base rend pour cet espace ; l'écran, lui, est le même.
 */
export default function OngletGuider({ espace = 'accompagnants' }: { espace?: CodeDEspace }) {
  const lieu = ESPACES_DE_GUIDAGE[espace];
  const { adresse } = lieu;
  const [freres, setFreres] = useState<FrereAGuider[] | null>(null);
  const [guidage, setGuidage] = useState<Guidage | null>(null);
  const [muet, setMuet] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  // Le guidage qu'on a vu vivant ici : seule sa fin mérite une phrase.
  const suivi = useRef<string | null>(null);

  const appliquer = useCallback((g: Guidage | null) => {
    if (g && estVivant(g)) {
      if (g.cote === 'guide') suivi.current = g.id;
      setGuidage((avant) => (avant && avant.id === g.id && avant.etat === g.etat ? avant : g));
      return;
    }
    if (g && suivi.current === g.id) {
      const phrase = phraseDeFinPourLeGuide(g);
      if (phrase) setMessage(phrase);
    }
    if (suivi.current) setMuet(false);
    suivi.current = null;
    setGuidage(null);
  }, []);

  const jeGuide = guidage?.cote === 'guide' ? guidage : null;
  const partage = jeGuide?.etat === 'accepte' ? jeGuide : null;

  // L'état du guidage — sauf pendant le partage, où le miroir le rapporte.
  useEffect(() => {
    if (partage) return;
    let vivant = true;
    const lire = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const r = await fetch(`${adresse}?regarde=1`, { cache: 'no-store' });
        if (!r.ok || !vivant) return;
        const resultat = await r.json().catch(() => ({}));
        if (vivant) appliquer(lireGuidage(resultat.guidage));
      } catch {
        // Réseau coupé : le prochain tour réessaie.
      }
    };
    const premier = setTimeout(lire, 0);
    const minuterie = setInterval(lire, INTERVALLE_ETAT_MS);
    return () => {
      vivant = false;
      clearTimeout(premier);
      clearInterval(minuterie);
    };
  }, [partage, appliquer, adresse]);

  // La liste des frères connectés — inutile pendant le partage.
  useEffect(() => {
    if (partage) return;
    let vivant = true;
    const lire = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const r = await fetch(`${adresse}/freres`, { cache: 'no-store' });
        if (!r.ok || !vivant) return;
        const resultat = await r.json().catch(() => ({}));
        if (vivant && Array.isArray(resultat.freres)) setFreres(resultat.freres);
      } catch {
        // Réseau coupé : la liste garde son dernier état.
      }
    };
    const premier = setTimeout(lire, 0);
    const minuterie = setInterval(lire, INTERVALLE_LISTE_MS);
    return () => {
      vivant = false;
      clearTimeout(premier);
      clearInterval(minuterie);
    };
  }, [partage, adresse]);

  const geste = useCallback(
    async (corps: object) => {
      setEnCours(true);
      setErreur(null);
      setMessage(null);
      try {
        const r = await fetch(adresse, { method: 'POST', headers: JSON_, body: JSON.stringify(corps) });
        const resultat = await r.json().catch(() => ({}));
        if (!r.ok) {
          setErreur(typeof resultat.erreur === 'string' ? resultat.erreur : 'Cela n’a pas abouti. Réessayez.');
          return;
        }
        appliquer(lireGuidage(resultat.guidage));
      } catch {
        setErreur('Connexion coupée. Réessayez.');
      } finally {
        setEnCours(false);
      }
    },
    [appliquer, adresse],
  );

  const duMiroir = useCallback(
    (g: Guidage | null, silence: boolean) => {
      setMuet(silence);
      appliquer(g);
    },
    [appliquer],
  );

  // Mon propre écran est partagé (ou demandé) : je ne peux pas guider en même temps.
  const moiGuide = guidage?.cote === 'frere';
  // La ligne que l'aide désigne : le premier frère libre ; à défaut, la première.
  const designe = freres ? Math.max(0, freres.findIndex((f) => !f.occupe)) : -1;

  return (
    <main className="corps">
      <div className={lieu.entete}>
        <h1>Guider un frère</h1>
      </div>

      {partage ? (
        // L'ancre de l'aide, sur la carte dans ses deux états (`docs/aide.md`).
        <section className="carte accompagnants-guidage" data-aide="accompagnants-guidage">
          <div className="accompagnants-guidage-barre">
            <h2>Écran de {nomDe(partage)}</h2>
            <button
              type="button"
              className="bouton bouton--petit"
              disabled={enCours}
              onClick={() => geste({ geste: 'terminer' })}
              data-aide="accompagnants-guidage-arreter"
            >
              Arrêter
            </button>
          </div>
          <p className="maigre accompagnants-guidage-consigne">Cliquez dans son écran pour lui montrer où cliquer.</p>
          {muet && (
            <p className="maigre" role="status">
              {nomDe(partage)} n’affiche plus l’espace {lieu.nom} : autre page, onglet masqué ou connexion coupée.
              L’écran reprendra à son retour.
            </p>
          )}
          {erreur && (
            <p className="erreur" role="alert">
              {erreur}
            </p>
          )}
          <MiroirDEcran id={partage.id} quand={duMiroir} adresse={adresse} />
        </section>
      ) : (
        <section className="carte accompagnants-guidage" data-aide="accompagnants-guidage">
          <h2>Frères connectés</h2>
          <p className="maigre">
            Choisissez le frère à guider : il reçoit votre demande, et son écran s’affiche ici dès qu’il accepte.
          </p>
          {message && (
            <p className="maigre" role="status">
              {message}
            </p>
          )}
          {erreur && (
            <p className="erreur" role="alert">
              {erreur}
            </p>
          )}
          {moiGuide && (
            <p className="maigre" role="status">
              Votre propre écran est demandé ou partagé : terminez d’abord ce partage.
            </p>
          )}
          {jeGuide?.etat === 'demande' && (
            <div className="accompagnants-guidage-attente" role="status">
              <span>En attente de l’accord de {nomDe(jeGuide)}…</span>
              <button type="button" className="bouton bouton--petit" disabled={enCours} onClick={() => geste({ geste: 'terminer' })}>
                Retirer la demande
              </button>
            </div>
          )}
          {freres === null ? (
            <p className="maigre">Lecture de la liste…</p>
          ) : freres.length === 0 ? (
            <p className="maigre">Aucun frère à guider n’est connecté pour l’instant.</p>
          ) : (
            <ul className="accompagnants-guidage-liste">
              {freres.map((f, i) => {
                // La photo de cet espace, s'il en a une : sinon, ses initiales.
                const photo = lieu.photo(f);
                return (
                  <li key={f.profil_id}>
                    <span className="accompagnants-guidage-pastille" aria-hidden="true">
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo} alt="" width={36} height={36} />
                      ) : (
                        initialesDe(f)
                      )}
                    </span>
                    <span className="accompagnants-guidage-nom">
                      {nomDe(f)}
                      {f.occupe && <span className="maigre"> — déjà en partage d’écran</span>}
                    </span>
                    <button
                      type="button"
                      className="bouton bouton--petit"
                      disabled={enCours || f.occupe || moiGuide || !!jeGuide}
                      onClick={() => geste({ geste: 'demander', frere: f.profil_id })}
                      aria-label={`Voir l’écran de ${nomDe(f)}`}
                      // L'aide désigne un seul bouton : celui du premier frère libre.
                      data-aide={i === designe ? 'accompagnants-guidage-voir' : undefined}
                    >
                      Voir son écran
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
