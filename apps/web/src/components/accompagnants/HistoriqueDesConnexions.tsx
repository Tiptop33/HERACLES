'use client';

import { useEffect, useState } from 'react';
import { duree, type Intervenant, type Mois } from '@/lib/accompagnants-connexions';

const dateHeure = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Paris',
  });

/**
 * La rubrique « Connexions » des paramètres (0143), pour qui dirige la
 * commission : un intervenant par ligne repliée (nombre de connexions, temps
 * total, dernière connexion) ; dépliée, ses mois (et ses années au-delà de
 * douze mois), chacun repliable, avec le jour, l'heure et la durée.
 */
export default function HistoriqueDesConnexions() {
  const [intervenants, setIntervenants] = useState<Intervenant[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let vivant = true;
    fetch('/api/accompagnants/connexions')
      .then(async (r) => {
        const corps = await r.json().catch(() => ({}));
        if (!vivant) return;
        if (!r.ok) setErreur(corps.erreur ?? 'Historique indisponible.');
        else setIntervenants(corps.intervenants ?? []);
      })
      .catch(() => vivant && setErreur('La connexion au serveur a échoué. Réessayez.'));
    return () => {
      vivant = false;
    };
  }, []);

  if (erreur)
    return (
      <p className="erreur" role="alert">
        {erreur}
      </p>
    );
  if (!intervenants) return <p className="maigre">Chargement…</p>;
  if (intervenants.length === 0) return <p className="maigre">Aucune connexion enregistrée pour l’instant.</p>;

  return (
    <div className="connexions">
      <p className="aide">
        Temps passé dans l’espace Accompagnants, écran ouvert, à la minute près. Les candidats ne sont pas comptés.
      </p>
      {intervenants.map((i) => (
        <details key={i.id} className="connexions-bloc">
          <summary>
            <span className="connexions-nom">{i.nom}</span>
            <span className="connexions-cumul">
              {i.nombre} connexion{i.nombre > 1 ? 's' : ''} · {duree(i.minutes)}
              {i.derniere && <> · dernière le {dateHeure(i.derniere)}</>}
            </span>
          </summary>
          {i.annees
            ? i.annees.map((a) => (
                <details key={a.annee} className="connexions-bloc connexions-bloc--annee">
                  <summary>
                    <span className="connexions-nom">{a.annee}</span>
                    <span className="connexions-cumul">{duree(a.minutes)}</span>
                  </summary>
                  {a.mois.map((m) => (
                    <MoisReplie key={m.cle} mois={m} />
                  ))}
                </details>
              ))
            : i.mois.map((m) => <MoisReplie key={m.cle} mois={m} />)}
        </details>
      ))}
    </div>
  );
}

function MoisReplie({ mois }: { mois: Mois }) {
  return (
    <details className="connexions-bloc connexions-bloc--mois">
      <summary>
        <span className="connexions-nom">{mois.libelle.charAt(0).toUpperCase() + mois.libelle.slice(1)}</span>
        <span className="connexions-cumul">
          {mois.connexions.length} connexion{mois.connexions.length > 1 ? 's' : ''} · {duree(mois.minutes)}
        </span>
      </summary>
      <table className="connexions-tableau">
        <thead>
          <tr>
            <th>Jour</th>
            <th>Heure</th>
            <th>Durée</th>
          </tr>
        </thead>
        <tbody>
          {mois.connexions.map((c, n) => (
            <tr key={n}>
              <td>{c.jour}</td>
              <td>{c.heure}</td>
              <td>{duree(c.minutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
