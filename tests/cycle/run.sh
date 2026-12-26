#!/usr/bin/env bash
# Walks one new product through every system's real code: ERPNext, the PIM, the Bridge, Medusa and this shop.
# Usage: tests/cycle/run.sh <folder>. The folder holds checkouts of CETECH-ERPNext, cetech_pim, cetech_commerce_bridge
# and CETECH_Medusa. Needs Docker; the first start takes about six minutes, the walk half a minute.
# Everything runs on this machine with made-up records; books.py refuses a site that isn't a test site.
# Stop it all with: <folder>/CETECH-ERPNext/sites/journeys/start.sh --stop
set -euo pipefail
from=$(cd "${1:?the folder with the four checkouts}" && pwd)
cd "$(dirname "$0")/../.."
if ! docker ps --format '{{.Names}}' | grep -qx journeys-bench; then
  "$from/CETECH-ERPNext/sites/journeys/start.sh" "$from/cetech_pim" "$from/cetech_commerce_bridge" "$from/CETECH_Medusa"
fi
ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build
pnpm test:cycle
