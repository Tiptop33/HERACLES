import { describe, expect, it } from 'vitest';
import {
  adresseAvecLExercice,
  adresseDEffacement,
  anneeDeLExercice,
  aujourdhuiAParis,
  exercicesDesArchives,
  filtrerParExercice,
  avantLaPeriode,
  chercherDansLaColonne,
  compteDeLaColonne,
  estUneAdresse,
  jourEnChiffres,
  periodeDesDocuments,
  phraseDeRefusDocument,
  rangerParSorte,
  titreDeLAffiche,
  titreDeLAffichette,
  titreDuCompteRendu,
  totalDesColonnes,
  veille,
  type DocumentArchive,
} from '../src/lib/documents/archives';

describe('les noms des PDF archivés', () => {
  it('écrit la date en chiffres, sans la décaler', () => {
    expect(jourEnChiffres('2026-10-28')).toBe('28-10-2026');
    // Une date civile se lit telle quelle, même accompagnée d'une heure.
    expect(jourEnChiffres('2026-10-28T23:59:00Z')).toBe('28-10-2026');
  });

  it('nomme chaque document comme la commission les nomme', () => {
    expect(titreDuCompteRendu('2026-10-28')).toBe('Compte-Rendu du 28-10-2026');
    expect(titreDeLAffiche('2026-10-28')).toBe('Affiche du 28-10-2026');
    expect(titreDeLAffichette(856, new Date('2026-11-09T10:00:00Z'))).toBe('856 du 09-11-2026');
  });

  it('nomme quand même une affichette sans numéro', () => {
    expect(titreDeLAffichette(null, '2026-11-09')).toBe('Dossier du 09-11-2026');
  });

  it('donne le jour à Paris, pas en UTC', () => {
    expect(aujourdhuiAParis(new Date('2026-11-09T23:30:00Z'))).toBe('2026-11-10');
    expect(aujourdhuiAParis(new Date('2026-07-31T21:59:00Z'))).toBe('2026-07-31');
  });
});

describe('la période de l’accueil', () => {
  it('suit l’exercice réglé dans Paramètres › Exercice', () => {
    expect(
      periodeDesDocuments({ debut: '2026-09-01', fin: '2027-07-31' }, '2026-11-09'),
    ).toEqual({ du: '2026-09-01', au: '2027-07-31' });
    expect(
      periodeDesDocuments({ debut: '2026-09-15', fin: '2027-06-30' }, '2026-11-09'),
    ).toEqual({ du: '2026-09-15', au: '2027-06-30' });
  });

  it('même dépassé : c’est l’onglet qui dit quel est l’exercice', () => {
    expect(
      periodeDesDocuments({ debut: '2025-09-01', fin: '2026-07-31' }, '2026-11-09'),
    ).toEqual({ du: '2025-09-01', au: '2026-07-31' });
  });

  it('prend la saison, du 1er septembre au 31 juillet, tant qu’aucune date n’est réglée', () => {
    expect(periodeDesDocuments({ debut: null, fin: null }, '2027-03-02')).toEqual({
      du: '2026-09-01',
      au: '2027-07-31',
    });
    expect(periodeDesDocuments({ debut: '2026-09-01', fin: null }, '2026-11-09').du).toBe(
      '2026-09-01',
    );
  });

  it('bascule de saison en septembre, pas en janvier', () => {
    expect(periodeDesDocuments({ debut: null, fin: null }, '2027-08-31').du).toBe('2026-09-01');
    expect(periodeDesDocuments({ debut: null, fin: null }, '2027-09-01').du).toBe('2027-09-01');
  });
});

describe('les exercices précédents — Paramètres › Archives', () => {
  it('prend la veille, mois et années compris', () => {
    expect(veille('2026-09-01')).toBe('2026-08-31');
    expect(veille('2026-01-01')).toBe('2025-12-31');
    expect(veille('2028-03-01')).toBe('2028-02-29');
  });

  it('s’arrête la veille de l’exercice en cours, sans le recouvrir', () => {
    expect(avantLaPeriode({ du: '2026-09-01', au: '2027-07-31' })).toEqual({
      du: '1900-01-01',
      au: '2026-08-31',
    });
  });
});

