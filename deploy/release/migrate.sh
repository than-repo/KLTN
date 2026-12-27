#!/usr/bin/env bash
# Called under the rollout lock after approval and image verification.
set -euo pipefail
umask 077
candidate=$1
revision=$2
prisma=$3
flyway=$4
for id in "$revision" "$prisma" "$flyway"; do [[ $id =~ ^[0-9a-f]{40}$ ]]; done
[[ ! -e release/migration-incomplete ]]
mapfile -t approved < release/approved-schema
[[ ${#approved[@]} == 2 ]]
if [[ $prisma == "${approved[0]}" && $flyway == "${approved[1]}" ]]; then exit 0; fi

# The backup and both migration jobs must target the same database.
python3 - <<'PY'
from pathlib import Path
from urllib.parse import urlsplit

def settings(name):
    return dict(line.split("=", 1) for line in Path("secrets", name).read_text().splitlines()
                if "=" in line and not line.lstrip().startswith("#"))

client = settings("mysql-app.cnf")
for file, key in [("prisma.env", "DATABASE_URL"), ("flyway.env", "SPRING_DATASOURCE_URL")]:
    url = urlsplit(settings(file)[key].strip("\"'").removeprefix("jdbc:"))
    if (url.hostname, url.port or 3306, url.path) != (
            client["host"].strip("\"'"), int(client.get("port", 3306)), "/elearning_db"):
        raise SystemExit("Backup and migration targets differ")
PY

client=secrets/mysql-app.cnf
query() { mysql --defaults-file="$client" -N -B elearning_db -e "$1"; }
tables=$(query "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE'")
[[ $tables -gt 0 ]]
[[ $(query "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND engine <> 'InnoDB'") == 0 ]]
dir=$(mktemp -d "backups/$(date -u +%Y%m%dT%H%M%SZ)-${revision:0:12}-XXXX")
echo "Migration backup directory: $dir"
cp images.env release/approved-schema "$candidate" "$dir/"
cfg=$(mktemp)
trap 'rm -f -- "$cfg"' EXIT
# mysqldump rejects the mysql client's database option.
sed -E '/^[[:space:]]*database[[:space:]]*=/d' "$client" > "$cfg"
mysqldump --defaults-file="$cfg" --single-transaction --quick --no-tablespaces \
  --set-gtid-purged=OFF --hex-blob --skip-lock-tables --column-statistics=0 elearning_db \
  | gzip -c > "$dir/db.sql.gz.partial"
gzip -t "$dir/db.sql.gz.partial"
gzip -dc "$dir/db.sql.gz.partial" | awk -v expected="$tables" '
  /^CREATE TABLE / {n++}
  /^INSERT INTO `flyway_schema_history`/ {flyway=1}
  /^INSERT INTO `_prisma_migrations`/ {prisma=1}
  END {if (n != expected || !flyway || !prisma || !/^-- Dump completed/) exit 1}'
mv "$dir/db.sql.gz.partial" "$dir/db.sql.gz"
(cd "$dir" && sha256sum db.sql.gz > checksums && sha256sum -c checksums)

# MySQL DDL can commit partially. Leave the marker on failure for operator review.
printf '%s\n' "$dir" > release/migration-incomplete
run_job() {
  docker compose --env-file "$candidate" -p elearning -f compose.yml -f compose.production.yml \
    --profile migrate run -T --rm --no-deps --pull never "$1" > "$dir/$1.log" 2>&1
}
if [[ $prisma != "${approved[0]}" ]]; then run_job prisma; fi
if [[ $flyway != "${approved[1]}" ]]; then run_job flyway; fi
[[ $(query "SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL") == 0 ]]
[[ $(query "SELECT COUNT(*) FROM flyway_schema_history WHERE success=0") == 0 ]]
printf '%s\n' "$prisma" "$flyway" > release/approved-schema.next
mv release/approved-schema.next release/approved-schema
rm release/migration-incomplete
echo "Approved migrations complete"
