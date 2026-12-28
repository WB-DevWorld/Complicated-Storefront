import { afterEach, expect, it, vi } from "vitest"
import { signIn } from "@/auth/service"
import { type Storefront, storefronts } from "@/lib/config"
import { signInOf } from "@/lib/door"
import { accessSettings } from "@/settings/access"

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it("uses a shop's new sign-in settings without a restart", async () => {
  vi.stubEnv("STOREFRONTS_FILE", "config/test-accounts.json"); vi.stubEnv("SESSION_SECRET", "test-only")
  vi.stubGlobal("fetch", async (url: string | URL) => {
    const issuer = String(url).split("/.well-known")[0]
    return Response.json({ issuer, authorization_endpoint: `${issuer}/auth`, token_endpoint: `${issuer}/token`, jwks_uri: `${issuer}/certs`, end_session_endpoint: `${issuer}/logout` })
  })
  const shop = storefronts().find((s) => s.id === "east") as Storefront, auth = signInOf(shop)!
  const client = async (a: typeof auth) => new URL((await signIn(shop, a, new Request(`${shop.publicOrigin}/shop/account/sign-in`))).headers.get("location")!).searchParams.get("client_id")
  expect(await client(auth)).toBe("east-shop")
  expect(await client({ ...auth, clientId: "east-shop-new" })).toBe("east-shop-new")
  // A new customer leaves for the link in an email, which works for 30 minutes. What the shop remembers of the start must last as long.
  const started = await signIn({ ...shop, access: accessSettings.parse({ sharedSignIn: false }) }, auth, new Request(`${shop.publicOrigin}/shop/account/sign-in?create=1`))
  const kept = started.headers.getSetCookie().filter((c) => /signin-flow=|_began=/.test(c))
  expect(kept.map((c) => /Max-Age=(\d+)/.exec(c)?.[1])).toEqual(["1800", "1800"])
})
