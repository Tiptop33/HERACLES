import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ceQueJePeuxInviter,
  InvitationAccompagnants,
  libelleDepartement,
  POURQUOI_LE_TELEPHONE,
  quiVoitLeTelephone,
  quiVoitMonTelephone,
  roleDeMonCompte,
  ROLES_ACCOMPAGNANTS,
  ROLES_AU_TELEPHONE_LISTE,
  type MonRole,
  type RoleAccompagnants,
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
    // … et les trois phrases qui disent qui voit le numéro.
    expect(registre).toContain(`« ${quiVoitLeTelephone('parrain')} »`);
    expect(registre).toContain(`« ${quiVoitLeTelephone('candidat')} »`);
    expect(registre).toContain(`« ${quiVoitLeTelephone('pilote')} »`);
  });

  it('dit qui voit le téléphone, selon le rôle de l’invitation (14 décembre 2026)', () => {
    const vu = 'Seuls le voient ceux qui dirigent la commission et le pilote de votre département.';
    // Le candidat : qui dirige la commission, son pilote et sa Team — son parrain
    // et son coach (migrations 0152 et 0153).
    const duCandidat =
      'Seuls le voient ceux qui dirigent la commission, le pilote de votre département, votre parrain et votre coach.';
    const personne = 'Personne d’autre ne le voit dans l’application.';
    expect(ROLES_AU_TELEPHONE_LISTE).toEqual(['parrain', 'coach', 'expert']);
    expect(quiVoitLeTelephone('candidat')).toBe(duCandidat);
    for (const role of ROLES_ACCOMPAGNANTS) {
      if (role === 'candidat') continue;
      expect(quiVoitLeTelephone(role)).toBe(ROLES_AU_TELEPHONE_LISTE.includes(role) ? vu : personne);
    }
    // Trois phrases, pas une de plus : pilote et responsable gardent « Personne d’autre ».
    expect(new Set(ROLES_ACCOMPAGNANTS.map(quiVoitLeTelephone)).size).toBe(3);
    expect(quiVoitLeTelephone('pilote')).toBe(personne);
    expect(quiVoitLeTelephone('responsable')).toBe(personne);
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

    // Les écrans : les trois listes, la fenêtre où chacun corrige SA fiche, et
    // la fiche du candidat — son suivi (qui dirige, pilote et Team) et son
    // dossier (qui dirige et pilote).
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
      'TelephoneDuCandidat.tsx',
      join('dossier', 'LectureDossier.tsx'),
      join('suivi', 'Livret.tsx'),
    ]);

    // La base : seules ces migrations de la commission rendent un téléphone
    // (parrains en 0144 et 0148, coachs et experts en 0149). La 0151 rend la
    // même liste des parrains, avec leur photo : mêmes lignes, mêmes yeux —
    // ni rôle, ni lecteur de plus. La 0152 rend le téléphone du candidat à son
    // pilote et à sa Team, la 0153 à qui dirige la commission : la phrase dite
    // au candidat et le registre le disent.
    const migrations = join(__dirname, '..', '..', '..', 'supabase', 'migrations');
    const lisent = readdirSync(migrations)
      .filter((nom) => nom.endsWith('.sql') && nom >= '0133')
      .filter((nom) => {
        const sql = readFileSync(join(migrations, nom), 'utf8');
        return /\baccompagnants[._]/.test(sql) && /telephone/i.test(sql);
      })
      .map((nom) => nom.slice(0, 4));
    expect(lisent, aRevoir).toEqual(['0144', '0148', '0149', '0151', '0152', '0153']);
  });
});

