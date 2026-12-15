'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ChampMotDePasse from '@/components/ChampMotDePasse';
import MaPhoto from '@/components/accompagnants/MaPhoto';
import { POURQUOI_LE_TELEPHONE } from '@/lib/accompagnants';
import { REGLES, force, premiereFaute } from '@/lib/motdepasse';

/**
 * Les écrans 5 et 6 de la maquette, à la suite : on accepte l'invitation, puis
 * on remplit son profil. Le rôle et la loge ne se choisissent pas — ils sont
 * portés par l'invitation. C'est tout le sens de « on n'entre qu'invité ».
 *
 * ACCOMPAGNANTS (`avecTelephone`, demande de Ludo du 14 décembre 2026) : la
 * fenêtre d'invitation ne demande plus ni prénom, ni nom, ni téléphone ; le
 * frère les donne ici, le téléphone compris — et l'écran dit, sous le champ,
 * pourquoi on le lui demande et qui le verra. Si la route répond `photo`, une
 * dernière étape lui propose sa photo (« Ma photo »), avant d'entrer. EMPLOI
 * ne change pas.
 */
export default function FormulaireInvitation({
  jeton,
  email,
  loge,
  role,
  inviteur,
  adresseApi = '/api/invitations',
  avecTelephone = false,
  quiVoitLeTelephone,
}: {
  /** Demander le téléphone, obligatoire (ACCOMPAGNANTS). */
  avecTelephone?: boolean;
  /** Qui verra ce téléphone : dit sous le champ, à la suite de la raison. */
  quiVoitLeTelephone?: string;
  /** La route qui reçoit la réponse : celle d'EMPLOI par défaut, ou celle d'ACCOMPAGNANTS. */
  adresseApi?: string;
  jeton: string;
  email: string;
  loge: string | null;
  role: string;
  inviteur: string | null;
}) {
  const router = useRouter();
  const [etape, setEtape] = useState<'invitation' | 'profil' | 'photo'>('invitation');
  /** Après l'étape de la photo : où aller, et le compte qui vient de naître. */
  const [suite, setSuite] = useState<{ redirection: string; moi: string } | null>(null);
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState<{ champ: string | null; message: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function repondre(reponse: 'accepter' | 'refuser', corps?: Record<string, unknown>) {
    setErreur(null);
    setEnvoi(true);
    try {
      const r = await fetch(`${adresseApi}/${jeton}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reponse, ...corps }),
      });
      const resultat = await r.json();
      if (!r.ok) {
        setErreur({ champ: resultat.champ ?? null, message: resultat.erreur ?? 'Échec.' });
        return false;
      }
      if (resultat.photo && typeof resultat.moi === 'string') {
        setSuite({ redirection: resultat.redirection ?? '/connexion', moi: resultat.moi });
        setEtape('photo');
        return true;
      }
      // `replace`, et non `push` : l'invitation à laquelle on vient de répondre
      // ne reste pas dans l'historique, « Précédent » n'y ramène pas.
      router.replace(resultat.redirection ?? '/connexion');
      router.refresh();
      return true;
    } catch {
      setErreur({ champ: null, message: 'La connexion au serveur a échoué. Réessayez.' });
      return false;
    } finally {
      setEnvoi(false);
    }
  }

  // ————— Écran 5 : l'invitation —————
  if (etape === 'invitation') {
    return (
      <>
        <h1 className="entree-titre">Vous êtes invité·e</h1>

        <div className="invitation-qui">
          <span className="invitation-pastille" aria-hidden="true" />
          <div>
            <strong>{inviteur ?? 'Un administrateur'}</strong>
            <span className="maigre">{email}</span>
          </div>
        </div>

        <p className="entree-chapo">
          <strong>{inviteur ?? 'Un administrateur'}</strong> vous invite à rejoindre{' '}
          <strong>{loge ?? 'HERACLES'}</strong> avec le rôle <strong>{role}</strong>.
        </p>

        {erreur && <p className="erreur">{erreur.message}</p>}

        <button
          type="button"
          className="bouton bouton--marque bouton--pleine-largeur"
          onClick={() => setEtape('profil')}
          disabled={envoi}
        >
          Accepter l&apos;invitation
        </button>

        <button
          type="button"
          className="bouton bouton--pleine-largeur"
          style={{ marginTop: '0.6rem' }}
          onClick={() => repondre('refuser')}
          disabled={envoi}
        >
          {envoi ? 'Envoi…' : 'Refuser'}
        </button>
      </>
    );
  }

  // ————— ACCOMPAGNANTS : la photo du frère, avant d'entrer —————
  if (etape === 'photo' && suite) {
    return (
      <>
        <h1 className="entree-titre">Votre photo</h1>
        <p className="entree-chapo">
          Les frères de la commission la voient sous le logo du menu. Vous pourrez la changer dans Paramètres › Ma
          photo.
        </p>
        <MaPhoto moi={suite.moi} aPhotoAuDepart={false} />
        <button
          type="button"
          className="bouton bouton--marque bouton--pleine-largeur"
          style={{ marginTop: '0.8rem' }}
          onClick={() => {
            // `replace` : même raison qu'après la réponse à l'invitation.
            router.replace(suite.redirection);
            router.refresh();
          }}
        >
          Continuer
        </button>
      </>
    );
  }

  // ————— Écran 6 : la création du compte —————
  const niveau = force(motDePasse);

  async function soumettre(evenement: React.FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const champs = new FormData(evenement.currentTarget);

    const faute = premiereFaute(motDePasse);
    if (faute) {
      setErreur({ champ: 'motDePasse', message: faute });
      return;
    }
    if (!champs.get('cgu')) {
      setErreur({ champ: 'cgu', message: 'Il faut accepter les conditions pour continuer.' });
      return;
    }

    await repondre('accepter', {
      prenom: String(champs.get('prenom') ?? ''),
      nom: String(champs.get('nom') ?? ''),
      ...(avecTelephone ? { telephone: String(champs.get('telephone') ?? '') } : {}),
      motDePasse,
    });
  }

  return (
    <form onSubmit={soumettre} noValidate>
      {/* Trois étapes : l'invitation est acceptée, le rôle est déjà décidé par
          elle, reste le profil puis la vérification de l'adresse. */}
      <div className="etapes" role="img" aria-label="Étape 2 sur 3">
        <span className="plein" />
        <span className="plein" />
        <span />
      </div>

      <h1 className="entree-titre">Votre profil</h1>
      <p className="entree-chapo">
        Vous rejoignez <strong>{loge ?? 'HERACLES'}</strong> comme <strong>{role}</strong>.
      </p>

      {erreur && erreur.champ === null && <p className="erreur">{erreur.message}</p>}

      <div className="ligne-edition">
        <label className={`champ${erreur?.champ === 'prenom' ? ' champ--faux' : ''}`}>
          <span className="visuellement-cache">Prénom</span>
          <input name="prenom" placeholder="Prénom" autoComplete="given-name" required />
        </label>
        <label className="champ">
          <span className="visuellement-cache">Nom</span>
          <input name="nom" placeholder="Nom" autoComplete="family-name" required />
        </label>
      </div>

      {avecTelephone && (
        // L'écart avec la ligne prénom-nom, qui n'a pas de marge sous elle.
        <div className={`champ${erreur?.champ === 'telephone' ? ' champ--faux' : ''}`} style={{ marginTop: '0.7rem' }}>
          <label className="visuellement-cache" htmlFor="invitation-telephone">
            Téléphone
          </label>
          <input
            id="invitation-telephone"
            name="telephone"
            type="tel"
            inputMode="tel"
            placeholder="Téléphone"
            autoComplete="tel"
            required
            aria-describedby="invitation-telephone-pourquoi"
          />
          {/* Pourquoi on le demande, et qui le verra : dit ici, avant qu'il ne
              le tape, et lu avec le champ par un lecteur d'écran. */}
          <span className="raison-champ" id="invitation-telephone-pourquoi">
            <span>{POURQUOI_LE_TELEPHONE}</span>
            {quiVoitLeTelephone && <span> {quiVoitLeTelephone}</span>}
          </span>
          {/* L'erreur reste collée à son champ, sous la raison. */}
          {erreur?.champ === 'telephone' && <span className="erreur-champ">{erreur.message}</span>}
        </div>
      )}

      <label className="champ champ--verrouille">
        <span className="visuellement-cache">Adresse e-mail</span>
        {/* L'adresse vient de l'invitation : la changer changerait de personne. */}
        <input value={email} readOnly aria-label="Adresse e-mail" />
      </label>

      <ChampMotDePasse
        nom="motDePasse"
        libelle="Mot de passe"
        libelleCache
        placeholder="Mot de passe"
        autoComplete="new-password"
        valeur={motDePasse}
        surSaisie={setMotDePasse}
        erreur={erreur?.champ === 'motDePasse' ? erreur.message : null}
      />

      <div className="jauge-force" role="img" aria-label={`Force du mot de passe : ${niveau} sur 4`}>
        {[1, 2, 3, 4].map((s) => (
          <span key={s} className={s <= niveau ? 'plein' : ''} />
        ))}
      </div>

      <ul className="regles">
        {REGLES.map((regle) => (
          <li
            key={regle.intitule}
            className={regle.respectee && regle.respectee(motDePasse) ? 'tenue' : ''}
          >
            {regle.intitule}
          </li>
        ))}
      </ul>

      <div className={`entree-ligne${erreur?.champ === 'cgu' ? ' champ--faux' : ''}`}>
        <label>
          <input type="checkbox" name="cgu" value="oui" />
          J&apos;accepte les CGU et la politique de confidentialité
        </label>
      </div>
      {erreur?.champ === 'cgu' && <span className="erreur-champ">{erreur.message}</span>}

      <button
        type="submit"
        className="bouton bouton--marque bouton--pleine-largeur"
        style={{ marginTop: '0.8rem' }}
        disabled={envoi}
      >
        {envoi ? 'Création…' : 'Continuer'}
      </button>
    </form>
  );
}
