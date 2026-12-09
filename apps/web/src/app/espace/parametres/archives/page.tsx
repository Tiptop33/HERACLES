import ColonnesDesArchives from '@/components/ColonnesDesArchives';
import FenetreDEffacement from '@/components/FenetreDEffacement';
import OngletsDesArchives from '@/components/OngletsDesArchives';
import FiltreDesExercices from './FiltreDesExercices';
import { listerLesPdfAnterieurs } from '@/lib/accueil';
import {
  exercicesDesArchives,
  filtrerParExercice,
  phraseDeRefusDocument,
  SORTES,
  totalDesColonnes,
} from '@/lib/documents/archives';
import { dateEnLettres } from '@/lib/format';
import { RUBRIQUES } from '@/lib/parametres';
import { listerLesDossiersRefermes } from '@/lib/poste';

export const metadata = { title: 'Archives — Paramètres — HERACLES' };

const ADRESSE = '/espace/parametres/archives';

type Parametres = Promise<{
  effacer?: string | string[];
  document?: string | string[];
  exercice?: string | string[];
}>;

const premier = (valeur: string | string[] | undefined) =>
  (Array.isArray(valeur) ? valeur[0] : valeur) ?? '';

/**
 * Les comptes rendus, affiches et affichettes des exercices précédents — le
 * même tableau à trois colonnes que l'accueil, pour tout ce qui précède
 * l'exercice réglé dans Paramètres › Exercice.
 *
 * Les deux écrans ne se recouvrent pas : un PDF est à l'accueil pendant son
 * exercice, ici ensuite. Aucune règle d'accès nouvelle : la même fonction de
 * la base, avec d'autres bornes, et la même corbeille.
 *
 * Le menu « Période » (`?exercice=2024`) réduit les trois colonnes à un
 * exercice. Il ne filtre que ce que la base a déjà rendu : aucun droit n'en
 * dépend, et une valeur inconnue laisse tout voir.
 */
export default async function Archives({ searchParams }: { searchParams: Parametres }) {
  const parametres = await searchParams;
  const [{ periode, colonnes }, refermes] = await Promise.all([
    listerLesPdfAnterieurs(),
    listerLesDossiersRefermes(),
  ]);

  const exercices = exercicesDesArchives(colonnes, periode);
  const demandeExercice = premier(parametres.exercice);
  const exercice = exercices.some((e) => e.cle === demandeExercice) ? demandeExercice : '';
  const affichees = filtrerParExercice(colonnes, exercice, periode);

  // La fenêtre d'effacement ne s'ouvre que sur une ligne que la base a dite
  // effaçable — comme à l'accueil.
  const demande = premier(parametres.effacer);
  const aEffacer =
    SORTES.flatMap((sorte) => colonnes[sorte]).find((d) => d.id === demande && d.effacable) ??
    null;

  const refus = phraseDeRefusDocument(premier(parametres.document));
  const propos = RUBRIQUES.find((r) => r.libelle === 'Archives')?.propos ?? '';

  return (
    <>
      <OngletsDesArchives
        courant="pdf"
        nombres={{
          pdf: totalDesColonnes(colonnes),
          'candidats-clotures': refermes['candidats-clotures'].length,
          'candidats-archives': refermes['candidats-archives'].length,
        }}
      />
      <p className="aide">
        {propos} Ici, tout ce qui est daté d’avant le {dateEnLettres(periode.du) ?? periode.du},
        du plus récent au plus ancien.
      </p>

      {refus && (
        <p className="erreur" role="alert">
          {refus}
        </p>
      )}

      {exercices.length > 0 && <FiltreDesExercices exercices={exercices} choisi={exercice} />}

      <section className="bloc">
        <ColonnesDesArchives
          key={exercice}
          colonnes={affichees}
          adresse={ADRESSE}
          avant
          compter
          recherche
          enTeteFixe
          exercice={exercice}
        />
      </section>

      {aEffacer && (
        <FenetreDEffacement archive={aEffacer} adresse={ADRESSE} exercice={exercice} />
      )}
    </>
  );
}
