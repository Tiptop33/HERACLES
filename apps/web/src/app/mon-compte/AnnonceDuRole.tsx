import { Fragment } from 'react';
import { enumerer, type AnnonceDuCompte, type RoleTenu } from '@/lib/mon-compte';

/** « **Parrain** (Gironde) et **Coach** (Landes) » : les rôles en gras, les départements entre parenthèses. */
function RolesTenus({ tenus }: { tenus: RoleTenu[] }) {
  return tenus.map((tenu, rang) => (
    <Fragment key={tenu.role}>
      {rang > 0 && (rang === tenus.length - 1 ? ' et ' : ', ')}
      <strong>{tenu.libelle}</strong>
      {tenu.departements.length > 0 && ` (${enumerer(tenu.departements)})`}
    </Fragment>
  ));
}

/**
 * La ligne de tête de « Mon compte » : ce que la personne est dans HERACLES
 * (`annonceDuCompte()`, décisions de Ludo, 15 décembre 2026).
 *
 *   * un compte d'EMPLOI : son rôle, et la phrase de toujours ;
 *   * s'il tient aussi un rôle dans la commission ACCOMPAGNANTS : une seconde
 *     phrase le dit ;
 *   * un compte né dans la commission : ses rôles, et d'où ils viennent — il
 *     n'a rien choisi à l'inscription, et « écrivez-nous » ne lui dit rien.
 */
export default function AnnonceDuRole({ annonce }: { annonce: AnnonceDuCompte }) {
  const { inscritComme, tenus } = annonce;

  if (inscritComme === null) {
    return (
      <p className="discret">
        Dans la commission Accompagnants, vous êtes <RolesTenus tenus={tenus} />.{' '}
        {/* `\u00a0` : une espace insécable avant les deux-points. Sur un
            téléphone, la ligne se coupait juste avant eux. */}
        {tenus.length > 1
          ? 'Ces rôles vous ont été donnés par la commission\u00a0: ils ne se modifient pas depuis cette page.'
          : 'Ce rôle vous a été donné par la commission\u00a0: il ne se modifie pas depuis cette page.'}
      </p>
    );
  }

  return (
    <>
      <p className="discret">
        Vous êtes inscrit comme <strong>{inscritComme}</strong>. Ce choix ne se modifie pas depuis
        cette page : écrivez-nous s&apos;il faut le changer.
      </p>
      {tenus.length > 0 && (
        <p className="discret">
          Dans la commission Accompagnants, vous êtes <RolesTenus tenus={tenus} />.
        </p>
      )}
    </>
  );
}