describe('« Mon compte » dit qui voit le téléphone, à qui tient un rôle dans la commission (15 décembre 2026)', () => {
  const source = (chemin: string) => readFileSync(join(__dirname, '..', 'src', chemin), 'utf8');
  const tient = (role: RoleAccompagnants | null, departement: string | null = '33', dirige = false): MonRole => ({
    role,
    departement,
    dirige,
  });
  const LISTES = quiVoitLeTelephone('parrain');
  const CANDIDAT = quiVoitLeTelephone('candidat');
  const PERSONNE = quiVoitLeTelephone('pilote');

  it('donne à chacun la phrase de son rôle — celle de l’écran où le compte s’ouvre', () => {
    for (const role of ROLES_ACCOMPAGNANTS) {
      expect(quiVoitMonTelephone([tient(role)]), role).toBe(quiVoitLeTelephone(role));
    }
    expect(new Set([LISTES, CANDIDAT, PERSONNE]).size).toBe(3);
  });

  it('avec plusieurs rôles, nomme tous ceux qui voient le numéro', () => {
    // Pilote dans un département, parrain dans un autre : son numéro est dans
    // la liste des parrains — « Personne d’autre » serait faux.
    expect(quiVoitMonTelephone([tient('pilote', '33'), tient('parrain', '40')])).toBe(LISTES);
    expect(quiVoitMonTelephone([tient('responsable', null, true), tient('expert')])).toBe(LISTES);
    // La phrase du candidat nomme ceux de la phrase des listes, plus le parrain
    // et le coach : elle prime, quel que soit l'ordre des rôles.
    expect(quiVoitMonTelephone([tient('parrain'), tient('candidat')])).toBe(CANDIDAT);
    expect(quiVoitMonTelephone([tient('candidat'), tient('coach')])).toBe(CANDIDAT);
    for (const mot of ['ceux qui dirigent la commission', 'le pilote de votre département']) {
      expect(LISTES).toContain(mot);
      expect(CANDIDAT).toContain(mot);
    }
    // Pilote et responsable à la fois : aucune fonction ne rend leur numéro.
    expect(quiVoitMonTelephone([tient('pilote'), tient('responsable', null, true)])).toBe(PERSONNE);
  });

  it('ne dit rien à qui ne tient aucun rôle : hors de la commission, la page ne change pas', () => {
    expect(quiVoitMonTelephone([])).toBeNull();
    // L'administrateur qui dirige la commission sans y tenir de rôle
    // (`accompagnants_mes_roles` rend alors une ligne sans rôle).
    expect(quiVoitMonTelephone([tient(null, null, true)])).toBeNull();
  });

  it('se calcule sur le serveur, d’après les rôles que la base rend sous la session', () => {
    const page = source('app/mon-compte/page.tsx');
    expect(page).toContain('mesRolesAccompagnants()');
    expect(page).toContain('<FormulaireProfil profil={profil} quiVoitLeTelephone={quiVoitMonTelephone(mesRoles)} />');
    // La lecture des rôles passe par la session (RLS), jamais par la clé de service.
    const lecture =
      /export async function mesRolesAccompagnants\(\)[\s\S]*?\n}\n/.exec(source('lib/accompagnants-serveur.ts'))?.[0] ?? '';
    expect(lecture).toContain("supabaseServer()");
    expect(lecture).toContain("rpc('accompagnants_mes_roles')");
    expect(lecture).not.toContain('supabaseAdmin');
  });

  it('se range sous le champ Téléphone, liée à lui, et n’apparaît que si elle existe', () => {
    const formulaire = source('app/mon-compte/FormulaireProfil.tsx');
    // Le champ garde son nom d'envoi : la route /api/profil ne change pas.
    expect(formulaire).toContain('<label htmlFor="compte-telephone">Téléphone</label>');
    expect(formulaire).toMatch(/<input\s+id="compte-telephone"\s+name="telephone"/);
    expect(formulaire).toContain("aria-describedby={quiVoitLeTelephone ? 'compte-telephone-qui-le-voit' : undefined}");
    const phrase = /\{quiVoitLeTelephone && \(\s*<span className="raison-champ" id="compte-telephone-qui-le-voit">\s*\{quiVoitLeTelephone\}\s*<\/span>\s*\)\}/;
    expect(formulaire).toMatch(phrase);
    // Elle vient après le champ, avant « Ville ».
    const ou = (motif: string) => formulaire.indexOf(motif);
    expect(ou('id="compte-telephone-qui-le-voit"')).toBeGreaterThan(ou('name="telephone"'));
    expect(ou('id="compte-telephone-qui-le-voit"')).toBeLessThan(ou('<span>Ville</span>'));
    // Sans phrase, rien : la valeur par défaut du formulaire est « pas de phrase ».
    expect(formulaire).toContain('quiVoitLeTelephone = null,');
    // Seule la phrase « qui le voit » a été demandée ici : la raison reste à
    // l'écran où le compte s'ouvre.
    expect(formulaire).not.toContain('POURQUOI_LE_TELEPHONE');
  });

  it('est dit au registre des traitements', () => {
    const registre = readFileSync(
      join(__dirname, '..', '..', '..', 'docs', 'rgpd', 'registre-des-traitements.md'),
      'utf8',
    );
    expect(registre).toContain('« Mon compte » dit qui voit le numéro');
  });
});

