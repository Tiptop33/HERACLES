'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import MaPhoto from './MaPhoto';

type Champ = 'prenom' | 'nom' | 'telephone' | 'email';

/**
 * Le contenu de la fenêtre du stylo : la fiche du frère connecté, la sienne
 * seulement (décision de Ludo, 14 décembre 2026). Prénom, nom, téléphone et
 * adresse s'enregistrent ensemble ; la photo, dès qu'elle est choisie, comme
 * dans Paramètres › Ma photo (même composant).
 *
 * L'adresse change avec confirmation : un lien part à la nouvelle, et la
 * fenêtre le dit. Pour un compte qui sert aussi à une autre commission, le
 * champ est verrouillé et dit pourquoi.
 */
export default function FormulaireMaFiche({
  moi,
  fiche,
  adresseVerrouillee,
  fermer,
}: {
  moi: string;
  fiche: { prenom: string; nom: string; telephone: string; email: string };
  /** Le compte sert aussi à une autre commission : l'adresse ne change pas ici. */
  adresseVerrouillee: boolean;
  /** Où revenir une fois enregistré. */
  fermer: string;
}) {
  const router = useRouter();
  const [valeurs, setValeurs] = useState(fiche);
  const [faux, setFaux] = useState<Champ | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annonce, setAnnonce] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const changer = (champ: Champ) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const valeur = e.target.value;
    setValeurs((v) => ({ ...v, [champ]: valeur }));
    if (faux === champ) setFaux(null);
  };

  async function enregistrer(evenement: React.FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setErreur(null);
    setAnnonce(null);
    setEnvoi(true);
    try {
      const r = await fetch('/api/accompagnants/ma-fiche', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adresseVerrouillee ? { ...valeurs, email: fiche.email } : valeurs),
      });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        setFaux((resultat.champ as Champ) ?? null);
        setErreur(resultat.erreur ?? 'L’enregistrement a échoué.');
        router.refresh();
        return;
      }
      if (resultat.adresse === 'a-confirmer') {
        // La fenêtre reste ouverte pour qu'il lise où regarder.
        setAnnonce(
          `Enregistré. Un lien de confirmation est parti à ${valeurs.email} : votre adresse ne change qu’une fois ce lien ouvert. D’ici là, connectez-vous avec l’ancienne.`,
        );
        router.refresh();
        return;
      }
      router.replace(fermer, { scroll: false });
      router.refresh();
    } catch {
      setErreur('La connexion au serveur a échoué. Réessayez.');
    } finally {
      setEnvoi(false);
    }
  }

  const classe = (champ: Champ) => `champ${faux === champ ? ' champ--faux' : ''}`;

  return (
    <>
      <form className="ma-fiche" onSubmit={enregistrer} noValidate>
        <div className="ligne-edition">
          <label className={classe('prenom')}>
            <span>Prénom</span>
            <input value={valeurs.prenom} onChange={changer('prenom')} autoComplete="given-name" maxLength={80} />
          </label>
          <label className={classe('nom')}>
            <span>Nom</span>
            <input value={valeurs.nom} onChange={changer('nom')} autoComplete="family-name" maxLength={80} />
          </label>
        </div>
        <label className={classe('telephone')}>
          <span>Téléphone</span>
          <input
            type="tel"
            inputMode="tel"
            value={valeurs.telephone}
            onChange={changer('telephone')}
            autoComplete="tel"
            maxLength={40}
          />
        </label>
        <label className={`${classe('email')}${adresseVerrouillee ? ' champ--verrouille' : ''}`}>
          <span>Adresse e-mail (elle sert à vous connecter)</span>
          <input
            type="email"
            value={valeurs.email}
            onChange={changer('email')}
            autoComplete="email"
            readOnly={adresseVerrouillee}
          />
        </label>
        {adresseVerrouillee && (
          <p className="aide">
            Cette adresse sert aussi à une autre commission d’HERACLES : son changement se demande à l’administrateur.
          </p>
        )}

        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        {annonce && (
          <p className="maigre" role="status">
            {annonce}
          </p>
        )}

        <div className="flottante-actions">
          <button type="submit" className="bouton bouton--marque" disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>

      <h3 className="accompagnants-sous-titre">Ma photo</h3>
      <MaPhoto moi={moi} />
    </>
  );
}
