'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Profil } from '@/lib/profil';

export default function FormulaireProfil({
  profil,
  quiVoitLeTelephone = null,
}: {
  profil: Profil;
  /**
   * Qui voit le téléphone de ce compte dans la commission ACCOMPAGNANTS
   * (`quiVoitMonTelephone()`), ou `null` pour un compte qui n'y tient aucun
   * rôle : la page ne dit alors rien de plus qu'avant.
   */
  quiVoitLeTelephone?: string | null;
}) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistre, setEnregistre] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  async function soumettre(evenement: React.FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setErreur(null);
    setEnregistre(false);
    setEnvoi(true);

    const champs = new FormData(evenement.currentTarget);
    const corps = Object.fromEntries(
      ['nom', 'prenom', 'telephone', 'ville', 'code_postal', 'presentation'].map((cle) => [
        cle,
        String(champs.get(cle) ?? ''),
      ]),
    );

    try {
      const reponse = await fetch('/api/profil', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corps),
      });

      const resultat = await reponse.json();
      if (!reponse.ok) {
        setErreur(resultat.erreur ?? "L'enregistrement a échoué.");
        return;
      }

      setEnregistre(true);
      router.refresh();
    } catch {
      setErreur('La connexion au serveur a échoué. Réessayez.');
    } finally {
      setEnvoi(false);
    }
  }

  return (
    // `method="post"` sans `action` : la route d'enregistrement est en PATCH,
    // qu'un formulaire natif ne sait pas émettre. Ce qui compte ici est qu'un
    // envoi parti avant l'hydratation ne recopie pas nom, téléphone et ville
    // dans l'adresse — le corps d'un POST, lui, ne s'écrit ni dans
    // l'historique ni dans les journaux.
    <form onSubmit={soumettre} method="post" data-aide="compte-profil">
      {erreur && <p className="erreur">{erreur}</p>}
      {enregistre && <p className="discret">Enregistré.</p>}

      <label className="champ">
        <span>Prénom</span>
        <input name="prenom" defaultValue={profil.prenom ?? ''} autoComplete="given-name" />
      </label>

      <label className="champ">
        <span>Nom</span>
        <input name="nom" defaultValue={profil.nom ?? ''} autoComplete="family-name" />
      </label>

      {/* Un `div`, pas un `label` englobant : la phrase qui dit qui voit le
          numéro se range sous le champ sans entrer dans son nom. Un lecteur
          d'écran lit « Téléphone », puis la phrase comme description. */}
      <div className="champ">
        <label htmlFor="compte-telephone">Téléphone</label>
        <input
          id="compte-telephone"
          name="telephone"
          defaultValue={profil.telephone ?? ''}
          autoComplete="tel"
          aria-describedby={quiVoitLeTelephone ? 'compte-telephone-qui-le-voit' : undefined}
        />
        {/* Qui le voit dans la commission ACCOMPAGNANTS — pour qui y tient un
            rôle ; rien pour les autres comptes. */}
        {quiVoitLeTelephone && (
          <span className="raison-champ" id="compte-telephone-qui-le-voit">
            {quiVoitLeTelephone}
          </span>
        )}
      </div>

      <label className="champ">
        <span>Ville</span>
        <input name="ville" defaultValue={profil.ville ?? ''} autoComplete="address-level2" />
      </label>

      <label className="champ">
        <span>Code postal</span>
        <input
          name="code_postal"
          defaultValue={profil.code_postal ?? ''}
          autoComplete="postal-code"
          inputMode="numeric"
        />
      </label>

      <label className="champ">
        <span>Présentation</span>
        <textarea name="presentation" rows={5} defaultValue={profil.presentation ?? ''} />
        <span className="discret">Quelques lignes sur votre parcours ou votre recherche.</span>
      </label>

      <button className="bouton bouton--fort" type="submit" disabled={envoi}>
        {envoi ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </form>
  );
}
