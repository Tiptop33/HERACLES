import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TYPE_INSTANTANE, TYPE_META, type FrereAGuider } from '../src/lib/accompagnants-guidage';
import { viderLeRelais } from '../src/lib/accompagnants-guidage-relais';
import { ADRESSE_GUIDER_DANS_EMPLOI, ESPACES_DE_GUIDAGE } from '../src/lib/guidage-espaces';
import { FAMILLES, famillesDuRole } from '../src/lib/navigation';

/**
 * « Guider un frère » dans EMPLOI (demande de Ludo, 15 décembre 2026,
 * migration 0155), et ce que les deux commissions partagent désormais : les
 * routes (`lib/guidage-serveur.ts`) et les trois écrans, paramétrés par
 * espace. Le relais, la validation et le repère sont éprouvés dans
 * `accompagnants-guidage.test.ts` : ils n'ont pas changé.
 */

// Le client Supabase du serveur, remplacé : qui est connecté, et ce que la
// base répond à chaque fonction. Les appels sont notés, dans l'ordre.
type Reponse = { data?: unknown; error?: { code: string } | null };
const base = {
  utilisateur: null as { id: string } | null,
  reponses: {} as Record<string, Reponse>,
  appels: [] as { nom: string; args: unknown }[],
};

vi.mock('../src/lib/supabase-server', () => ({
  supabaseServer: async () => ({
    auth: { getUser: async () => ({ data: { user: base.utilisateur } }) },
    rpc: async (nom: string, args?: unknown) => {
      base.appels.push({ nom, args });
      return { data: null, error: null, ...base.reponses[nom] };
    },
  }),
}));

const { routesDuGuidage } = await import('../src/lib/guidage-serveur');

const source = (chemin: string): string => readFileSync(resolve(__dirname, '..', chemin), 'utf8');
const migration = (nom: string): string =>
  readFileSync(resolve(__dirname, '..', '..', '..', 'supabase', 'migrations', nom), 'utf8');

const ID = 'aaaaaaaa-0000-4000-8000-000000000155';
const AUTRE = 'aaaaaaaa-0000-4000-8000-000000000156';
const MOI = { id: 'aaaaaaaa-0000-4000-8000-000000000157' };

const ligne = (cote: 'guide' | 'frere', etat = 'accepte', id = ID) => [
  { id, cote, etat, clos_par_moi: false, autre: AUTRE, prenom: 'Ines', nom: 'Guidée', a_photo: false },
];
const PAGE = [
  { type: TYPE_META, timestamp: 1 },
  { type: TYPE_INSTANTANE, timestamp: 2 },
];

