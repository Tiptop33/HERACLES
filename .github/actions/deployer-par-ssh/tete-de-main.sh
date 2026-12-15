#!/usr/bin/env bash
# Le commit que ce run a vérifié est-il encore celui que le serveur mettrait en
# ligne ?
#
# Le serveur ne reçoit de ce workflow ni fichier, ni commande, ni nom de
# commit : sa clé ne lance qu'un lanceur sans argument, qui va chercher la tête
# de `main` sur GitHub (infra/essai/preparer-deploiement.sh). C'est voulu, et
# cela reste. Mais un run, lui, a vérifié UN commit — `GITHUB_SHA`. Si `main`
# avance pendant qu'il vérifie, le serveur met en ligne autre chose que ce qui
# vient d'être éprouvé.
#
# Ce script compare donc les deux, et répond dans `$GITHUB_OUTPUT` :
#
#   mettre_en_ligne   « true » ou « false »
#   tete              le commit en tête de `main` à cet instant
#   depassee_par      ce même commit, seulement quand il interdit de déployer
#
# Trois cas :
#
#   1. la tête EST le commit vérifié — on déploie ;
#
#   2. la tête est un autre commit, mais ce qui les sépare ne touche que des
#      fichiers que le workflow ne vérifie pas (ses `paths-ignore` : `docs/**`
#      et `**/*.md`) — on déploie aussi. Une poussée de cette sorte ne
#      déclenche aucun run : si celui-ci passait son tour, plus personne ne
#      mettrait en ligne le code qu'il vient de vérifier. Le serveur prendra
#      la tête, c'est-à-dire ce code-là, plus de la documentation ;
#
#   3. la tête diffère par autre chose — on ne déploie PAS. Ce serait mettre
#      en ligne du code que ce run n'a pas vérifié. La poussée qui a fait
#      avancer `main` a son propre run : c'est lui qui vérifie, puis déploie.
#
# Dans le doute, on ne déploie pas : si GitHub ne répond pas, ou si la
# comparaison échoue, le script sort en erreur sans avoir répondu « true ».
#
# Il se joue deux fois par run : dans le travail « Tête de main », puis dans
# chaque tentative, juste avant sa session SSH. Il s'éprouve sans GitHub, sur
# des dépôts jetables : `tete-de-main.test.sh`, juste à côté.

set -euo pipefail

# La branche que le lanceur du serveur met en ligne — la même que `BRANCHE`
# dans infra/essai/preparer-deploiement.sh.
BRANCHE=main

# Réglables, pour que les tests n'aient pas à attendre.
ESSAIS="${TETE_ESSAIS:-3}"
PAUSE="${TETE_PAUSE:-5}"

VERIFIE="${GITHUB_SHA:?GITHUB_SHA manque : ce script se lance depuis un run.}"
: "${GITHUB_OUTPUT:?GITHUB_OUTPUT manque : ce script se lance depuis un run.}"

court() { printf '%.7s' "$1"; }

# $1 : « true » ou « false ».
repondre() {
  {
    echo "mettre_en_ligne=$1"
    echo "tete=$tete"
    if [[ "$1" == false ]]; then
      echo "depassee_par=$tete"
    else
      echo "depassee_par="
    fi
  } >> "$GITHUB_OUTPUT"
}

# ————— La tête de main, telle que GitHub la donne à cet instant —————
#
# `git fetch` plutôt que l'API : c'est le geste que fera le serveur, à la même
# adresse. Et il rapporte le commit lui-même, dont on a besoin pour comparer.
#
# Un seul commit (`--depth=1`) : la copie de travail d'un run n'en a qu'un, et
# il n'en faut pas plus pour comparer deux arbres.
recuperer() {
  # Soixante secondes au plus : une connexion qui pend ne doit pas tenir la
  # place d'un déploiement. (`timeout` manque sur un Mac — d'où le détour.)
  if command -v timeout >/dev/null 2>&1; then
    timeout 60 git fetch --quiet --no-tags --depth=1 origin "refs/heads/$BRANCHE"
  else
    git fetch --quiet --no-tags --depth=1 origin "refs/heads/$BRANCHE"
  fi
}

