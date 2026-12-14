'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DEPARTEMENTS_ACCOMPAGNANTS,
  InvitationAccompagnants,
  LIBELLE_ROLE_ACCOMPAGNANTS,
  type DepartementAccompagnants,
  type RoleAccompagnants,
} from '@/lib/accompagnants';

/**
 * Le bouton « Inviter » de l'en-tête ACCOMPAGNANTS, et la fenêtre qu'il ouvre.
 *
 * La fenêtre est flottante et non modale, comme « Nouveau candidat » : la
 * liste des membres reste lisible et cliquable dessous, et elle se déplace
 * par sa barre de titre, à la souris comme au doigt sur l'iPad. La croix la
 * referme.
 *
 * Rendue au bout de la page (`createPortal`), comme la fenêtre de saisie
 * d'offre : le corps de la commission isole son empilement (`isolation`, pour
 * le filigrane), et la fenêtre y passait sous le menu — sur un téléphone, son
 * titre et sa croix disparaissaient derrière le bandeau collé en haut.
 *
 * « Envoyer l'invitation », en bas à droite : tant qu'un champ obligatoire
 * manque, la fenêtre reste ouverte et le désigne ; quand tout est rempli et
 * que l'invitation est partie, elle se ferme et la liste se met à jour. Les
 * rôles et départements proposés sont ceux que la personne connectée peut
 * donner ; la base refait le contrôle de toute façon (0133).
 *
 * Le téléphone est facultatif (14 décembre 2026) : il passe sur la fiche du
 * frère, qui le corrige dans « Mon compte ». L'onglet « Parrains » ouvre la
 * même fenêtre avec le rôle « Parrain » déjà choisi (`roleInitial`) et son
 * propre libellé de bouton.
 */

type Position = { x: number; y: number };
type Champ = 'prenom' | 'nom' | 'email' | 'telephone' | 'role' | 'departement';

/** Largeur de la fenêtre : celle du CSS, pour la centrer à l'ouverture. */
const LARGEUR = 460;
/** Sa hauteur approchée, avant qu'elle soit mesurée. */
const HAUTEUR = 490;
/** L'écart minimal avec les bords de l'écran. */
const MARGE = 16;

/** La position, ramenée dans l'écran : la fenêtre y reste entière, bouton d'envoi compris. */
function bornee(p: Position, largeur: number, hauteur: number): Position {
  const maxX = Math.max(MARGE, window.innerWidth - largeur - MARGE);
  const maxY = Math.max(MARGE, window.innerHeight - hauteur - MARGE);
  return {
    x: Math.min(Math.max(MARGE, p.x), maxX),
    y: Math.min(Math.max(MARGE, p.y), maxY),
  };
}

const VIDE = { prenom: '', nom: '', email: '', telephone: '' };

