#!/usr/bin/env bash
# Installe le serveur vidéo de la visio des frères (docs/visio.md).
#
#   sudo /opt/heracles-essai-depot/infra/essai/installer-visio.sh
#   sudo /opt/heracles-essai-depot/infra/essai/installer-visio.sh --retirer
#
# À lancer UNE fois sur le VPS, après la mise en ligne de la version qui porte
# la visio. Tant qu'il n'a pas tourné, rien ne change à l'écran : l'onglet
# « Visio » d'ACCOMPAGNANTS n'apparaît qu'une fois le serveur vidéo joignable.
#
# Ce que fait ce script :
#   1. fabrique la clé et le secret que le serveur vidéo partage avec
#      l'application — sur place, et nulle part ailleurs ;
#   2. écrit la configuration du serveur vidéo dans /opt/heracles-visio, en 600 ;
#   3. démarre le serveur vidéo, seul dans son projet Docker : une mise en
#      ligne de HERACLES ne le redémarre pas ;
#   4. le déclare à la façade du VPS, sous https://<site>/livekit/ — Traefik
#      par les étiquettes du conteneur, Nginx par un fichier inclus ;
#   5. vérifie de l'extérieur qu'il répond, et seulement alors
#   6. donne son adresse à l'application, qui redémarre (quelques secondes) et
#      montre l'onglet « Visio ».
#
# Il reste UNE chose à faire à la main, que le script ne peut pas faire à votre
# place : ouvrir deux ports dans le pare-feu de l'hébergeur, s'il est activé —
# 7881 en TCP et 7882 en UDP. Sans eux on entre dans la salle, mais ni l'image
# ni le son ne passent.
#
# Le rejouer est sans danger : rien n'est fabriqué deux fois, et le serveur
# vidéo ne redémarre que si quelque chose a changé pour lui. On le rejoue après
# un changement d'adresse IP du serveur, ou pour monter de version — en dehors
# d'une réunion : un redémarrage fait sortir tout le monde de la salle.
#
# Deux réglages, par l'environnement :
#   HERACLES_VISIO_IP=<adresse>   l'adresse IPv4 publique, quand le serveur est
#                                 derrière une traduction d'adresse ;
#   HERACLES_VISIO_JOURNAL=info   un journal bavard, le temps de chercher une
#                                 panne — il nomme alors qui entre et d'où
#                                 (docs/visio.md). Relancer sans, ensuite.
#
# `--retirer` défait tout : l'onglet disparaît, le serveur vidéo s'arrête, sa
# configuration est effacée. Rien n'est perdu : la visio ne garde rien.

set -euo pipefail

RETIRER=0
if [[ "${1:-}" == "--retirer" ]]; then RETIRER=1; shift; fi

PROJET=heracles-essai
PROJET_VISIO=heracles-visio
CONTENEUR=heracles-visio
DOSSIER=/opt/heracles-visio
DEPOT_AUTO=/opt/heracles-essai-depot
SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Le chemin complet de ce script, pour les commandes que ses messages donnent à
# recopier : elles valent d'où qu'on les lance.
SOI="$SOURCE/infra/essai/installer-visio.sh"
CONF_NGINX=/etc/nginx/sites-available/heracles-essai
INCLUS_NGINX=/etc/nginx/heracles-visio.conf
# Les trois ports du serveur vidéo. Ce sont aussi ceux que publie
# infra/docker-compose.visio.yml : on ne change pas l'un sans l'autre.
PORT_SIGNAL=7880
PORT_TCP=7881
PORT_UDP=7882
# Autant de places que l'application en accorde (PLACES_PAR_SALLE, dans
# apps/web/src/lib/accompagnants-visio.ts) : c'est elle qui refuse la
# vingt-sixième personne, et le serveur vidéo n'est que le filet.
PLACES=25
JOURNAL="${HERACLES_VISIO_JOURNAL:-warn}"

rouge() { printf '\033[31m%s\033[0m\n' "$*"; }
vert()  { printf '\033[32m%s\033[0m\n' "$*"; }
jaune() { printf '\033[33m%s\033[0m\n' "$*"; }
etape() { printf '\n\033[1m── %s\033[0m\n' "$*"; }

# Les quatre fonctions qui suivent sont celles de changer-de-domaine.sh : les
# scripts de ce dossier se lisent et se lancent un par un, sans rien partager.

# La valeur d'une clé dans un fichier d'environnement, apostrophes ôtées. Rien
# n'est affiché : ces fichiers portent des secrets.
valeur() {
  local v
  v="$(grep -m1 "^$1=" "$2" 2>/dev/null | cut -d= -f2- || true)"
  v="${v#\'}"; v="${v%\'}"
  printf '%s' "$v"
}

