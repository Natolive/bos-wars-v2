#!/usr/bin/env bash
# Copie de référence de /srv/boswars/deploy.sh (à recopier sur le serveur après modification).
# La CI (clé forcée dans ~/.ssh/authorized_keys) donne le sha et envoie image.tar + compose.prod.yml sur l'entrée standard.
# À la main, pour revenir à l'une des 3 dernières versions : deploy.sh <sha>.
set -euo pipefail
SHA="${SSH_ORIGINAL_COMMAND:-${1:-}}"
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "Usage : deploy.sh <sha complet du commit>" >&2; exit 1; }
cd /srv/boswars
if [[ -n "${SSH_ORIGINAL_COMMAND:-}" ]]; then
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  tar -xzf - -C "$tmp" image.tar compose.prod.yml
  docker load -q -i "$tmp/image.tar"
  cp "$tmp/compose.prod.yml" compose.prod.yml
fi
export IMAGE_TAG="$SHA"
docker compose -f compose.prod.yml up -d --remove-orphans --wait
docker images boswars --format '{{.Repository}}:{{.Tag}}' | tail -n +4 | xargs -r docker rmi >/dev/null || true
echo "Déployé : $SHA"
