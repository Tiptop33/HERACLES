#!/usr/bin/env bash
# Met à jour l'instance d'ESSAI déjà installée.
#
#   sudo ./infra/essai/mettre-a-jour.sh
#
# À lancer sur le VPS, depuis une copie fraîche du dépôt. C'est ce que le
# workflow GitHub Actions exécute après avoir déposé les sources — mais le
# script vit ici, dans le dépôt, pour qu'on puisse le relire, le corriger et le
# rejouer à la main le jour où le workflow ne suffit pas.
#
# Il ne fabrique aucun secret et n'en touche aucun : l'installation initiale
# reste le fait de `deployer.sh`. Celui-ci ne fait que rejouer les migrations
# et reconstruire l'application.
#
# L'ordre est fait pour que le site reste en service le plus longtemps
# possible : les migrations, puis la construction de l'image — l'ancienne
# version sert encore —, et seulement alors le remplacement du conteneur, seule
# coupure de la mise en ligne. Une migration ou une construction qui échoue
# arrête le script avant que l'application n'ait été arrêtée.

set -euo pipefail

DOSSIER=/opt/supabase-heracles-essai
PREFIXE=heracles-essai
PROJET=heracles-essai
KONG_PORT=8101
DEPOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

rouge() { printf '\033[31m%s\033[0m\n' "$*"; }
vert()  { printf '\033[32m%s\033[0m\n' "$*"; }
etape() { printf '\n\033[1m── %s\033[0m\n' "$*"; }

[[ $EUID -eq 0 ]] || { rouge "À lancer avec sudo."; exit 1; }

if [[ ! -f "$DOSSIER/.env" ]]; then
  rouge "L'instance d'essai n'est pas installée."
  echo  "Lancez d'abord : sudo ./infra/essai/deployer.sh <domaine> <domaine-api>"
  exit 1
fi

# shellcheck disable=SC1091
set -a; source "$DOSSIER/.env"; set +a

# Le nom du site se lit à deux endroits : le `.env` de la pile, pour
# l'authentification, et `.env.essai`, pour l'application, qui le fige à la
# construction. S'ils divergent, les courriels d'invitation mènent à un site
# et l'application en sert un autre — et personne n'entre plus. C'est ce
# qu'aurait fait un `.env.essai` resté à l'ancien nom après un changement de
# domaine : on s'arrête plutôt que de construire.
if [[ -f "$DEPOT/.env.essai" ]]; then
  hote() { local u="${1#*://}"; u="${u%%/*}"; printf '%s' "${u,,}"; }
  lu() { grep -m1 "^$1=" "$DEPOT/.env.essai" | cut -d= -f2- || true; }
  for paire in "SITE_URL NEXT_PUBLIC_APP_URL" "SUPABASE_PUBLIC_URL NEXT_PUBLIC_SUPABASE_URL"; do
    pile="${paire% *}"; appli="${paire#* }"
    if [[ "$(hote "${!pile:-}")" != "$(hote "$(lu "$appli")")" ]]; then
      rouge "Le nom du site diverge : $pile=${!pile:-} dans $DOSSIER/.env,"
      rouge "mais $appli=$(lu "$appli") dans $DEPOT/.env.essai."
      echo  "Rien n'a été touché. Un changement de domaine se fait avec :"
      echo  "  sudo $DEPOT/infra/essai/changer-de-domaine.sh <domaine> <domaine-api>"
      exit 1
    fi
  done
fi

etape "Pile Supabase"
# La surcharge est recalculée à partir de la composition réellement clonée : la
# liste des services de Supabase change d'une version à l'autre, et nommer un
# service absent fait échouer tout le démarrage.
#
# Elle porte aussi, le cas échéant, la déclaration à Traefik. La recalculer
# sans elle décrocherait le site à chaque mise à jour : c'est l'étiquette du
# conteneur qui le fait exister aux yeux de la façade.
TRAEFIK_ENABLE=false
if [[ -f "$DEPOT/.env.essai" ]]; then
  TRAEFIK_ENABLE="$(grep -m1 '^TRAEFIK_ENABLE=' "$DEPOT/.env.essai" | cut -d= -f2 || true)"
