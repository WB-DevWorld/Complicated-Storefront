#!/usr/bin/env bash
# Starts deploy/newsletter/compose.yml with made-up settings, deploys it a second time, and looks inside.
# It sends no email. It needs Docker, and removes what it made.
set -euo pipefail
export NEWSLETTER_HOST=news.north.test NEWSLETTER_FROM='North <news@north.test>' DATABASE_PASSWORD=test-only-database
export ADMIN_USER=owner ADMIN_PASSWORD=test-only-password NEWSLETTER_KEY=test-only-shop-key SMTP_USER=test-only SMTP_PASSWORD=test-only
compose() { docker compose -p newsletter-test -f deploy/newsletter/compose.yml "$@"; }
made_network=
docker network inspect dokploy-network >/dev/null 2>&1 || { docker network create dokploy-network >/dev/null; made_network=yes; }
finish() {
  code=$?
  [ "$code" = 0 ] || compose logs --tail 40
  compose down -v >/dev/null 2>&1 || true
  [ -z "$made_network" ] || docker network rm dokploy-network >/dev/null
  exit "$code"
}
trap finish EXIT

for time in first second; do
  compose up -d --force-recreate app
  for _ in $(seq 60); do
    state=$(docker inspect -f '{{.State.Health.Status}}' "$(compose ps -q app)")
    [ "$state" = healthy ] && break
    sleep 1
  done
  [ "$state" = healthy ] || { echo "The app is $state after the $time start"; exit 1; }
done
lists=$(compose exec -T app wget -qO- --header "Authorization: token shop:$NEWSLETTER_KEY" http://127.0.0.1:9000/api/lists)
grep -q '"CETECH staging"' <<<"$lists"
compose exec -T backup sh -c 'ls /backups/newsletter-*.dump && touch /backups/newsletter-stopped.part' >/dev/null
compose up -d --force-recreate --no-deps --wait backup
compose exec -T backup sh -c '! ls /backups/*.part 2>/dev/null'
# The name is put together in the command, so it can only reach the log as part of the refused row.
compose exec -T database psql -U newsletter -d newsletter -c "create table refused (name text, paid int not null); insert into refused values ('Ama' || ' Example', null)" >/dev/null 2>&1 && exit 1
said=$(compose logs database 2>&1)
grep -q 'null value in column "paid"' <<<"$said"
if grep -q 'Ama Example' <<<"$said"; then echo "The database's log holds what was in a refused row"; exit 1; fi
echo "It starts, starts again, knows the shops' key, has a copy of its database, and keeps people out of the database's log."
