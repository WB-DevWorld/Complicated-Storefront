import { afterEach, expect, it, vi } from "vitest"
import { readFileSync } from "node:fs"
import { live, parseStorefronts } from "@/lib/config"
import { savedAddresses } from "@/lib/medusa"

const [shop] = parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8")))
Object.assign(process.env, { MEDUSA_URL: "http://m", NORTH_KEY: "a" })
afterEach(() => { vi.unstubAllGlobals(); delete live.own; delete live.medusaOk })

it("reads every page of a customer's addresses, and shows unmarked ones only in a shop of the server's own file", async () => {
  const all = Array.from({ length: 250 }, (_, i) => ({ id: `a${i}`, metadata: i === 0 ? null : { storefront: i === 249 ? "north" : "west" } })), asked: string[] = []
  vi.stubGlobal("fetch", async (url: string) => {
    const q = new URL(url).searchParams, offset = Number(q.get("offset")), limit = Number(q.get("limit")); asked.push(`${offset}`)
    return Response.json({ addresses: all.slice(offset, offset + limit), count: all.length, offset, limit })
  })
  const ids = async () => (await savedAddresses(shop!, "token")).map((a) => a.id)
  live.own = new Set(["north"]); expect(await ids()).toEqual(["a0", "a249"]); expect(asked).toEqual(["0", "100", "200"])
  // The same shop, had it come from the dashboard alone.
  live.own = new Set(["south"]); expect(await ids()).toEqual(["a249"])
  expect(live.medusaOk!.get("north")).toBeGreaterThan(0)
})