describe('« Mon compte » annonce le rôle tenu dans la commission, jamais « Chercheur » (15 décembre 2026)', () => {
  const source = (chemin: string) => readFileSync(join(__dirname, '..', 'src', chemin), 'utf8');
  const tient = (role: RoleAccompagnants | null, departement: string | null = '33', dirige = false): MonRole => ({
    role,
    departement,
    dirige,
  });

  it('dit à un compte né d’une invitation de la commission le rôle qu’il y tient', () => {
    // Ce compte n'a pas de rôle d'EMPLOI : il garde la valeur par défaut.
    expect(roleDeMonCompte('chercheur', [tient('responsable', null, true)])).toBe('Responsable de la commission');
    expect(roleDeMonCompte('chercheur', [tient('pilote')])).toBe('Pilote');
    expect(roleDeMonCompte('chercheur', [tient('parrain')])).toBe('Parrain');
    expect(roleDeMonCompte('chercheur', [tient('coach')])).toBe('Coach');
    expect(roleDeMonCompte('chercheur', [tient('expert')])).toBe('Expert');
    expect(roleDeMonCompte('chercheur', [tient('candidat')])).toBe('Candidat');
    // Le mot écarté ne sort pour aucun rôle, ni pour un rôle d'EMPLOI absent.
    for (const emploi of ['chercheur', null, undefined, 'inconnu']) {
      for (const role of ROLES_ACCOMPAGNANTS) {
        expect(roleDeMonCompte(emploi, [tient(role, role === 'responsable' ? null : '33')])).not.toMatch(/chercheur/i);
      }
      expect(roleDeMonCompte(emploi, [])).not.toMatch(/chercheur/i);
    }
  });

  it('dit plusieurs rôles dans l’ordre de la commission, chacun une fois, sans le département', () => {
    // Quel que soit l'ordre dans lequel la base les rend.
    expect(roleDeMonCompte('chercheur', [tient('coach'), tient('parrain')])).toBe('Parrain et Coach');
    expect(roleDeMonCompte('chercheur', [tient('parrain'), tient('pilote'), tient('responsable', null, true)])).toBe(
      'Responsable de la commission, Pilote et Parrain',
    );
    // Parrain de deux départements : un seul mot.
    expect(roleDeMonCompte('chercheur', [tient('parrain', '33'), tient('parrain', '40')])).toBe('Parrain');
    expect(roleDeMonCompte('chercheur', [tient('parrain', '33'), tient('coach', '33'), tient('parrain', '40')])).toBe(
      'Parrain et Coach',
    );
    expect(roleDeMonCompte('chercheur', [tient('parrain', '64pb')])).not.toMatch(/Pays Basque|64/);
  });

  it('dit « Candidat » à un compte qui ne tient aucun rôle dans la commission', () => {
    expect(roleDeMonCompte('chercheur', [])).toBe('Candidat');
    expect(roleDeMonCompte(null, [])).toBe('Candidat');
    expect(roleDeMonCompte(undefined, [])).toBe('Candidat');
    // La ligne « dirige sans rôle » ne porte aucun rôle à annoncer.
    expect(roleDeMonCompte('chercheur', [tient(null, null, true)])).toBe('Candidat');
  });

  it('ne change rien pour un référent ou un administrateur, même membre de la commission', () => {
    expect(roleDeMonCompte('referent', [])).toBe('Référent');
    expect(roleDeMonCompte('admin', [])).toBe('Administrateur');
    for (const role of ROLES_ACCOMPAGNANTS) {
      const mien = [tient(role, role === 'responsable' ? null : '33')];
      expect(roleDeMonCompte('referent', mien)).toBe('Référent');
      expect(roleDeMonCompte('admin', mien)).toBe('Administrateur');
    }
    expect(roleDeMonCompte('admin', [tient(null, null, true)])).toBe('Administrateur');
  });

  it('écrit le même libellé en tête et dans la phrase de « Mon compte »', () => {
    const page = source('app/mon-compte/page.tsx');
    // Calculé une fois, d'après les rôles que la base rend sous la session.
    expect(page).toContain('const role = roleDeMonCompte(profil.role, mesRoles);');
    expect(page).toContain('<EnTete profil={profil} role={role} />');
    expect(page).toContain('Vous êtes inscrit comme <strong>{role}</strong>. Ce choix ne se');
    // Plus aucun appel direct au seul rôle d'EMPLOI sur cette page.
    expect(page).not.toContain('libelleDuRole');
    // L'en-tête écrit ce qu'on lui donne ; à défaut, le rôle d'EMPLOI.
    expect(source('components/EnTete.tsx')).toContain('{role ?? libelleDuRole(profil.role)}');
  });

  it('est consigné dans la documentation de la commission et dans le registre', () => {
    const docs = join(__dirname, '..', '..', '..', 'docs');
    expect(readFileSync(join(docs, 'commissions.md'), 'utf8')).toContain('`roleDeMonCompte()`');
    expect(readFileSync(join(docs, 'rgpd', 'registre-des-traitements.md'), 'utf8')).toContain(
      '« Mon compte » annonce à chaque membre',
    );
  });
});

