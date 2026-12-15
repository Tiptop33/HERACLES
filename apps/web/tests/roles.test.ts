import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accueilDuRole, estRoleInscription, libelleDuRole } from '../src/lib/roles';

describe('estRoleInscription', () => {
  it('accepte les deux rôles choisissables', () => {
    expect(estRoleInscription('chercheur')).toBe(true);
    expect(estRoleInscription('referent')).toBe(true);
  });

  it("refuse « admin » : ce rôle ne s'attribue pas à l'inscription", () => {
    expect(estRoleInscription('admin')).toBe(false);
  });

  it('refuse ce qui ne ressemble à rien', () => {
    expect(estRoleInscription('')).toBe(false);
    expect(estRoleInscription(undefined)).toBe(false);
    expect(estRoleInscription(42)).toBe(false);
    expect(estRoleInscription({ role: 'chercheur' })).toBe(false);
  });
});

describe('accueilDuRole', () => {
  it('envoie chacun dans son espace', () => {
    expect(accueilDuRole('chercheur')).toBe('/espace/chercheur');
    // Référents et administrateurs partagent l'accueil : c'est la colonne de
    // gauche qui les sépare ensuite, selon leurs droits.
    expect(accueilDuRole('referent')).toBe('/espace/accueil');
    expect(accueilDuRole('admin')).toBe('/espace/accueil');
  });

  it("retombe sur l'espace chercheur quand le rôle manque ou est inconnu", () => {
    expect(accueilDuRole(null)).toBe('/espace/chercheur');
    expect(accueilDuRole(undefined)).toBe('/espace/chercheur');
    expect(accueilDuRole('inconnu')).toBe('/espace/chercheur');
  });
});

describe('libelleDuRole', () => {
  it('affiche un libellé lisible', () => {
    expect(libelleDuRole('referent')).toBe('Référent');
    expect(libelleDuRole('admin')).toBe('Administrateur');
  });

  it('dit « Candidat », jamais « Chercheur » : `chercheur` n’est que la valeur enregistrée', () => {
    // La valeur de la base reste `chercheur` ; l'écran dit « Candidat », le
    // seul mot du projet pour la personne accompagnée.
    expect(libelleDuRole('chercheur')).toBe('Candidat');
    expect(libelleDuRole(null)).toBe('Candidat');
    expect(libelleDuRole(undefined)).toBe('Candidat');
    expect(libelleDuRole('inconnu')).toBe('Candidat');
  });

  it('aucun écran n’écrit « Chercheur » : le mot du vocabulaire est « Candidat »', () => {
    // Le mot avec sa majuscule ne peut être qu'un texte affiché : la valeur
    // enregistrée et les adresses (`/espace/chercheur`) s'écrivent en
    // minuscules. Les commentaires, eux, ont le droit de raconter l'histoire.
    const racine = join(__dirname, '..', 'src');
    const fichiers = (ou: string): string[] =>
      readdirSync(ou).flatMap((nom) => {
        const chemin = join(ou, nom);
        if (statSync(chemin).isDirectory()) return fichiers(chemin);
        return /\.tsx?$/.test(nom) ? [chemin] : [];
      });
    const sansCommentaires = (texte: string) =>
      texte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    const fautifs = fichiers(racine)
      .filter((chemin) => /Chercheur/.test(sansCommentaires(readFileSync(chemin, 'utf8'))))
      .map((chemin) => relative(racine, chemin));
    expect(fautifs).toEqual([]);
  });
});
