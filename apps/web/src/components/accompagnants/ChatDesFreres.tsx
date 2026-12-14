'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  fusionner,
  horodatage,
  initialesDeLAuteur,
  LONGUEUR_MAX,
  nomDeLAuteur,
  type MessageDuChat,
} from '@/lib/accompagnants-chat';

/** Tant que le chat est ouvert et visible, un coup d'œil toutes les cinq secondes. */
const INTERVALLE_MS = 5_000;
/** En deçà de cette distance du bas, on suit les nouveaux messages. */
const PRES_DU_BAS_PX = 80;

/**
 * Le chat des frères de la commission ACCOMPAGNANTS (demande du 14 décembre
 * 2026, migration 0144) : un bouton rond en bas à droite de l'espace, qui
 * ouvre au-dessus de lui une fenêtre flottante et non modale — l'écran
 * dessous reste lisible et cliquable.
 *
 * Un seul fil, commun à tous les frères (responsable, pilote, parrain, coach,
 * expert, administrateur qui a la case). Un candidat ne voit pas le bouton,
 * et la base ne lui rendrait rien.
 *
 * Fermé, le chat n'interroge pas le serveur. Ouvert, il lit les cent derniers
 * messages, puis seulement la suite, toutes les cinq secondes tant que
 * l'onglet est visible. Entrée envoie, Maj + Entrée passe à la ligne, Échap
 * ferme.
 */
