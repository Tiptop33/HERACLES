'use client';

import { useRef, useState } from 'react';
import { libelleDepartement } from '@/lib/accompagnants';
import { LIBELLE_PARCOURS } from '@/lib/accompagnants-dossier';
import {
  ETATS_ACTION,
  ETATS_FINANCEMENT,
  LIBELLE_ETAT_FINANCEMENT,
  type EtatFinancement,
  type Financement,
  GENRES_RDV,
  LIBELLE_ETAT_ACTION,
  LIBELLE_ETAT_INTERVENTION,
  LIBELLE_GENRE_RDV,
  LIBELLE_QUI,
  LIBELLE_ROLE_TEAM,
  QUI_ACTION,
  ROLES_TEAM,
  RUBRIQUES_LIVRET,
  nomDe,
  versChampMoment,
  type Designable,
  type EtatAction,
  type GenreRdv,
  type GesteSuivi,
  type Intervention,
  type QuiAction,
  type RubriqueLivret,
  type Suivi,
} from '@/lib/accompagnants-suivi';
import TelephoneDuCandidat from '../TelephoneDuCandidat';

/** La pause de frappe avant l'enregistrement du livret. */
const DELAI_MS = 800;

const dateFr = (iso: string | null) =>
  iso
    ? new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Paris',
      })
    : '—';

const momentFr = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Paris',
  });

/**
 * Le suivi d'un candidat ACCOMPAGNANTS (migration 0140) : sa Team, son
 * livret, le plan d'actions, les rendez-vous et les interventions d'experts.
 *
 * Un seul écran pour tous ; la base dit à chacun ce qu'il peut faire
 * (`droits`) : le pilote forme la Team, la Team écrit, le candidat lit et
 * écrit le résumé de ses attentes, l'expert sollicité répond à ses
 * interventions. Tout s'applique tout de suite : le livret s'enregistre au fil
 * de la saisie, les listes changent au clic, sans bouton « Appliquer ».
 */
export default function Livret({
  initial,
  designables,
  moi,
}: {
  initial: Suivi;
  designables: Designable[];
  /** Le compte connecté : l'expert ne répond qu'à ses propres interventions. */
  moi: string;
}) {
  const [suivi, setSuivi] = useState<Suivi>(initial);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const d = suivi.droits;

  /** Un geste : la base répond par le suivi à jour, ou par un refus. */
  async function geste(corps: GesteSuivi): Promise<boolean> {
    setEnCours(true);
    setErreur(null);
    try {
      const r = await fetch('/api/accompagnants/suivi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corps),
      });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErreur(resultat.erreur ?? 'L’opération a échoué. Réessayez.');
        return false;
      }
      if (resultat.suivi) setSuivi(resultat.suivi);
      return true;
    } catch {
      setErreur('La connexion au serveur a échoué. Réessayez.');
      return false;
    } finally {
      setEnCours(false);
    }
  }

  const c = suivi.candidat;

  return (
    <div className="suivi">
      <section className="carte dossier-bloc">
        <h2>{nomDe(c)}</h2>
        <p className="maigre">
          {libelleDepartement(c.departement)} · {c.parcours.map((p) => LIBELLE_PARCOURS[p]).join(' · ') || '—'} ·
          dossier validé le {dateFr(c.valide_le)}
        </p>
        {/* Le téléphone : la base ne l'envoie qu'à qui dirige la commission, au pilote du
            département et à la Team (0152, 0153). */}
        {c.telephone !== undefined && (
          <p className="candidat-telephone">
            <span className="maigre">Téléphone :</span> <TelephoneDuCandidat numero={c.telephone} />
          </p>
        )}
        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
      </section>

      {d.lire && (
        <div className="suivi-grille">
          <div className="suivi-colonne">
            <Team suivi={suivi} designables={designables} geste={geste} occupe={enCours} />
            <LivretEcrit suivi={suivi} geste={geste} />
          </div>
          <div className="suivi-colonne">
            <PlanDActions suivi={suivi} geste={geste} occupe={enCours} />
            <RendezVous suivi={suivi} geste={geste} occupe={enCours} />
            <Financements suivi={suivi} geste={geste} occupe={enCours} />
          </div>
        </div>
      )}

      <Experts suivi={suivi} designables={designables} geste={geste} occupe={enCours} moi={moi} />
    </div>
  );
}

