import { telephone } from '@/lib/format';

/**
 * Le téléphone d'un candidat, tel que le lisent qui dirige la commission et
 * le pilote de son département (sur le dossier d'engagement et sur le suivi),
 * et sa Team (sur le suivi) — migrations 0152 et 0153. Un numéro se compose
 * d'un geste ; un numéro absent se dit.
 *
 * Qui n'a pas le droit de le voir ne reçoit pas la clé de la base : l'écran
 * n'appelle alors pas ce composant. Ici, `null` veut dire « pas de numéro ».
 *
 * `rr-block` : le numéro ne part pas dans l'écran partagé du guidage
 * (`docs/guidage.md`). Il ne sert pas à guider, et le miroir montre ce que
 * voit le frère guidé, pas ce que les droits du guide lui ouvrent : un pilote
 * peut guider un frère qui suit aussi un candidat d'un autre département,
 * dont la base ne lui rend pas le numéro. rrweb n'enregistre d'un élément
 * ainsi marqué ni le texte ni le lien, seulement sa taille.
 */
export default function TelephoneDuCandidat({ numero }: { numero: string | null }) {
  const tel = telephone(numero);
  return tel ? (
    <a className="candidat-numero rr-block" href={`tel:${tel.lien}`}>
      {tel.affiche}
    </a>
  ) : (
    <span className="maigre">non renseigné</span>
  );
}
