import { describe, expect, it } from 'vitest';
import {
  FAMILLES,
  PARAMETRES,
  adresseDInvitation,
  adresseDeLEntree,
  ecrireFamillesRepliees,
  estCourante,
  familleDeLAncre,
  famillesDuRole,
  lireFamillesRepliees,
} from '../src/lib/navigation';

describe('les cinq familles', () => {
  it('sont celles de la maquette, dans l’ordre', () => {
    expect(FAMILLES.map((f) => f.nom)).toEqual([
      'Suivi',
      'Emploi',
      'Membres Héraclés',
      'Pilotage',
      'Admin',
    ]);
  });

  it('reprennent les entrées de l’application Bubble', () => {
    const total = FAMILLES.reduce((n, f) => n + f.entrees.length, 0);
    // Les 17 de Bubble, moins « Accueil » qui reste seul en tête, moins
    // « Action / Candidat » retiré du menu le 8 août 2026, plus « Nouveau
    // candidat » ajouté à Admin le 8 novembre 2026, plus « Province » ajoutée
    // à Réseau le 10 novembre 2026, plus « Documents » ajouté à Réseau le
    // 11 novembre 2026, plus « Comptes » et « Connexions » ajoutés à Admin le
    // 26 novembre 2026. « Réunion » et « Documents », passées de Réseau à
    // Admin le 27 novembre 2026, ne changent pas le compte. « Parrains »
    // ajoutée à Suivi le 9 décembre 2026. « Guider un frère » ajoutée à
    // Pilotage le 15 décembre 2026.
    expect(total).toBe(22);
  });

  it('ne propose plus « Action / Candidat »', () => {
    const libelles = FAMILLES.flatMap((f) => f.entrees.map((e) => e.libelle));
    expect(libelles).not.toContain('Action / Candidat');
  });
});

describe('famillesDuRole', () => {
  it('cache Admin à un référent — une porte visible est une invitation à pousser', () => {
    const noms = famillesDuRole('referent').map((f) => f.nom);
    expect(noms).not.toContain('Admin');
    expect(noms).toEqual(['Suivi', 'Emploi', 'Membres Héraclés', 'Pilotage']);
  });

  it('la montre à un administrateur', () => {
    expect(famillesDuRole('admin').map((f) => f.nom)).toContain('Admin');
  });

  it('réserve « Guider un frère » à l’administration, sans rien ôter d’autre à un référent', () => {
    const pilotage = (role: 'referent' | 'admin') =>
      famillesDuRole(role)
        .find((f) => f.nom === 'Pilotage')!
        .entrees.map((e) => e.libelle);
    expect(pilotage('referent')).toEqual(['Tableau de bord', 'Bilan']);
    expect(pilotage('admin')).toEqual(['Tableau de bord', 'Bilan', 'Guider un frère']);
    const adresses = famillesDuRole('referent').flatMap((f) => f.entrees.map((e) => e.vers));
    expect(adresses).not.toContain('/espace/guider');
  });

  it('ne laisse aucune adresse d’administration à portée d’un référent', () => {
    const adresses = famillesDuRole('referent')
      .flatMap((f) => f.entrees)
      .map((e) => e.vers)
      .filter(Boolean);
    expect(adresses.some((a) => a?.startsWith('/espace/admin'))).toBe(false);
  });
});

describe('estCourante', () => {
  it('reconnaît la page elle-même', () => {
    expect(estCourante({ libelle: 'Candidats', vers: '/espace/referent' }, '/espace/referent')).toBe(
      true,
    );
  });

  it('garde « Candidats » allumé sur la fiche d’un candidat', () => {
    expect(
      estCourante(
        { libelle: 'Candidats', vers: '/espace/referent' },
        '/espace/referent/candidats/abc/modifier',
      ),
    ).toBe(true);
  });

  it('ne confond pas deux chemins qui commencent pareil', () => {
    expect(
      estCourante({ libelle: 'Candidats', vers: '/espace/referent' }, '/espace/referents-autre'),
    ).toBe(false);
  });

  it('n’allume jamais une entrée qui ne mène nulle part', () => {
    expect(estCourante({ libelle: 'Bilan', vers: null }, '/espace/accueil')).toBe(false);
  });
});

describe('Nouveau candidat', () => {
  it('est dans Admin, et mène à l’invitation du parrain', () => {
    const admin = FAMILLES.find((f) => f.nom === 'Admin')!;
    expect(admin.entrees).toContainEqual({
      libelle: 'Nouveau candidat',
      vers: '/espace/candidats/nouveau',
    });
  });

  it('s’allume seul sur son écran, « Candidats » s’éteint', () => {
    const visibles = famillesDuRole('admin').flatMap((f) => f.entrees);
    const trouver = (l: string) => visibles.find((e) => e.libelle === l)!;
    const chemin = '/espace/candidats/nouveau';
    expect(estCourante(trouver('Nouveau candidat'), chemin, visibles)).toBe(true);
    expect(estCourante(trouver('Candidats'), chemin, visibles)).toBe(false);
    expect(estCourante(trouver('Candidats'), '/espace/candidats', visibles)).toBe(true);
  });

  it('chez un référent, qui ne la voit pas, « Candidats » reste allumé', () => {
    const visibles = famillesDuRole('referent').flatMap((f) => f.entrees);
    const candidats = visibles.find((e) => e.libelle === 'Candidats')!;
    expect(estCourante(candidats, '/espace/candidats/nouveau', visibles)).toBe(true);
  });
});

