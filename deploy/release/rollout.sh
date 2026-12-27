#!/usr/bin/env bash
# Invoked from /srv/elearning by the deploy user's receiver or operator.
set -euo pipefail
umask 077
exec 9>release/lock
flock -n 9 || exit 1
candidate=$1
revision=$2
current=images.env
previous=release/previous.env
export COMPOSE_DISABLE_ENV_FILE=1

api() { docker compose --env-file "$1" -p elearning -f compose.yml -f compose.production.yml "${@:2}"; }
web() { docker compose --env-file "$1" -p elearning-web -f compose.frontend.yml "${@:2}"; }
probe() {
  local path
  for path in /auth /node/api/health /spring/api/health /node/api/v1/courses/public /spring/api/public/course-offers/featured /; do
    curl --silent --show-error --fail --max-time 15 --retry 2 --retry-delay 2 \
      --resolve "$SITE_HOST:443:127.0.0.1" -o /dev/null "https://$SITE_HOST$path" || return 1
  done
}
activate() {
  api "$1" up -d --no-build --pull never --wait --wait-timeout 300 || return 1
  web "$1" up -d --no-build --pull never --wait --wait-timeout 90 || return 1
  probe
}

api "$candidate" --profile migrate config -q
web "$candidate" config -q
if [[ "$revision" != rollback ]]; then
  # Verify every staged image before granting migration access.
  while IFS='=' read -r name image; do
    actual=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
    [[ "$actual" == "$revision" ]] || exit 1
  done < "$candidate"
fi

if [[ $# != 2 ]]; then
  [[ $# == 4 && $revision != rollback ]] || exit 1
  bash release/migrate.sh "$@" || exit 4
fi

cp "$candidate" release/next.env
cp "$current" release/fallback.env
if activate release/next.env; then
  mv release/fallback.env "$previous"
  mv release/next.env "$current"
  echo "Healthy release: $revision"
else
  echo "Release failed, restoring previous containers" >&2
  if activate release/fallback.env; then exit 2; else exit 3; fi
fi
