import { afterEach, expect, it, vi } from "vitest"
import list from "../../config/test.json"
import { storefrontSchema } from "@/lib/config"
import { call, NoAnswer, Refused } from "@/lib/medusa"

const shop = storefrontSchema.parse(list[0])
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })
it("takes a Medusa that is too busy for one that gave no answer, and never for a no", async () => {
  vi.stubEnv(shop.medusa.urlEnv, "http://medusa.test"); vi.stubEnv(shop.medusa.publishableKeyEnv, "pk")
  const says = (status: number) => vi.stubGlobal("fetch", async () => new Response("{}", { status }))
  for (const status of [429, 503]) { says(status); await expect(call(shop, "/store/products"), String(status)).rejects.toBeInstanceOf(NoAnswer) }
  says(404); await expect(call(shop, "/store/products")).rejects.toBeInstanceOf(Refused)
})