tete=''
for (( essai = 1; essai <= ESSAIS; essai++ )); do
  if recuperer; then
    tete="$(git rev-parse --verify --quiet 'FETCH_HEAD^{commit}' || true)"
    break
  fi
  if (( essai < ESSAIS )); then
    echo "GitHub n'a pas donné la tête de $BRANCHE (essai $essai sur $ESSAIS) — nouvel essai dans $PAUSE s."
    sleep "$PAUSE"
  fi
done

if [[ ! "$tete" =~ ^[0-9a-f]{40,64}$ ]]; then
  echo "::error title=Tête de $BRANCHE illisible::GitHub n'a pas donné la tête de $BRANCHE, après $ESSAIS essais. Impossible de savoir si le commit vérifié ($(court "$VERIFIE")) est encore celui que le serveur mettrait en ligne : rien n'est déployé."
  exit 1
fi

# ————— 1. La tête est le commit vérifié —————
if [[ "$tete" == "$VERIFIE" ]]; then
  echo "$BRANCHE est à $(court "$tete") : c'est le commit que ce run a vérifié."
  repondre true
  exit 0
fi

# ————— Un autre commit : qu'est-ce qui les sépare ? —————
#
# On compare les deux ARBRES, et non l'historique : peu importe par quel chemin
# `main` est arrivée là — fusion, retour en arrière, poussée forcée. Seul
# compte ce qui diffère entre ce qui a été vérifié et ce qui serait mis en
# ligne.
#
# `--no-renames` : un fichier déplacé de l'application vers `docs/` doit
# apparaître sous ses DEUX noms. Sans cela, on ne verrait que le nouveau, et
# le départ d'un fichier de l'application passerait pour de la documentation.
#
# La liste va dans un fichier, et non dans un tube : si `git diff` échoue, le
# script s'arrête ici. Lu au fil d'un tube, un échec passerait pour « rien ne
# les sépare » — et l'on déploierait à tort.
liste="$(mktemp)"
trap 'rm -f "$liste"' EXIT
git diff --no-renames --name-only -z "$VERIFIE" "$tete" > "$liste"

# Ce que le workflow ne vérifie pas. CES DEUX MOTIFS DOIVENT DIRE LA MÊME CHOSE
# que les `paths-ignore` de deployer-essai.yml — `docs/**` et `**/*.md` ; le
# test s'en assure. S'ils en ignoraient moins que le workflow, une poussée que
# GitHub tient pour de la documentation bloquerait ici la mise en ligne, sans
# qu'aucun run ne vienne jamais la reprendre.
a_verifier=()
while IFS= read -r -d '' fichier; do
  case "$fichier" in
    docs/* | *.md) ;;
    *) a_verifier+=("$fichier") ;;
  esac
done < "$liste"

# ————— 2. Seule de la documentation les sépare —————
if (( ${#a_verifier[@]} == 0 )); then
  echo "$BRANCHE est passée à $(court "$tete"), mais rien de ce que ce workflow vérifie n'a changé"
  echo "depuis $(court "$VERIFIE") : seulement de la documentation (docs/**, **/*.md), dont la"
  echo "poussée ne déclenche aucun run. C'est donc à ce run de mettre en ligne."
  repondre true
  exit 0
fi

# ————— 3. Du code que ce run n'a pas vérifié —————
echo "$BRANCHE est à $(court "$tete") ; ce run a vérifié $(court "$VERIFIE")."
echo "Ce qui les sépare, et que ce run n'a pas vérifié — ${#a_verifier[@]} fichier(s) :"
# `%q` : un nom de fichier vient du dépôt, et ne doit pas pouvoir écrire une
# ligne que le runner prendrait pour une commande.
printf '  - %q\n' "${a_verifier[@]:0:20}"
if (( ${#a_verifier[@]} > 20 )); then
  echo "  … et $(( ${#a_verifier[@]} - 20 )) autre(s)"
fi
echo "Rien n'est mis en ligne d'ici : le serveur prendrait $(court "$tete"), pas le commit vérifié."
repondre false
