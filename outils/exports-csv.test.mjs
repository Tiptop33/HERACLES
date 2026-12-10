// Tests de la lecture des exports CSV de Bubble. Données fabriquées : aucune
// fiche réelle, aucun export réel dans le dépôt.
//
//   cd outils && node --test

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ORIGINE,
  TYPES_FERMES,
  decoderUtf8,
  fichesDepuisCsv,
  lireCsv,
  normaliser,
  typeDuFichier,
} from './exports-csv.mjs';

test('le nom du fichier donne le type, quelle que soit sa graphie', () => {
  assert.deepEqual(typeDuFichier('messages.csv'), { type: 'messages' });
  assert.deepEqual(typeDuFichier('Messages.CSV'), { type: 'messages' });
  assert.deepEqual(typeDuFichier('MEMBRES GNLF.csv'), { type: 'membresgnlf' });
  assert.deepEqual(typeDuFichier('relance candidat.csv'), { type: 'relancecandidat' });
  assert.deepEqual(typeDuFichier('BIBLIO_MACONNIQUE.csv'), { type: 'biblio_maconnique' });
  assert.deepEqual(typeDuFichier('/exports/lien-parente.csv'), { type: 'lienparente' });
});

test('un nom inconnu est refusé, avec les noms attendus', () => {
  const r = typeDuFichier('export_All-Messages-2026-12-10.csv');
  assert.ok('erreur' in r);
  assert.match(r.erreur, /messages\.csv/);
});

test("un type que l'API montre sans jeton n'a rien à faire ici", () => {
  for (const nom of ['candidats.csv', 'user.csv', 'tache.csv', 'parrain.csv']) {
    assert.ok('erreur' in typeDuFichier(nom), nom);
  }
});

test('les provinces et les jetons France Travail sont écartés, raison donnée', () => {
  assert.match(typeDuFichier('PROVINCES.csv').erreur, /0096/);
  assert.match(typeDuFichier('FT_Auth.csv').erreur, /secrets/);
});

test('les types fermés ont tous un nom normalisé distinct', () => {
  const cles = TYPES_FERMES.map(normaliser);
  assert.equal(new Set(cles).size, cles.length);
});

test('CSV : guillemets, guillemets doublés, retour à la ligne dans un champ', () => {
  const texte = 'unique id,Texte,Auteur\r\n1x1,"Bonjour, ""vous""\nligne 2",Dupont\r\n';
  assert.deepEqual(lireCsv(texte), [
    ['unique id', 'Texte', 'Auteur'],
    ['1x1', 'Bonjour, "vous"\nligne 2', 'Dupont'],
  ]);
});

test('CSV : marque UTF-8 en tête, point-virgule, lignes vides sautées', () => {
  const texte = '﻿unique id;Nom\n\n1x1;Écusson\n2x2;\n';
  assert.deepEqual(lireCsv(texte), [['unique id', 'Nom'], ['1x1', 'Écusson'], ['2x2', '']]);
});

test("CSV : un guillemet au milieu d'un champ reste un caractère", () => {
  assert.deepEqual(lireCsv('a,b\n1,po"ce\n'), [['a', 'b'], ['1', 'po"ce']]);
});

test('CSV : un guillemet jamais refermé arrête tout', () => {
  assert.throws(() => lireCsv('a,b\n1,"tronqué\n'), /guillemet/);
});

test('UTF-8 strict : un fichier réenregistré en Windows-1252 est refusé', () => {
  assert.equal(decoderUtf8(Buffer.from('Écusson', 'utf8')), 'Écusson');
  assert.throws(() => decoderUtf8(Buffer.from([0x45, 0x63, 0xe9])), /UTF-8/);
});

test("les fiches prennent la forme de l'API : _id, champs vides absents, origine notée", () => {
  const { colonnes, fiches } = fichesDepuisCsv([
    ['Texte', 'unique id', 'Created Date', 'Vide'],
    ['Bonjour', '1700000000000x1', 'Dec 1, 2026 10:00 am', ''],
  ]);
  assert.equal(colonnes, 4);
  assert.deepEqual(fiches, [
    {
      bubble_id: '1700000000000x1',
      donnees: {
        _id: '1700000000000x1',
        Texte: 'Bonjour',
        'Created Date': 'Dec 1, 2026 10:00 am',
        [ORIGINE.cle]: ORIGINE.valeur,
      },
    },
  ]);
});

test('deux colonnes de même nom ne s’écrasent pas', () => {
  const { fiches } = fichesDepuisCsv([
    ['unique id', 'NOM', 'NOM'],
    ['1x1', 'premier', 'second'],
  ]);
  assert.equal(fiches[0].donnees.NOM, 'premier');
  assert.equal(fiches[0].donnees['NOM (2)'], 'second');
});

test("« _id » vaut « unique id » ; un simple « ID » non", () => {
  assert.equal(fichesDepuisCsv([['_id', 'a'], ['1x1', 'v']]).fiches[0].bubble_id, '1x1');
  assert.throws(() => fichesDepuisCsv([['ID', 'a'], ['1x1', 'v']]), /unique id/);
});

test('un export vide de fiches est un type vide, pas une erreur', () => {
  assert.deepEqual(fichesDepuisCsv([['unique id', 'Texte']]).fiches, []);
});

test('refuse plutôt que charger à moitié', () => {
  assert.throws(() => fichesDepuisCsv([]), /vide/);
  assert.throws(() => fichesDepuisCsv([['unique id', 'a'], ['1x1']]), /fiche 1 : 1 colonnes au lieu de 2/);
  assert.throws(() => fichesDepuisCsv([['unique id', 'a'], [' ', 'v']]), /identifiant vide/);
  assert.throws(
    () => fichesDepuisCsv([['unique id', 'a'], ['1x1', 'v'], ['1x1', 'w']]),
    /fiche 2 : identifiant déjà vu/,
  );
});

test("aucun message d'erreur ne cite une valeur lue", () => {
  const secret = 'Jeanne-Fictive';
  const cas = [
    () => fichesDepuisCsv([['unique id', 'a'], ['1x1', secret, 'de trop']]),
    () => fichesDepuisCsv([['unique id', 'a'], ['1x1', secret], ['1x1', secret]]),
    () => fichesDepuisCsv([['unique id', 'a'], ['', secret]]),
  ];
  for (const f of cas) {
    assert.throws(f, (e) => !e.message.includes(secret));
  }
});