describe('le téléphone du candidat, pour qui dirige, son pilote et sa Team (migrations 0152 et 0153)', () => {
  const source = (chemin: string) => readFileSync(join(__dirname, '..', 'src', chemin), 'utf8');
  const migration = readFileSync(
    join(
      __dirname,
      '..',
      '..',
      '..',
      'supabase',
      'migrations',
      '0152_telephone_du_candidat_pour_pilote_et_team.sql',
    ),
    'utf8',
  );
  // La 0153 redéfinit la fonction de droit : c'est elle qui vaut, puisque les
  // migrations se rejouent dans l'ordre à chaque mise en ligne.
  const migrationQuiDirige = readFileSync(
    join(__dirname, '..', '..', '..', 'supabase', 'migrations', '0153_telephone_du_candidat_pour_qui_dirige.sql'),
    'utf8',
  );
  const corpsDuDroit = (sql: string) =>
    /function accompagnants\.voit_le_telephone_du_candidat\(compte uuid, acc uuid\)[\s\S]*?\$\$([\s\S]*?)\$\$/.exec(
      sql,
    )?.[1] ?? '';

  it('se décide dans la base : qui dirige, le pilote du département ou la Team, personne d’autre', () => {
    const droit = corpsDuDroit(migrationQuiDirige);
    expect(droit).toContain('accompagnants.dirige(compte)');
    expect(droit).toContain('accompagnants.pilote_de(compte, a.departement)');
    expect(droit).toContain("a.etat = 'team' and accompagnants.dans_la_team(compte, acc)");
    // L'exclusion ferme le numéro à tous, qui dirige compris : elle porte sur
    // l'ensemble des trois cas, pas sur un seul.
    expect(droit).toMatch(/^\s*select not accompagnants\.est_exclu\(acc\)\s+and exists \(/);
    // Ni le candidat lui-même, ni l'expert, ni un pilote d'un autre département :
    // la fonction ne passe par aucun droit plus large que ces trois-là.
    expect(droit).not.toMatch(/suit_le_dossier|lit_le_suivi|est_candidat_de|a_la_commission/);
    // La 0153 ne touche qu'au droit : les deux fonctions qui rendent le numéro
    // restent celles de la 0152, gardées par lui.
    expect(migrationQuiDirige).not.toMatch(/function public\./);
    expect(migrationQuiDirige).not.toContain('accompagnants.telephone_du_candidat(acc uuid)');
    // La fonction de droit ne s'appelle pas du navigateur, ni en 0152 ni en 0153.
    expect(migration).toMatch(
      /revoke all on function accompagnants\.voit_le_telephone_du_candidat\(uuid, uuid\),\s+accompagnants\.telephone_du_candidat\(uuid\) from public, anon, authenticated;/,
    );
    expect(migrationQuiDirige).toMatch(
      /revoke all on function accompagnants\.voit_le_telephone_du_candidat\(uuid, uuid\)\s+from public, anon, authenticated;/,
    );
  });

  it('n’arrive pas à l’expert seulement sollicité : la clé se pose après sa sortie', () => {
    const suivi =
      /function public\.accompagnants_suivi\(acc uuid\)[\s\S]*?\$\$([\s\S]*?)\n\$\$;/.exec(migration)?.[1] ?? '';
    const sortieDeLExpert = suivi.indexOf('if not lecteur then');
    const pose = suivi.indexOf("jsonb_build_object('telephone'");
    expect(sortieDeLExpert).toBeGreaterThan(-1);
    expect(pose).toBeGreaterThan(sortieDeLExpert);
    // Une seule pose, et gardée par la fonction de droit.
    expect(suivi.split("'telephone'")).toHaveLength(2);
    expect(suivi.slice(sortieDeLExpert, pose)).toContain('accompagnants.voit_le_telephone_du_candidat(moi, acc)');
  });

  it('ne s’affiche que si la base l’a envoyé : « pas de numéro » n’est pas « pas pour vous »', () => {
    const livret = source('components/accompagnants/suivi/Livret.tsx');
    const dossier = source('components/accompagnants/dossier/LectureDossier.tsx');
    expect(livret).toContain('{c.telephone !== undefined && (');
    expect(livret).toContain('<TelephoneDuCandidat numero={c.telephone} />');
    expect(dossier).toContain('{dossier.candidat.telephone !== undefined && (');
    expect(dossier).toContain('<TelephoneDuCandidat numero={dossier.candidat.telephone} />');
    // Un numéro se compose d'un geste ; un numéro absent se dit.
    const composant = source('components/accompagnants/TelephoneDuCandidat.tsx');
    expect(composant).toContain('href={`tel:${tel.lien}`}');
    expect(composant).toContain('non renseigné');
  });

  it('ne part pas dans l’écran partagé du guidage : il ne sert pas à guider', () => {
    // rrweb n'enregistre d'un élément « rr-block » ni le texte ni le lien.
    const composant = source('components/accompagnants/TelephoneDuCandidat.tsx');
    expect(composant).toContain('<a className="candidat-numero rr-block" href={`tel:${tel.lien}`}>');
    // L'enregistrement garde la classe par défaut de rrweb : rien ne la remplace.
    const partage = source('components/accompagnants/guidage/EcranPartage.tsx');
    expect(partage).toContain("import('rrweb')");
    expect(partage).not.toMatch(/blockClass|blockSelector/);
  });

  it('ne passe par aucune liste ni aucun autre écran de la commission', () => {
    // Ni la liste des dossiers, ni celle des accompagnements, ni le tableau de
    // bord ne portent le numéro : il faut ouvrir la fiche du candidat.
    for (const ecran of [
      'components/accompagnants/dossier/OngletDossiers.tsx',
      'components/accompagnants/suivi/OngletAccompagnements.tsx',
      'components/accompagnants/suivi/OngletMaTeam.tsx',
      'components/accompagnants/pilotage/OngletTableauDeBord.tsx',
    ]) {
      expect(source(ecran), ecran).not.toMatch(/telephone/i);
    }
    // Le dossier que le candidat relit lui-même ne change pas.
    expect(migration).not.toMatch(/create or replace function (accompagnants\.dossier_complet|public\.accompagnants_mon_dossier)/);
  });
});