const poster = (chemin: string, corps: unknown) =>
  new Request(`http://localhost${chemin}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
  });
const lireEcran = (chemin: string) => new Request(`http://localhost${chemin}/ecran?id=${ID}&apres=0&incarnation=`);

beforeEach(() => {
  base.utilisateur = MOI;
  base.reponses = {};
  base.appels = [];
  viderLeRelais();
});

describe('guidage : deux espaces, les mêmes écrans', () => {
  it('donne à chaque espace ses routes, son nom et sa photo', () => {
    const { accompagnants, emploi } = ESPACES_DE_GUIDAGE;
    expect(accompagnants.adresse).toBe('/api/accompagnants/guidage');
    expect(emploi.adresse).toBe('/api/guidage');
    expect([accompagnants.nom, emploi.nom]).toEqual(['Accompagnants', 'Emploi']);

    const frere: FrereAGuider = { profil_id: 'p-1', prenom: 'Ines', nom: 'G', a_photo: true, occupe: false };
    // ACCOMPAGNANTS : la photo de la commission, rangée par compte.
    expect(accompagnants.photo(frere)).toBe('/api/accompagnants/photo/p-1');
    // EMPLOI : la photo de la fiche de référent — rien sans fiche, même si la base dit « photo ».
    expect(emploi.photo(frere)).toBeNull();
    expect(emploi.photo({ ...frere, referent_id: 'r-9' })).toBe('/espace/referents/r-9/photo');
    for (const espace of [accompagnants, emploi]) {
      expect(espace.photo({ ...frere, a_photo: false, referent_id: 'r-9' }), espace.code).toBeNull();
    }
  });

  it('les trois écrans prennent leurs routes et leur nom de l’espace, sans adresse en dur', () => {
    const PARTAGE = source('src/components/accompagnants/guidage/EcranPartage.tsx');
    const ONGLET = source('src/components/accompagnants/guidage/OngletGuider.tsx');
    const MIROIR = source('src/components/accompagnants/guidage/MiroirDEcran.tsx');
    for (const [nom, ecran] of Object.entries({ PARTAGE, ONGLET, MIROIR })) {
      expect(ecran, nom).not.toContain('/api/accompagnants/guidage');
      expect(ecran, nom).not.toContain('/api/guidage');
    }
    // Sans précision, c'est ACCOMPAGNANTS : ses écrans n'ont pas eu à changer.
    expect(PARTAGE).toContain("export default function EcranPartage({ espace = 'accompagnants' }");
    expect(ONGLET).toContain("export default function OngletGuider({ espace = 'accompagnants' }");
    const ACCUEIL = source('src/components/accompagnants/AccueilAccompagnants.tsx');
    expect(ACCUEIL).toContain('<OngletGuider />');
    expect(ACCUEIL).toContain('<EcranPartage />');
    // Le frère lit le nom de SON espace avant d'accepter ; le guide, celui où le frère n'est plus.
    expect(PARTAGE).toContain('dans l’espace {nomDeLEspace} lui sera visible');
    expect(ONGLET).toContain('n’affiche plus l’espace {lieu.nom}');
    // Le miroir lit et désigne sous l'adresse qu'on lui donne.
    expect(ONGLET).toContain('<MiroirDEcran id={partage.id} quand={duMiroir} adresse={adresse} />');
    expect(MIROIR).toContain('`${adresse}/ecran?id=');
    expect(MIROIR).toContain('fetch(`${adresse}/repere`');
  });

  it('chaque fichier de route sert son espace, et lui seul', () => {
    const ROUTES = ['route.ts', 'freres/route.ts', 'ecran/route.ts', 'repere/route.ts'];
    for (const [racine, espace, autre] of [
      ['src/app/api/accompagnants/guidage', 'accompagnants', 'emploi'],
      ['src/app/api/guidage', 'emploi', 'accompagnants'],
    ]) {
      for (const fichier of ROUTES) {
        const route = source(`${racine}/${fichier}`);
        expect(route, `${racine}/${fichier}`).toContain(`routesDuGuidage('${espace}')`);
        expect(route, `${racine}/${fichier}`).not.toContain(`routesDuGuidage('${autre}')`);
        // Sous la session, donc sous la RLS : jamais la clé de service.
        expect(route, `${racine}/${fichier}`).not.toContain('supabaseAdmin');
      }
    }
  });

  it('chaque espace appelle ses propres fonctions, qui existent dans sa migration', async () => {
    const MIGRATIONS = {
      accompagnants: migration('0150_guidage_des_accompagnants.sql'),
      emploi: migration('0155_guidage_dans_emploi.sql'),
    };
    for (const espace of ['accompagnants', 'emploi'] as const) {
      base.appels = [];
      const routes = routesDuGuidage(espace);
      await routes.lireLEtat(new Request('http://localhost/x?regarde=1'));
      await routes.listerLesFreres();
      await routes.faireUnGeste(poster('/x', { geste: 'demander', frere: AUTRE }));
      await routes.faireUnGeste(poster('/x', { geste: 'repondre', id: ID, accepte: true }));
      await routes.faireUnGeste(poster('/x', { geste: 'terminer' }));
      const noms = [...new Set(base.appels.map((a) => a.nom))].sort();
      expect(noms, espace).toEqual(
        ['guidage', 'freres_a_guider', 'demander_guidage', 'repondre_guidage', 'terminer_guidage']
          .map((n) => `${espace}_${n}`)
          .sort(),
      );
      for (const nom of noms) {
        expect(MIGRATIONS[espace], nom).toContain(`create or replace function public.${nom}(`);
        expect(MIGRATIONS[espace === 'emploi' ? 'accompagnants' : 'emploi'], nom).not.toContain(`public.${nom}(`);
      }
    }
  });
});

describe('guidage : les routes, pour l’un comme pour l’autre', () => {
  const emploi = routesDuGuidage('emploi');
  const accompagnants = routesDuGuidage('accompagnants');

  it('sans session : 401, et la base n’est pas interrogée', async () => {
    base.utilisateur = null;
    const reponses = await Promise.all([
      emploi.lireLEtat(new Request('http://localhost/api/guidage')),
      emploi.faireUnGeste(poster('/api/guidage', { geste: 'terminer' })),
      emploi.listerLesFreres(),
      emploi.deposerLEcran(poster('/api/guidage/ecran', { id: ID, evenements: PAGE })),
      emploi.lireLEcran(lireEcran('/api/guidage')),
      emploi.poserUnRepere(poster('/api/guidage/repere', { id: ID, noeud: 4, fx: 0.5, fy: 0.5, entier: true })),
    ]);
    expect(reponses.map((r) => r.status)).toEqual([401, 401, 401, 401, 401, 401]);
    expect(base.appels).toEqual([]);
  });

  it('dans le code, la session précède la base, qui précède le relais — et jamais la clé de service', () => {
    const SERVEUR = source('src/lib/guidage-serveur.ts');
    expect(SERVEUR).not.toContain('supabaseAdmin');
    const corps = (nom: string, suivante?: string) =>
      SERVEUR.slice(
        SERVEUR.indexOf(`async function ${nom}(`),
        suivante ? SERVEUR.indexOf(`async function ${suivante}(`) : undefined,
      );
    for (const [nom, suivante, relais] of [
      ['deposerLEcran', 'lireLEcran', 'deposer(ecranDe(guidage.id)'],
      ['lireLEcran', 'poserUnRepere', 'lire(ecranDe(guidage.id)'],
      ['poserUnRepere', undefined, 'designer(ecranDe(guidage.id)'],
    ] as const) {
      const c = corps(nom, suivante);
      const session = c.indexOf('supabase.auth.getUser()');
      const droit = c.indexOf('supabase.rpc(f.guidage');
      expect(session, nom).toBeGreaterThan(0);
      expect(droit, nom).toBeGreaterThan(session);
      expect(c.indexOf(relais), nom).toBeGreaterThan(droit);
    }
  });

  it('le frère dépose, le guide lit — dans le même espace', async () => {
    base.reponses.emploi_guidage = { data: ligne('frere') };
    const depot = await emploi.deposerLEcran(poster('/api/guidage/ecran', { id: ID, evenements: PAGE }));
    expect(depot.status).toBe(200);
    expect(await depot.json()).toMatchObject({ instantane: false, repere: null });
    // Le frère donne son signe de vie, pas celui du guide.
    expect(base.appels.at(-1)).toEqual({ nom: 'emploi_guidage', args: { je_regarde: false } });

    base.reponses.emploi_guidage = { data: ligne('guide') };
    const lecture = await emploi.lireLEcran(lireEcran('/api/guidage'));
    expect(lecture.status).toBe(200);
    expect((await lecture.json()).evenements).toHaveLength(2);
    // Le guide regarde : son signe de vie part avec la lecture.
    expect(base.appels.at(-1)).toEqual({ nom: 'emploi_guidage', args: { je_regarde: true } });
  });

  it('chacun son côté : le guide ne dépose pas, le frère ne lit pas et ne désigne pas', async () => {
    const repere = { id: ID, noeud: 4, fx: 0.5, fy: 0.5, entier: true };
    base.reponses.emploi_guidage = { data: ligne('guide') };
    expect((await emploi.deposerLEcran(poster('/api/guidage/ecran', { id: ID, evenements: PAGE }))).status).toBe(409);

    base.reponses.emploi_guidage = { data: ligne('frere') };
    expect((await emploi.lireLEcran(lireEcran('/api/guidage'))).status).toBe(409);
    expect((await emploi.poserUnRepere(poster('/api/guidage/repere', repere))).status).toBe(409);

    // Ni un guidage seulement demandé, ni celui de quelqu'un d'autre.
    base.reponses.emploi_guidage = { data: ligne('guide', 'demande') };
    expect((await emploi.lireLEcran(lireEcran('/api/guidage'))).status).toBe(409);
    base.reponses.emploi_guidage = { data: ligne('guide', 'accepte', AUTRE) };
    expect((await emploi.lireLEcran(lireEcran('/api/guidage'))).status).toBe(409);
    base.reponses.emploi_guidage = { data: [] };
    expect((await emploi.poserUnRepere(poster('/api/guidage/repere', repere))).status).toBe(409);
  });

  it('un écran d’EMPLOI n’est jamais rendu dans ACCOMPAGNANTS, même sous le même identifiant', async () => {
    base.reponses.emploi_guidage = { data: ligne('frere') };
    await emploi.deposerLEcran(poster('/api/guidage/ecran', { id: ID, evenements: PAGE }));

    // Le même identifiant, guide accepté… dans l'autre commission.
    base.reponses.accompagnants_guidage = { data: ligne('guide') };
    const ailleurs = await accompagnants.lireLEcran(lireEcran('/api/accompagnants/guidage'));
    expect(ailleurs.status).toBe(200);
    expect(await ailleurs.json()).toMatchObject({ incarnation: null, evenements: [] });
    // Et un repère posé là-bas n'arrive pas ici.
    const pose = await accompagnants.poserUnRepere(
      poster('/api/accompagnants/guidage/repere', { id: ID, noeud: 4, fx: 0.5, fy: 0.5, entier: true }),
    );
    expect((await pose.json()).pose).toBe(false);
  });

  it('le repère du guide arrive au frère avec son envoi d’écran, une seule fois', async () => {
    base.reponses.emploi_guidage = { data: ligne('frere') };
    await emploi.deposerLEcran(poster('/api/guidage/ecran', { id: ID, evenements: PAGE }));

    base.reponses.emploi_guidage = { data: ligne('guide') };
    const pose = await emploi.poserUnRepere(
      poster('/api/guidage/repere', { id: ID, noeud: 12, fx: 0.25, fy: 0.75, entier: true }),
    );
    expect((await pose.json()).pose).toBe(true);

    base.reponses.emploi_guidage = { data: ligne('frere') };
    const envoi = await emploi.deposerLEcran(poster('/api/guidage/ecran', { id: ID, evenements: [] }));
    const { repere } = await envoi.json();
    expect(repere).toMatchObject({ noeud: 12, fx: 0.25, fy: 0.75, entier: true });
    const suivant = await emploi.deposerLEcran(
      poster('/api/guidage/ecran', { id: ID, evenements: [], repere_vu: repere.numero }),
    );
    expect((await suivant.json()).repere).toBeNull();
  });

  it('dit pourquoi une demande ne part pas, sans rien révéler de plus', async () => {
    const demander = () => emploi.faireUnGeste(poster('/api/guidage', { geste: 'demander', frere: AUTRE }));
    for (const [code, statut, mot] of [
      ['42501', 403, 'ne pouvez pas guider'],
      ['55000', 409, 'plus connecté'],
      ['23505', 409, 'déjà en cours'],
      ['XX000', 400, 'Réessayez'],
    ] as const) {
      base.reponses.emploi_demander_guidage = { error: { code } };
      const r = await demander();
      expect(r.status, code).toBe(statut);
      expect((await r.json()).erreur, code).toContain(mot);
    }
    expect((await emploi.faireUnGeste(poster('/api/guidage', { geste: 'prendre-la-main' }))).status).toBe(400);
  });

  it('arrêter vide du relais l’écran de ce guidage', async () => {
    base.reponses.emploi_guidage = { data: ligne('frere') };
    await emploi.deposerLEcran(poster('/api/guidage/ecran', { id: ID, evenements: PAGE }));
    await emploi.faireUnGeste(poster('/api/guidage', { geste: 'terminer' }));
    expect(base.appels.map((a) => a.nom)).toContain('emploi_terminer_guidage');

    base.reponses.emploi_guidage = { data: ligne('guide') };
    const lecture = await emploi.lireLEcran(lireEcran('/api/guidage'));
    expect(await lecture.json()).toMatchObject({ incarnation: null, evenements: [] });
  });
});

describe('guider un frère, dans EMPLOI', () => {
  const MIGRATION = migration('0155_guidage_dans_emploi.sql');

  it('a son entrée en fin de famille Admin, que seule l’administration voit', () => {
    // Rangée d'abord dans Pilotage, passée dans Admin le même jour, à la demande.
    const admin = FAMILLES.find((f) => f.nom === 'Admin')!;
    expect(admin.rolesAutorises).toEqual(['admin']);
    const derniere = admin.entrees[admin.entrees.length - 1];
    expect(derniere).toEqual({ libelle: 'Guider un frère', vers: ADRESSE_GUIDER_DANS_EMPLOI });
    // Nulle part ailleurs : une seule porte.
    const portes = FAMILLES.filter((f) => f.entrees.some((e) => e.vers === ADRESSE_GUIDER_DANS_EMPLOI));
    expect(portes.map((f) => f.nom)).toEqual(['Admin']);
    // Un référent ne guide personne : la porte ne lui est pas montrée.
    const duReferent = famillesDuRole('referent').flatMap((f) => f.entrees.map((e) => e.vers));
    expect(duReferent).not.toContain(ADRESSE_GUIDER_DANS_EMPLOI);
    const deLAdministration = famillesDuRole('admin').flatMap((f) => f.entrees.map((e) => e.vers));
    expect(deLAdministration).toContain(ADRESSE_GUIDER_DANS_EMPLOI);
    // Pilotage retrouve ses deux entrées d'avant.
    expect(FAMILLES.find((f) => f.nom === 'Pilotage')!.entrees.map((e) => e.libelle)).toEqual([
      'Tableau de bord',
      'Bilan',
    ]);
  });

  it('l’écran est réservé à l’administration, et c’est celui d’ACCOMPAGNANTS', () => {
    const PAGE_GUIDER = source('src/app/espace/guider/page.tsx');
    const profil = PAGE_GUIDER.indexOf('await exigerProfil()');
    const garde = PAGE_GUIDER.indexOf("if (profil.role !== 'admin') redirect(accueilDuRole(profil.role));");
    const ecran = PAGE_GUIDER.indexOf('<OngletGuider espace="emploi" />');
    expect(profil).toBeGreaterThan(0);
    expect(garde).toBeGreaterThan(profil);
    expect(ecran).toBeGreaterThan(garde);
    // La règle est dans la base, pas dans l'écran : un administrateur d'EMPLOI, personne d'autre.
    const regle = MIGRATION.slice(
      MIGRATION.indexOf('function public.peut_guider_dans_emploi('),
      MIGRATION.indexOf('comment on function public.peut_guider_dans_emploi'),
    );
    expect(regle).toContain("p.id = le_guide and p.role = 'admin'");
    expect(regle).toContain("c.commission = 'emploi'");
    expect(regle).toContain('le_guide <> le_frere');
    expect(regle).toContain('public.est_frere_d_emploi(le_frere)');
  });

  it('la demande arrive sur tous les écrans de l’espace — jamais chez un candidat', () => {
    const COQUILLE = source('src/app/espace/layout.tsx');
    const candidat = COQUILLE.indexOf("if (profil.role === 'chercheur') {");
    const sorti = COQUILLE.indexOf('return <>{children}</>;');
    const partage = COQUILLE.indexOf('<EcranPartage espace="emploi" />');
    // Le candidat est sorti de la coquille avant qu'elle ne pose la fenêtre de demande.
    expect(candidat).toBeGreaterThan(0);
    expect(sorti).toBeGreaterThan(candidat);
    expect(partage).toBeGreaterThan(sorti);
    expect(COQUILLE.match(/<EcranPartage /g)).toHaveLength(1);
  });

  it('garde les délais d’ACCOMPAGNANTS : les écrans et l’aide les disent pour les deux', () => {
    const ACCOMPAGNANTS = migration('0150_guidage_des_accompagnants.sql');
    for (const delai of [
      "g.demande_le < now() - interval '2 minutes'",
      "g.vu_guide_le < now() - interval '90 seconds'",
      "g.vu_frere_le < now() - interval '2 minutes'",
      "g.clos_le > now() - interval '20 seconds'",
    ]) {
      expect(ACCOMPAGNANTS, delai).toContain(delai);
      expect(MIGRATION, delai).toContain(delai);
    }
    // « Connecté » : la présence d'EMPLOI, celle de « Aussi en ligne » (0058).
    expect(MIGRATION).toContain("coalesce(p.vu_le, p.connecte_depuis) > now() - interval '2 minutes'");
  });

  it('garde la trace d’un écran regardé, et rien de l’écran lui-même', () => {
    // Douze mois pour un guidage accepté, un jour pour ce qui n'a rien montré.
    expect(MIGRATION).toContain("(g.accepte_le is null and g.clos_le < now() - interval '1 day')");
    expect(MIGRATION).toContain("or g.clos_le < now() - interval '12 months'");
    // La table est fermée : ni policy, ni droit pour le navigateur.
    expect(MIGRATION).toContain('alter table public.guidage_emploi enable row level security;');
    expect(MIGRATION).toContain('revoke all on public.guidage_emploi from public, anon, authenticated;');
    expect(MIGRATION).not.toMatch(/create policy/i);
    // Aucune colonne ne peut recevoir un écran : des identifiants, un état, des instants.
    const table = MIGRATION.slice(
      MIGRATION.indexOf('create table if not exists public.guidage_emploi ('),
      MIGRATION.indexOf('comment on table public.guidage_emploi'),
    );
    expect(table).not.toMatch(/\b(jsonb?|bytea)\b/);
    expect(table.match(/\btext\b/g)).toHaveLength(1); // `etat`, borné par sa contrainte
  });

  it('pose la fenêtre de demande dans l’atelier d’EMPLOI, sans les mesures d’ACCOMPAGNANTS', () => {
    const STYLES = source('src/app/globals.css');
    const debut = STYLES.indexOf('.atelier > .accompagnants-partage {');
    expect(debut).toBeGreaterThan(STYLES.indexOf('.accompagnants-partage {'));
    const regle = STYLES.slice(debut, STYLES.indexOf('}', debut));
    // `--chat-bord` et `--chat-taille` n'existent que dans l'espace ACCOMPAGNANTS.
    expect(regle).not.toContain('--chat-');
    expect(regle).toContain('left: calc(13.5rem + 20px');
    // Sur un téléphone : au-dessus de la barre d'onglets.
    const telephone = STYLES.slice(STYLES.indexOf('.atelier > .accompagnants-partage {', debut + 1));
    expect(telephone.slice(0, telephone.indexOf('}'))).toContain('bottom: calc(var(--onglets-h) + 8px)');
  });
});
