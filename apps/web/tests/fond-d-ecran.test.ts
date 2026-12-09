import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COOKIE_DU_FOND,
  SCRIPT_DU_FOND,
  attributDuFond,
  cookieDuFond,
  lireLeFond,
} from '../src/lib/fond-d-ecran';
import { RUBRIQUES } from '../src/lib/parametres';

const CSS = readFileSync(join(__dirname, '..', 'src', 'app', 'globals.css'), 'utf8');

/** Les déclarations d'un bloc, sans commentaires ni indentation. */
function declarations(bloc: string): string[] {
  return bloc
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean);
}

describe('le fond d’écran', () => {
  it('revient à « Automatique » sur toute valeur inconnue', () => {
    expect(lireLeFond('clair')).toBe('clair');
    expect(lireLeFond('sombre')).toBe('sombre');
    expect(lireLeFond('auto')).toBe('auto');
    expect(lireLeFond(undefined)).toBe('auto');
    expect(lireLeFond('')).toBe('auto');
    expect(lireLeFond('rose')).toBe('auto');
    expect(lireLeFond('sombre;x=1')).toBe('auto');
  });

  it('ne pose l’attribut que pour un choix explicite', () => {
    expect(attributDuFond('auto')).toBeNull();
    expect(attributDuFond('clair')).toBe('clair');
    expect(attributDuFond('sombre')).toBe('sombre');
  });

  it('écrit un cookie sur tout le site, Secure en https', () => {
    expect(cookieDuFond('sombre', false)).toMatch(/^heracles-fond=sombre; Path=\/; Max-Age=\d+; SameSite=Lax$/);
    expect(cookieDuFond('clair', true)).toMatch(/; Secure$/);
  });

  it('pose l’attribut avant React, d’après le cookie, et rien d’autre', () => {
    const essayer = (cookie: string): string | null => {
      const attributs: Record<string, string> = {};
      const document = {
        cookie,
        documentElement: { setAttribute: (n: string, v: string) => (attributs[n] = v) },
      };
      new Function('document', SCRIPT_DU_FOND)(document);
      return attributs['data-fond'] ?? null;
    };
    expect(essayer(`${COOKIE_DU_FOND}=sombre`)).toBe('sombre');
    expect(essayer(`a=1; ${COOKIE_DU_FOND}=clair; b=2`)).toBe('clair');
    expect(essayer(`${COOKIE_DU_FOND}=auto`)).toBeNull();
    expect(essayer(`${COOKIE_DU_FOND}=rose`)).toBeNull();
    expect(essayer(`x${COOKIE_DU_FOND}=sombre`)).toBeNull();
    expect(essayer('')).toBeNull();
  });

  it('impose le même thème sombre que celui de l’appareil', () => {
    const media = CSS.match(
      /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-fond='clair'\]\) \{([\s\S]*?)\n {2}\}\n\}/,
    );
    const impose = CSS.match(/\n:root\[data-fond='sombre'\] \{([\s\S]*?)\n\}/);
    expect(media).not.toBeNull();
    expect(impose).not.toBeNull();
    expect(declarations(impose![1])).toEqual(declarations(media![1]));
  });

  it('ne laisse aucun thème sombre suivre l’appareil malgré « Clair »', () => {
    const blocs = CSS.split('@media (prefers-color-scheme: dark) {').slice(1);
    expect(blocs.length).toBeGreaterThan(0);
    for (const bloc of blocs) {
      const premierSelecteur = bloc.trimStart().split('{')[0].trim();
      expect(premierSelecteur).toMatch(/^:root:not\(\[data-fond='clair'\]\)/);
    }
  });

  it('se règle aussi dans « Mon compte », avec le même sélecteur', () => {
    const page = readFileSync(join(__dirname, '..', 'src', 'app', 'mon-compte', 'page.tsx'), 'utf8');
    expect(page).toContain("import ChoixDuFond from '@/components/ChoixDuFond';");
    expect(page).toMatch(/<ChoixDuFond initial=\{fond\} \/>/);
  });

  it('a sa rubrique dans les paramètres', () => {
    expect(RUBRIQUES.find((r) => r.vers === '/espace/parametres/fond-d-ecran')).toBeDefined();
  });
});