# L'hôte d'une adresse : `https://essai.exemple.fr/` → `essai.exemple.fr`.
hote() {
  local u="${1#*://}"
  u="${u%%/*}"
  printf '%s' "${u,,}"
}

# Pose `cle=valeur` à la place de la ligne existante, ou à la fin. Le fichier
# est refait à côté puis substitué d'un coup : un déploiement ne doit jamais
# lire un fichier à moitié écrit.
regler() {
  local fichier="$1" cle="$2" tmp
  tmp="$(umask 077; mktemp "$fichier.XXXXXX")"
  VALEUR="$3" awk -v cle="$cle" '
    BEGIN { ligne = cle "=" ENVIRON["VALEUR"]; fait = 0 }
    index($0, cle "=") == 1 { if (!fait) { print ligne; fait = 1 }; next }
    { print }
    END { if (!fait) print ligne }
  ' "$fichier" > "$tmp"
  chown --reference="$fichier" "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$fichier"
}

# Retire la clé, s'il y en a une.
oter() {
  local fichier="$1" cle="$2" tmp
  grep -q "^$cle=" "$fichier" || return 0
  tmp="$(umask 077; mktemp "$fichier.XXXXXX")"
  grep -v "^$cle=" "$fichier" > "$tmp" || true
  chown --reference="$fichier" "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$fichier"
}

# Retente une vérification le temps que la façade prenne la configuration.
essayer() {
  local fin=$((SECONDS + $1)); shift
  until "$@"; do
    (( SECONDS < fin )) || return 1
    sleep 3
  done
}

# ————— Ce qu'il faut avoir avant de commencer —————
etape "Vérifications"
[[ $EUID -eq 0 ]] || { rouge "À lancer avec sudo."; exit 1; }
for outil in docker openssl curl awk getent; do
  command -v "$outil" >/dev/null || { rouge "$outil est absent."; exit 1; }
done
docker compose version >/dev/null 2>&1 || { rouge "Le greffon docker compose est absent."; exit 1; }

# L'application en service est celle du déploiement automatique, s'il est en
# place : c'est son `.env.essai` que lit chaque mise en ligne. Celui de la
# copie d'où l'on lance le script est tenu à jour lui aussi, s'il est ailleurs
# — oublié, il ferait disparaître la visio au premier `deployer.sh` lancé de là.
DEPOT_APPLI="$SOURCE"
[[ -f "$DEPOT_AUTO/.env.essai" ]] && DEPOT_APPLI="$DEPOT_AUTO"
ENV="$DEPOT_APPLI/.env.essai"
if [[ ! -f "$ENV" ]]; then
  rouge "$ENV manque : HERACLES n'est pas installé sur ce serveur."
  exit 1
fi
ENV_APPLIS=("$ENV")
if [[ -f "$SOURCE/.env.essai" && ! "$SOURCE/.env.essai" -ef "$ENV" ]]; then
  ENV_APPLIS+=("$SOURCE/.env.essai")
fi

# La composition de l'application doit savoir transmettre les réglages de la
# visio, sinon ils resteraient lettre morte dans `.env.essai`.
if ! grep -q 'VISIO_URL' "$DEPOT_APPLI/infra/docker-compose.prod.yml"; then
  rouge "$DEPOT_APPLI n'a pas encore la version qui porte la visio."
  echo  "Laissez le déploiement automatique passer après la fusion, puis relancez."
  exit 1
fi
[[ -f "$SOURCE/infra/docker-compose.visio.yml" ]] || {
  rouge "$SOURCE/infra/docker-compose.visio.yml est introuvable."
  exit 1
}