fi

if [[ "${TRAEFIK_ENABLE:-false}" == true ]]; then
  API="${SUPABASE_PUBLIC_URL#https://}"
  CERTRESOLVER="$(grep -m1 '^TRAEFIK_CERTRESOLVER=' "$DEPOT/.env.essai" | cut -d= -f2 || echo letsencrypt)"
  node "$DEPOT/infra/supabase/composer-surcharge.mjs" \
    "$DOSSIER/docker-compose.yml" "$PREFIXE" "$KONG_PORT" \
    "$API" "${CERTRESOLVER:-letsencrypt}" "$PREFIXE" \
    > "$DOSSIER/docker-compose.override.yml"
else
  node "$DEPOT/infra/supabase/composer-surcharge.mjs" \
    "$DOSSIER/docker-compose.yml" "$PREFIXE" "$KONG_PORT" \
    > "$DOSSIER/docker-compose.override.yml"
fi
( cd "$DOSSIER" && docker compose -p "$PROJET" up -d )

printf 'attente de la base'
for _ in $(seq 1 60); do
  docker exec "$PREFIXE-db" pg_isready -U postgres >/dev/null 2>&1 && break
  printf '.'; sleep 2
done
echo
docker exec "$PREFIXE-db" pg_isready -U postgres >/dev/null || { rouge "La base ne répond pas."; exit 1; }
vert "pile en marche"

# La base répond, mais cela ne suffit pas : le schéma `auth` n'est pas posé par
# PostgreSQL. C'est le service d'authentification qui le crée au démarrage, en
# jouant ses propres migrations — et nos migrations en dépendent dès la
# première ligne. On attend donc qu'il ait fini, et non que la base réponde.
printf 'attente du schéma auth'
for _ in $(seq 1 90); do
  presence="$(docker exec -i "$PREFIXE-db" psql -U postgres -d "$POSTGRES_DB" -tAc \
    "select count(*) from information_schema.schemata where schema_name = 'auth'" 2>/dev/null || echo 0)"
  [ "${presence// /}" = "1" ] && break
  printf '.'; sleep 2
done
echo

presence="$(docker exec -i "$PREFIXE-db" psql -U postgres -d "$POSTGRES_DB" -tAc \
  "select count(*) from information_schema.schemata where schema_name = 'auth'" 2>/dev/null || echo 0)"
if [ "${presence// /}" != "1" ]; then
  rouge "Le schéma auth n'existe toujours pas : le service d'authentification n'a pas démarré."
  echo  "Regardez pourquoi :"
  echo  "  docker logs --tail 40 $PREFIXE-auth"
  exit 1
fi
vert "schéma auth en place"


