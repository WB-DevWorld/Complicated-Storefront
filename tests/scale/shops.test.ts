/**
 * How long a server of the shop answers nobody while it takes in the records of many shops. By hand, never in the
 * checks, because the times are this computer's: pnpm test:scale. Another choice of numbers: SHOPS=1000 pnpm test:scale.
 * What it said: docs/architecture/PUBLISHED-SETTINGS.md.
 *
 * Every shop is a copy of one test shop, once as public and once as draft, as the dashboard sends them. The network and
 * the dashboard's own work are not in the times.
 */
import { readFileSync } from "node:fs"
import { expect, it, vi } from "vitest"
import { merge } from "@/lib/published"

const NUMBERS = (process.env.SHOPS ?? "10,100,1000,5000").split(",").map(Number)
const { earlierShop: _, edgeKeyEnv: __, ...pottery } = JSON.parse(readFileSync("config/cetech-staging.json", "utf8")).find((s: { id: string }) => s.id === "cetech-clay")

it("takes in many shops", { timeout: 300_000 }, () => {
  vi.stubEnv("MEDUSA_URL", "https://medusa.example")
  for (const n of NUMBERS) {
    const shops = Array.from({ length: n }, (_, i) => {
      vi.stubEnv(`BRAND_${i}_MEDUSA_KEY`, "pk_test")
      return { ...pottery, id: `brand-${i}`, hosts: [`brand-${i}.example`], publicOrigin: `https://brand-${i}.example`, publicPath: "", medusa: { ...pottery.medusa, publishableKeyEnv: `BRAND_${i}_MEDUSA_KEY` } }
    })
    const body = JSON.stringify({ storefronts: shops, drafts: shops }), start = performance.now()
    const { list } = merge([], [], JSON.parse(body), "https://preview.example")
    console.log(`${n} shops: ${(body.length / 1e6).toFixed(1)} MB, ${Math.round(performance.now() - start)} ms`)
    expect(list).toHaveLength(2 * n)
  }
  vi.unstubAllEnvs()
})
