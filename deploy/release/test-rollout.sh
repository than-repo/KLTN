#!/usr/bin/env bash
# Exercise the release state machine without a live daemon or any credentials.
set -euo pipefail
root=$(cd "$(dirname "$0")" && pwd)
sandbox=$(mktemp -d)
trap 'rm -rf -- "$sandbox"' EXIT
cd "$sandbox"
mkdir -p bin release
export PATH="$sandbox/bin:$PATH" SITE_HOST=example.invalid
cat > bin/docker <<'MOCK'
#!/usr/bin/env bash
set -eu
[[ "$1" == compose && "$2" == --env-file ]]
if [[ "$*" == *" up "* ]]; then
  echo "$5 $(cat "$3")" >> events
  [[ "$(cat "$3")" != broken || "$5" != elearning-web ]]
fi
MOCK
cat > bin/curl <<'MOCK'
#!/usr/bin/env bash
! grep -q 'unhealthy$' <(tail -1 events)
MOCK
chmod +x bin/docker bin/curl
echo stable > images.env
echo candidate > version
bash "$root/rollout.sh" version rollback
[[ $(cat images.env) == candidate && $(cat release/previous.env) == stable ]]
for failed in broken unhealthy; do
  echo "$failed" > version
  status=0
  bash "$root/rollout.sh" version rollback || status=$?
  [[ $status == 2 && $(cat images.env) == candidate ]]
  [[ $(tail -1 events) == "elearning-web candidate" ]]
done
bash "$root/rollout.sh" release/previous.env rollback
[[ $(cat images.env) == stable && $(cat release/previous.env) == candidate ]]
echo "PASS switch, failed Compose, unhealthy HTTPS and manual rollback"
