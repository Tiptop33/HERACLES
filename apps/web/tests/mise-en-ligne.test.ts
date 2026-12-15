import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// ---------------------------------------------------------------------------
// La mise en ligne (infra/essai/mettre-a-jour.sh) ne tourne pour de bon que sur
// le serveur, après une fusion : rien ne la joue avant, et elle ne s'essaie pas
// contre le site en service. Ce qui est tenu ici, c'est l'ordre de ses gestes —
// lui qui décide si le site est coupé pendant la construction de l'image, et
// s'il le reste quand elle échoue (docs/deploiement.md, « L'image se construit
// avant tout arrêt »).
// ---------------------------------------------------------------------------

describe('la mise en ligne construit avant d’arrêter', () => {
  const depot = join(__dirname, '..', '..', '..');
  const script = readFileSync(join(depot, 'infra/essai/mettre-a-jour.sh'), 'utf8');
  // Ce qui s'exécute : ni les commentaires, ni les lignes vides.
  const gestes = script
    .split('\n')
    .map((ligne) => ligne.trim())
    .filter((ligne) => ligne !== '' && !ligne.startsWith('#'));
  const rang = (motif: string) => gestes.findIndex((ligne) => ligne.includes(motif));

  it('tout ce qui touche au conteneur de l’application passe par la même commande', () => {
    // Un seul appel à la composition de l'application, dans `application()` : un
    // `down` écrit à part, plus haut, échapperait aux contrôles qui suivent.
    expect(gestes.filter((ligne) => ligne.includes('infra/docker-compose.prod.yml'))).toEqual([
      '-f infra/docker-compose.prod.yml -p "$PROJET-web" "$@" )',
    ]);
    expect(rang('application() {')).toBeGreaterThan(-1);
  });

  it('l’image est construite avant que l’ancien conteneur ne soit enlevé', () => {
    const construire = rang('if ! application build; then');
    const arreter = rang('application down --remove-orphans');
    const demarrer = rang('if ! application up -d; then');
    expect(construire).toBeGreaterThan(-1);
    expect(arreter).toBeGreaterThan(construire);
    expect(demarrer).toBeGreaterThan(arreter);
    // Aucun autre arrêt, nulle part : ni avant la construction, ni ailleurs.
    expect(gestes.filter((ligne) => /\bapplication (down|stop|rm|kill)\b/.test(ligne))).toHaveLength(1);
  });

  it('une construction qui échoue arrête le script avant tout arrêt, et le dit', () => {
    const echec = script.slice(script.indexOf('if ! application build; then'), script.indexOf('application down --remove-orphans'));
    expect(echec).toContain('Rien n\'a été arrêté : l\'application tourne encore sur l\'ancienne version.');
    // Le `exit 1` qui ferme le bloc : rien ne continue vers le `down`.
    expect(echec).toMatch(/\n {2}exit 1\nfi\n/);
  });

  it('le démarrage ne reconstruit pas : la coupure se limite au remplacement du conteneur', () => {
    expect(gestes.filter((ligne) => ligne.includes('--build'))).toEqual([]);
  });

  it('les deux précautions contre les conteneurs renommés précèdent toujours le démarrage', () => {
    const arreter = rang('application down --remove-orphans');
    const balayer = rang('index($2, "_" attendu)');
    const demarrer = rang('if ! application up -d; then');
    expect(balayer).toBeGreaterThan(arreter);
    expect(demarrer).toBeGreaterThan(balayer);
  });

  it('la vérification finale vient après le démarrage', () => {
    expect(rang('l\'application répond (HTTP 200 sur /connexion)')).toBeGreaterThan(rang('if ! application up -d; then'));
  });
});
