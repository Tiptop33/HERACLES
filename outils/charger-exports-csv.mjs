#!/usr/bin/env node
/**
 * Charge dans la réserve brute (`bubble_brut`) les exports CSV des types que
 * Bubble cache à l'API sans jeton.
 *
 *   DATABASE_URL=postgres://... node charger-exports-csv.mjs <dossier> [--a-blanc]
 *
 * Sur le serveur, passer par `reprendre-bubble.sh --exports-csv <dossier>`.
 *
 * Le dossier contient un fichier par type, nommé d'après lui : `messages.csv`,
 * `membresgnlf.csv`… (ou `MEMBRES GNLF.csv` : la casse, les espaces et les
 * tirets ne comptent pas). La liste des types admis est dans
 * `exports-csv.mjs`, avec la raison de ceux qu'on écarte.
 *
 * Tout ou rien : chaque fichier est lu et vérifié avant la première écriture,
 * puis tout s'écrit dans une seule transaction. Une erreur, et rien n'est
 * écrit. `--a-blanc` fait tout le chemin et annule à la fin : les comptes sont
 * les vrais, la base n'a pas bougé.
 *
 * Rejouable : une fiche déjà en réserve sous le même type et le même
 * identifiant est remplacée par celle de l'export, qui vient de la base en
 * service. Une fiche en réserve que l'export ne contient pas — reprise
 * de l'éditeur en août, par exemple — reste où elle est.
 *
 * Il n'affiche JAMAIS de donnée personnelle — seulement des compteurs.
 *
 * Codes de sortie : 0 chargé (ou essayé à blanc) ; 1 rien n'a été écrit.
 */

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { decoderUtf8, fichesDepuisCsv, lireCsv, typeDuFichier } from './exports-csv.mjs';

const args = process.argv.slice(2);
const A_BLANC = args.includes('--a-blanc');
const inconnues = args.filter((a) => a.startsWith('--') && a !== '--a-blanc');
const dossier = args.find((a) => !a.startsWith('--'));
const DATABASE_URL = process.env.DATABASE_URL;

// Par paquets : une requête pour cinq cents fiches, et non cinq cents.
const PAQUET = 500;

function arreter(message) {
  console.error(message);
  console.error("Rien n'a été écrit.");
  process.exit(1);
}

if (inconnues.length) arreter(`Option inconnue : ${inconnues.join(' ')}`);
if (!dossier) arreter('Usage : node charger-exports-csv.mjs <dossier des exports> [--a-blanc]');
if (!DATABASE_URL) arreter('DATABASE_URL manquante.');

// ————— Lire et vérifier tout, avant d'écrire quoi que ce soit —————
let noms;
try {
  noms = (await readdir(dossier, { withFileTypes: true }))
    .filter((e) => e.isFile() && /\.csv$/i.test(e.name))
    .map((e) => e.name)
    .sort();
} catch {
  arreter(`Dossier illisible : ${dossier}`);
}
if (!noms.length) arreter(`Aucun fichier .csv dans ${dossier}.`);

const erreurs = [];
const lots = []; // { type, fichier, colonnes, fiches }
const fichierDuType = new Map();

for (const nom of noms) {
  const reconnu = typeDuFichier(nom);
  if ('erreur' in reconnu) {
    erreurs.push(`${nom} : ${reconnu.erreur}`);
    continue;
  }
  if (fichierDuType.has(reconnu.type)) {
    erreurs.push(`${nom} : le type « ${reconnu.type} » a déjà son fichier (${fichierDuType.get(reconnu.type)})`);
    continue;
  }
  fichierDuType.set(reconnu.type, nom);
  try {
    const texte = decoderUtf8(await readFile(path.join(dossier, nom)));
    const { colonnes, fiches } = fichesDepuisCsv(lireCsv(texte));
    lots.push({ type: reconnu.type, fichier: nom, colonnes, fiches });
  } catch (erreur) {
    erreurs.push(`${nom} : ${erreur.message}`);
  }
}

if (erreurs.length) {
  console.error(`${erreurs.length} fichier(s) refusé(s) :`);
  for (const e of erreurs) console.error(`  ! ${e}`);
  arreter('Corriger, puis relancer : les fichiers sont tous chargés ensemble, ou aucun.');
}

console.log(`${lots.length} fichier(s) lu(s) et vérifié(s).`);

// ————— Écrire, en une transaction —————
const client = new pg.Client({ connectionString: DATABASE_URL });
try {
  await client.connect();
} catch (erreur) {
  arreter(`La base ne répond pas : ${erreur.message}`);
}

const bilan = [];
try {
  await client.query('begin');
  for (const { type, fichier, colonnes, fiches } of lots) {
    const { rows } = await client.query(
      'select count(*)::int as n from public.bubble_brut where type_bubble = $1',
      [type],
    );
    const avant = rows[0].n;

    let nouvelles = 0;
    let remplacees = 0;
    for (let k = 0; k < fiches.length; k += PAQUET) {
      const paquet = fiches.slice(k, k + PAQUET).map((f) => ({ id: f.bubble_id, d: f.donnees }));
      // `xmax = 0` : la ligne vient d'être insérée ; sinon, elle existait.
      const resultat = await client.query(
        `insert into public.bubble_brut (type_bubble, bubble_id, donnees)
         select $1, e->>'id', e->'d' from jsonb_array_elements($2::jsonb) as e
         on conflict (type_bubble, bubble_id) do update
           set donnees = excluded.donnees, recupere_le = now()
         returning (xmax = 0) as nouvelle`,
        [type, JSON.stringify(paquet)],
      );
      for (const r of resultat.rows) (r.nouvelle ? nouvelles++ : remplacees++);
    }
    bilan.push({ type, fichier, colonnes, lues: fiches.length, nouvelles, remplacees, gardees: avant - remplacees });
  }
  await client.query(A_BLANC ? 'rollback' : 'commit');
} catch (erreur) {
  await client.query('rollback').catch(() => {});
  await client.end().catch(() => {});
  arreter(`Écriture interrompue : ${erreur.message}`);
}
await client.end();

// ————— Ce qui est arrivé : des nombres —————
const largeur = Math.max(4, ...bilan.map((b) => b.type.length));
const col = (v, n = 10) => String(v).padStart(n);
console.log(
  `\n${'type'.padEnd(largeur)} ${col('colonnes')} ${col('lues')} ${col('nouvelles')} ${col('remplacées', 11)} ${col('gardées')}`,
);
for (const b of bilan) {
  console.log(
    `${b.type.padEnd(largeur)} ${col(b.colonnes)} ${col(b.lues)} ${col(b.nouvelles)} ${col(b.remplacees, 11)} ${col(b.gardees)}`,
  );
}
console.log(
  '\n« lues » doit être égal au nombre de fiches qu\'affiche Bubble pour ce type (Data › App data, Live).' +
    '\n« gardées » : déjà en réserve, absentes de l\'export (reprises de l\'éditeur en août, par exemple) — laissées en place.',
);
console.log(A_BLANC ? "\nÀ blanc : tout a été annulé, rien n'a été écrit." : '\nChargé dans bubble_brut.');