export default function InviterUnFrere({
  roles,
  departements,
  roleInitial,
  libelle = 'Inviter',
  ancre,
}: {
  roles: RoleAccompagnants[];
  departements: DepartementAccompagnants[];
  /** Le rôle proposé à l'ouverture, s'il fait partie de ceux qu'on peut donner. */
  roleInitial?: RoleAccompagnants;
  /** Le texte du bouton qui ouvre la fenêtre. */
  libelle?: string;
  /** L'ancre de l'aide sur ce bouton (`data-aide`), quand un parcours le désigne. */
  ancre?: string;
}) {
  const router = useRouter();
  const roleParDefaut: RoleAccompagnants =
    roleInitial && roles.includes(roleInitial) ? roleInitial : roles.includes('candidat') ? 'candidat' : roles[0];

  const [ouverte, setOuverte] = useState(false);
  const [position, setPosition] = useState<Position>({ x: MARGE, y: 80 });
  const [valeurs, setValeurs] = useState(VIDE);
  const [role, setRole] = useState<RoleAccompagnants>(roleParDefaut);
  const [departement, setDepartement] = useState<DepartementAccompagnants | ''>(
    departements.length === 1 ? departements[0] : '',
  );
  const [manquants, setManquants] = useState<Set<Champ>>(new Set());
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  /** Le message de la dernière invitation partie, affiché sous l'en-tête. */
  const [annonce, setAnnonce] = useState<string | null>(null);

  const fenetre = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const premierChamp = useRef<HTMLInputElement>(null);
  /** L'écart entre le doigt et le coin de la fenêtre, pendant un glisser. */
  const prise = useRef<Position | null>(null);

  const dimensions = () => {
    const r = fenetre.current?.getBoundingClientRect();
    return { largeur: r?.width ?? LARGEUR, hauteur: r?.height ?? HAUTEUR };
  };

  function ouvrir() {
    if (!ouverte) {
      const largeur = Math.min(LARGEUR, window.innerWidth - 2 * MARGE);
      setPosition(bornee({ x: (window.innerWidth - largeur) / 2, y: window.innerHeight * 0.1 }, largeur, HAUTEUR));
    }
    setOuverte(true);
    setAnnonce(null);
    requestAnimationFrame(() => premierChamp.current?.focus());
  }

  const fermer = useCallback(() => {
    if (envoi) return;
    setOuverte(false);
    setValeurs(VIDE);
    setRole(roleParDefaut);
    setDepartement(departements.length === 1 ? departements[0] : '');
    setManquants(new Set());
    setErreur(null);
    bouton.current?.focus();
  }, [envoi, roleParDefaut, departements]);

  // Échap ferme, seulement quand le focus est dans la fenêtre : elle n'est
  // pas modale, et Échap ailleurs appartient à l'écran dessous.
  useEffect(() => {
    if (!ouverte) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fenetre.current?.contains(document.activeElement)) fermer();
    };
    const recadrer = () => {
      const { largeur, hauteur } = dimensions();
      setPosition((p) => bornee(p, largeur, hauteur));
    };
    window.addEventListener('keydown', touche);
    window.addEventListener('resize', recadrer);
    // Un message qui apparaît fait grandir la fenêtre : le bouton d'envoi ne
    // doit pas passer sous le bord de l'écran.
    const observateur = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(recadrer);
    if (fenetre.current) observateur?.observe(fenetre.current);
    return () => {
      window.removeEventListener('keydown', touche);
      window.removeEventListener('resize', recadrer);
      observateur?.disconnect();
    };
  }, [ouverte, fermer]);

  // Le glisser, par la barre de titre. Pointer Events : souris, stylet, doigt.
  function saisir(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    prise.current = { x: e.clientX - position.x, y: e.clientY - position.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function glisser(e: React.PointerEvent<HTMLDivElement>) {
    if (!prise.current) return;
    const { largeur, hauteur } = dimensions();
    setPosition(bornee({ x: e.clientX - prise.current.x, y: e.clientY - prise.current.y }, largeur, hauteur));
  }

  function lacher(e: React.PointerEvent<HTMLDivElement>) {
    prise.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }

  /** Les champs obligatoires encore vides. */
  function champsVides(): Set<Champ> {
    const vides = new Set<Champ>();
    if (!valeurs.prenom.trim()) vides.add('prenom');
    if (!valeurs.nom.trim()) vides.add('nom');
    if (!valeurs.email.trim()) vides.add('email');
    if (!role) vides.add('role');
    if (role !== 'responsable' && !departement) vides.add('departement');
    return vides;
  }

  async function envoyer(evenement: React.FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setErreur(null);

    const vides = champsVides();
    setManquants(vides);
    if (vides.size > 0) {
      setErreur('Remplissez les champs signalés avant d’envoyer l’invitation.');
      return;
    }

    const lu = InvitationAccompagnants.safeParse({
      ...valeurs,
      role,
      departement: role === 'responsable' ? null : departement,
    });
    if (!lu.success) {
      const souci = lu.error.issues[0];
      const champ = typeof souci?.path?.[0] === 'string' ? (souci.path[0] as Champ) : null;
      setManquants(champ ? new Set([champ]) : new Set());
      setErreur(souci?.message ?? 'Formulaire invalide.');
      return;
    }

    setEnvoi(true);
    try {
      const r = await fetch('/api/accompagnants/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lu.data),
      });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        // La fenêtre reste ouverte : rien n'est parti.
        if (typeof resultat.champ === 'string') setManquants(new Set([resultat.champ as Champ]));
        setErreur(resultat.erreur ?? 'L’invitation n’a pas pu partir.');
        return;
      }
      // L'invitation est partie : la fenêtre se ferme, la liste se met à jour.
      setAnnonce(resultat.message ?? 'Invitation envoyée.');
      setOuverte(false);
      setValeurs(VIDE);
      setRole(roleParDefaut);
      setDepartement(departements.length === 1 ? departements[0] : '');
      setManquants(new Set());
      bouton.current?.focus();
      router.refresh();
    } catch {
      setErreur('La connexion au serveur a échoué. Réessayez.');
    } finally {
      setEnvoi(false);
    }
  }

  const classeChamp = (champ: Champ) => `champ${manquants.has(champ) ? ' champ--faux' : ''}`;
  const changer = (champ: keyof typeof VIDE) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const valeur = e.target.value;
    setValeurs((v) => ({ ...v, [champ]: valeur }));
    setManquants((m) => {
      if (!m.has(champ)) return m;
      const reste = new Set(m);
      reste.delete(champ);
      return reste;
    });
  };

  return (
    <>
      <button
        ref={bouton}
        type="button"
        className="bouton bouton--marque"
        onClick={ouvrir}
        aria-expanded={ouverte}
        data-aide={ancre}
      >
        {libelle}
      </button>

      {annonce && (
        <p className="accompagnants-annonce maigre" role="status">
          {annonce}
        </p>
      )}

      {ouverte &&
        createPortal(
          <div
            ref={fenetre}
            className="flottante fenetre-inviter-un-frere"
            role="dialog"
            aria-labelledby="fenetre-inviter-titre"
            style={{ left: position.x, top: position.y }}
          >
            <div
              className="flottante-barre fenetre-offre-barre"
              onPointerDown={saisir}
              onPointerMove={glisser}
              onPointerUp={lacher}
              onPointerCancel={lacher}
            >
              <h2 id="fenetre-inviter-titre">Inviter un frère</h2>
              <button
                type="button"
                className="fenetre-offre-fermer"
                onClick={fermer}
                aria-label="Fermer sans inviter"
                disabled={envoi}
              >
                ✕
              </button>
            </div>

            <form className="flottante-corps" onSubmit={envoyer} noValidate data-aide="accompagnants-invitation">
              <p className="maigre">
                S’il n’a pas encore de compte HERACLES, il reçoit un lien valable 7 jours pour choisir son mot de passe ;
                son compte n’ouvre que la commission Accompagnants. S’il a déjà un compte, il y accède tout de suite.
              </p>

              <div className="ligne-edition">
                <label className={classeChamp('prenom')}>
                  <span>Prénom</span>
                  <input
                    ref={premierChamp}
                    name="prenom"
                    autoComplete="off"
                    required
                    maxLength={80}
                    value={valeurs.prenom}
                    onChange={changer('prenom')}
                    aria-invalid={manquants.has('prenom') || undefined}
                  />
                </label>
                <label className={classeChamp('nom')}>
                  <span>Nom</span>
                  <input
                    name="nom"
                    autoComplete="off"
                    required
                    maxLength={80}
                    value={valeurs.nom}
                    onChange={changer('nom')}
                    aria-invalid={manquants.has('nom') || undefined}
                  />
                </label>
              </div>

              <label className={classeChamp('email')}>
                <span>Adresse e-mail</span>
                <input
                  name="email"
                  type="email"
                  autoComplete="off"
                  required
                  value={valeurs.email}
                  onChange={changer('email')}
                  aria-invalid={manquants.has('email') || undefined}
                />
              </label>

              <label className={classeChamp('telephone')}>
                <span>Téléphone (facultatif)</span>
                <input
                  name="telephone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  maxLength={40}
                  value={valeurs.telephone}
                  onChange={changer('telephone')}
                  aria-invalid={manquants.has('telephone') || undefined}
                />
              </label>

              <div className="ligne-edition">
                <label className={classeChamp('role')}>
                  <span>Rôle dans la commission</span>
                  <select name="role" value={role} onChange={(e) => setRole(e.target.value as RoleAccompagnants)}>
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        {LIBELLE_ROLE_ACCOMPAGNANTS[r]}
                      </option>
                    ))}
                  </select>
                </label>
                {role !== 'responsable' && (
                  <label className={classeChamp('departement')}>
                    <span>Département</span>
                    <select
                      name="departement"
                      value={departement}
                      onChange={(e) => {
                        setDepartement(e.target.value as DepartementAccompagnants | '');
                        setManquants((m) => {
                          const reste = new Set(m);
                          reste.delete('departement');
                          return reste;
                        });
                      }}
                      aria-invalid={manquants.has('departement') || undefined}
                    >
                      {departements.length > 1 && <option value="">Choisir…</option>}
                      {departements.map((d) => (
                        <option key={d} value={d}>
                          {DEPARTEMENTS_ACCOMPAGNANTS[d]}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {erreur && (
                <p className="erreur" role="alert">
                  {erreur}
                </p>
              )}

              <div className="flottante-actions">
                <button type="submit" className="bouton bouton--marque" disabled={envoi}>
                  {envoi ? 'Envoi…' : 'Envoyer l’invitation'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </>
  );
}
