#!/usr/bin/env bash
# Starts CETECH Medusa's real code on a throwaway database. Give it the folder the code is in.
# Every value below is a made-up test value, the same ones that repository's own checks use.
set -euo pipefail
cd "$1"
corepack enable
pnpm install --frozen-lockfile
# The pretend shops "east" and "open" sign their customers in with this key; Medusa gets the public half.
export SHOP_KEY_FILE="${SHOP_KEY_FILE:-/tmp/shop-key.pem}"
SHOP_SIGN_IN_KEYS=$(node -e 'const c=require("crypto"),k=c.generateKeyPairSync("ec",{namedCurve:"P-256"});require("fs").writeFileSync(process.env.SHOP_KEY_FILE,k.privateKey.export({type:"pkcs8",format:"pem"}),{mode:0o600});const p=k.publicKey.export({format:"jwk"});console.log(JSON.stringify({east:p,open:p}))')
export SHOP_SIGN_IN_KEYS
# With an account to send money to, the seed offers Mobile Money sent by hand.
export MOMO_ACCOUNT_NAME="${MOMO_ACCOUNT_NAME:-CI Test Shop}" MOMO_ACCOUNT_NUMBER="${MOMO_ACCOUNT_NUMBER:-0200000000}"
pnpm migrate
pnpm seed
pnpm exec medusa user -e ci@example.test -p ci-only-password-0001 || true
# The CETECH shop sells one company's goods, as on staging.
COMPANY_CODE=cb CHANNEL="CETECH Next.js shop" ACTION=only pnpm exec medusa exec ./src/scripts/channel-company.ts
# "east" may put a guest's order into an account, in the channel it sells in.
CHANNEL_ID=$(psql "$DATABASE_URL" -Atc "select id from sales_channel where name = 'CETECH Next.js shop' and deleted_at is null limit 1")
export CHANNEL_ID
SHOP_SIGN_IN_KEYS=$(node -e 'const k=JSON.parse(process.env.SHOP_SIGN_IN_KEYS);k.east.channels=[process.env.CHANNEL_ID];console.log(JSON.stringify(k))')
NODE_OPTIONS="--require $PWD/scripts/fake-paystack.cjs" nohup pnpm dev > "${MEDUSA_LOG:-/tmp/medusa.log}" 2>&1 &
for _ in $(seq 1 90); do curl -sf http://localhost:9000/health > /dev/null && exit 0; sleep 1; done
tail -50 "${MEDUSA_LOG:-/tmp/medusa.log}"; exit 1
