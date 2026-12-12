import Link from 'next/link';
import { libelleDepartement } from '@/lib/accompagnants';
import { LIBELLE_ETAT, LIBELLE_PARCOURS } from '@/lib/accompagnants-dossier';
import { dossierDuCandidat, dossiersDesCandidats } from '@/lib/accompagnants-serveur';
import LectureDossier from './LectureDossier';

const ONGLET = '/commission/accompagnants?onglet=dossiers';

/** Ce que l'onglet dit après une décision (`?decision=`). */
const RESULTATS: Record<string, { ok: boolean; texte: string }> = {
  valide: { ok: true, texte: 'Le dossier est validé : la Team du candidat peut se former.' },
  renvoye: { ok: true, texte: 'Le dossier est renvoyé au candidat, avec votre motif.' },
  motif: { ok: false, texte: 'Le motif du renvoi est obligatoire (1 000 caractères au plus).' },
  etat: { ok: false, texte: 'Ce dossier n’attend pas de décision.' },
  droit: { ok: false, texte: 'Vous ne pouvez pas décider de ce dossier.' },
  echec: { ok: false, texte: 'L’opération a échoué. Réessayez dans un instant.' },
};

const dateFr = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  });

/**
 * L'onglet « Dossiers des candidats » : pour le pilote, ceux de son
 * département ; pour qui dirige la commission, tous. Les dossiers à valider
 * viennent en tête. Un dossier ouvert se valide, ou se renvoie au candidat
 * avec un motif. La base décide de ce que chacun voit (migration 0137).
 */
export default async function OngletDossiers({ dossier, decision }: { dossier?: string; decision?: string }) {
  const resultat = decision ? RESULTATS[decision] : undefined;
  const ouvert = dossier ? await dossierDuCandidat(dossier) : null;

  if (ouvert) {
    return (
      <main className="corps">
        <div className="accompagnants-entete">
          <h1>Dossier d’engagement</h1>
          <Link href={ONGLET} className="bouton">
            Tous les dossiers
          </Link>
        </div>
        {resultat && (
          <p className={resultat.ok ? 'encart' : 'erreur'} role={resultat.ok ? 'status' : 'alert'}>
            {resultat.texte}
          </p>
        )}
        {ouvert.etat === 'a_valider' && (
          <section className="carte dossier-bloc">
            <h2>Votre décision</h2>
            {ouvert.motif_renvoi && <p className="maigre">Motif du renvoi précédent : {ouvert.motif_renvoi}</p>}
            <div className="dossier-decision">
              <form method="post" action="/api/accompagnants/dossiers/decision">
                <input type="hidden" name="id" value={ouvert.id} />
                <input type="hidden" name="decision" value="valider" />
                <button type="submit" className="bouton bouton--marque">
                  Valider le dossier
                </button>
              </form>
              <form method="post" action="/api/accompagnants/dossiers/decision" className="dossier-renvoi">
                <input type="hidden" name="id" value={ouvert.id} />
                <input type="hidden" name="decision" value="renvoyer" />
                <label className="champ">
                  <span>Ou le renvoyer au candidat, avec un motif</span>
                  <textarea name="motif" rows={3} maxLength={1000} required />
                </label>
                <button type="submit" className="bouton">
                  Renvoyer le dossier
                </button>
              </form>
            </div>
          </section>
        )}
        {ouvert.etat === 'team' && (
          <p className="encart" role="status">
            Dossier validé : formez la Team et suivez le livret dans{' '}
            <Link href={`/commission/accompagnants?onglet=accompagnements&acc=${ouvert.id}`}>le suivi du candidat</Link>
            .
          </p>
        )}
        <LectureDossier dossier={ouvert} />
      </main>
    );
  }

  const dossiers = await dossiersDesCandidats();

  return (
    <main className="corps">
      <div className="accompagnants-entete">
        <h1>Dossiers des candidats</h1>
      </div>
      {resultat && (
        <p className={resultat.ok ? 'encart' : 'erreur'} role={resultat.ok ? 'status' : 'alert'}>
          {resultat.texte}
        </p>
      )}
      <section className="carte">
        {dossiers.length === 0 ? (
          <p className="maigre">
            Aucun dossier pour l’instant. Un dossier s’ouvre quand un candidat invité arrive dans son espace.
          </p>
        ) : (
          <div className="tableau-enveloppe">
            <table className="tableau-sur-une-ligne accompagnants-tableau">
              <thead>
                <tr>
                  <th>Candidat</th>
                  <th>Département</th>
                  <th>Parcours</th>
                  <th>État</th>
                  <th>
                    <span className="visuellement-cache">Ouvrir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {dossiers.map((d) => (
                  <tr key={d.id}>
                    <td>{[d.prenom, d.nom].filter(Boolean).join(' ') || d.email}</td>
                    <td data-etiquette="Département">{libelleDepartement(d.departement)}</td>
                    <td data-etiquette="Parcours">
                      {d.parcours.length ? d.parcours.map((p) => LIBELLE_PARCOURS[p]).join(' · ') : '—'}
                    </td>
                    <td data-etiquette="État">
                      {LIBELLE_ETAT[d.etat]}
                      {d.etat === 'a_valider' && d.soumis_le ? ` depuis le ${dateFr(d.soumis_le)}` : ''}
                    </td>
                    <td>
                      <Link href={`${ONGLET}&dossier=${d.id}`} className="bouton bouton--petit">
                        Ouvrir
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