APP="$(valeur APP_DOMAIN "$ENV")"
[[ -n "$APP" ]] || APP="$(hote "$(valeur NEXT_PUBLIC_APP_URL "$ENV")")"
NOM_VALIDE='^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'
[[ "$APP" =~ $NOM_VALIDE ]] || { rouge "Le nom du site est illisible dans $ENV (APP_DOMAIN)."; exit 1; }
WEB_PORT="$(valeur WEB_PORT "$ENV")"
WEB_PORT="${WEB_PORT:-3003}"
CERTRESOLVER="$(valeur TRAEFIK_CERTRESOLVER "$ENV")"
CERTRESOLVER="${CERTRESOLVER:-letsencrypt}"
# La façade est celle que `deployer.sh` a reconnue à l'installation.
FACADE=nginx
[[ "$(valeur TRAEFIK_ENABLE "$ENV")" == true ]] && FACADE=traefik
[[ "$JOURNAL" =~ ^(debug|info|warn|error)$ ]] || {
  rouge "HERACLES_VISIO_JOURNAL vaut « $JOURNAL » : attendu debug, info, warn ou error."
  exit 1
}
# Derrière Nginx, le script complète la configuration que deployer.sh a
# écrite : autant savoir tout de suite si elle est là, avant de rien démarrer.
if [[ "$FACADE" == nginx && $RETIRER -eq 0 ]]; then
  command -v nginx >/dev/null || { rouge "nginx est absent."; exit 1; }
  [[ -f "$CONF_NGINX" ]] || {
    rouge "$CONF_NGINX est introuvable : la façade de ce serveur n'est pas celle que deployer.sh a écrite."
    echo  "Rien n'a été installé."
    exit 1
  }
fi
vert "site $APP · façade $FACADE · application de $DEPOT_APPLI"

# L'application relit ses réglages : son conteneur est recréé s'ils ont changé,
# sans reconstruire l'image. Puis on attend qu'elle réponde de nouveau.
relancer_l_application() {
  local code=""
  ( cd "$DEPOT_APPLI" && docker compose --env-file .env.essai \
      -f infra/docker-compose.prod.yml -p "$PROJET-web" up -d ) >/dev/null
  for _ in $(seq 1 30); do
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$WEB_PORT/connexion" || true)"
    [[ "$code" == "200" ]] && return 0
    sleep 2
  done
  rouge "l'application ne répond pas (HTTP ${code:-aucun})."
  echo  "  docker compose -p $PROJET-web logs --tail 50"
  return 1
}

# ————— Retirer la visio —————
if [[ $RETIRER -eq 1 ]]; then
  etape "Retrait de la visio"
  # L'application d'abord : l'onglet disparaît avant que le serveur ne s'arrête.
  for f in "${ENV_APPLIS[@]}"; do
    for cle in VISIO_URL VISIO_CLE VISIO_SECRET; do oter "$f" "$cle"; done
  done
  relancer_l_application
  vert "l'application ne propose plus la visio"

  if [[ -f "$DOSSIER/docker-compose.yml" ]]; then
    ( cd "$DOSSIER" && docker compose -p "$PROJET_VISIO" down --remove-orphans ) >/dev/null 2>&1 || true
  fi
  # `compose down` ne retrouve ses conteneurs que si sa composition est encore
  # lisible. Le repêchage par étiquette, lui, ne dépend d'aucun fichier.
  restes="$(docker ps -aq --filter "label=com.docker.compose.project=$PROJET_VISIO" 2>/dev/null || true)"
  if [[ -n "$restes" ]]; then
    # shellcheck disable=SC2086
    docker rm -f $restes >/dev/null 2>&1 || true
  fi
  vert "serveur vidéo arrêté"

  if [[ -f "$INCLUS_NGINX" ]]; then
    rm -f "$INCLUS_NGINX"
    # La ligne `include` reste dans la configuration du site : son motif ne
    # trouve plus rien, et Nginx l'ignore.
    if command -v nginx >/dev/null && nginx -t 2>/dev/null; then
      systemctl reload nginx 2>/dev/null || true
    fi
    vert "Nginx ne sert plus /livekit/"
  fi

  rm -rf "$DOSSIER"
  vert "configuration effacée ($DOSSIER)"
  echo
  echo "Les ports $PORT_TCP (TCP) et $PORT_UDP (UDP) peuvent être refermés dans le pare-feu de l'hébergeur."
  exit 0
fi

# ————— Les ports —————
# Libres, ou tenus par notre propre conteneur : le script est rejouable.
etape "Ports"
for port_proto in "$PORT_SIGNAL/tcp" "$PORT_TCP/tcp" "$PORT_UDP/udp"; do
  port="${port_proto%/*}"; proto="${port_proto#*/}"
  tenant="$(docker ps --filter "publish=$port_proto" --format '{{.Names}}' 2>/dev/null | head -1 || true)"
  if [[ -n "$tenant" ]]; then
    [[ "$tenant" == "$CONTENEUR" ]] && continue
    rouge "Le port $port ($proto) est déjà publié par le conteneur « $tenant »."
    echo  "Le serveur vidéo en a besoin : libérez-le, puis relancez."
    exit 1
  fi
  if [[ "$proto" == udp ]]; then
    occupe="$(ss -lnuH "sport = :$port" 2>/dev/null || true)"
  else
    occupe="$(ss -lntH "sport = :$port" 2>/dev/null || true)"
  fi
  if [[ -n "$occupe" ]]; then
    rouge "Le port $port ($proto) est tenu par un service du système :"
    printf '%s\n' "$occupe" | sed 's/^/  /'
    echo  "Le serveur vidéo en a besoin : libérez-le, puis relancez."
    exit 1
  fi
