#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${GITHUB_SHA:?missing commit}"
build() {
  local service=$1 context=$2
  shift 2
  docker build --label "org.opencontainers.image.revision=$GITHUB_SHA" \
    --label "org.opencontainers.image.source=https://github.com/$GITHUB_REPOSITORY" \
    -t "elearning-$service:ci" "$@" "$context"
}

wait_healthy() {
  for _ in {1..75}; do
    case "$(docker inspect -f '{{.State.Health.Status}}' "$1")" in
      healthy) return 0 ;;
      unhealthy) break ;;
    esac
    sleep 2
  done
  docker logs --tail 30 "$1"
  return 1
}

case "$1" in
  frontend)
    build frontend e-learning-fe --build-arg "SITE_ORIGIN=${SITE_ORIGIN:?}"
    docker run -d --name web --memory 448m elearning-frontend:ci
    trap 'docker rm -f web >/dev/null' EXIT
    wait_healthy web
    docker exec web node -e '
      fetch("http://127.0.0.1:3001/auth").then(async res => {
        if (!res.ok || !(await res.text()).includes("/_next/static/")) throw Error("Auth page");
      })'
    ;;
  python)
    build python py-service
    docker network create ci-ai
    docker run -d --name py-service --network-alias py-service --network ci-ai \
      -e AI_SERVICE_API_KEY="$(openssl rand -hex 32)" -e PRELOAD_EMBEDDINGS=false elearning-python:ci
    trap 'docker rm -f py-service >/dev/null' EXIT
    wait_healthy py-service
    docker exec -i py-service python - <deploy/local/ws-smoke.py
    ;;
  apis)
    export TEST_JWT_SECRET TEST_AI_SERVICE_API_KEY
    TEST_JWT_SECRET=$(openssl rand -hex 32)
    TEST_AI_SERVICE_API_KEY=$(openssl rand -hex 32)
    project="kltn-test-${GITHUB_RUN_ID:?}"
    dc() { docker compose -p "$project" -f deploy/compose.yml -f deploy/compose.local.yml "$@"; }
    trap 'dc down --volumes' EXIT
    dc up -d --wait mysql
    build migrate node-service --target migrate
    build spring spring-service
    export PRISMA_IMAGE=elearning-migrate:ci SPRING_IMAGE=elearning-spring:ci
    dc run --rm --no-deps prisma
    dc run --rm --no-deps flyway
    pwsh -NoProfile -File deploy/local/test-database.ps1 -Project "$project"
    build node node-service
    export NODE_IMAGE=elearning-node:ci
    dc up -d --no-build --wait --wait-timeout 180 node-service spring-service
    curl -fsS http://127.0.0.1:13100/api/health
    curl -fsS http://127.0.0.1:18080/api/health
    ;;
  *) exit 2 ;;
esac
