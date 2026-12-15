import Aide from '@/components/aide/Aide';
import ChoixDuFond from '@/components/ChoixDuFond';
import DepotDePhoto from '@/components/DepotDePhoto';
import EnTete from '@/components/EnTete';
import FenetreDeRetraitDePhoto from '@/components/FenetreDeRetraitDePhoto';
import PortraitDeposable from '@/components/PortraitDeposable';
import { initiales } from '@/lib/format';
import { mesCommissions } from '@/lib/commissions-serveur';
import { annonceDuCompte } from '@/lib/mon-compte';
import { exigerProfil, lireMaPhoto } from '@/lib/profil';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { COOKIE_DU_FOND, lireLeFond } from '@/lib/fond-d-ecran';
import { accueilDuRole } from '@/lib/roles';
import { quiVoitMonTelephone } from '@/lib/accompagnants';
import { mesRolesAccompagnants } from '@/lib/accompagnants-serveur';
import AnnonceDuRole from './AnnonceDuRole';
import FormulaireProfil from './FormulaireProfil';

export const metadata = { title: 'Mon compte — HERACLES' };

/**
 * Les codes que la route de la photo renvoie quand le formulaire est parti
 * sans JavaScript. Sans cette table, un dépôt refusé réafficherait la page
 * sans dire pourquoi.
 */
const ERREURS: Record<string, string> = {
  session: 'Votre session a expiré. Reconnectez-vous.',
  'photo-absente': 'Choisissez une image à déposer.',
  'photo-format': 'Ce fichier n’est pas une image reconnue : JPEG, PNG, WebP, GIF ou AVIF.',
  'photo-taille': 'Cette image dépasse 5 Mo.',
  'photo-sans-fiche': 'Votre compte n’est rattaché à aucune fiche de référent.',
  'photo-echec': 'Le dépôt de l’image a échoué. Réessayez.',
};

export default async function MonCompte({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; maj?: string; photo?: string }>;
}) {
  // Les rôles tenus dans la commission ACCOMPAGNANTS, et les commissions du
  // compte : la base les rend sous la session de la personne, et rien pour qui
  // n'y est pas. Une lecture qui échoue rend une liste vide, et la page
  // retombe sur le rôle d'EMPLOI du compte.
  const [profil, maPhoto, mesRoles, commissions] = await Promise.all([
    exigerProfil(),
    lireMaPhoto(),
    mesRolesAccompagnants(),
    mesCommissions(),
  ]);
  const { erreur, maj, photo } = await searchParams;
  const fond = lireLeFond((await cookies()).get(COOKIE_DU_FOND)?.value);
  // Ce que la personne est dans HERACLES : son rôle d'EMPLOI, ses rôles dans
  // la commission ACCOMPAGNANTS, ou les deux.
  const annonce = annonceDuCompte(profil.role, commissions, mesRoles);

  const message = erreur && erreur in ERREURS ? ERREURS[erreur] : null;

  /**
   * Le grain qui force le navigateur à redemander la photo.
   *
   * Elle est servie avec `max-age=300` : sans lui, celle qu'on vient de
   * déposer resterait invisible cinq minutes sur l'écran même où on l'a
   * déposée. Il n'est posé que par le dépôt — une visite ordinaire garde le
   * cache, qui a sa raison d'être.
   *
   * Des chiffres, et rien d'autre : ce paramètre vient de l'adresse, donc de
   * n'importe qui, et il finit dans un attribut `src`.
   */
  const grain = maj && /^\d{1,14}$/.test(maj) ? `?maj=${maj}` : '';

  return (
    // `page-compte` : sur un téléphone, la page prend la tenue des espaces de
    // travail — un retour en tête, l'aide rangée en haut, des cartes plus
    // serrées. Ailleurs, cette classe ne change rien.
    <div className="enveloppe page-compte">
      {/* Le retour vers l'espace de travail, sur un téléphone seulement : on
          arrive ici par la pastille aux initiales, et rien ne ramenait d'où
          l'on venait, sinon le mot « HERACLES ». */}
      <Link href={accueilDuRole(profil.role)} className="compte-retour">
        <span aria-hidden="true">←</span> Retour
      </Link>

      <EnTete profil={profil} libelle={annonce.enTete} />

      <h1>Mon compte</h1>
      <AnnonceDuRole annonce={annonce} />

      {message && (
        <p className="erreur" role="alert">
          {message}
        </p>
      )}

      <div className="carte" style={{ marginTop: '1.5rem' }}>
        <FormulaireProfil profil={profil} quiVoitLeTelephone={quiVoitMonTelephone(mesRoles)} />
      </div>

      {/* Rien pour qui n'a pas de fiche de référent : il n'y aurait aucun
          endroit où accrocher un visage. C'est le cas d'un administrateur qui
          n'est pas lui-même référent. */}
      {maPhoto && (
        <div className="carte" style={{ marginTop: '1rem' }}>
          <div className="mon-portrait">
            <PortraitDeposable
              action="/api/profil/photo"
              retour="/mon-compte"
              src={
                maPhoto.a_une_photo
                  ? `/espace/referents/${maPhoto.referent_id}/photo${grain}`
                  : null
              }
              initiales={initiales(profil.prenom, profil.nom, profil.email)}
            />

            {/* Deux rédactions, une seule affichée : sur un téléphone on ne
                glisse rien et on ne double-clique pas, il n'y a ni ordinateur
                ni colonne de gauche. */}
            <p className="aide ecran-large">
              Glissez une photo sur le portrait, ou double-cliquez dedans pour aller la
              chercher sur votre ordinateur. Votre visage s’affiche alors dans l’annuaire de
              votre loge, sur la feuille d’appel des réunions, et sous votre nom dans la
              colonne de gauche. Il ne sort jamais de l’application.
            </p>
            <p className="aide ecran-telephone">
              Choisissez une photo ci-dessous, dans vos images ou avec l’appareil photo.
              Votre visage s’affiche alors dans l’annuaire de votre loge et sur la feuille
              d’appel des réunions. Il ne sort jamais de l’application.
            </p>
          </div>

          <DepotDePhoto
            action="/api/profil/photo"
            retour="/mon-compte"
            aUnePhoto={maPhoto.a_une_photo}
            titre="Ma photo"
          />
        </div>
      )}

      {/* Le fond d'écran, le même réglage que Paramètres › Fond d'écran :
          un choix de ce navigateur, ouvert à tous ceux qui ont un compte et
          non aux seuls administrateurs. */}
      <div className="carte" style={{ marginTop: '1rem' }}>
        <ChoixDuFond initial={fond} />
      </div>

      {photo === 'retirer' && maPhoto?.a_une_photo && (
        <FenetreDeRetraitDePhoto
          action="/api/profil/photo"
          retour="/mon-compte"
          titre="Retirer votre photo ?"
          sienne
        />
      )}

      {/* L'aide de cette page : elle n'est pas dans la coquille des espaces,
          et a donc son propre catalogue — le profil, le portrait, son retrait.
          Sans Claude : trois réponses ne valent pas un appel. */}
      <Aide catalogue="compte" />
    </div>
  );
}