describe('Parrains', () => {
  it('suit « Candidats » dans la famille Suivi', () => {
    const suivi = FAMILLES.find((f) => f.nom === 'Suivi')!;
    expect(suivi.entrees.map((e) => e.libelle)).toEqual([
      'Candidats',
      'Parrains',
      'Relation',
      'Messagerie',
    ]);
    expect(suivi.entrees[1].vers).toBe('/espace/parrains');
  });

  it('est offerte aux référents comme à l’administration', () => {
    for (const role of ['referent', 'admin'] as const) {
      const adresses = famillesDuRole(role).flatMap((f) => f.entrees.map((e) => e.vers));
      expect(adresses, role).toContain('/espace/parrains');
    }
  });
});

describe('Province', () => {
  it('suit les entrées de Membres Héraclés qui existaient — « Réunion » partie en Admin', () => {
    const reseau = FAMILLES.find((f) => f.nom === 'Membres Héraclés')!;
    expect(reseau.entrees.map((e) => e.libelle).slice(0, 3)).toEqual([
      'Référents',
      'Correspondants',
      'Province',
    ]);
  });

  it('appelle « France Travail » l’ancienne entrée « Offres externes », à la même place', () => {
    const emploi = FAMILLES.find((f) => f.nom === 'Emploi')!;
    expect(emploi.entrees[0]).toEqual({ libelle: 'Offres internes', vers: '/espace/offres-internes' });
    expect(emploi.entrees.map((e) => e.libelle)).toEqual([
      'Offres internes',
      'France Travail',
      'Offres web',
      'Entreprises',
    ]);
    expect(emploi.entrees[1].vers).toBe('/espace/france-travail');
  });

  it('mène aux cartes des provinces', () => {
    const reseau = FAMILLES.find((f) => f.nom === 'Membres Héraclés')!;
    expect(reseau.entrees.find((e) => e.libelle === 'Province')?.vers).toBe('/espace/provinces');
  });

  it('est visible d’un référent comme d’un administrateur — c’est un référentiel', () => {
    for (const role of ['referent', 'admin'] as const) {
      const libelles = famillesDuRole(role).flatMap((f) => f.entrees.map((e) => e.libelle));
      expect(libelles).toContain('Province');
    }
  });
});

describe('PARAMETRES', () => {
  it('est à part : aucune famille ne la contient', () => {
    const partout = FAMILLES.flatMap((f) => f.entrees.map((e) => e.libelle));
    expect(partout).not.toContain(PARAMETRES.libelle);
  });

  it('mène quelque part — une roue crantée éteinte ne servirait à rien', () => {
    expect(PARAMETRES.vers).toBe('/espace/parametres');
  });

  it('s’allume sur son écran, et sur les pages qui en dépendent', () => {
    expect(estCourante(PARAMETRES, '/espace/parametres')).toBe(true);
    expect(estCourante(PARAMETRES, '/espace/parametres/college')).toBe(true);
    expect(estCourante(PARAMETRES, '/espace/referents')).toBe(false);
  });
});

describe('Documents', () => {
  it('suit « Nouveau candidat » dans la famille Admin', () => {
    const admin = FAMILLES.find((f) => f.nom === 'Admin')!;
    const libelles = admin.entrees.map((e) => e.libelle);
    expect(libelles.indexOf('Documents')).toBe(libelles.indexOf('Nouveau candidat') + 1);
  });

  it('a quitté Membres Héraclés, qui garde ses autres entrées dans leur ordre', () => {
    const reseau = FAMILLES.find((f) => f.nom === 'Membres Héraclés')!;
    expect(reseau.entrees.map((e) => e.libelle)).toEqual(['Référents', 'Correspondants', 'Province']);
    const ailleurs = FAMILLES.filter((f) => f.nom !== 'Admin').flatMap((f) => f.entrees);
    expect(ailleurs.map((e) => e.vers)).not.toContain('/espace/documents');
  });

  it('garde son adresse : les liens déjà donnés restent valables', () => {
    const admin = FAMILLES.find((f) => f.nom === 'Admin')!;
    expect(admin.entrees.find((e) => e.libelle === 'Documents')?.vers).toBe('/espace/documents');
  });

  it('n’est montrée qu’à l’administration', () => {
    const duRole = (role: 'referent' | 'admin') =>
      famillesDuRole(role).flatMap((f) => f.entrees.map((e) => e.libelle));
    expect(duRole('admin')).toContain('Documents');
    expect(duRole('referent')).not.toContain('Documents');
  });
});

