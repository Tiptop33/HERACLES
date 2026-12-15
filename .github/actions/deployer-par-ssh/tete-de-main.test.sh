#!/usr/bin/env bash
# Éprouve tete-de-main.sh sans GitHub, sur des dépôts jetables.
#
#   ./.github/actions/deployer-par-ssh/tete-de-main.test.sh
#
# Ce script-là décide si un run met en ligne. Il ne tourne pour de bon qu'après
# une fusion — une pull request ne déploie rien. Sans ce test, il arriverait
# sur `main` sans avoir jamais été joué.
#
# Chaque cas fabrique son « GitHub » (un dépôt nu), un auteur qui y pousse, et
# la copie de travail d'un run : un seul commit, HEAD détachée, comme en laisse
# `actions/checkout`. Puis `main` bouge, ou pas, et l'on regarde ce que le
# script répond.

set -euo pipefail

ici="$(cd "$(dirname "$0")" && pwd)"
script="$ici/tete-de-main.sh"
workflow="$ici/../../workflows/deployer-essai.yml"

racine="$(mktemp -d)"
trap 'rm -rf "$racine"' EXIT

# Rien de la machine qui lance le test n'entre ici : ni identité, ni signature
# des commits, ni réglage global de git.
export GIT_CONFIG_GLOBAL=/dev/null
export GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=Essai GIT_AUTHOR_EMAIL=essai@example.org
export GIT_COMMITTER_NAME=Essai GIT_COMMITTER_EMAIL=essai@example.org
# Quand GitHub ne répond pas, le script réessaie : ici, sans attendre.
export TETE_PAUSE=0

numero=0
cas='' github='' auteur='' run='' verifie='' sortie='' code=0

# $1 : le chemin, $2 : le contenu.
ecrire() {
  mkdir -p "$auteur/$(dirname "$1")"
  printf '%s\n' "$2" > "$auteur/$1"
}

# $1 : le message du commit.
pousser() {
  git -C "$auteur" add -A
  git -C "$auteur" commit --quiet -m "$1"
  git -C "$auteur" push --quiet origin HEAD:main
}

# Un nouveau cas : son « GitHub », avec un premier commit qui ressemble au dépôt.
nouveau_cas() {
  numero=$(( numero + 1 ))
  cas="$racine/cas-$numero"
  github="$cas/github.git"
  auteur="$cas/auteur"
  run="$cas/run"
  mkdir -p "$cas"
  git init --quiet --bare --initial-branch=main "$github"
  git init --quiet --initial-branch=main "$auteur"
  git -C "$auteur" remote add origin "file://$github"
  ecrire apps/web/src/page.tsx 'export default function Page() { return null; }'
  ecrire supabase/migrations/0001_profil.sql 'select 1;'
  ecrire docs/deploiement.md '# Mettre en ligne'
  ecrire README.md '# HERACLES'
  pousser 'Premier commit'
}

tete_de_github() { git -C "$github" rev-parse refs/heads/main; }

# La copie de travail du run, prise à la tête de `main` telle qu'elle est
# maintenant : c'est le commit que ce run « vérifie ».
copie_du_run() {
  git clone --quiet --depth=1 --branch main "file://$github" "$run"
  git -C "$run" checkout --quiet --detach
  verifie="$(git -C "$run" rev-parse HEAD)"
}

# Joue le script comme le fait un run : dans sa copie, avec son commit.
# $1, facultatif : un autre commit vérifié que celui de la copie.
jouer() {
  sortie="$cas/sortie"
  : > "$sortie"
  code=0
  ( cd "$run" && GITHUB_SHA="${1:-$verifie}" GITHUB_OUTPUT="$sortie" bash "$script" ) \
    > "$cas/journal" 2>&1 || code=$?
}

reponse() { sed -n "s/^$1=//p" "$sortie" | tail -n 1; }

echec() {
  echo
  echo "ÉCHEC — $1"
  echo "  $2"
  echo "  Ce que le script a dit :"
  sed 's/^/    /' "$cas/journal"
  exit 1
}

# $1 : l'intitulé du cas ; $2 : « true » si le run doit mettre en ligne.
constater() {
  local intitule="$1" attendu="$2" tete depassee=''
  tete="$(tete_de_github)"
  if [[ "$attendu" == false ]]; then
    depassee="$tete"
  fi
  [[ "$code" == 0 ]] \
    || echec "$intitule" "le script est sorti en erreur (code $code)."
  [[ "$(reponse mettre_en_ligne)" == "$attendu" ]] \
    || echec "$intitule" "mettre_en_ligne=$(reponse mettre_en_ligne), attendu : $attendu."
  [[ "$(reponse tete)" == "$tete" ]] \
    || echec "$intitule" "tete=$(reponse tete), alors que main est à $tete."
  [[ "$(reponse depassee_par)" == "$depassee" ]] \
    || echec "$intitule" "depassee_par=« $(reponse depassee_par) », attendu : « $depassee »."
  echo "  $intitule"
}

# Le script doit s'arrêter en erreur, sans avoir répondu « true ».
constater_le_refus() {
  local intitule="$1"
  [[ "$code" != 0 ]] \
    || echec "$intitule" "le script aurait dû sortir en erreur."
  [[ "$(reponse mettre_en_ligne)" != true ]] \
    || echec "$intitule" "il a répondu « true » malgré l'erreur."
  echo "  $intitule"
}

