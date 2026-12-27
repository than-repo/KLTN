#!/usr/bin/env bash
# Use synthetic tables and fake clients. No network or production configuration.
set -euo pipefail
root=$(cd "$(dirname "$0")" && pwd)
sandbox=$(mktemp -d)
trap 'rm -rf -- "$sandbox"' EXIT
cd "$sandbox"
mkdir -p bin release secrets backups
export PATH="$sandbox/bin:$PATH"
printf 'host=mysql\ndatabase=elearning_db\n' > secrets/mysql-app.cnf
echo 'DATABASE_URL=mysql://mysql/elearning_db' > secrets/prisma.env
echo 'SPRING_DATASOURCE_URL=jdbc:mysql://mysql/elearning_db' > secrets/flyway.env
cat > bin/mysql <<'MOCK'
#!/usr/bin/env bash
if [[ $* == *"BASE TABLE"* ]]; then echo 2; else echo 0; fi
MOCK
cat > bin/mysqldump <<'MOCK'
#!/usr/bin/env bash
echo dump >> events
grep -q '^database=' "${1#*=}" && exit 2
echo 'CREATE TABLE `_prisma_migrations`'
echo 'INSERT INTO `_prisma_migrations`'
echo 'CREATE TABLE `flyway_schema_history`'
echo 'INSERT INTO `flyway_schema_history`'
[[ ! -e truncated ]] || exit 0
echo '-- Dump completed'
MOCK
cat > bin/docker <<'MOCK'
#!/usr/bin/env bash
set -eu
[[ "$*" == "compose --env-file release/candidate.env "*' --pull never '* ]]
[[ -s release/migration-incomplete && -s $(cat release/migration-incomplete)/checksums ]]
echo "${!#}" >> events
[[ "${!#}" != "${FAIL_JOB:-}" ]]
MOCK
chmod +x bin/*
old=$(printf 'a%.0s' {1..40})
new=$(printf 'b%.0s' {1..40})
touch images.env release/candidate.env
printf '%s\n' "$old" "$old" > release/approved-schema
migrate() { bash "$root/migrate.sh" release/candidate.env "$new" "$@"; }
migrate "$old" "$old"
[[ ! -f events ]]
touch truncated
if migrate "$new" "$new"; then exit 1; fi
[[ $(cat events) == dump && ! -e release/migration-incomplete ]]
rm truncated events
migrate "$old" "$new"
[[ $(cat events) == $'dump\nflyway' && ! -e release/migration-incomplete ]]
[[ $(tail -1 release/approved-schema) == "$new" ]]
rm events
migrate "$new" "$old"
[[ $(cat events) == $'dump\nprisma\nflyway' ]]
cp release/approved-schema before
rm events
if FAIL_JOB=prisma migrate "$old" "$new"; then exit 1; fi
[[ $(cat events) == $'dump\nprisma' && -s release/migration-incomplete ]]
cmp before release/approved-schema
if migrate "$old" "$new"; then exit 1; fi
echo "PASS no change, truncated backup, Flyway only, both jobs, migration failure and retry block"
