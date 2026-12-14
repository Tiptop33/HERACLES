import { describe, expect, it } from 'vitest';
import { ceQueJePeuxInviter, InvitationAccompagnants, libelleDepartement } from '../src/lib/accompagnants';

describe('qui invite qui dans la commission Accompagnants', () => {
  it('qui dirige donne tous les rôles, dans tous les départements', () => {
    const r = ceQueJePeuxInviter([{ role: null, departement: null, dirige: true }]);
    expect(r.roles).toEqual(['responsable', 'pilote', 'parrain', 'coach', 'expert', 'candidat']);
    expect(r.departements).toEqual(['33', '40', '47', '64pb', '64b']);
  });

  it('un pilote donne parrain, coach, expert, candidat, dans son seul département', () => {
    const r = ceQueJePeuxInviter([{ role: 'pilote', departement: '33', dirige: false }]);
    expect(r.roles).toEqual(['parrain', 'coach', 'expert', 'candidat']);
    expect(r.departements).toEqual(['33']);
  });

  it('un parrain, un coach ou un candidat n’invite personne', () => {
    expect(ceQueJePeuxInviter([{ role: 'parrain', departement: '33', dirige: false }]).roles).toEqual([]);
    expect(ceQueJePeuxInviter([]).roles).toEqual([]);
  });
});

describe('le formulaire d’invitation', () => {
  const base = {
    prenom: ' Noé ',
    nom: 'Neuf',
    email: 'Noe.Neuf@Exemple.FR',
    role: 'candidat',
    departement: '33',
  };

  it('nettoie les champs et met l’adresse en minuscules', () => {
    const lu = InvitationAccompagnants.parse(base);
    expect(lu).toMatchObject({
      prenom: 'Noé',
      email: 'noe.neuf@exemple.fr',
      departement: '33',
    });
  });

  it('exige un département, sauf pour le responsable', () => {
    expect(InvitationAccompagnants.safeParse({ ...base, departement: null }).success).toBe(false);
    expect(
      InvitationAccompagnants.safeParse({
        ...base,
        role: 'responsable',
        departement: null,
      }).success,
    ).toBe(true);
  });

  it('refuse un rôle ou un département inconnus', () => {
    expect(InvitationAccompagnants.safeParse({ ...base, role: 'accompagnant' }).success).toBe(false);
    expect(InvitationAccompagnants.safeParse({ ...base, departement: '75' }).success).toBe(false);
  });

  it('accepte un téléphone français, facultatif', () => {
    expect(InvitationAccompagnants.parse(base).telephone).toBeUndefined();
    expect(InvitationAccompagnants.parse({ ...base, telephone: '' }).telephone).toBeUndefined();
    expect(InvitationAccompagnants.parse({ ...base, telephone: ' 06 12 34 56 78 ' }).telephone).toBe('06 12 34 56 78');
    expect(InvitationAccompagnants.parse({ ...base, telephone: '+33612345678' }).telephone).toBe('+33612345678');
  });

  it('désigne le champ téléphone quand le numéro n’en est pas un', () => {
    const lu = InvitationAccompagnants.safeParse({ ...base, telephone: '06 12 34' });
    expect(lu.success).toBe(false);
    if (!lu.success) {
      expect(lu.error.issues[0].path[0]).toBe('telephone');
      expect(lu.error.issues[0].message).toContain('numérotation française');
    }
  });

  it('nomme la province quand il n’y a pas de département', () => {
    expect(libelleDepartement(null)).toBe('Toute la province');
    expect(libelleDepartement('64pb')).toBe('Pays Basque');
  });
});