describe('le retour de la corbeille', () => {
  it('ne ramène qu’aux trois pages qui montrent les colonnes', () => {
    expect(estUneAdresse('/espace/accueil')).toBe(true);
    expect(estUneAdresse('/espace/documents')).toBe(true);
    expect(estUneAdresse('/espace/parametres/archives')).toBe(true);
    expect(estUneAdresse('https://ailleurs.example/')).toBe(false);
    expect(estUneAdresse('/espace/accueil?x=1')).toBe(false);
    expect(estUneAdresse(undefined)).toBe(false);
  });
});

describe('les trois colonnes', () => {
  const ligne = (id: string, type_document: string): DocumentArchive => ({
    id,
    nom: id,
    type_document: type_document as DocumentArchive['type_document'],
    date_document: '2026-10-28',
    effacable: false,
  });

  it('range chaque PDF dans sa colonne, dans l’ordre reçu', () => {
    const colonnes = rangerParSorte([
      ligne('cr-2', 'compte-rendu'),
      ligne('af-1', 'affiche'),
      ligne('cr-1', 'compte-rendu'),
      ligne('at-1', 'affichette'),
    ]);
    expect(colonnes['compte-rendu'].map((d) => d.id)).toEqual(['cr-2', 'cr-1']);
    expect(colonnes.affiche.map((d) => d.id)).toEqual(['af-1']);
    expect(colonnes.affichette.map((d) => d.id)).toEqual(['at-1']);
  });

  it('donne au bouton « Archives » le total des trois colonnes', () => {
    const colonnes = rangerParSorte([
      ligne('cr-1', 'compte-rendu'),
      ligne('cr-2', 'compte-rendu'),
      ligne('af-1', 'affiche'),
      ligne('at-1', 'affichette'),
    ]);
    expect(totalDesColonnes(colonnes)).toBe(4);
    expect(totalDesColonnes(rangerParSorte([]))).toBe(0);
  });

  it('n’accueille pas une sorte qu’aucune colonne n’annonce', () => {
    const colonnes = rangerParSorte([ligne('cva-1', 'cva')]);
    expect(Object.values(colonnes).flat()).toEqual([]);
  });
});

describe('la recherche d’une colonne — Paramètres › Archives', () => {
  const doc = (id: string, nom: string, date_document: string): DocumentArchive => ({
    id,
    nom,
    type_document: 'compte-rendu',
    date_document,
    effacable: false,
  });
  const colonne = [
    doc('h', 'Compte-Rendu du 28-10-2026', '2026-10-28'),
    doc('b', 'Compte-rendu du Mercredi 14 Octobre 2026', '2026-10-14'),
    doc('a', '812_du_09-07-2026', '2026-07-09'),
    doc('f', 'Compte-rendu du Mercredi 11 Février 2026', '2026-02-11'),
  ];
  const ids = (recherche: string) => chercherDansLaColonne(colonne, recherche).map((d) => d.id);

  it('rend tout tant que rien n’est tapé', () => {
    expect(ids('')).toEqual(['h', 'b', 'a', 'f']);
    expect(ids('   ')).toEqual(['h', 'b', 'a', 'f']);
  });

  it('trouve un mois en lettres, même quand le nom l’écrit en chiffres', () => {
    expect(ids('octobre')).toEqual(['h', 'b']);
  });

  it('trouve une date en chiffres, même quand le nom l’écrit en lettres', () => {
    expect(ids('10-2026')).toEqual(['h', 'b']);
    expect(ids('14/10/2026')).toEqual(['b']);
  });

  it('ignore accents et majuscules', () => {
    expect(ids('FEVRIER')).toEqual(['f']);
    expect(ids('février')).toEqual(['f']);
  });

  it('lit un nom de Bubble avec ses soulignés comme des espaces', () => {
    expect(ids('812 du')).toEqual(['a']);
  });

  it('exige chaque mot, dans n’importe quel ordre', () => {
    // Les deux réunions d'octobre tombent un mercredi : seul « 14 » les départage.
    expect(ids('mercredi octobre')).toEqual(['h', 'b']);
    expect(ids('2026 octobre 14')).toEqual(['b']);
    expect(ids('octobre juillet')).toEqual([]);
  });
});

