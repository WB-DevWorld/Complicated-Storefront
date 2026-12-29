#!/usr/bin/env bash
# Walks one new product through every system's real code: ERPNext, the PIM, the Bridge, Medusa and this shop.
# Usage: tests/cycle/run.sh <folder>. The folder holds checkouts of CETECH-ERPNext, cetech_pim, cetech_commerce_bridge
# and CETECH_Medusa. Needs Docker; the first start takes about six minutes, the walk a minute and a half.
# Everything runs on this machine with made-up records; books.py refuses a site that isn't a test site.
# Stop it all with: <folder>/CETECH-ERPNext/sites/journeys/start.sh --stop
set -euo pipefail
from=$(cd "${1:?the folder with the four checkouts}" && pwd)
cd "$(dirname "$0")/../.."
if ! docker ps --format '{{.Names}}' | grep -qx journeys-bench; then
  # Medusa tells the shop of the walk about its orders by itself. The secret stands in cycle.test.ts too.
  export CETECH_ORDER_WEBHOOK_URL=http://127.0.0.1:4000/shop/order-placed CETECH_ORDER_WEBHOOK_SECRET=test-only-order-notice-secret-00000001
  export CETECH_ORDER_WEBHOOK_TOPICS=order.paid,order.ready_to_collect,order.sent,order.canceled,order.refunded
  "$from/CETECH-ERPNext/sites/journeys/start.sh" "$from/cetech_pim" "$from/cetech_commerce_bridge" "$from/CETECH_Medusa"
  # A second company sells in our shop too, as the opening has it. The walk's last part buys from both.
  (
    set -a && . "${WORK:-/tmp/journeys}/medusa.env" && set +a
    cd "$from/CETECH_Medusa"
    COMPANY_CODE=cetech CHANNEL="CETECH Next.js shop" ACTION=add pnpm exec medusa exec ./src/scripts/channel-company.ts
  )
fi
ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build
pnpm test:cycle
# The step before all that, with the dashboard's staff: customers ask for a product the shop doesn't have. Its database goes beside Medusa's.
(set -a && . "${WORK:-/tmp/journeys}/medusa.env" && set +a && cd dashboard && pnpm install --frozen-lockfile && pnpm build && TEST_DATABASE_URL="$DATABASE_URL" pnpm test:cycle)