done
vert "$PORT_SIGNAL (local), $PORT_TCP en TCP et $PORT_UDP en UDP sont disponibles"

# ————— L'adresse que le serveur vidéo annonce aux navigateurs —————
# L'image et le son ne passent pas par la façade : le navigateur les envoie
# droit à cette adresse. On l'écrit dans la configuration plutôt que de laisser
# le serveur vidéo la chercher : il la demanderait aux serveurs de Google.
etape "Adresse publique"
ADRESSE="${HERACLES_VISIO_IP:-}"
if [[ -z "$ADRESSE" ]]; then
  # Celle où mène le nom du site : c'est par définition celle que les
  # navigateurs savent joindre.
  ADRESSE="$(getent ahostsv4 "$APP" 2>/dev/null | awk '{ print $1; exit }' || true)"
  if [[ -z "$ADRESSE" ]]; then
    rouge "$APP n'a pas d'adresse IPv4 dans le DNS."
    exit 1
  fi
  LOCALES=" $(hostname -I 2>/dev/null || true) "
  if [[ "$LOCALES" != *" $ADRESSE "* ]]; then
    rouge "$APP mène à $ADRESSE, qui n'est pas une adresse de ce serveur."
    echo  "Adresses de ce serveur :$LOCALES"
    echo  "Si le serveur est derrière une traduction d'adresse, donnez son adresse publique :"
    echo  "  sudo HERACLES_VISIO_IP=<adresse IPv4> $SOI"
    echo  "et faites-y renvoyer les ports $PORT_TCP (TCP) et $PORT_UDP (UDP)."
    exit 1
  fi
fi
ADRESSE_VALIDE='^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$'
[[ "$ADRESSE" =~ $ADRESSE_VALIDE ]] || { rouge "Adresse IPv4 invalide : $ADRESSE"; exit 1; }
vert "$ADRESSE"

# ————— La clé et le secret —————
# Fabriqués ici, une fois. Ils sont rangés tout de suite dans `.env.essai` :
# si la suite échoue, la relance les retrouve au lieu d'en refaire. L'adresse
# de la visio, elle, n'y entre qu'à la fin — c'est elle qui fait apparaître
# l'onglet.
etape "La clé et le secret"
CLE="$(valeur VISIO_CLE "$ENV")"
SECRET="$(valeur VISIO_SECRET "$ENV")"
if [[ "$CLE" =~ ^[A-Za-z0-9]{8,}$ && "$SECRET" =~ ^[A-Za-z0-9]{32,}$ ]]; then
  vert "déjà là"
else
  CLE="heracles$(openssl rand -hex 6)"
  SECRET="$(openssl rand -hex 32)"
  vert "fabriqués sur place"
fi
for f in "${ENV_APPLIS[@]}"; do
  regler "$f" VISIO_CLE "$CLE"
  regler "$f" VISIO_SECRET "$SECRET"
done

# ————— La configuration du serveur vidéo —————
etape "Configuration → $DOSSIER"
mkdir -p "$DOSSIER"
chmod 700 "$DOSSIER"

NOUVELLE="$(umask 077; mktemp "$DOSSIER/livekit.yaml.XXXXXX")"
trap 'rm -f "$NOUVELLE"' EXIT
cat > "$NOUVELLE" <<FIN
# Écrit par infra/essai/installer-visio.sh — ne pas modifier à la main : le
# script le refait à chaque passage. Ce fichier porte le secret que le serveur
# vidéo partage avec HERACLES : il reste en 600 et ne sort pas du serveur.

# L'entrée dans les salles et l'API. La façade l'expose sous /livekit/.
port: $PORT_SIGNAL

rtc:
  # L'image et le son : en UDP, et en TCP quand l'UDP ne passe pas.
  udp_port: $PORT_UDP
  tcp_port: $PORT_TCP
  # L'adresse annoncée aux navigateurs est écrite ici. La chercher
  # (use_external_ip) ferait interroger les serveurs de Google au démarrage.
  use_external_ip: false
  node_ip: $ADRESSE

room:
  # Le filet : c'est HERACLES qui compte les places et refuse la suivante.
  max_participants: $PLACES

# La clé et le secret partagés avec HERACLES (VISIO_CLE, VISIO_SECRET).
keys:
  $CLE: "$SECRET"