describe('le nombre de PDF sur le titre d’une colonne', () => {
  it('dit le total tant que rien ne filtre', () => {
    expect(compteDeLaColonne(50, 50)).toBe('50');
    expect(compteDeLaColonne(0, 0)).toBe('0');
  });

  it('dit ce qui reste sur le total pendant une recherche', () => {
    expect(compteDeLaColonne(2, 50)).toBe('2 sur 50');
    expect(compteDeLaColonne(0, 50)).toBe('0 sur 50');
  });
});

describe('les refus de la corbeille', () => {
  it('traduit un code connu, et ne répète jamais ce que dit l’adresse', () => {
    // Depuis 0119, l'administration seule.
    expect(phraseDeRefusDocument('droit')).toMatch(/administration/);
    expect(phraseDeRefusDocument('droit')).not.toMatch(/Vénérable|Secrétaire/);
    expect(phraseDeRefusDocument('<script>')).toBe(phraseDeRefusDocument('echec'));
    expect(phraseDeRefusDocument('')).toBeNull();
  });
});

describe('le filtre « Période » de Paramètres › Archives', () => {
  const pdf = (id: string, type_document: DocumentArchive['type_document'], date_document: string) =>
    ({ id, nom: id, type_document, date_document, effacable: true }) as DocumentArchive;
  const colonnes = rangerParSorte([
    pdf('a', 'compte-rendu', '2026-06-10'),
    pdf('b', 'affiche', '2025-10-01'),
    pdf('c', 'affichette', '2025-08-20'),
    pdf('d', 'compte-rendu', '2023-09-01'),
  ]);

  it('range une date dans l’exercice qui commence au 1er septembre, août compris', () => {
    expect(anneeDeLExercice('2025-09-01')).toBe(2025);
    expect(anneeDeLExercice('2026-07-31')).toBe(2025);
    expect(anneeDeLExercice('2025-08-20')).toBe(2024);
  });

  it('laisse dans l’exercice précédent les jours d’avant un exercice réglé plus tard', () => {
    const periode = { du: '2026-09-15', au: '2027-07-31' };
    expect(anneeDeLExercice('2026-09-05', periode)).toBe(2025);
    expect(anneeDeLExercice('2025-10-01', periode)).toBe(2025);
  });

  it('ne propose que les exercices qui ont un PDF, du plus récent au plus ancien', () => {
    expect(exercicesDesArchives(colonnes)).toEqual([
      { cle: '2025', libelle: 'Exercice 2025-2026' },
      { cle: '2024', libelle: 'Exercice 2024-2025' },
      { cle: '2023', libelle: 'Exercice 2023-2024' },
    ]);
  });

  it('ne garde que les PDF de l’exercice choisi, dans les trois colonnes', () => {
    const r = filtrerParExercice(colonnes, '2025');
    expect(r['compte-rendu'].map((d) => d.id)).toEqual(['a']);
    expect(r.affiche.map((d) => d.id)).toEqual(['b']);
    expect(r.affichette).toEqual([]);
  });

  it('rend tout sur une clé vide ou inconnue', () => {
    expect(filtrerParExercice(colonnes, '')).toBe(colonnes);
    expect(filtrerParExercice(colonnes, '1999')).toBe(colonnes);
    expect(filtrerParExercice(colonnes, '<script>')).toBe(colonnes);
  });
});

describe('le filtre « Période » survit à la corbeille', () => {
  it('garde l’exercice dans l’adresse de la corbeille et du retour', () => {
    expect(adresseDEffacement('/espace/parametres/archives', 'abc', '2024')).toBe(
      '/espace/parametres/archives?exercice=2024&effacer=abc',
    );
    expect(adresseAvecLExercice('/espace/parametres/archives', '2024')).toBe(
      '/espace/parametres/archives?exercice=2024',
    );
  });

  it('ne change rien sans exercice', () => {
    expect(adresseDEffacement('/espace/documents', 'abc')).toBe('/espace/documents?effacer=abc');
    expect(adresseAvecLExercice('/espace/documents', '')).toBe('/espace/documents');
  });

  it('ne laisse passer qu’une année dans l’adresse', () => {
    expect(adresseAvecLExercice('/espace/parametres/archives', '2024&x=1')).toBe(
      '/espace/parametres/archives',
    );
    expect(adresseDEffacement('/espace/parametres/archives', 'abc', '//evil')).toBe(
      '/espace/parametres/archives?effacer=abc',
    );
  });
});
