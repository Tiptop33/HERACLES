import { describe, expect, it } from 'vitest';
import { GesteSuivi, momentDeParis, versChampMoment } from '../src/lib/accompagnants-suivi';

const ACC = '11111111-1111-4111-8111-111111111111';

describe('le suivi ACCOMPAGNANTS (0140)', () => {
  it('donne à l’heure de Paris son décalage, hiver comme été', () => {
    expect(momentDeParis('2027-01-10T18:00')).toBe('2027-01-10T18:00:00+01:00');
    expect(momentDeParis('2027-07-10T18:00')).toBe('2027-07-10T18:00:00+02:00');
  });

  it('rend au champ l’heure de Paris d’un horodatage', () => {
    expect(versChampMoment('2027-01-10T17:00:00+00:00')).toBe('2027-01-10T18:00');
    expect(versChampMoment('2027-07-10T16:00:00+00:00')).toBe('2027-07-10T18:00');
  });

  it('accepte un livret partiel, refuse une rubrique inconnue', () => {
    expect(GesteSuivi.safeParse({ geste: 'livret', acc: ACC, champs: { objectif: 'Rebondir' } }).success).toBe(true);
    expect(GesteSuivi.safeParse({ geste: 'livret', acc: ACC, champs: { pirate: 'x' } }).success).toBe(false);
  });

  it('exige le libellé d’une action et l’objectif d’une sollicitation', () => {
    const action = { geste: 'action', acc: ACC, id: null, libelle: '  ', qui: 'candidat', echeance: '', etat: null };
    expect(GesteSuivi.safeParse(action).success).toBe(false);
    expect(GesteSuivi.safeParse({ ...action, libelle: 'Refaire le CV' }).success).toBe(true);
    const sollicitation = { geste: 'solliciter', acc: ACC, expert: ACC, objectif: '' };
    expect(GesteSuivi.safeParse(sollicitation).success).toBe(false);
  });

  it('refuse un rendez-vous sans date ni heure', () => {
    const rdv = { geste: 'rdv', acc: ACC, id: null, genre: 'parrain', moment: '', lieu: null, compte_rendu: null };
    expect(GesteSuivi.safeParse(rdv).success).toBe(false);
    expect(GesteSuivi.safeParse({ ...rdv, moment: '2027-01-10T18:00' }).success).toBe(true);
  });
});

describe('les financements (0141)', () => {
  const base = {
    geste: 'financement',
    acc: ACC,
    id: null,
    organisme: 'Région Nouvelle-Aquitaine',
    objet: null,
    montant_demande: 2500,
    montant_obtenu: null,
    etat: 'a_etudier',
    demande_le: null,
    reponse_le: '',
  };

  it('accepte un financement, exige l’organisme, refuse un montant négatif', () => {
    expect(GesteSuivi.safeParse(base).success).toBe(true);
    expect(GesteSuivi.safeParse({ ...base, organisme: ' ' }).success).toBe(false);
    expect(GesteSuivi.safeParse({ ...base, montant_demande: -1 }).success).toBe(false);
    expect(GesteSuivi.safeParse({ ...base, etat: 'perdu' }).success).toBe(false);
  });
});
