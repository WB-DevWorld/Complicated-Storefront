#!/bin/sh
# Puts the dashboard and its back end back on a new server, from a copy kept elsewhere. docs/operations/RECOVERY.md.
#   sh rebuild.sh <name> <newest|time> <compose.yml> <project>
# such as: sh rebuild.sh staging/dashboard newest docker-compose.yml <the project name Dokploy shows>
# In this folder: bucket.env (COPIES_ENDPOINT, _BUCKET, _REGION, _KEY_ID, _KEY, with a key that may read) and key.txt (the
# private key). Needs Docker with Compose. It stops at the first fault, and never writes into a database that holds something.
set -eu
name=$1 wanted=$2 file=$3 project=$4
began=$(date +%s)
say() { echo "$(($(date +%s) - began)) s: $*"; }
stop() { echo "STOP: $*" >&2; exit 1; }
for f in bucket.env key.txt "$file"; do [ -f "$f" ] || stop "there is no $f here"; done
image=$(sed -n '/^  elsewhere:/,/^  [a-z]/s/^    image: //p' "$file")
[ -n "$image" ] || stop "$file has no service \"elsewhere\", which names the image that opens copies"
umask 077
[ ! -e copy ] || stop "there is a folder \"copy\" here already. Look what it is, and move it away"
mkdir copy

docker run --rm --user 0 --network host --env-file bucket.env -v "$PWD/key.txt:/key.txt:ro" -v "$PWD/copy:/copy" "$image" node fetch.mjs fetch "$name" "$wanted" /copy
[ -f copy/settings.env ] || stop "this copy holds no settings"
# This server sends no copies until somebody types the bucket's settings: a practice must never write among the real copies.
sed -e '/^COMPOSE_PROFILES=/s/elsewhere//' -e '/^COMPOSE_PROFILES=/s/,,/,/' -e '/^COMPOSE_PROFILES=/s/",/"/' -e '/^COMPOSE_PROFILES=/s/,"/"/' copy/settings.env > settings.env
say "the copy is here and open"

compose() { docker compose -p "$project" -f "$file" --env-file settings.env "$@"; }
docker network inspect dokploy-network > /dev/null 2>&1 || docker network create dokploy-network > /dev/null
compose up -d --wait database
sql() { compose exec -T database psql -X -q -U dashboard -d dashboard -At "$@"; }
[ "$(sql -c "select (select count(*) from pg_database where not datistemplate and datname not in ('postgres', 'dashboard')) + (select count(*) from pg_class where relkind = 'r' and relnamespace::regnamespace::text !~ '^(pg_|information_schema)')")" = 0 ] || stop "the database of $project holds something already"

# The role "dashboard" is there already, and that is no fault. What matters is checked by the restores below.
sql < copy/roles.sql > /dev/null 2>&1 || true
[ ! -f copy/backend.dump ] || compose exec -T database pg_restore --exit-on-error --create -U dashboard -d postgres < copy/backend.dump
compose exec -T database pg_restore --exit-on-error -U dashboard -d dashboard < copy/dashboard.dump
say "the databases are back"
docker run --rm --user 0 --network "${project}_default" --env-file /dev/null -e PGHOST=storefront-dashboard-database -e PGUSER=dashboard -e PGPASSWORD="$(compose exec -T database printenv POSTGRES_PASSWORD)" -v "$PWD/copy:/copy:ro" "$image" node check.mjs /copy

compose up -d
i=0
until compose exec -T storefront-dashboard node -e "fetch('http://127.0.0.1:3000/healthz').then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)},()=>process.exit(1))" 2> /dev/null; do
  i=$((i + 1)); [ $i -lt 90 ] || stop "the dashboard doesn't answer. Look with: docker compose -p $project logs"
  sleep 2
done
say "the dashboard answers. Still to do: its public address, copies from this server (COPIES_… and \"elsewhere\"), and removing key.txt, bucket.env, settings.env and the folder copy from here"