etape "Migrations"
# Rejouables par construction : `if not exists`, `create or replace`,
# `drop policy if exists`. Les repasser toutes est plus sûr que de tenir un
# registre de ce qui a déjà tourné.
for f in "$DEPOT"/supabase/migrations/*.sql; do
  printf '  %s ' "$(basename "$f")"
  if docker exec -i "$PREFIXE-db" psql -U postgres -d "$POSTGRES_DB" \
       -v ON_ERROR_STOP=1 --single-transaction -q < "$f" >/dev/null 2>&1; then
    vert "ok"
  else
    rouge "ÉCHEC"
    rouge "Rien n'a été reconstruit : l'application tourne encore sur l'ancienne version."
    echo  "Pour voir l'erreur :"
    echo  "  docker exec -i $PREFIXE-db psql -U postgres -d $POSTGRES_DB -v ON_ERROR_STOP=1 < $f"
    exit 1
  fi
done
docker exec -i "$PREFIXE-db" psql -U postgres -d "$POSTGRES_DB" -q \
  -c "notify pgrst, 'reload schema';" >/dev/null
vert "migrations jouées, cache de l'API rechargé"

etape "Application"
[[ -f "$DEPOT/.env.essai" ]] || { rouge "$DEPOT/.env.essai manque — relancez deployer.sh."; exit 1; }

# La composition de l'application, appelée chaque fois avec les mêmes réglages
# et le même projet : construire, arrêter et démarrer doivent parler de la
# même image et du même conteneur.
application() {
  ( cd "$DEPOT" && docker compose --env-file .env.essai \
      -f infra/docker-compose.prod.yml -p "$PROJET-web" "$@" )
}
port="$(grep -m1 '^WEB_PORT=' "$DEPOT/.env.essai" | cut -d= -f2 || true)"

# CONSTRUIRE D'ABORD, ARRÊTER ENSUITE.
#
# Jusqu'au 15 décembre 2026, c'était l'inverse : `compose down`, puis
# `up --build`. L'ancien conteneur était enlevé avant que l'image ne soit
# construite. Deux conséquences, sur un site en service :
#
#   · le site restait coupé pendant toute la construction — `npm ci` puis
#     `next build`, une à plusieurs minutes à chaque fusion, davantage quand
#     les dépendances changent et que leur couche n'est plus en cache ;
#
#   · une construction en échec — dépendance introuvable, erreur de
#     compilation, réseau — arrêtait le script alors que l'ancien conteneur
#     n'existait déjà plus : le site restait coupé jusqu'à ce qu'on intervienne.
#
# L'image se construit donc pendant que l'ancienne version sert encore. Si la
# construction échoue, on s'arrête là : rien n'a été arrêté.
echo "construction de l'image — rien n'est arrêté pendant ce temps"
if ! application build; then
  echo
  rouge "ÉCHEC de la construction — l'erreur est juste au-dessus."
  # On ne l'affirme pas sans regarder : après une restauration, par exemple,
  # l'application est à l'arrêt avant même que ce script ne commence.
  etat="$(curl -s -o /dev/null --max-time 10 -w '%{http_code}' "http://127.0.0.1:${port:-3003}/connexion" || true)"
  if [[ "$etat" == "200" ]]; then
    rouge "Rien n'a été arrêté : l'application tourne encore sur l'ancienne version."
  else
    rouge "Ce script n'a rien arrêté, mais l'application ne répond pas (HTTP ${etat:-aucun}) :"
    rouge "elle était déjà à l'arrêt, ou s'est arrêtée seule pendant la construction."
    echo  "  docker compose -p $PROJET-web logs --tail 50"
  fi
  echo  "Les migrations, elles, sont passées : la base est déjà celle de la nouvelle version."
  echo  "Une fois la cause corrigée, la mise en ligne se relance :"
  echo  "  sudo $DEPOT/infra/essai/mettre-a-jour.sh"
  exit 1
fi
vert "image construite"

# REMPLACER LE CONTENEUR — la seule coupure de la mise en ligne.
#
# Un déploiement interrompu au mauvais moment laisse un conteneur que Docker a
# renommé « <id>_<nom> » sans finir de le remplacer. Il garde le nom que
# Compose veut réutiliser, et le déploiement suivant s'arrête sur « container
# name is already in use » — sans que rien ne soit cassé, mais sans avancer non
# plus.
#
# Deux précautions, parce que la première n'a pas suffi :
#
#   1. `compose down` avant `up`. Compose enlève lui-même ses conteneurs, y
#      compris ceux qu'il a renommés : ils portent toujours ses étiquettes.
#      C'est ici que l'application s'arrête — et, l'image étant prête, le
#      temps d'enlever un conteneur et d'en démarrer un autre, pas davantage.
#
#   2. Un balayage des restes, au cas où l'un d'eux aurait perdu ses
#      étiquettes. On lit les noms plutôt que d'écrire un filtre : le
#      `--filter name=` de Docker n'attrapait pas ces conteneurs-là, et un
#      garde-fou qui ne mord pas vaut moins que pas de garde-fou du tout.
echo "remplacement du conteneur — l'application s'arrête quelques secondes"
arret=$SECONDS

application down --remove-orphans >/dev/null 2>&1 || true

restes="$(docker ps -a --format '{{.ID}} {{.Names}}' 2>/dev/null \
  | awk -v attendu="${PROJET}-web-web-1" \
        '$2 != attendu && index($2, "_" attendu) { print $1 }' || true)"
if [[ -n "$restes" ]]; then
  echo "$restes" | xargs -r docker rm -f >/dev/null
  vert "$(echo "$restes" | wc -l | tr -d ' ') reste(s) d'un déploiement interrompu enlevé(s)"
fi

# Sans `--build` : l'image vient d'être construite, et `up` la prend telle
# quelle. Il ne la reconstruirait que si elle avait disparu entre-temps.
if ! application up -d; then
  echo
  rouge "Le nouveau conteneur n'a pas démarré : l'application est à l'arrêt."
  echo  "Ce que dit Docker est juste au-dessus. L'image, elle, est construite et reste"
  echo  "en cache : une fois la cause levée, relancer ne la refait pas."
  echo  "  sudo $DEPOT/infra/essai/mettre-a-jour.sh"
  exit 1
fi

etape "Vérification"
for _ in $(seq 1 30); do
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${port:-3003}/connexion" || true)"
  [[ "$code" == "200" ]] && break
  sleep 2
done

if [[ "${code:-}" == "200" ]]; then
  vert "l'application répond (HTTP 200 sur /connexion)"
  # Mesuré, et non supposé : c'est ce que chaque mise en ligne coûte à ceux
  # qui sont sur le site. À deux secondes près, le pas de la boucle ci-dessus.
  echo "  de l'arrêt de l'ancien conteneur à cette réponse : $((SECONDS - arret)) s"
else
  rouge "l'application ne répond pas (HTTP ${code:-aucun})"
  echo  "  docker compose -p $PROJET-web logs --tail 50"
  exit 1
fi

etape "Offres d'emploi — depuis France Travail"
# Les offres créées depuis la dernière connue (docs/france-travail.md). La
# minuterie `heracles-offres.timer` le fait toutes les trois heures ; le
# rejouer ici met l'écran à jour dès la mise en ligne.
#
# **Non bloquant**, et borné à cinq minutes : l'application est déjà en ligne,
# et une API France Travail lente ne doit ni la faire échouer ni tenir le
# déploiement. Ce qui est reçu reste reçu, la minuterie reprend le reste.
# Code 3 : la réception n'est pas configurée — ce n'est pas une panne.
offres=0
timeout 300 "$DEPOT/infra/essai/recevoir-offres.sh" || offres=$?
case $offres in
  0) ;;
  3) ;;
  *) rouge "offres : réception incomplète (code $offres) — sans effet sur l'application,"
     rouge "le prochain passage de la minuterie reprendra." ;;
esac

# Plus rien ne vient de Bubble à la mise en ligne. Jusqu'au 24 novembre 2026,
# quatre reprises étaient rejouées ici à chaque déploiement — les PDF de la
# commission, la date de modification des candidats, les provinces, les loges
# de Guyenne et Gascogne. Décision du 24 novembre 2026 : ce qui reste dans
# Bubble est abandonné, HERACLES fait foi. Bubble arrêté, ces reprises
# n'auraient plus fait qu'attendre leur délai et finir en rouge.
#
# `reprendre-bubble.sh` existe toujours, pour qui voudrait relire Bubble à la
# main tant qu'il répond ; plus rien ne l'appelle tout seul.

vert "instance d'essai à jour"
