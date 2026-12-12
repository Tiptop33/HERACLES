import { journal } from '@/lib/accompagnants-serveur';
import type { LigneDeJournal } from '@/lib/accompagnants-pilotage';

const quand = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Paris',
  });

/** Le détail d'une ligne, en clair : le frère désigné, le motif, la réunion. */
function detail(d: LigneDeJournal['detail']): string {
  const morceaux: string[] = [];
  if (typeof d.frere === 'string' && d.frere) morceaux.push(d.frere);
  if (typeof d.motif === 'string' && d.motif) morceaux.push(`Motif : ${d.motif}`);
  if (typeof d.reunion === 'string' && d.reunion) {
    morceaux.push(`Réunion du ${new Date(`${d.reunion}T12:00:00`).toLocaleDateString('fr-FR', { dateStyle: 'long' })}`);
  }
  return morceaux.join(' · ');
}

/**
 * L'onglet « Journal » (0142), pour qui dirige la commission : les gestes qui
 * comptent (dossiers envoyés, validés, renvoyés ; Team formée ; relances ;
 * exclusions), du plus récent au plus ancien. La base refuse aux autres.
 */
export default async function OngletJournal() {
  const lignes = await journal();
  return (
    <main className="corps">
      <div className="accompagnants-entete">
        <h1>Journal</h1>
      </div>
      <section className="carte">
        {lignes.length === 0 ? (
          <p className="maigre">Rien n’est encore inscrit au journal.</p>
        ) : (
          <div className="tableau-enveloppe">
            <table className="tableau-sur-une-ligne accompagnants-tableau">
              <thead>
                <tr>
                  <th>Quand</th>
                  <th>Qui</th>
                  <th>Geste</th>
                  <th>Candidat</th>
                  <th>Détail</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l, i) => (
                  <tr key={`${l.quand}-${i}`}>
                    <td>{quand(l.quand)}</td>
                    <td data-etiquette="Qui">{l.qui ?? '—'}</td>
                    <td data-etiquette="Geste">{l.geste.charAt(0).toUpperCase() + l.geste.slice(1)}</td>
                    <td data-etiquette="Candidat">{l.candidat ?? '—'}</td>
                    <td data-etiquette="Détail">{detail(l.detail) || '—'}</td>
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
