import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ceQueJePeuxInviter,
  InvitationAccompagnants,
  libelleDepartement,
  POURQUOI_LE_TELEPHONE,
  quiVoitLeTelephone,
  ROLES_ACCOMPAGNANTS,
  ROLES_AU_TELEPHONE_LISTE,
} from '../src/lib/accompagnants';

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
    email: 'Noe.Neuf@Exemple.FR',
    role: 'candidat',
    departement: '33',
  };

  it('nettoie les champs et met l’adresse en minuscules', () => {
    const lu = InvitationAccompagnants.parse(base);
    expect(lu).toMatchObject({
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

  it('ne demande ni prénom, ni nom, ni téléphone (14 décembre 2026)', () => {
    expect(InvitationAccompagnants.safeParse(base).success).toBe(true);
    const lu = InvitationAccompagnants.parse({ ...base, prenom: 'Noé', nom: 'Neuf', telephone: '06 12 34' });
    expect(lu).not.toHaveProperty('prenom');
    expect(lu).not.toHaveProperty('nom');
    expect(lu).not.toHaveProperty('telephone');
  });

  it('nomme la province quand il n’y a pas de département', () => {
    expect(libelleDepartement(null)).toBe('Toute la province');
    expect(libelleDepartement('64pb')).toBe('Pays Basque');
  });
});

describe('l’écran où le frère ouvre son compte', () => {
  const source = (chemin: string) => readFileSync(join(__dirname, '..', 'src', chemin), 'utf8');
  const ecran = source('app/invitation/[jeton]/FormulaireInvitation.tsx');

  it('dit pourquoi le téléphone est demandé, sous le champ (14 décembre 2026)', () => {
    expect(POURQUOI_LE_TELEPHONE).toBe('Pour que la commission puisse vous joindre.');
    // Le champ et sa raison tiennent dans le même bloc : pas l'un sans l'autre.
    const bloc = /\{avecTelephone && \(([\s\S]*?)\n {6}\)\}/.exec(ecran)?.[1] ?? '';
    expect(bloc).toContain('name="telephone"');
    expect(bloc).toContain('{POURQUOI_LE_TELEPHONE}');
    // Un lecteur d'écran lit la raison avec le champ.
    const id = /className="raison-champ" id="([a-z-]+)"/.exec(bloc)?.[1];
    expect(id).toBeDefined();
    expect(bloc).toContain(`aria-describedby="${id}"`);
    // L'erreur reste dans le bloc, sous la raison : collée à son champ.
    expect(bloc.indexOf('erreur-champ')).toBeGreaterThan(bloc.indexOf('raison-champ'));
  });

  it('ne la montre qu’à l’invitation des Accompagnants : EMPLOI ne demande pas le téléphone', () => {
    // Hors du bloc du téléphone, la phrase n'apparaît qu'à son import.
    expect(ecran.split('POURQUOI_LE_TELEPHONE')).toHaveLength(3);
    expect(source('app/invitation-accompagnants/[jeton]/page.tsx')).toContain('avecTelephone');
    expect(source('app/invitation/[jeton]/page.tsx')).not.toContain('avecTelephone');
  });

  it('donne la raison que porte le registre des traitements', () => {
    const registre = readFileSync(
      join(__dirname, '..', '..', '..', 'docs', 'rgpd', 'registre-des-traitements.md'),
      'utf8',
    );
    expect(registre).toContain(`« ${POURQUOI_LE_TELEPHONE} »`);
    // … et les deux phrases qui disent qui voit le numéro.
    expect(registre).toContain(`« ${quiVoitLeTelephone('parrain')} »`);
    expect(registre).toContain(`« ${quiVoitLeTelephone('candidat')} »`);
  });

  it('dit qui voit le téléphone, selon le rôle de l’invitation (14 décembre 2026)', () => {
    const vu = 'Seuls le voient ceux qui dirigent la commission et le pilote de votre département.';
    const personne = 'Personne d’autre ne le voit dans l’application.';
    expect(ROLES_AU_TELEPHONE_LISTE).toEqual(['parrain', 'coach', 'expert']);
    for (const role of ROLES_ACCOMPAGNANTS) {
      expect(quiVoitLeTelephone(role)).toBe(ROLES_AU_TELEPHONE_LISTE.includes(role) ? vu : personne);
    }
    // La page donne la phrase du rôle que porte l'invitation, et l'écran la
    // range avec la raison : un lecteur d'écran lit les deux avec le champ.
    expect(source('app/invitation-accompagnants/[jeton]/page.tsx')).toContain(
      'quiVoitLeTelephone={quiVoitLeTelephone(invitation.role)}',
    );
    const decrit = /<span className="raison-champ" id="[a-z-]+">([\s\S]*?)\n {10}<\/span>/.exec(ecran)?.[1] ?? '';
    expect(decrit).toContain('{POURQUOI_LE_TELEPHONE}');
    expect(decrit).toContain('{quiVoitLeTelephone}');
    expect(decrit.indexOf('{quiVoitLeTelephone}')).toBeGreaterThan(decrit.indexOf('{POURQUOI_LE_TELEPHONE}'));
  });

  it('ne promet que ce que la commission montre : qui lit un téléphone est connu', () => {
    const aRevoir =
      'Un écran ou une fonction de plus lit un téléphone dans la commission : revoir ROLES_AU_TELEPHONE_LISTE, ' +
      'la phrase de quiVoitLeTelephone() et le registre des traitements (§ 5 quater).';

    // Les écrans : les trois listes, et la fenêtre où chacun corrige SA fiche.
    const dossier = join(__dirname, '..', 'src', 'components', 'accompagnants');
    const fichiers = (ou: string): string[] =>
      readdirSync(ou).flatMap((nom) => {
        const chemin = join(ou, nom);
        return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
      });
    const ecrans = fichiers(dossier)
      .filter((f) => /telephone/i.test(readFileSync(f, 'utf8')))
      .map((f) => relative(dossier, f))
      .sort();
    expect(ecrans, aRevoir).toEqual([
      'FenetreMaFiche.tsx',
      'FormulaireMaFiche.tsx',
      'OngletCoachsOuExperts.tsx',
      'OngletParrains.tsx',
    ]);

    // La base : seules ces migrations de la commission rendent un téléphone
    // (parrains en 0144 et 0148, coachs et experts en 0149). La 0151 rend la
    // même liste des parrains, avec leur photo : mêmes lignes, mêmes yeux —
    // ni rôle, ni lecteur de plus, la phrase et le registre restent justes.
    const migrations = join(__dirname, '..', '..', '..', 'supabase', 'migrations');
    const lisent = readdirSync(migrations)
      .filter((nom) => nom.endsWith('.sql') && nom >= '0133')
      .filter((nom) => {
        const sql = readFileSync(join(migrations, nom), 'utf8');
        return /\baccompagnants[._]/.test(sql) && /telephone/i.test(sql);
      })
      .map((nom) => nom.slice(0, 4));
    expect(lisent, aRevoir).toEqual(['0144', '0148', '0149', '0151']);
  });
});
