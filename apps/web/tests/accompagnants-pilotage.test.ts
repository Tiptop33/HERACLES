import { describe, expect, it } from 'vitest';
import { ALERTES, LIBELLE_ALERTE, RELANCES, courrielDeRelance } from '../src/lib/accompagnants-pilotage';

describe('pilotage des Accompagnants', () => {
  it('chaque alerte a son libellé', () => {
    for (const a of ALERTES) expect(LIBELLE_ALERTE[a]).toBeTruthy();
  });

  it('le courriel de relance salue, rappelle l’engagement et donne le lien', () => {
    for (const qui of RELANCES) {
      const { sujet, texte } = courrielDeRelance(qui, 'Paul', 'https://exemple.fr/x');
      expect(sujet).toContain('Accompagnants');
      expect(texte.startsWith('Bonjour Paul,')).toBe(true);
      expect(texte).toContain('https://exemple.fr/x');
    }
  });

  it('sans prénom, le courriel reste poli', () => {
    expect(courrielDeRelance('coach', null, 'https://exemple.fr').texte.startsWith('Bonjour,')).toBe(true);
  });

  it('le courriel au parrain ou au coach ne dit rien de la situation du candidat', () => {
    const { texte } = courrielDeRelance('parrain', 'Jean', 'https://exemple.fr');
    expect(texte).not.toMatch(/exclu|retard|alerte/i);
  });
});
