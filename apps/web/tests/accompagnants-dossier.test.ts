import { describe, expect, it } from 'vitest';
import {
  DecisionSurDossier,
  EnregistrementDossier,
  erreursDossier,
  QUESTION_PARCOURS,
  TOUS_LES_CHAMPS,
} from '../src/lib/accompagnants-dossier';

describe('le dossier d’engagement ACCOMPAGNANTS', () => {
  it('accepte un brouillon incomplet : la base seule dit ce qui manque', () => {
    const lu = EnregistrementDossier.safeParse({ parcours: [], champs: {} });
    expect(lu.success).toBe(true);
  });

  it('accepte plusieurs parcours à la fois', () => {
    const lu = EnregistrementDossier.safeParse({
      parcours: ['rebondir', 'creer'],
      champs: { metier_rebondir: 'Menuisier' },
    });
    expect(lu.success).toBe(true);
  });

  it('refuse un parcours inconnu', () => {
    const lu = EnregistrementDossier.safeParse({ parcours: ['voler'], champs: {} });
    expect(lu.success).toBe(false);
  });

  it('refuse une date invalide et la rattache au bon champ', () => {
    const lu = EnregistrementDossier.safeParse({ parcours: [], champs: { date_naissance: '31/02/1970' } });
    expect(lu.success).toBe(false);
    if (!lu.success) expect(erreursDossier(lu.error)).toHaveProperty('date_naissance');
  });

  it('accepte une date vide : elle efface la valeur', () => {
    const lu = EnregistrementDossier.safeParse({ parcours: [], champs: { date_naissance: '' } });
    expect(lu.success).toBe(true);
  });

  it('borne la longueur des textes', () => {
    const lu = EnregistrementDossier.safeParse({ parcours: [], champs: { lieu_residence: 'x'.repeat(201) } });
    expect(lu.success).toBe(false);
  });

  it('ignore une clé qui n’est pas un champ du dossier', () => {
    const lu = EnregistrementDossier.safeParse({ parcours: [], champs: { etat: 'team' } });
    expect(lu.success && 'etat' in lu.data.champs).toBe(false);
  });

  it('a une question par parcours, toutes dans la liste des champs', () => {
    for (const q of Object.values(QUESTION_PARCOURS)) {
      expect(TOUS_LES_CHAMPS.map((c) => c.nom)).toContain(q.nom);
    }
  });

  it('exige un motif pour renvoyer un dossier, pas pour le valider', () => {
    const id = '3f0c6a3e-2b1d-4c5e-9f7a-1b2c3d4e5f60';
    expect(DecisionSurDossier.safeParse({ id, decision: 'valider' }).success).toBe(true);
    expect(DecisionSurDossier.safeParse({ id, decision: 'renvoyer', motif: '   ' }).success).toBe(false);
    expect(DecisionSurDossier.safeParse({ id, decision: 'renvoyer', motif: 'Précisez le projet' }).success).toBe(true);
  });
});