describe('Réunion', () => {
  it('ouvre la famille Admin, les autres entrées gardant leur ordre', () => {
    const admin = FAMILLES.find((f) => f.nom === 'Admin')!;
    expect(admin.entrees.map((e) => e.libelle)).toEqual([
      'Réunion',
      'Invitations',
      'Nouveau candidat',
      'Documents',
      'Loges',
      "Secteur d'activité",
      'Comptes',
      'Connexions',
    ]);
  });

  it('garde son adresse : les liens déjà donnés restent valables', () => {
    const admin = FAMILLES.find((f) => f.nom === 'Admin')!;
    expect(admin.entrees.find((e) => e.libelle === 'Réunion')?.vers).toBe('/espace/reunion');
  });

  it('n’est plus dans Réseau, ni nulle part ailleurs', () => {
    const ailleurs = FAMILLES.filter((f) => f.nom !== 'Admin').flatMap((f) => f.entrees);
    expect(ailleurs.map((e) => e.libelle)).not.toContain('Réunion');
    expect(ailleurs.map((e) => e.vers)).not.toContain('/espace/reunion');
  });

  it('est invisible d’un référent, visible d’un administrateur', () => {
    const vers = (role: 'referent' | 'admin') =>
      famillesDuRole(role).flatMap((f) => f.entrees.map((e) => e.vers));
    expect(vers('referent')).not.toContain('/espace/reunion');
    expect(vers('admin')).toContain('/espace/reunion');
  });
});

describe('« Invitations » depuis la fiche d’un référent', () => {
  const id = '0b6f1c2e-3a4d-4e5f-8a9b-0c1d2e3f4a5b';

  it('emporte l’identifiant de la fiche', () => {
    expect(adresseDeLEntree('/espace/admin', `/espace/referents/${id}/modifier`)).toBe(
      `/espace/admin?referent=${id}`,
    );
    expect(adresseDeLEntree('/espace/admin', `/espace/referents/${id}`)).toBe(
      `/espace/admin?referent=${id}`,
    );
  });

  it('reste nue depuis tout autre écran', () => {
    expect(adresseDeLEntree('/espace/admin', '/espace/referents')).toBe('/espace/admin');
    expect(adresseDeLEntree('/espace/admin', '/espace/candidats')).toBe('/espace/admin');
    // Ce qui suit `/referents/` n'a pas la forme d'un identifiant : rien ne part.
    expect(adresseDeLEntree('/espace/admin', '/espace/referents/x"><script>/modifier')).toBe(
      '/espace/admin',
    );
  });

  it('ne touche à aucune autre entrée', () => {
    expect(adresseDeLEntree('/espace/admin/comptes', `/espace/referents/${id}/modifier`)).toBe(
      '/espace/admin/comptes',
    );
  });

  it('mène à la même adresse que l’enveloppe de la carte', () => {
    expect(adresseDInvitation(id)).toBe(
      adresseDeLEntree('/espace/admin', `/espace/referents/${id}/modifier`),
    );
  });
});

describe('les familles repliées', () => {
  const famille = (nom: string) => FAMILLES.find((f) => f.nom === nom)!;

  it('sont toutes dépliées tant que rien n’a été retenu', () => {
    expect(lireFamillesRepliees(undefined)).toEqual([]);
    expect(lireFamillesRepliees(null)).toEqual([]);
    expect(lireFamillesRepliees('')).toEqual([]);
  });

  it('se relisent telles qu’elles ont été écrites, accents compris', () => {
    const valeur = ecrireFamillesRepliees(['Membres Héraclés', 'Admin']);
    // Rien qu'un cookie ne sache transporter : ni espace, ni accent, ni « ; ».
    expect(valeur).toMatch(/^[A-Za-z0-9%._~-]*$/);
    expect(lireFamillesRepliees(valeur)).toEqual(['Membres Héraclés', 'Admin']);
  });

  it('ne retiennent que des familles qui existent, une seule fois chacune', () => {
    const valeur = encodeURIComponent('Suivi|Inconnue|Suivi|Réseau|<script>');
    expect(lireFamillesRepliees(valeur)).toEqual(['Suivi']);
    expect(lireFamillesRepliees(ecrireFamillesRepliees(['Pilotage', 'Pilotage', 'Autre']))).toEqual([
      'Pilotage',
    ]);
  });

  it('déplient tout plutôt que d’échouer sur une valeur abîmée', () => {
    expect(lireFamillesRepliees('%E9%')).toEqual([]);
  });

  it('se déplient pour l’entrée que l’aide désigne, et pour elle seule', () => {
    expect(familleDeLAncre(famille('Emploi'), 'menu:/espace/offres-internes')).toBe(true);
    expect(familleDeLAncre(famille('Pilotage'), 'eteint:Bilan')).toBe(true);
    expect(familleDeLAncre(famille('Suivi'), 'menu:/espace/offres-internes')).toBe(false);
    expect(familleDeLAncre(famille('Suivi'), 'bouton-ouvrir-appel')).toBe(false);
    expect(familleDeLAncre(famille('Suivi'), null)).toBe(false);
  });
});
