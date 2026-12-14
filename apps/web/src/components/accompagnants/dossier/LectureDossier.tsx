import {
  LIBELLE_ETAT,
  LIBELLE_PIECE,
  tailleLisible,
  LIBELLE_PARCOURS,
  PARCOURS,
  QUESTION_PARCOURS,
  SECTIONS_DOSSIER,
  type DossierComplet,
} from '@/lib/accompagnants-dossier';
import { libelleDepartement } from '@/lib/accompagnants';
import TelephoneDuCandidat from '../TelephoneDuCandidat';

const dateFr = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Paris',
      })
    : '—';

/**
 * Le dossier d'engagement en lecture seule : pour le pilote qui l'examine, et
 * pour le candidat une fois son dossier envoyé ou validé. Seuls les champs
 * renseignés s'affichent.
 */
export default function LectureDossier({ dossier }: { dossier: DossierComplet }) {
  const valeur = (nom: string) => dossier.champs[nom];
  const lignes = (champs: { nom: string; libelle: string; type: string }[]) =>
    champs
      .filter((c) => valeur(c.nom))
      .map((c) => (
        <div key={c.nom} className="dossier-ligne">
          <dt>{c.libelle}</dt>
          <dd>{c.type === 'date' ? dateFr(valeur(c.nom)) : valeur(c.nom)}</dd>
        </div>
      ));

  return (
    <div className="dossier-lecture">
      <section className="carte dossier-bloc">
        <h2>{[dossier.candidat.prenom, dossier.candidat.nom].filter(Boolean).join(' ') || dossier.candidat.email}</h2>
        <dl className="dossier-liste">
          <div className="dossier-ligne">
            <dt>État</dt>
            <dd>{LIBELLE_ETAT[dossier.etat]}</dd>
          </div>
          <div className="dossier-ligne">
            <dt>Département</dt>
            <dd>{libelleDepartement(dossier.departement)}</dd>
          </div>
          {/* Le téléphone : la base ne l'envoie qu'à qui dirige la commission et au pilote du
              département (0152, 0153). */}
          {dossier.candidat.telephone !== undefined && (
            <div className="dossier-ligne">
              <dt>Téléphone</dt>
              <dd>
                <TelephoneDuCandidat numero={dossier.candidat.telephone} />
              </dd>
            </div>
          )}
          {dossier.soumis_le && (
            <div className="dossier-ligne">
              <dt>Envoyé le</dt>
              <dd>{dateFr(dossier.soumis_le)}</dd>
            </div>
          )}
          {dossier.valide_le && (
            <div className="dossier-ligne">
              <dt>Validé le</dt>
              <dd>{dateFr(dossier.valide_le)}</dd>
            </div>
          )}
          <div className="dossier-ligne">
            <dt>Parcours</dt>
            <dd>{dossier.parcours.length ? dossier.parcours.map((p) => LIBELLE_PARCOURS[p]).join(' · ') : '—'}</dd>
          </div>
          {lignes(PARCOURS.filter((p) => dossier.parcours.includes(p)).map((p) => QUESTION_PARCOURS[p]))}
          <div className="dossier-ligne">
            <dt>Charte</dt>
            <dd>{dossier.charte_signee ? `Signée (version ${dossier.charte.numero})` : 'Pas encore signée'}</dd>
          </div>
        </dl>
      </section>

      <section className="carte dossier-bloc">
        <h2>CV et lettre de motivation</h2>
        {(dossier.pieces ?? []).length ? (
          <dl className="dossier-liste">
            {(dossier.pieces ?? []).map((p) => (
              <div key={p.id} className="dossier-ligne">
                <dt>{LIBELLE_PIECE[p.genre]}</dt>
                <dd>
                  <a href={`/api/accompagnants/dossier/pieces/${p.id}`}>{p.nom}</a>{' '}
                  <span className="maigre">· {tailleLisible(p.taille)}</span>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="maigre">Aucune pièce jointe.</p>
        )}
      </section>

      {SECTIONS_DOSSIER.map((s) => {
        const contenu = lignes(s.champs);
        return contenu.length ? (
          <section key={s.titre} className="carte dossier-bloc">
            <h2>{s.titre}</h2>
            <dl className="dossier-liste">{contenu}</dl>
          </section>
        ) : null;
      })}
    </div>
  );
}
