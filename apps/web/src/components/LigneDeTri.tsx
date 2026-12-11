import Link from 'next/link';
import { sensDuClic, type OptionDeTri, type SensDuTri } from '@/lib/tri';

/**
 * La ligne « Trier : … » d'une liste (demande du 9 décembre 2026) — la même
 * sur Candidats, France Travail et Offres internes, pour que les trois se
 * lisent et se manient pareil.
 *
 * Des liens et non des boutons : le tri vit dans l'adresse, et l'écran se
 * passe de script. Le critère choisi est en gras, sa flèche dit le sens ; un
 * second clic le renverse. « Ordre par défaut » ne paraît que quand un tri
 * est choisi : sans tri, la liste est déjà dans cet ordre.
 *
 * `vers` écrit l'adresse d'un tri, ou de l'ordre par défaut (`null`) : chaque
 * écran y garde ce qu'il porte d'autre (vue, recherche, fiche ouverte).
 */
export default function LigneDeTri<T extends string>({
  options,
  choisi,
  vers,
  ordreParDefaut,
  className,
}: {
  options: readonly OptionDeTri<T>[];
  /** Le tri en cours ; `null` : l'ordre par défaut. */
  choisi: { tri: T; sens: SensDuTri } | null;
  vers: (tri: { tri: T; sens: SensDuTri } | null) => string;
  /** L'infobulle de « Ordre par défaut » : ce qu'est cet ordre, sur cet écran. */
  ordreParDefaut: string;
  className?: string;
}) {
  return (
    <nav
      className={`ligne-de-tri${className ? ` ${className}` : ''}`}
      aria-label="Trier la liste"
      data-aide="ligne-de-tri"
    >
      <span className="maigre">Trier :</span>
      {options.map((option, i) => {
        const actif = choisi?.tri === option.valeur;
        const suivant = sensDuClic(option, choisi);
        return (
          <span key={option.valeur}>
            {i > 0 && (
              <span className="ligne-de-tri-separateur" aria-hidden="true">
                ·
              </span>
            )}
            <Link
              href={vers({ tri: option.valeur, sens: suivant })}
              className={`ligne-de-tri-lien${actif ? ' ligne-de-tri-lien--actif' : ''}`}
              aria-current={actif ? 'true' : undefined}
              title={`${option.titre}, ordre ${suivant === 'croissant' ? 'croissant' : 'décroissant'}`}
              scroll={false}
            >
              {option.libelle}
              {actif && (
                <>
                  <span aria-hidden="true">{choisi.sens === 'croissant' ? ' ▲' : ' ▼'}</span>
                  <span className="visuellement-cache">
                    {choisi.sens === 'croissant' ? ', croissant' : ', décroissant'}
                  </span>
                </>
              )}
            </Link>
          </span>
        );
      })}
      {choisi && (
        <span>
          <span className="ligne-de-tri-separateur" aria-hidden="true">
            ·
          </span>
          <Link
            href={vers(null)}
            className="ligne-de-tri-lien ligne-de-tri-lien--defaut"
            title={`Revenir à l’ordre par défaut : ${ordreParDefaut}`}
            scroll={false}
          >
            Ordre par défaut
          </Link>
        </span>
      )}
    </nav>
  );
}
