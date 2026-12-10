/**
 * Lecture des exports CSV de Bubble (Data › App data › Export), pour la
 * réserve brute.
 *
 * Pourquoi des exports, et non l'API : dix-huit types de Bubble ferment leur
 * règle de confidentialité « everyone ». Interrogés sans jeton, ils répondent
 * « 0 fiche », qu'ils soient vides ou non ; et aucun jeton n'est reconnu par la
 * base en service sans redéployer Bubble, ce qu'on ne fait pas. L'export de
 * l'éditeur, lui, montre tout et ne change rien dans Bubble. Constat du
 * 10 décembre 2026 : `docs/MAJBUBBLE.md`.
 *
 * Ce module ne touche ni au réseau ni à la base : il lit du texte et rend des
 * fiches. `charger-exports-csv.mjs` les écrit ; `exports-csv.test.mjs` les
 * éprouve sur des données fabriquées.
 *
 * Aucun message d'erreur ne cite une valeur lue : des noms de fichiers, des
 * numéros de ligne, des noms de colonnes, des nombres. Jamais une fiche.
 */

// Les types dont la règle « everyone » ne montre rien : ce que la reprise sans
// jeton n'a jamais pu lire dans la base en service. Nom de l'API, celui que
// porte `bubble_brut.type_bubble`. Relevé le 10 décembre 2026 dans la copie
// Buildprint de la branche Test.
export const TYPES_FERMES = [
  'aide',
  'appels',
  'biblio_maconnique',
  'bilan',
  'channel',
  'correspondants',
  'cvano',
  'emailsoffrescandidat',
  'groupesmetiers',
  'lienparente',
  'membresgnlf',
  'messages',
  'relancecandidat',
  'tag',
  'tenue',
  'villes',
];

// Fermés aussi, mais qu'on ne charge pas d'un export.
export const TYPES_REFUSES = new Map([
  [
    'provinces',
    "déjà dans HERACLES, qui fait foi (migration 0096) ; son dépliage lit le JSON de l'API, qu'un export ne reproduit pas",
  ],
  ['ft_auth', 'jetons de connexion à France Travail : des secrets, qui ne se recopient pas'],
]);

// La clé posée sur chaque fiche venue d'un export. Les valeurs d'un CSV sont
// du texte : une date, un nombre ou une liste n'y ont pas la forme que l'API
// leur donne. Qui dépliera un jour ces fiches doit pouvoir les distinguer.
export const ORIGINE = { cle: '_origine', valeur: 'export_csv' };

/** « MEMBRES GNLF », « membres_gnlf », « Membres-GNLF » → « membresgnlf ». */
export function normaliser(nom) {
  return String(nom)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Le type Bubble d'un fichier, d'après son nom : `messages.csv` ou
 * `Messages.csv`, `membresgnlf.csv` ou `MEMBRES GNLF.csv`. Le nom que donne
 * Bubble à l'export ne suffit pas : il faut renommer le fichier, et l'erreur
 * le dit.
 *
 * @returns {{ type: string } | { erreur: string }}
 */
export function typeDuFichier(nomDeFichier) {
  const base = String(nomDeFichier).replace(/^.*[\\/]/, '').replace(/\.csv$/i, '');
  const cle = normaliser(base);
  for (const [type, raison] of TYPES_REFUSES) {
    if (normaliser(type) === cle) return { erreur: `type « ${type} » écarté : ${raison}` };
  }
  const type = TYPES_FERMES.find((t) => normaliser(t) === cle);
  if (type) return { type };
  return {
    erreur:
      `nom de fichier non reconnu. Le nommer d'après son type, par exemple « messages.csv ». ` +
      `Types attendus : ${TYPES_FERMES.join(', ')}. ` +
      `Un type que l'API montre sans jeton se reprend par reprendre-bubble.sh, pas par un export.`,
  };
}

/**
 * Le texte d'un fichier, en UTF-8 strict. Un fichier ouvert puis réenregistré
 * par un tableur sort souvent dans un autre codage : on le refuse plutôt que
 * d'écrire des accents cassés dans la seule copie qui restera.
 */
export function decoderUtf8(octets) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(octets);
  } catch {
    throw new Error(
      "le fichier n'est pas en UTF-8. Reprendre l'export tel que Bubble le donne, sans l'ouvrir ni le réenregistrer dans un tableur.",
    );
  }
}

/**
 * Le séparateur, lu sur la première ligne hors guillemets : la virgule de
 * Bubble, ou le point-virgule d'un tableur réglé en français.
 */
