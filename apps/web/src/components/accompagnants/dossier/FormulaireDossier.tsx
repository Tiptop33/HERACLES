'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  LIBELLE_PARCOURS,
  LONGUEUR_MAX,
  PARCOURS,
  QUESTION_PARCOURS,
  SECTIONS_DOSSIER,
  TOUS_LES_CHAMPS,
  type ChampDossier,
  type DossierComplet,
  type Parcours,
} from '@/lib/accompagnants-dossier';
import PiecesDuDossier from './PiecesDuDossier';

/** La pause de frappe avant l'enregistrement. */
const DELAI_MS = 800;

/**
 * Le dossier d'engagement, rempli par le candidat. Pas de bouton
 * « Enregistrer » : chaque modification part au serveur après une courte
 * pause de frappe, et la liste de ce qui manque se met à jour à côté. L'envoi
 * au pilote ne s'active que lorsqu'elle est vide et que tout est enregistré.
 *
 * Sur un ordinateur, le formulaire et la colonne (CV et lettre, charte, envoi) sont côte à
 * côte ; sur tablette et téléphone, la colonne passe dessous.
 */
export default function FormulaireDossier({ dossier }: { dossier: DossierComplet }) {
  const router = useRouter();
  const formulaire = useRef<HTMLFormElement>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [parcours, setParcours] = useState<Parcours[]>(dossier.parcours);
  const [manques, setManques] = useState<string[]>(dossier.manques);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [signee, setSignee] = useState(dossier.charte_signee);
  const [enCours, setEnCours] = useState(false);
  const [modifie, setModifie] = useState(false);
  const [enregistreA, setEnregistreA] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  // Une modification en attente : on prévient avant de quitter la page.
  useEffect(() => {
    const avertir = (e: BeforeUnloadEvent) => {
      if (modifie) e.preventDefault();
    };
    window.addEventListener('beforeunload', avertir);
    return () => window.removeEventListener('beforeunload', avertir);
  }, [modifie]);

  function lireFormulaire(choisis: Parcours[]) {
    const donnees = new FormData(formulaire.current ?? undefined);
    const champs: Record<string, string> = {};
    for (const c of TOUS_LES_CHAMPS) {
      const v = donnees.get(c.nom);
      if (typeof v === 'string') champs[c.nom] = v;
    }
    return { parcours: choisis, champs };
  }

  async function enregistrer(choisis: Parcours[]) {
    if (minuterie.current) clearTimeout(minuterie.current);
    setEnCours(true);
    try {
      const r = await fetch('/api/accompagnants/dossier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lireFormulaire(choisis)),
      });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErreurs(resultat.erreurs ?? {});
        setMessage(resultat.erreur ?? 'L’enregistrement a échoué. Réessayez.');
        return;
      }
      setErreurs({});
      setMessage(null);
      setManques(resultat.manques ?? []);
      setModifie(false);
      setEnregistreA(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
    } catch {
      setMessage('La connexion au serveur a échoué. Vos dernières modifications ne sont pas enregistrées.');
    } finally {
      setEnCours(false);
    }
  }

  function enregistrerBientot(choisis = parcours) {
    setModifie(true);
    if (minuterie.current) clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => enregistrer(choisis), DELAI_MS);
  }

  function basculer(p: Parcours, coche: boolean) {
    const suivants = coche ? [...parcours, p] : parcours.filter((x) => x !== p);
    setParcours(suivants);
    enregistrerBientot(suivants);
  }

  async function signer() {
    setEnCours(true);
    try {
      const r = await fetch('/api/accompagnants/dossier/charte', { method: 'POST' });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMessage(resultat.erreur ?? 'La signature a échoué. Réessayez.');
        return;
      }
      setSignee(true);
      setManques(resultat.manques ?? []);
      setMessage(null);
    } catch {
      setMessage('La connexion au serveur a échoué. Réessayez.');
    } finally {
      setEnCours(false);
    }
  }

  async function envoyer() {
    setEnvoi(true);
    try {
      const r = await fetch('/api/accompagnants/dossier/envoyer', { method: 'POST' });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMessage(resultat.erreur ?? 'L’envoi a échoué. Réessayez.');
        return;
      }
      router.refresh();
    } catch {
      setMessage('La connexion au serveur a échoué. Réessayez.');
    } finally {
      setEnvoi(false);
    }
  }

  const pret = manques.length === 0 && !modifie && !enCours;

  return (
    <div className="dossier-grille">
      <form
        ref={formulaire}
        className="dossier-formulaire"
        onInput={() => enregistrerBientot()}
        onSubmit={(e) => e.preventDefault()}
        noValidate
      >
        <fieldset className="carte dossier-bloc">
          <legend>Vos parcours</legend>
          <p className="maigre">Cochez un ou plusieurs parcours. Une question s’ajoute pour chacun.</p>
          <div className="dossier-cases">
            {PARCOURS.map((p) => (
              <label key={p} className="dossier-case">
                <input
                  type="checkbox"
                  name="parcours"
                  value={p}
                  checked={parcours.includes(p)}
                  onChange={(e) => basculer(p, e.target.checked)}
                />
                <span>{LIBELLE_PARCOURS[p]}</span>
              </label>
            ))}
          </div>
          {PARCOURS.filter((p) => parcours.includes(p)).map((p) => (
            <Champ
              key={p}
              champ={QUESTION_PARCOURS[p]}
              valeur={dossier.champs[QUESTION_PARCOURS[p].nom]}
              erreur={erreurs[QUESTION_PARCOURS[p].nom]}
            />
          ))}
        </fieldset>

        {SECTIONS_DOSSIER.map((s) => (
          <fieldset key={s.titre} className="carte dossier-bloc">
            <legend>{s.titre}</legend>
            {s.aide && <p className="maigre">{s.aide}</p>}
            {s.champs.map((c) => (
              <Champ key={c.nom} champ={c} valeur={dossier.champs[c.nom]} erreur={erreurs[c.nom]} />
            ))}
          </fieldset>
        ))}
      </form>

      <aside className="dossier-cote">
        <PiecesDuDossier pieces={dossier.pieces ?? []} surChangement={setManques} />

        <section className="carte dossier-bloc">
          <h2>Charte du candidat</h2>
          <div
            className="dossier-charte"
            tabIndex={0}
            aria-label={`Texte de la charte, version ${dossier.charte.numero}`}
          >
            {dossier.charte.texte}
          </div>
          {signee ? (
            <p className="encart" role="status">
              Charte signée (version {dossier.charte.numero}).
            </p>
          ) : (
            <button type="button" className="bouton" onClick={signer} disabled={enCours}>
              J’ai lu la charte et je m’engage à la respecter
            </button>
          )}
        </section>

        <section className="carte dossier-bloc" aria-live="polite">
          <h2>Avant l’envoi</h2>
          <p className="maigre">
            {enCours
              ? 'Enregistrement…'
              : modifie
                ? 'Modifications en attente…'
                : enregistreA
                  ? `Enregistré à ${enregistreA}.`
                  : 'À jour.'}
          </p>
          {message && (
            <p className="erreur" role="alert">
              {message}
            </p>
          )}
          {manques.length > 0 ? (
            <>
              <p>Il reste à compléter :</p>
              <ul className="dossier-manques">
                {manques.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </>
          ) : (
            <p>Votre dossier est complet.</p>
          )}
          <button
            type="button"
            className="bouton bouton--marque dossier-envoyer"
            onClick={envoyer}
            disabled={!pret || envoi}
          >
            {envoi ? 'Envoi…' : 'Envoyer mon dossier au pilote'}
          </button>
          <p className="aide">Une fois envoyé, le dossier n’est plus modifiable, sauf si le pilote vous le renvoie.</p>
        </section>
      </aside>
    </div>
  );
}

function Champ({ champ, valeur, erreur }: { champ: ChampDossier; valeur: string | null | undefined; erreur?: string }) {
  const id = `dossier-${champ.nom}`;
  const commun = {
    id,
    name: champ.nom,
    defaultValue: valeur ?? '',
    'aria-invalid': erreur ? true : undefined,
    'aria-describedby': erreur ? `${id}-erreur` : undefined,
  };
  return (
    <div className={`champ${erreur ? ' champ--faux' : ''}`}>
      <label htmlFor={id}>
        {champ.libelle}
        {champ.facultatif && <span className="maigre"> (facultatif)</span>}
      </label>
      {champ.aide && <p className="aide">{champ.aide}</p>}
      {champ.type === 'long' ? (
        <textarea {...commun} rows={3} maxLength={LONGUEUR_MAX.long} />
      ) : champ.type === 'date' ? (
        <input {...commun} type="date" min="1900-01-01" max="2100-12-31" />
      ) : (
        <input {...commun} maxLength={LONGUEUR_MAX.court} autoComplete="off" />
      )}
      {erreur && (
        <p id={`${id}-erreur`} className="erreur">
          {erreur}
        </p>
      )}
    </div>
  );
}