export default function ChatDesFreres() {
  const [ouvert, setOuvert] = useState(false);
  const [messages, setMessages] = useState<MessageDuChat[]>([]);
  const [charge, setCharge] = useState(false);
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  // Deux erreurs distinctes : celle de la lecture s'efface d'elle-même à la
  // lecture suivante ; celle de l'envoi reste jusqu'à la prochaine frappe.
  const [erreurLecture, setErreurLecture] = useState<string | null>(null);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  // L'instant de la dernière lecture : il dit si un message est « du jour ».
  const [maintenant, setMaintenant] = useState<Date | null>(null);

  const bouton = useRef<HTMLButtonElement>(null);
  const fenetre = useRef<HTMLDivElement>(null);
  const fil = useRef<HTMLOListElement>(null);
  const saisie = useRef<HTMLTextAreaElement>(null);
  // Le dernier message connu, et une lecture à la fois : deux interrogations
  // qui se croisent ne doivent pas dédoubler la liste. Une lecture demandée
  // pendant qu'une autre est en cours n'est pas perdue : elle est rejouée dès
  // que celle-ci rend la main (sans quoi le message qu'on vient d'envoyer
  // pourrait attendre cinq secondes avant de s'afficher).
  const dernier = useRef<number | null>(null);
  const enLecture = useRef(false);
  const aRelire = useRef(false);
  // Faut-il descendre en bas du fil après le prochain rendu ? Toujours après
  // son propre envoi ; sinon, seulement si l'on était déjà en bas.
  const suivre = useRef(true);
  const descendre = useRef(false);

  const lire = useCallback(async () => {
    if (document.visibilityState === 'hidden') return;
    if (enLecture.current) {
      aRelire.current = true;
      return;
    }
    enLecture.current = true;
    try {
      do {
        aRelire.current = false;
        const adresse =
          dernier.current === null ? '/api/accompagnants/chat' : `/api/accompagnants/chat?apres=${dernier.current}`;
        const r = await fetch(adresse, { cache: 'no-store' });
        const resultat = await r.json().catch(() => ({}));
        if (!r.ok) {
          setErreurLecture(resultat.erreur ?? 'Le chat est indisponible.');
          return;
        }
        const recus: MessageDuChat[] = Array.isArray(resultat.messages) ? resultat.messages : [];
        if (recus.length > 0) {
          const f = fil.current;
          suivre.current =
            descendre.current || !f || f.scrollHeight - f.scrollTop - f.clientHeight < PRES_DU_BAS_PX;
          descendre.current = false;
          dernier.current = Math.max(dernier.current ?? 0, ...recus.map((m) => m.id));
          setMessages((avant) => fusionner(avant, recus));
        }
        setErreurLecture(null);
        setMaintenant(new Date());
        setCharge(true);
      } while (aRelire.current);
    } catch {
      setErreurLecture('La connexion au serveur a échoué. Nouvel essai dans un instant.');
    } finally {
      enLecture.current = false;
      aRelire.current = false;
    }
  }, []);

  // Ouvert : une lecture tout de suite, puis toutes les cinq secondes, et au
  // retour sur l'onglet.
  useEffect(() => {
    if (!ouvert) return;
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
  }, [ouvert, lire]);

  // Échap ferme quand le focus est dans la fenêtre.
  const fermer = useCallback(() => {
    setOuvert(false);
    bouton.current?.focus();
  }, []);

  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fenetre.current?.contains(document.activeElement)) fermer();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [ouvert, fermer]);

  // À l'ouverture, le fil en bas ; et le curseur dans la zone de saisie, sauf
  // au doigt : sur téléphone et tablette, le clavier masquerait le fil avant
  // qu'on l'ait lu.
  useEffect(() => {
    if (!ouvert) return;
    suivre.current = true;
    if (window.matchMedia?.('(pointer: fine)').matches) saisie.current?.focus();
  }, [ouvert]);

  // Les nouveaux messages : on descend, sauf si l'on remontait le fil.
  useLayoutEffect(() => {
    const f = fil.current;
    if (f && suivre.current) f.scrollTop = f.scrollHeight;
  }, [messages, ouvert]);

  async function envoyer() {
    const propre = texte.trim();
    if (!propre || envoi) return;
    if (propre.length > LONGUEUR_MAX) {
      setErreurEnvoi(`${LONGUEUR_MAX.toLocaleString('fr-FR')} caractères au plus.`);
      return;
    }
    setEnvoi(true);
    setErreurEnvoi(null);
    try {
      const r = await fetch('/api/accompagnants/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texte: propre }),
      });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        // Le texte reste dans la zone : rien n'est perdu.
        setErreurEnvoi(resultat.erreur ?? 'Le message n’est pas parti. Réessayez.');
        return;
      }
      setTexte('');
      descendre.current = true;
      await lire();
    } catch {
      setErreurEnvoi('La connexion au serveur a échoué. Le message n’est pas parti.');
    } finally {
      setEnvoi(false);
      if (window.matchMedia?.('(pointer: fine)').matches) saisie.current?.focus();
    }
  }

  function touche(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Entrée envoie ; Maj + Entrée passe à la ligne. Pendant une composition
    // (accents au clavier, dictée), Entrée valide le mot, pas le message.
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      envoyer();
    }
  }

  const erreur = erreurEnvoi ?? erreurLecture;

  return (
    <>
      <button
        ref={bouton}
        type="button"
        className={`accompagnants-chat-bouton${ouvert ? ' accompagnants-chat-bouton--ouvert' : ''}`}
        onClick={() => (ouvert ? fermer() : setOuvert(true))}
        aria-expanded={ouvert}
        aria-controls="accompagnants-chat"
        aria-label={ouvert ? 'Fermer le chat des frères' : 'Ouvrir le chat des frères'}
        title="Chat des frères"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12Z" />
        </svg>
      </button>

      {ouvert && (
        <div
          ref={fenetre}
          id="accompagnants-chat"
          className="accompagnants-chat"
          role="dialog"
          aria-labelledby="accompagnants-chat-titre"
        >
          <div className="accompagnants-chat-barre">
            <h2 id="accompagnants-chat-titre">Chat des frères</h2>
            <button type="button" className="fenetre-offre-fermer" onClick={fermer} aria-label="Fermer le chat des frères">
              ✕
            </button>
          </div>

          <ol ref={fil} className="accompagnants-chat-fil" role="log" aria-live="polite" aria-label="Messages">
            {!charge && <li className="accompagnants-chat-vide maigre">Chargement…</li>}
            {charge && messages.length === 0 && (
              <li className="accompagnants-chat-vide maigre">Aucun message pour l’instant.</li>
            )}
            {messages.map((m) => (
              <li key={m.id} className={`accompagnants-chat-message${m.moi ? ' accompagnants-chat-message--moi' : ''}`}>
                {!m.moi && (
                  <span className="accompagnants-chat-pastille" aria-hidden="true">
                    {m.a_photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/accompagnants/photo/${m.auteur}`} alt="" width={28} height={28} />
                    ) : (
                      initialesDeLAuteur(m)
                    )}
                  </span>
                )}
                <div className="accompagnants-chat-bulle">
                  <p className="accompagnants-chat-entete">
                    <span className="accompagnants-chat-auteur">{m.moi ? 'Vous' : nomDeLAuteur(m)}</span>
                    <time dateTime={m.ecrit_le}>{horodatage(m.ecrit_le, maintenant ?? new Date(m.ecrit_le))}</time>
                  </p>
                  <p className="accompagnants-chat-texte">{m.texte}</p>
                </div>
              </li>
            ))}
          </ol>

          {erreur && (
            <p className="erreur accompagnants-chat-erreur" role="alert">
              {erreur}
            </p>
          )}

          <form
            className="accompagnants-chat-saisie"
            onSubmit={(e) => {
              e.preventDefault();
              envoyer();
            }}
          >
            <label htmlFor="accompagnants-chat-texte" className="visuellement-cache">
              Votre message
            </label>
            <textarea
              ref={saisie}
              id="accompagnants-chat-texte"
              rows={2}
              maxLength={LONGUEUR_MAX}
              value={texte}
              onChange={(e) => {
                setTexte(e.target.value);
                setErreurEnvoi(null);
              }}
              onKeyDown={touche}
              placeholder="Écrire aux frères…"
            />
            <button type="submit" className="bouton bouton--petit" disabled={envoi || texte.trim() === ''}>
              {envoi ? 'Envoi…' : 'Envoyer'}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