# Rien n'est écrit quand tout va bien. Aux niveaux « info » et « debug », le
# journal nomme chaque entrée : identifiant de compte et adresse IP.
logging:
  level: $JOURNAL
FIN

CONFIG_CHANGEE=1
if [[ -f "$DOSSIER/livekit.yaml" ]] && cmp -s "$NOUVELLE" "$DOSSIER/livekit.yaml"; then
  CONFIG_CHANGEE=0
  rm -f "$NOUVELLE"
  vert "livekit.yaml inchangé"
else
  chmod 600 "$NOUVELLE"
  mv "$NOUVELLE" "$DOSSIER/livekit.yaml"
  vert "livekit.yaml écrit, en 600"
fi
trap - EXIT
[[ "$JOURNAL" == warn || "$JOURNAL" == error ]] || \
  jaune "journal « $JOURNAL » : il nomme qui entre et d'où. Relancez sans HERACLES_VISIO_JOURNAL une fois la panne trouvée."

# Le serveur vidéo ne prend jamais plus de la moitié de la machine : le VPS
# porte aussi HERACLES et MyCollabus.
coeurs="$(nproc 2>/dev/null || echo 2)"
CPUS=$(( coeurs / 2 ))
(( CPUS >= 1 )) || CPUS=1

# Ce que lit la composition. Aucun secret ici : il est dans livekit.yaml.
TRAEFIK_ENABLE=false
[[ "$FACADE" == traefik ]] && TRAEFIK_ENABLE=true
cat > "$DOSSIER/.env" <<FIN
# Écrit par infra/essai/installer-visio.sh — refait à chaque passage.
VISIO_CONFIG=$DOSSIER/livekit.yaml
VISIO_CPUS=$CPUS
APP_DOMAIN=$APP
TRAEFIK_ENABLE=$TRAEFIK_ENABLE
TRAEFIK_CERTRESOLVER=$CERTRESOLVER
FIN
chmod 600 "$DOSSIER/.env"
install -m 644 "$SOURCE/infra/docker-compose.visio.yml" "$DOSSIER/docker-compose.yml"
vert "composition copiée · plafond de $CPUS cœur(s) sur $coeurs"

# ————— Le serveur vidéo —————
etape "Serveur vidéo"
# L'image est épinglée par son empreinte : si elle est déjà sur la machine,
# c'est exactement la bonne, et l'on n'interroge pas le registre. Rejouer ce
# script — après un changement de nom, pour changer le niveau du journal — ne
# dépend donc pas de Docker Hub, qui limite les téléchargements anonymes.
IMAGE="$( ( cd "$DOSSIER" && docker compose -p "$PROJET_VISIO" config --images 2>/dev/null ) | head -n 1 || true)"
if [[ -n "$IMAGE" ]] && docker image inspect "$IMAGE" >/dev/null 2>&1; then
  vert "image déjà sur place"
elif ! ( cd "$DOSSIER" && docker compose -p "$PROJET_VISIO" pull --quiet ); then
  rouge "L'image du serveur vidéo ne se télécharge pas."
  echo  "Rien n'a changé pour l'application. Relancez dans un moment : le registre"
  echo  "de Docker limite parfois les téléchargements."
  exit 1
fi

# `up -d` recrée le conteneur si sa définition a changé — une version, une
# étiquette —, mais pas si seul le contenu de livekit.yaml a changé : il faut
# alors le relancer nous-mêmes. L'identifiant dit lequel des deux s'est produit.
AVANT="$(docker inspect -f '{{.Id}}' "$CONTENEUR" 2>/dev/null || true)"
if ! ( cd "$DOSSIER" && docker compose -p "$PROJET_VISIO" up -d --remove-orphans ); then
  # Un conteneur dont le démarrage a été refusé reste sur la machine, sans
  # réseau : relancé tel quel, il tournerait sans rien entendre. On l'ôte — il
  # ne garde rien —, et le prochain passage repart d'un conteneur neuf.
  ( cd "$DOSSIER" && docker compose -p "$PROJET_VISIO" down ) >/dev/null 2>&1 || true
  rouge "Le serveur vidéo n'a pas démarré : Docker dit pourquoi, juste au-dessus."
  echo  "Rien n'a changé pour l'application. Un port déjà pris (« address already in"
  echo  "use ») se libère, puis on relance ce script."
  exit 1
fi
APRES="$(docker inspect -f '{{.Id}}' "$CONTENEUR" 2>/dev/null || true)"
if [[ -n "$AVANT" && "$AVANT" == "$APRES" && $CONFIG_CHANGEE -eq 1 ]]; then
  ( cd "$DOSSIER" && docker compose -p "$PROJET_VISIO" restart ) >/dev/null