echo "Le commit vérifié et la tête de main…"

nouveau_cas
copie_du_run
jouer
constater "main n'a pas bougé : on met en ligne" true

# Le cas du 15 décembre 2026 : une seconde fusion pendant la vérification.
nouveau_cas
copie_du_run
ecrire apps/web/src/page.tsx 'export default function Page() { return 1; }'
pousser 'Une autre fusion, pendant la vérification'
jouer
constater "main a avancé par du code : on ne met rien en ligne" false

nouveau_cas
copie_du_run
ecrire docs/deploiement.md '# Mettre en ligne, corrigé'
ecrire docs/maquettes/ecran.png 'une image'
ecrire README.md '# HERACLES, corrigé'
ecrire apps/web/NOTES.md 'des notes'
ecrire .github/LISEZ-MOI.md 'des notes'
pousser 'De la documentation seulement'
jouer
constater "main n'a avancé que par de la documentation : on met en ligne quand même" true

nouveau_cas
copie_du_run
ecrire supabase/migrations/0002_suite.sql 'select 2;'
pousser 'Une migration'
ecrire docs/deploiement.md '# Et sa documentation'
pousser 'Sa documentation'
jouer
constater "du code, puis de la documentation par-dessus : on ne met rien en ligne" false

nouveau_cas
copie_du_run
ecrire apps/web/src/page.tsx 'une erreur'
pousser 'Une erreur'
ecrire apps/web/src/page.tsx 'export default function Page() { return null; }'
pousser 'Son retrait'
jouer
constater "du code, puis son retrait — l'arbre est redevenu le même : on met en ligne" true

nouveau_cas
ancienne="$(tete_de_github)"
ecrire apps/web/src/nouveau.ts 'export const n = 1;'
pousser 'Un commit qui sera retiré'
copie_du_run
git -C "$auteur" push --quiet --force origin "$ancienne:main"
jouer
constater "main est revenue en arrière (poussée forcée) : on ne met rien en ligne" false

# Sans `--no-renames`, ce déplacement ne montrerait que son nouveau nom.
nouveau_cas
copie_du_run
git -C "$auteur" mv supabase/migrations/0001_profil.sql docs/0001_profil.sql
pousser 'Une migration rangée dans docs/'
jouer
constater "un fichier quitte le code pour docs/ : on ne met rien en ligne" false

nouveau_cas
copie_du_run
ecrire 'docs/été 2026 — relevé.md' 'des notes'
pousser 'Un nom à espaces et à accents, dans la documentation'
jouer
constater "un nom à espaces et à accents, dans la documentation : on met en ligne" true

nouveau_cas
copie_du_run
ecrire 'apps/web/src/fiche du candidat é.ts' 'export {};'
pousser 'Un nom à espaces et à accents, dans le code'
jouer
constater "un nom à espaces et à accents, dans le code : on ne met rien en ligne" false

nouveau_cas
copie_du_run
ecrire apps/docs/guide.ts 'export {};'
pousser 'Un dossier docs/ ailleurs'
jouer
constater "un dossier docs/ ailleurs qu'à la racine n'est pas de la documentation" false

nouveau_cas
copie_du_run
ecrire notes.md.bak 'des notes'
pousser 'Un .md au milieu du nom'
jouer
constater "« .md » au milieu d'un nom n'est pas de la documentation" false

echo "Dans le doute, on ne met rien en ligne…"

nouveau_cas
copie_du_run
git -C "$run" remote set-url origin "file://$cas/nulle-part.git"
jouer
constater_le_refus "GitHub ne répond pas : le script s'arrête en erreur"
grep -q 'essai 2 sur 3' "$cas/journal" \
  || echec "GitHub ne répond pas" "il n'a pas réessayé avant de renoncer."

# La comparaison elle-même échoue — ici, parce que le commit vérifié manque à
# la copie. `main` n'a avancé que par de la documentation : lu au fil d'un
# tube, cet échec passerait pour « rien ne les sépare », et l'on déploierait.
nouveau_cas
copie_du_run
ecrire docs/deploiement.md '# Autre chose'
pousser 'De la documentation'
jouer 0000000000000000000000000000000000000000
constater_le_refus "la comparaison échoue : le script s'arrête en erreur"

echo "Le script et le workflow ignorent-ils les mêmes fichiers ?"

# Le script range sous « documentation » ce que le workflow ne vérifie pas. Si
# l'un change sans l'autre, une poussée que GitHub ignore peut bloquer la mise
# en ligne sans qu'aucun run ne la reprenne.
attendu="    paths-ignore: ['docs/**', '**/*.md']"
trouves="$(grep -cE '^[[:space:]]*paths-ignore:' "$workflow" || true)"
conformes="$(grep -cFx -- "$attendu" "$workflow" || true)"
if [[ "$trouves" != 2 || "$conformes" != 2 ]]; then
  echo
  echo "ÉCHEC — les « paths-ignore » de deployer-essai.yml ne sont plus ceux que ce test connaît."
  echo "  Attendu, deux fois :$attendu"
  echo "  Reportez le changement dans le « case » de tete-de-main.sh, dans les cas"
  echo "  ci-dessus, puis ici."
  exit 1
fi
echo "  les deux « paths-ignore » sont docs/** et **/*.md, comme le « case » du script"

echo
echo "Tout est passé."