function separateurDe(texte) {
  const compte = { ',': 0, ';': 0, '\t': 0 };
  let entre = false;
  for (const c of texte) {
    if (c === '"') entre = !entre;
    else if (!entre && (c === '\n' || c === '\r')) break;
    else if (!entre && c in compte) compte[c]++;
  }
  const [meilleur, n] = Object.entries(compte).sort((a, b) => b[1] - a[1])[0];
  return n > 0 ? meilleur : ',';
}

/**
 * Découpe un CSV (RFC 4180) : champs entre guillemets, guillemets doublés,
 * retours à la ligne dans un champ — un message en contient —, fins de ligne
 * Windows ou Unix, marque d'ordre d'octets en tête.
 *
 * @returns {string[][]} les enregistrements, en-tête compris ; les lignes
 *   entièrement vides sont sautées.
 */
export function lireCsv(texte) {
  const source = texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte;
  const sep = separateurDe(source);
  const lignes = [];
  let ligne = [];
  let champ = '';
  let entre = false;
  let i = 0;

  const finirLigne = () => {
    ligne.push(champ);
    if (!(ligne.length === 1 && ligne[0] === '')) lignes.push(ligne);
    ligne = [];
    champ = '';
  };

  while (i < source.length) {
    const c = source[i];
    if (entre) {
      if (c === '"') {
        if (source[i + 1] === '"') {
          champ += '"';
          i += 2;
          continue;
        }
        entre = false;
      } else {
        champ += c;
      }
      i++;
      continue;
    }
    // Un guillemet n'ouvre un champ qu'à son début ; ailleurs, c'est un
    // caractère comme un autre.
    if (c === '"' && champ === '') {
      entre = true;
    } else if (c === sep) {
      ligne.push(champ);
      champ = '';
    } else if (c === '\r') {
      finirLigne();
      if (source[i + 1] === '\n') i++;
    } else if (c === '\n') {
      finirLigne();
    } else {
      champ += c;
    }
    i++;
  }
  if (entre) throw new Error('un guillemet ouvert ne se referme pas : le fichier est tronqué');
  if (champ !== '' || ligne.length) finirLigne();
  return lignes;
}

/**
 * Les fiches d'un export, à la forme de ce que l'API range dans
 * `bubble_brut.donnees` : une clé par champ, au nom affiché par Bubble,
 * l'identifiant sous `_id`, les champs vides absents. Les valeurs restent le
 * texte de l'export.
 *
 * Refuse, plutôt que de charger à moitié : un fichier sans colonne
 * d'identifiant, une ligne au mauvais nombre de colonnes, une fiche sans
 * identifiant, un identifiant en double.
 *
 * @returns {{ colonnes: number, fiches: { bubble_id: string, donnees: object }[] }}
 */
export function fichesDepuisCsv(enregistrements) {
  if (!enregistrements.length) throw new Error('fichier vide : pas même la ligne des colonnes');

  // Deux champs de même nom affiché ne doivent pas s'écraser l'un l'autre.
  const vus = new Map();
  const entete = enregistrements[0].map((brut, k) => {
    const nom = brut.trim() || `(colonne ${k + 1})`;
    const n = (vus.get(nom) ?? 0) + 1;
    vus.set(nom, n);
    return n === 1 ? nom : `${nom} (${n})`;
  });

  // « unique id » dans les exports de Bubble ; « _id » dans l'API. Jamais un
  // simple « ID » : ce peut être un champ de l'application.
  let colId = entete.findIndex((h) => normaliser(h) === 'uniqueid');
  if (colId === -1) colId = entete.indexOf('_id');
  if (colId === -1) {
    throw new Error(
      `aucune colonne « unique id » parmi les ${entete.length} colonnes (${entete.join(', ')}) : ce n'est pas un export de Bubble, ou l'identifiant en a été retiré`,
    );
  }

  const fiches = [];
  const ids = new Set();
  for (let n = 1; n < enregistrements.length; n++) {
    const valeurs = enregistrements[n];
    if (valeurs.length !== entete.length) {
      throw new Error(`fiche ${n} : ${valeurs.length} colonnes au lieu de ${entete.length}`);
    }
    const id = valeurs[colId].trim();
    if (!id) throw new Error(`fiche ${n} : identifiant vide`);
    if (ids.has(id)) throw new Error(`fiche ${n} : identifiant déjà vu plus haut — export en double ?`);
    ids.add(id);

    const donnees = { _id: id };
    entete.forEach((nom, k) => {
      if (k === colId) return;
      if (valeurs[k].trim() !== '') donnees[nom] = valeurs[k];
    });
    donnees[ORIGINE.cle] = ORIGINE.valeur;
    fiches.push({ bubble_id: id, donnees });
  }
  return { colonnes: entete.length, fiches };
}
