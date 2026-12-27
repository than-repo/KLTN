#!/usr/bin/env bash
set -euo pipefail
case "$1" in
  apis) services=(node spring migrate) ;;
  python|frontend) services=("$1") ;;
  *) exit 2 ;;
esac
printf '%s' "$GH_TOKEN" | docker login ghcr.io -u "$GITHUB_ACTOR" --password-stdin
trap 'docker logout ghcr.io >/dev/null' EXIT
for name in "${services[@]}"; do
  tag="ghcr.io/than-repo/kltn-$name:$GITHUB_SHA"
  docker tag "elearning-$name:ci" "$tag"
  docker push "$tag" | tee "$RUNNER_TEMP/push-$name.log"
  digest=$(awk '/digest: sha256:/ {print $3}' "$RUNNER_TEMP/push-$name.log")
  [[ $digest =~ ^sha256:[a-f0-9]{64}$ ]]
  echo "$name=$digest" >> "$GITHUB_OUTPUT"
done
