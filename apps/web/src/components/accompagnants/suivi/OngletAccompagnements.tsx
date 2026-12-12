import Link from 'next/link';
import { libelleDepartement } from '@/lib/accompagnants';
import { LIBELLE_PARCOURS } from '@/lib/accompagnants-dossier';
import { designables, mesAccompagnements, suiviDe } from '@/lib/accompagnants-serveur';
import { LIBELLE_RELATION, nomDe } from '@/lib/accompagnants-suivi';
import Livret from './Livret';

const ONGLET = '/commission/accompagnants?onglet=accompagnements';

/**
 * L'onglet « Accompagnements » des frères : les candidats dont ils sont le
 * parrain ou le coach, ceux du département qu'ils pilotent, ceux pour qui on
 * les a sollicités comme experts. Un candidat ouvert montre son suivi
 * (migration 0140). La base décide de ce que chacun voit.
 */
export default async function OngletAccompagnements({ acc, moi }: { acc?: string; moi: string }) {
  const ouvert = acc ? await suiviDe(acc) : null;

  if (ouvert) {
    const possibles = ouvert.droits.former || ouvert.droits.ecrire ? await designables(ouvert.id) : [];
    return (
      <main className="corps">
        <div className="accompagnants-entete">
          <h1>Suivi du candidat</h1>
          <Link href={ONGLET} className="bouton">
            Tous les accompagnements
          </Link>
        </div>
        <Livret initial={ouvert} designables={possibles} moi={moi} />
      </main>
    );
  }

  const liste = await mesAccompagnements();

  return (
    <main className="corps">
      <div className="accompagnants-entete">
        <h1>Accompagnements</h1>
      </div>
      {acc && (
        <p className="erreur" role="alert">
          Ce suivi n’est pas ouvert pour vous.
        </p>
      )}
      <section className="carte">
        {liste.length === 0 ? (
          <p className="maigre">
            Aucun accompagnement pour l’instant. Un candidat apparaît ici une fois son dossier validé, quand vous êtes
            dans sa Team, que vous pilotez son département ou qu’on vous sollicite comme expert.
          </p>
        ) : (
          <div className="tableau-enveloppe">
            <table className="tableau-sur-une-ligne accompagnants-tableau">
              <thead>
                <tr>
                  <th>Candidat</th>
                  <th>Département</th>
                  <th>Parcours</th>
                  <th>Team</th>
                  <th>Votre place</th>
                  <th>
                    <span className="visuellement-cache">Ouvrir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {liste.map((a) => (
                  <tr key={a.id}>
                    <td>{nomDe(a)}</td>
                    <td data-etiquette="Département">{libelleDepartement(a.departement)}</td>
                    <td data-etiquette="Parcours">
                      {a.parcours.length ? a.parcours.map((p) => LIBELLE_PARCOURS[p]).join(' · ') : '—'}
                    </td>
                    <td data-etiquette="Team">
                      {a.relation === 'expert'
                        ? '—'
                        : [a.parrain && `Parrain : ${a.parrain}`, a.coach && `Coach : ${a.coach}`]
                            .filter(Boolean)
                            .join(' · ') || 'À former'}
                    </td>
                    <td data-etiquette="Votre place">{LIBELLE_RELATION[a.relation]}</td>
                    <td>
                      <Link href={`${ONGLET}&acc=${a.id}`} className="bouton bouton--petit">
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
