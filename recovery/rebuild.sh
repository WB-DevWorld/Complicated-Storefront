#!/bin/sh
# Puts one service back on a new server, from a copy kept elsewhere: the dashboard with its back end, the shops, or the
# newsletter's list. docs/operations/RECOVERY.md.
#   sh rebuild.sh <name> <newest|time> <compose.yml> <project>
# such as: sh rebuild.sh staging/dashboard newest docker-compose.yml <the project name Dokploy shows>
# In this folder: bucket.env (COPIES_ENDPOINT, _BUCKET, _REGION, _KEY_ID, _KEY, with a key that may read) and key.txt (the
# private key). For the newsletter, setup.sql beside its compose file too. Needs Docker with Compose. It stops at the first fault, and never writes into a database that holds something.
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

# As whoever runs this, so that the opened files are theirs and nobody else can read them.
docker run --rm --user "$(id -u):$(id -g)" --network host --env-file bucket.env -v "$PWD/key.txt:/key.txt:ro" -v "$PWD/copy:/copy" "$image" node fetch.mjs fetch "$name" "$wanted" /copy
[ -f copy/settings.env ] || stop "this copy holds no settings"
# This server sends no copies until somebody types the bucket's settings: a practice must never write among the real copies.
sed -e '/^COMPOSE_PROFILES=/s/elsewhere//' -e '/^COMPOSE_PROFILES=/s/,,/,/' -e '/^COMPOSE_PROFILES=/s/",/"/' -e '/^COMPOSE_PROFILES=/s/,"/"/' copy/settings.env > settings.env
say "the copy is here and open"

compose() { docker compose -p "$project" -f "$file" --env-file settings.env "$@"; }
docker network inspect dokploy-network > /dev/null 2>&1 || docker network create dokploy-network > /dev/null
if compose config --services | grep -qx database; then
compose up -d --wait database
# The first login, and its database of the same name.
main=$(compose exec -T database printenv POSTGRES_USER)
sql() { compose exec -T database psql -X -q -U "$main" -d "$main" -At "$@"; }
[ "$(sql -c "select (select count(*) from pg_database where not datistemplate and datname not in ('postgres', '$main')) + (select count(*) from pg_class where relkind = 'r' and relnamespace::regnamespace::text !~ '^(pg_|information_schema)')")" = 0 ] || stop "the database of $project holds something already"

# That first login's role is there already, and that is no fault. What matters is checked by the restores below.
sql < copy/roles.sql > /dev/null 2>&1 || true
for dump in copy/*.dump; do
  if [ "$dump" = "copy/$main.dump" ]; then compose exec -T database pg_restore --exit-on-error -U "$main" -d "$main" < "$dump"
  else compose exec -T database pg_restore --exit-on-error --create -U "$main" -d postgres < "$dump"; fi
done
say "the databases are back"
docker run --rm --user 0 --network "${project}_default" --env-file /dev/null -e PGHOST=database -e PGUSER="$main" -e PGPASSWORD="$(compose exec -T database printenv POSTGRES_PASSWORD)" -v "$PWD/copy:/copy:ro" "$image" node check.mjs /copy
fi

# Folders of files, each in the volume of the same name, before anything that uses them starts.
for files in copy/*.tar; do
  [ -f "$files" ] || continue
  volume=$(basename "$files" .tar)
  compose create > /dev/null 2>&1 || stop "the service can't be made. Look with: docker compose -p $project -f $file --env-file settings.env create"
  docker volume inspect "${project}_$volume" > /dev/null || stop "$file has no volume $volume"
  docker run --rm --user 0 --network none -v "${project}_$volume:/to" -v "$PWD/copy:/copy:ro" "$image" sh -ec '[ -z "$(ls -A /to)" ] || { echo "it holds something already" >&2; exit 1; }; tar -xpf "/copy/$1.tar" -C /to' - "$volume" || stop "the volume ${project}_$volume wasn't filled"
  say "the files of $volume are back"
done

compose up -d
# Every part that says how it is must be well.
i=0
until health=$(docker ps -a --filter "label=com.docker.compose.project=$project" --format '{{.Status}}'); echo "$health" | grep -q '(healthy)' && ! echo "$health" | grep -Eq 'unhealthy|starting|Restarting|Exited \([1-9]'; do
  i=$((i + 1)); [ $i -lt 90 ] || stop "something doesn't answer. Look with: docker compose -p $project logs"
  sleep 2
done
say "the service answers. Still to do: its public address, copies from this server (COPIES_… and \"elsewhere\"), and removing key.txt, bucket.env, settings.env and the folder copy from here"
