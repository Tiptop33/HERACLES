/**
 * L'historique des connexions des intervenants ACCOMPAGNANTS (migration
 * 0143), regroupé pour l'écran : par intervenant, par mois, et par an dès que
 * son historique couvre plus de douze mois. Sans dépendance serveur.
 */

export type ConnexionBrute = {
  profil_id: string;
  prenom: string | null;
  nom: string | null;
  debut: string;
  fin: string;
};

export type Connexion = { jour: string; heure: string; minutes: number };
export type Mois = { cle: string; libelle: string; minutes: number; connexions: Connexion[] };
export type Annee = { annee: string; minutes: number; mois: Mois[] };
export type Intervenant = {
  id: string;
  nom: string;
  minutes: number;
  nombre: number;
  derniere: string | null;
  /** Rempli seulement quand l'historique couvre plus de douze mois. */
  annees: Annee[] | null;
  mois: Mois[];
};

const PARIS = 'Europe/Paris';

/** Les parties d'un instant à l'heure de Paris. */
function parties(iso: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('fr-FR', {
      timeZone: PARIS,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return { annee: p.year, mois: p.month, jour: p.day, heure: `${p.hour} h ${p.minute}` };
}

const NOMS_DE_MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/** La durée lisible : « moins d'1 min », « 12 min », « 1 h 05 », « 26 h 40 ». */
export function duree(minutes: number): string {
  if (minutes < 1) return 'moins d’1 min';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} h ${String(m).padStart(2, '0')}`;
}

/** Les connexions brutes (triées ou non), rangées par intervenant puis par mois. */
export function regrouper(lignes: ConnexionBrute[]): Intervenant[] {
  const parIntervenant = new Map<string, { nom: string; lignes: ConnexionBrute[] }>();
  for (const l of lignes) {
    const entree = parIntervenant.get(l.profil_id) ?? {
      nom: [l.prenom, l.nom].filter(Boolean).join(' ') || 'Sans nom',
      lignes: [],
    };
    entree.lignes.push(l);
    parIntervenant.set(l.profil_id, entree);
  }

  const resultat: Intervenant[] = [];
  for (const [id, { nom, lignes: siennes }] of parIntervenant) {
    // Du plus récent au plus ancien.
    siennes.sort((a, b) => b.debut.localeCompare(a.debut));
    const mois = new Map<string, Mois>();
    for (const l of siennes) {
      const p = parties(l.debut);
      const cle = `${p.annee}-${p.mois}`;
      const minutes = Math.max(0, Math.round((Date.parse(l.fin) - Date.parse(l.debut)) / 60000));
      const m = mois.get(cle) ?? {
        cle,
        libelle: `${NOMS_DE_MOIS[Number(p.mois) - 1]} ${p.annee}`,
        minutes: 0,
        connexions: [],
      };
      m.minutes += minutes;
      m.connexions.push({ jour: `${p.jour}/${p.mois}/${p.annee}`, heure: p.heure, minutes });
      mois.set(cle, m);
    }
    const listeMois = [...mois.values()];
    const total = listeMois.reduce((s, m) => s + m.minutes, 0);

    // Par an, dès que l'historique dépasse douze mois (du premier au dernier).
    let annees: Annee[] | null = null;
    if (listeMois.length > 0) {
      const [aR, mR] = listeMois[0].cle.split('-').map(Number);
      const [aA, mA] = listeMois[listeMois.length - 1].cle.split('-').map(Number);
      if ((aR - aA) * 12 + (mR - mA) + 1 > 12) {
        const parAn = new Map<string, Annee>();
        for (const m of listeMois) {
          const annee = m.cle.slice(0, 4);
          const a = parAn.get(annee) ?? { annee, minutes: 0, mois: [] };
          a.minutes += m.minutes;
          a.mois.push(m);
          parAn.set(annee, a);
        }
        annees = [...parAn.values()];
      }
    }

    resultat.push({
      id,
      nom,
      minutes: total,
      nombre: siennes.length,
      derniere: siennes[0]?.debut ?? null,
      annees,
      mois: listeMois,
    });
  }
  return resultat.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