fi
if [[ -n "$AVANT" && ( "$AVANT" != "$APRES" || $CONFIG_CHANGEE -eq 1 ) ]]; then
  jaune "le serveur vidéo a redémarré : les frères en réunion ont à rejoindre de nouveau."
fi

# Le serveur vidéo répond « OK » à sa racine dès qu'il est prêt.
attendre_le_serveur() {
  printf 'attente du serveur vidéo'
  for _ in $(seq 1 "$1"); do
    if [[ "$(curl -s -m 3 "http://127.0.0.1:$PORT_SIGNAL/" || true)" == "OK" ]]; then echo; return 0; fi
    printf '.'; sleep 1
  done
  echo
  return 1
}
if ! attendre_le_serveur 20; then
  # Un conteneur peut tourner sans plus rien entendre : ses ports ne sont plus
  # publiés après un pare-feu rechargé, ou après un démarrage d'abord refusé.
  # Le refaire ne coûte rien — personne n'entre dans une salle qu'on ne joint
  # pas —, et c'est ce qu'on ferait à la main.
  jaune "il ne répond pas : son conteneur est refait, une fois."
  ( cd "$DOSSIER" && docker compose -p "$PROJET_VISIO" up -d --force-recreate ) >/dev/null 2>&1 || true
  if ! attendre_le_serveur 30; then
    rouge "Le serveur vidéo ne répond pas sur 127.0.0.1:$PORT_SIGNAL. Voici ce qu'il dit :"
    docker logs --tail 30 "$CONTENEUR" 2>&1 | sed 's/^/  /' || true
    echo  "Rien n'a changé pour l'application."
    exit 1
  fi
fi
vert "il répond sur 127.0.0.1:$PORT_SIGNAL"

# Le port de l'image et du son est-il bien publié sur l'adresse annoncée ? Vu
# d'ici seulement : cela ne dit rien du pare-feu de l'hébergeur.
if timeout 3 bash -c "exec 3<>/dev/tcp/$ADRESSE/$PORT_TCP" 2>/dev/null; then
  vert "$ADRESSE:$PORT_TCP accepte les connexions, vu d'ici"
else
  jaune "$ADRESSE:$PORT_TCP ne répond pas, même d'ici : l'image et le son ne passeront pas."
  jaune "Si le serveur est derrière une traduction d'adresse, c'est attendu vu d'ici."
fi

# ————— La façade —————
if [[ "$FACADE" == traefik ]]; then
  etape "Traefik"
  # Rien à configurer chez lui : il lit les étiquettes du conteneur, que la
  # composition vient de poser. Le certificat est celui du site, déjà obtenu.
  vert "/livekit/ est déclaré à Traefik, sur $APP"
else
  etape "Nginx"
  NOUVEAU="$(mktemp)"
  cat > "$NOUVEAU" <<FIN
# Écrit par infra/essai/installer-visio.sh — la visio des frères (docs/visio.md).
# Inclus dans le serveur de l'application : le serveur vidéo est servi sous
# /livekit/, préfixe retiré en chemin (la barre finale de proxy_pass).
location /livekit/ {
    proxy_pass http://127.0.0.1:$PORT_SIGNAL/;
    proxy_http_version 1.1;
    proxy_set_header Host              \$host;
    proxy_set_header X-Real-IP         \$remote_addr;
    proxy_set_header X-Forwarded-For   \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header Upgrade           \$http_upgrade;
    proxy_set_header Connection        "upgrade";
    # La liaison d'une réunion reste ouverte, et parle toutes les quelques
    # secondes : deux minutes de silence, c'est qu'elle est morte.
    proxy_read_timeout 120s;
    proxy_send_timeout 120s;
    # Le laissez-passer voyage dans l'adresse : elle ne s'écrit dans aucun journal.
    access_log off;
}
FIN
  # Ce que ce passage change est noté, pour ne défaire que cela si Nginx refuse
  # l'ensemble : une visio déjà en service ne doit pas y perdre son fichier.
  INCLUS_CREE=0
  INCLUS_AVANT=""
  if [[ -f "$INCLUS_NGINX" ]] && cmp -s "$NOUVEAU" "$INCLUS_NGINX"; then
    rm -f "$NOUVEAU"
  else
    if [[ -f "$INCLUS_NGINX" ]]; then
      INCLUS_AVANT="$(mktemp)"
      cp -p "$INCLUS_NGINX" "$INCLUS_AVANT"
    else
      INCLUS_CREE=1
    fi
    install -m 644 "$NOUVEAU" "$INCLUS_NGINX"
    rm -f "$NOUVEAU"
  fi

  # Une configuration écrite avant la visio n'a pas la ligne qui inclut ce
  # fichier : on la pose dans le serveur de l'application, juste avant son
  # `location /`. C'est la seule ligne du fichier qui s'écrive exactement
  # ainsi — les autres `location /` tiennent sur une ligne.
  SURETE=""
  INCLUSION='^[[:space:]]*include[[:space:]]+/etc/nginx/heracles-visio\*\.conf;'
  if ! grep -qE "$INCLUSION" "$CONF_NGINX"; then
    SURETE="$CONF_NGINX.avant-visio-$(date +%Y%m%d-%H%M%S)"
    cp -p "$CONF_NGINX" "$SURETE"
    awk '
      !fait && /^[[:space:]]*location \/ \{[[:space:]]*$/ {
        print "    # La visio des frères (docs/visio.md) — écrit par installer-visio.sh."
        print "    include /etc/nginx/heracles-visio*.conf;"
        print ""
        fait = 1
      }
      { print }
    ' "$SURETE" > "$CONF_NGINX"
    if ! grep -qE "$INCLUSION" "$CONF_NGINX"; then
      cp -p "$SURETE" "$CONF_NGINX"
      rm -f "$SURETE"
      rouge "$CONF_NGINX n'a pas la forme attendue : la ligne d'inclusion n'a pas pu être posée."
      echo  "Ajoutez-la à la main dans le serveur de l'application ($APP), puis relancez :"
      echo  "    include /etc/nginx/heracles-visio*.conf;"
      echo  "Rien n'a changé pour l'application."
      exit 1
    fi
  fi

  if nginx -t 2>/dev/null; then
    systemctl reload nginx
    vert "nginx rechargé — /livekit/ mène au serveur vidéo"
  else
    rouge "nginx -t échoue :"
    nginx -t 2>&1 | sed 's/^/  /' || true
    # On défait ce que ce passage vient de poser, et rien d'autre : la façade
    # porte tout le site, et Nginx garde en mémoire la configuration d'avant.
    if [[ $INCLUS_CREE -eq 1 || -n "$INCLUS_AVANT" || -n "$SURETE" ]]; then
      echo "Ce que ce passage avait posé est retiré."
    fi
    if [[ $INCLUS_CREE -eq 1 ]]; then
      rm -f "$INCLUS_NGINX"
    elif [[ -n "$INCLUS_AVANT" ]]; then
      cp -p "$INCLUS_AVANT" "$INCLUS_NGINX"
      rm -f "$INCLUS_AVANT"
    fi
    if [[ -n "$SURETE" ]]; then
      cp -p "$SURETE" "$CONF_NGINX"
      rm -f "$SURETE"
    fi
    echo "Rien n'a changé pour l'application. Si l'erreur ci-dessus vient d'un autre"
    echo "site de ce serveur, corrigez-la d'abord, puis relancez."
    exit 1
  fi
  [[ -z "$INCLUS_AVANT" ]] || rm -f "$INCLUS_AVANT"
fi

# ————— Vérification, de l'extérieur —————
# Avant de toucher à l'application : si le serveur vidéo n'est pas joignable
# par le nom du site, l'onglet « Visio » ne doit pas apparaître.
etape "Vérification, de l'extérieur"
REPONSE=""
# shellcheck disable=SC2329  # appelée par `essayer`
visio_repond() {
  REPONSE="$(curl -s -m 8 "https://$APP/livekit/" || true)"
  [[ "$REPONSE" == "OK" ]]
}
echo "attente de https://$APP/livekit/…"
if essayer 120 visio_repond; then
  vert "https://$APP/livekit/ répond"
else
  rouge "https://$APP/livekit/ ne répond pas comme attendu."
  echo  "Reçu : $(printf '%s' "$REPONSE" | head -c 120 | tr -d '\r\n')"
  echo  "L'application n'a pas été touchée : l'onglet « Visio » reste absent."
  if [[ "$FACADE" == traefik ]]; then
    echo "Ce que Traefik en dit, selon qu'il tourne en conteneur ou en service :"
    echo "  docker logs --tail 30 \$(docker ps --filter name=traefik --format '{{.Names}}' | head -1)"
    echo "  journalctl -u traefik -n 30 --no-pager"
    echo "Une réponse de l'application (« page introuvable ») signifie que Traefik n'a pas"
    echo "pris les étiquettes du conteneur $CONTENEUR."
  fi
  echo  "Corrigez, puis relancez ce script : il reprend où il s'est arrêté."
  exit 1
fi

# ————— L'application —————
etape "Application"
for f in "${ENV_APPLIS[@]}"; do
  regler "$f" VISIO_URL "wss://$APP/livekit"
done
relancer_l_application
vert "l'application connaît la visio : wss://$APP/livekit"

# La dernière preuve se prend là où l'application la prendra : dans son
# conteneur, avec ses réglages. Elle demande au serveur vidéo la liste des
# salles, par le nom du site. Tout y passe : le DNS, la façade, le préfixe, et
# le secret — un serveur vidéo resté sur un ancien secret répondrait 401.
SONDE='
const { createHmac } = require("node:crypto");
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const t = Math.floor(Date.now() / 1000);
const { VISIO_URL: url, VISIO_CLE: cle, VISIO_SECRET: secret } = process.env;
if (!url || !cle || !secret) { console.log("réglages absents"); process.exit(1); }
const corps = b({ alg: "HS256", typ: "JWT" }) + "." +
  b({ iss: cle, sub: "installation", nbf: t - 10, exp: t + 60, video: { roomList: true } });
const jeton = corps + "." + createHmac("sha256", secret).update(corps).digest("base64url");
fetch(url.replace(/^ws/, "http") + "/twirp/livekit.RoomService/ListRooms", {
  method: "POST",
  headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
  body: "{}",
  signal: AbortSignal.timeout(8000),
}).then(
  (r) => { console.log("HTTP " + r.status); process.exit(r.status === 200 ? 0 : 1); },
  (e) => { console.log((e.cause && e.cause.code) || e.name); process.exit(1); },
);
'
WEB="$( ( cd "$DEPOT_APPLI" && docker compose --env-file .env.essai \
    -f infra/docker-compose.prod.yml -p "$PROJET-web" ps -q web ) 2>/dev/null | head -1 || true)"
ECHEC=0
if [[ -z "$WEB" ]]; then
  jaune "conteneur de l'application introuvable : la dernière vérification est sautée."
else
  VERDICT=""
  # shellcheck disable=SC2329  # appelée par `essayer`
  sonder() {
    VERDICT="$(docker exec "$WEB" node -e "$SONDE" 2>&1 | tail -1 || true)"
    [[ "$VERDICT" == "HTTP 200" ]]
  }
  if essayer 30 sonder; then
    vert "l'application joint le serveur vidéo et s'y fait reconnaître"
  else
    ECHEC=1
    rouge "L'application ne joint pas le serveur vidéo (reçu : ${VERDICT:-rien})."
    echo  "  HTTP 401 : le serveur vidéo n'a pas le même secret — relancez ce script ;"
    echo  "  HTTP 404 : la façade ne mène pas /livekit/ au serveur vidéo ;"
    echo  "  autre chose : le conteneur de l'application ne joint pas https://$APP."
    echo  "En attendant, l'onglet « Visio » est là mais fonctionne mal : au mieux il ne dit"
    echo  "pas qui est en réunion (« Présence indisponible pour l'instant. »), au pire"
    echo  "on n'entre pas dans les salles."
    echo  "Pour le retirer : sudo $SOI --retirer"
  fi
fi

# ————— Ce qu'il reste à faire à la main —————
if [[ $ECHEC -eq 0 ]]; then
  etape "La visio est installée"
else
  etape "La visio est installée, mais sa dernière vérification a échoué : voir ci-dessus"
fi
cat <<FIN

  Serveur vidéo   conteneur « $CONTENEUR », seul dans le projet « $PROJET_VISIO »
  Adresse         wss://$APP/livekit
  Configuration   $DOSSIER (en 600 : elle porte le secret)

  RESTE À FAIRE, une fois : dans le pare-feu de l'hébergeur, s'il est activé,
  ouvrir en entrée vers $ADRESSE

      $PORT_TCP en TCP     et     $PORT_UDP en UDP

  Sans eux, on entre dans la salle mais ni l'image ni le son ne passent.

  Vérifier :
    depuis un autre poste     nc -vz $APP $PORT_TCP     → « succeeded »
    à deux, sur deux appareils     Accompagnants → Visio → Rejoindre

  Au quotidien (docs/visio.md) :
    docker logs --tail 50 $CONTENEUR        ce que dit le serveur vidéo
    sudo $SOI
        après un changement d'adresse IP, ou pour monter de version —
        en dehors d'une réunion
    sudo $SOI --retirer
        retirer la visio : l'onglet disparaît, le serveur vidéo s'arrête

FIN
exit $ECHEC