type PropsSection = { suivi: Suivi; geste: (g: GesteSuivi) => Promise<boolean>; occupe?: boolean };

/* ------------------------------------------------------------------------ */

function Team({ suivi, designables, geste, occupe }: PropsSection & { designables: Designable[] }) {
  const team = suivi.team ?? [];
  return (
    <section className="carte dossier-bloc">
      <h2>La Team</h2>
      {ROLES_TEAM.map((role) => {
        const membre = team.find((t) => t.role === role);
        const possibles = designables.filter((x) => x.role === role);
        return (
          <div key={role} className="suivi-ligne">
            <span className="suivi-etiquette">{LIBELLE_ROLE_TEAM[role]}</span>
            {suivi.droits.former ? (
              <select
                aria-label={`${LIBELLE_ROLE_TEAM[role]} du candidat`}
                value={membre?.profil_id ?? ''}
                disabled={occupe}
                onChange={(e) => geste({ geste: 'designer', acc: suivi.id, role, frere: e.target.value || null })}
              >
                <option value="">— À désigner —</option>
                {possibles.map((x) => (
                  <option key={x.profil_id} value={x.profil_id}>
                    {nomDe(x)}
                  </option>
                ))}
              </select>
            ) : (
              <span>{membre ? nomDe(membre) : 'À désigner par le pilote'}</span>
            )}
          </div>
        );
      })}
      {suivi.droits.former && designables.filter((x) => x.role !== 'expert').length === 0 && (
        <p className="aide">
          Aucun parrain ni coach dans ce département : invitez-les d’abord depuis « Inviter un Frère ».
        </p>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------------ */

function LivretEcrit({ suivi, geste }: PropsSection) {
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enAttente = useRef<Partial<Record<RubriqueLivret, string>>>({});
  const [etat, setEtat] = useState<string | null>(null);
  const d = suivi.droits;

  const peutEcrire = (nom: RubriqueLivret) => d.ecrire || (d.candidat && nom === 'resume_attentes');

  function saisir(nom: RubriqueLivret, valeur: string) {
    enAttente.current[nom] = valeur;
    setEtat('Modifications en attente…');
    if (minuterie.current) clearTimeout(minuterie.current);
    minuterie.current = setTimeout(async () => {
      const champs = enAttente.current;
      enAttente.current = {};
      setEtat('Enregistrement…');
      const ok = await geste({ geste: 'livret', acc: suivi.id, champs });
      setEtat(
        ok ? `Enregistré à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.` : null,
      );
    }, DELAI_MS);
  }

  return (
    <section className="carte dossier-bloc">
      <h2>Le livret</h2>
      {etat && (
        <p className="maigre" aria-live="polite">
          {etat}
        </p>
      )}
      {RUBRIQUES_LIVRET.map((r) =>
        peutEcrire(r.nom) ? (
          <label key={r.nom} className="champ">
            <span>{r.libelle}</span>
            <textarea
              rows={3}
              maxLength={4000}
              defaultValue={suivi.livret?.[r.nom] ?? ''}
              onChange={(e) => saisir(r.nom, e.target.value)}
            />
            <small className="aide">{r.aide}</small>
          </label>
        ) : (
          <div key={r.nom} className="suivi-lecture">
            <p className="suivi-etiquette">{r.libelle}</p>
            <p className="suivi-texte">{suivi.livret?.[r.nom] || <span className="maigre">Pas encore écrit.</span>}</p>
          </div>
        ),
      )}
    </section>
  );
}

/* ------------------------------------------------------------------------ */

function PlanDActions({ suivi, geste, occupe }: PropsSection) {
  const actions = suivi.actions ?? [];
  const ecrire = suivi.droits.ecrire;
  const [libelle, setLibelle] = useState('');
  const [qui, setQui] = useState<QuiAction>('candidat');
  const [echeance, setEcheance] = useState('');

  async function ajouter(e: React.FormEvent) {
    e.preventDefault();
    const ok = await geste({
      geste: 'action',
      acc: suivi.id,
      id: null,
      libelle,
      qui,
      echeance: echeance || null,
      etat: null,
    });
    if (ok) {
      setLibelle('');
      setEcheance('');
    }
  }

  return (
    <section className="carte dossier-bloc">
      <h2>Le plan d’actions</h2>
      {actions.length === 0 ? (
        <p className="maigre">Aucune action pour l’instant.</p>
      ) : (
        <ul className="suivi-liste">
          {actions.map((a) => (
            <li key={a.id} className={`suivi-element${a.etat === 'faite' ? ' suivi-element--fait' : ''}`}>
              <p className="suivi-titre">{a.libelle}</p>
              <p className="maigre">
                {LIBELLE_QUI[a.qui]}
                {a.echeance ? ` · avant le ${dateFr(a.echeance)}` : ''}
              </p>
              {ecrire ? (
                <span className="accompagnants-gestes">
                  <select
                    aria-label={`État de l’action « ${a.libelle} »`}
                    value={a.etat}
                    disabled={occupe}
                    onChange={(e) =>
                      geste({
                        geste: 'action',
                        acc: suivi.id,
                        id: a.id,
                        libelle: a.libelle,
                        qui: a.qui,
                        echeance: a.echeance,
                        etat: e.target.value as EtatAction,
                      })
                    }
                  >
                    {ETATS_ACTION.map((x) => (
                      <option key={x} value={x}>
                        {LIBELLE_ETAT_ACTION[x]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="bouton bouton--petit bouton--danger"
                    disabled={occupe}
                    onClick={() => geste({ geste: 'supprimer_action', acc: suivi.id, id: a.id })}
                    aria-label={`Supprimer l’action « ${a.libelle} »`}
                  >
                    Supprimer
                  </button>
                </span>
              ) : (
                <span className="etiquette">{LIBELLE_ETAT_ACTION[a.etat]}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {ecrire && (
        <form className="suivi-ajout" onSubmit={ajouter}>
          <label className="champ">
            <span>Nouvelle action</span>
            <input value={libelle} maxLength={300} required onChange={(e) => setLibelle(e.target.value)} />
          </label>
          <div className="ligne-edition">
            <label className="champ">
              <span>Qui la mène</span>
              <select value={qui} onChange={(e) => setQui(e.target.value as QuiAction)}>
                {QUI_ACTION.map((x) => (
                  <option key={x} value={x}>
                    {LIBELLE_QUI[x]}
                  </option>
                ))}
              </select>
            </label>
            <label className="champ">
              <span>Échéance (facultative)</span>
              <input type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)} />
            </label>
          </div>
          <button type="submit" className="bouton" disabled={occupe || !libelle.trim()}>
            Ajouter l’action
          </button>
        </form>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------------ */

function RendezVous({ suivi, geste, occupe }: PropsSection) {
  const rdvs = suivi.rendez_vous ?? [];
  const ecrire = suivi.droits.ecrire;
  const [genre, setGenre] = useState<GenreRdv>('parrain');
  const [moment, setMoment] = useState('');
  const [lieu, setLieu] = useState('');

  async function ajouter(e: React.FormEvent) {
    e.preventDefault();
    const ok = await geste({
      geste: 'rdv',
      acc: suivi.id,
      id: null,
      genre,
      moment,
      lieu: lieu || null,
      compte_rendu: null,
    });
    if (ok) {
      setMoment('');
      setLieu('');
    }
  }

  return (
    <section className="carte dossier-bloc">
      <h2>Les rendez-vous</h2>
      <p className="aide">Un échange avec le parrain chaque mois, un point de la Team tous les trois mois.</p>
      {rdvs.length === 0 ? (
        <p className="maigre">Aucun rendez-vous pour l’instant.</p>
      ) : (
        <ul className="suivi-liste">
          {rdvs.map((r) => (
            <li key={r.id} className="suivi-element">
              <p className="suivi-titre">{LIBELLE_GENRE_RDV[r.genre]}</p>
              <p className="maigre">
                {momentFr(r.prevu_le)}
                {r.lieu ? ` · ${r.lieu}` : ''}
              </p>
              {ecrire ? (
                <>
                  <label className="champ">
                    <span>Compte rendu</span>
                    <textarea
                      rows={2}
                      maxLength={4000}
                      defaultValue={r.compte_rendu ?? ''}
                      onBlur={(e) => {
                        const texte = e.target.value.trim();
                        if (texte === (r.compte_rendu ?? '')) return;
                        geste({
                          geste: 'rdv',
                          acc: suivi.id,
                          id: r.id,
                          genre: r.genre,
                          moment: versChampMoment(r.prevu_le),
                          lieu: r.lieu,
                          compte_rendu: texte || null,
                        });
                      }}
                    />
                    <small className="aide">Enregistré en quittant le champ.</small>
                  </label>
                  <button
                    type="button"
                    className="bouton bouton--petit bouton--danger"
                    disabled={occupe}
                    onClick={() => geste({ geste: 'supprimer_rdv', acc: suivi.id, id: r.id })}
                  >
                    Supprimer
                  </button>
                </>
              ) : (
                r.compte_rendu && <p className="suivi-texte">{r.compte_rendu}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      {ecrire && (
        <form className="suivi-ajout" onSubmit={ajouter}>
          <div className="ligne-edition">
            <label className="champ">
              <span>Rendez-vous</span>
              <select value={genre} onChange={(e) => setGenre(e.target.value as GenreRdv)}>
                {GENRES_RDV.map((x) => (
                  <option key={x} value={x}>
                    {LIBELLE_GENRE_RDV[x]}
                  </option>
                ))}
              </select>
            </label>
            <label className="champ">
              <span>Date et heure</span>
              <input type="datetime-local" value={moment} required onChange={(e) => setMoment(e.target.value)} />
            </label>
          </div>
          <label className="champ">
            <span>Lieu ou lien (facultatif)</span>
            <input value={lieu} maxLength={300} onChange={(e) => setLieu(e.target.value)} />
          </label>
          <button type="submit" className="bouton" disabled={occupe || !moment}>
            Ajouter le rendez-vous
          </button>
        </form>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------------ */

function Experts({
  suivi,
  designables,
  geste,
  occupe,
  moi,
}: PropsSection & { designables: Designable[]; moi: string }) {
  const ecrire = suivi.droits.ecrire;
  const experts = designables.filter((x) => x.role === 'expert');
  const [expert, setExpert] = useState('');
  const [objectif, setObjectif] = useState('');

  async function solliciter(e: React.FormEvent) {
    e.preventDefault();
    const ok = await geste({ geste: 'solliciter', acc: suivi.id, expert, objectif });
    if (ok) {
      setExpert('');
      setObjectif('');
    }
  }

  return (
    <section className="carte dossier-bloc">
      <h2>Les experts</h2>
      {suivi.interventions.length === 0 ? (
        <p className="maigre">Aucun expert sollicité pour l’instant.</p>
      ) : (
        <ul className="suivi-liste">
          {suivi.interventions.map((x) => (
            <InterventionLigne key={x.id} x={x} suivi={suivi} geste={geste} occupe={occupe} moi={moi} />
          ))}
        </ul>
      )}
      {ecrire && (
        <form className="suivi-ajout" onSubmit={solliciter}>
          <label className="champ">
            <span>Solliciter un expert</span>
            <select value={expert} required onChange={(e) => setExpert(e.target.value)}>
              <option value="">— Choisir —</option>
              {experts.map((x) => (
                <option key={x.profil_id} value={x.profil_id}>
                  {nomDe(x)}
                </option>
              ))}
            </select>
          </label>
          <label className="champ">
            <span>Sur quel objectif</span>
            <textarea
              rows={2}
              maxLength={1000}
              value={objectif}
              required
              onChange={(e) => setObjectif(e.target.value)}
            />
          </label>
          <button type="submit" className="bouton" disabled={occupe || !expert || !objectif.trim()}>
            Solliciter
          </button>
        </form>
      )}
    </section>
  );
}

function InterventionLigne({ x, suivi, geste, occupe, moi }: PropsSection & { x: Intervention; moi: string }) {
  const [conseils, setConseils] = useState(x.conseils ?? '');
  const [rdv, setRdv] = useState(x.rdv_le ?? '');
  // L'expert répond à ses propres interventions, tant qu'elles ne sont pas closes.
  const repond = x.expert_id === moi && x.etat !== 'refusee' && x.etat !== 'faite';
  const repondre = (etat: 'acceptee' | 'refusee' | 'faite') =>
    geste({ geste: 'repondre', acc: suivi.id, id: x.id, etat, conseils: conseils || null, rdv_le: rdv || null });

  return (
    <li className="suivi-element">
      <p className="suivi-titre">{x.expert}</p>
      <p className="suivi-texte">{x.objectif}</p>
      <p className="maigre">
        {LIBELLE_ETAT_INTERVENTION[x.etat]}
        {x.rdv_le ? ` · rendez-vous le ${dateFr(x.rdv_le)}` : ''}
      </p>
      {x.conseils && !repond && <p className="suivi-texte">Conseils : {x.conseils}</p>}
      {repond && (
        <div className="suivi-ajout">
          <label className="champ">
            <span>Date du rendez-vous (facultative)</span>
            <input type="date" value={rdv} onChange={(e) => setRdv(e.target.value)} />
          </label>
          <label className="champ">
            <span>Vos conseils (obligatoires pour clore)</span>
            <textarea rows={3} maxLength={4000} value={conseils} onChange={(e) => setConseils(e.target.value)} />
          </label>
          <span className="accompagnants-gestes">
            {x.etat === 'proposee' && (
              <>
                <button
                  type="button"
                  className="bouton bouton--petit"
                  disabled={occupe}
                  onClick={() => repondre('acceptee')}
                >
                  Accepter
                </button>
                <button
                  type="button"
                  className="bouton bouton--petit bouton--danger"
                  disabled={occupe}
                  onClick={() => repondre('refusee')}
                >
                  Refuser
                </button>
              </>
            )}
            {x.etat === 'acceptee' && (
              <button
                type="button"
                className="bouton bouton--petit bouton--marque"
                disabled={occupe || !conseils.trim()}
                onClick={() => repondre('faite')}
              >
                Clore avec ces conseils
              </button>
            )}
          </span>
        </div>
      )}
      {suivi.droits.ecrire && x.etat === 'proposee' && (
        <button
          type="button"
          className="bouton bouton--petit bouton--danger"
          disabled={occupe}
          onClick={() => geste({ geste: 'retirer_intervention', acc: suivi.id, id: x.id })}
        >
          Retirer la sollicitation
        </button>
      )}
    </li>
  );
}

/* ------------------------------------------------------------------------ */

const euros = (n: number | null) =>
  n === null ? '—' : n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 });

/** Un montant saisi (« 2 500,50 ») en nombre, ou null. */
const lireMontant = (saisi: string): number | null => {
  const propre = saisi.replace(/\s/g, '').replace(',', '.');
  if (!propre) return null;
  const n = Number(propre);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/**
 * Les subventions de formation et autres aides que la Team recherche pour le
 * candidat (décision du 10 décembre 2026, migration 0141). L'état change au
 * choix dans la liste ; un financement s'ajoute par le petit formulaire.
 */
function Financements({ suivi, geste, occupe }: PropsSection) {
  const liste = suivi.financements ?? [];
  const ecrire = suivi.droits.ecrire;
  const [organisme, setOrganisme] = useState('');
  const [objet, setObjet] = useState('');
  const [demande, setDemande] = useState('');

  async function ajouter(e: React.FormEvent) {
    e.preventDefault();
    const ok = await geste({
      geste: 'financement',
      acc: suivi.id,
      id: null,
      organisme,
      objet: objet || null,
      montant_demande: lireMontant(demande),
      montant_obtenu: null,
      etat: 'a_etudier',
      demande_le: null,
      reponse_le: null,
    });
    if (ok) {
      setOrganisme('');
      setObjet('');
      setDemande('');
    }
  }

  const modifier = (f: Financement, changements: Partial<Financement>) => {
    const n = { ...f, ...changements };
    return geste({
      geste: 'financement',
      acc: suivi.id,
      id: f.id,
      organisme: n.organisme,
      objet: n.objet,
      montant_demande: n.montant_demande,
      montant_obtenu: n.montant_obtenu,
      etat: n.etat,
      demande_le: n.demande_le,
      reponse_le: n.reponse_le,
    });
  };

  return (
    <section className="carte dossier-bloc">
      <h2>Les financements</h2>
      <p className="aide">Subventions de formation et aides recherchées pour le candidat.</p>
      {liste.length === 0 ? (
        <p className="maigre">Aucun financement pour l’instant.</p>
      ) : (
        <ul className="suivi-liste">
          {liste.map((f) => (
            <li key={f.id} className="suivi-element">
              <p className="suivi-titre">{f.organisme}</p>
              {f.objet && <p className="suivi-texte">{f.objet}</p>}
              <p className="maigre">
                Demandé : {euros(f.montant_demande)} · Obtenu : {euros(f.montant_obtenu)}
              </p>
              {ecrire ? (
                <>
                  <span className="accompagnants-gestes">
                    <select
                      aria-label={`État du financement ${f.organisme}`}
                      value={f.etat}
                      disabled={occupe}
                      onChange={(e) => {
                        const etat = e.target.value as EtatFinancement;
                        const aujourdhui = new Date().toISOString().slice(0, 10);
                        modifier(f, {
                          etat,
                          demande_le: etat === 'demande' && !f.demande_le ? aujourdhui : f.demande_le,
                          reponse_le:
                            (etat === 'accorde' || etat === 'refuse') && !f.reponse_le ? aujourdhui : f.reponse_le,
                        });
                      }}
                    >
                      {ETATS_FINANCEMENT.map((x) => (
                        <option key={x} value={x}>
                          {LIBELLE_ETAT_FINANCEMENT[x]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="bouton bouton--petit bouton--danger"
                      disabled={occupe}
                      onClick={() => geste({ geste: 'supprimer_financement', acc: suivi.id, id: f.id })}
                      aria-label={`Supprimer le financement ${f.organisme}`}
                    >
                      Supprimer
                    </button>
                  </span>
                  {f.etat === 'accorde' && (
                    <label className="champ">
                      <span>Montant obtenu (€)</span>
                      <input
                        inputMode="decimal"
                        defaultValue={f.montant_obtenu ?? ''}
                        onBlur={(e) => {
                          const m = lireMontant(e.target.value);
                          if (m !== f.montant_obtenu) modifier(f, { montant_obtenu: m });
                        }}
                      />
                      <small className="aide">Enregistré en quittant le champ.</small>
                    </label>
                  )}
                </>
              ) : (
                <span className="etiquette">
                  {LIBELLE_ETAT_FINANCEMENT[f.etat]}
                  {f.reponse_le ? ` le ${dateFr(f.reponse_le)}` : f.demande_le ? ` le ${dateFr(f.demande_le)}` : ''}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {ecrire && (
        <form className="suivi-ajout" onSubmit={ajouter}>
          <label className="champ">
            <span>Organisme</span>
            <input value={organisme} maxLength={200} required onChange={(e) => setOrganisme(e.target.value)} />
          </label>
          <div className="ligne-edition">
            <label className="champ">
              <span>Pour quoi (facultatif)</span>
              <input value={objet} maxLength={1000} onChange={(e) => setObjet(e.target.value)} />
            </label>
            <label className="champ">
              <span>Montant demandé (€)</span>
              <input inputMode="decimal" value={demande} onChange={(e) => setDemande(e.target.value)} />
            </label>
          </div>
          <button type="submit" className="bouton" disabled={occupe || !organisme.trim()}>
            Ajouter le financement
          </button>
        </form>
      )}
    </section>
  );
}
