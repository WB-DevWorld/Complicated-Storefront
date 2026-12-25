// The rules of brands' own domains that need no server.
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { stateOf } from "../src/cloudflare"
import { afterLook, type Domain, GRACE } from "../src/domain-steps"
import { cleanHost, isBare, isPlatforms, platformHost, withPlatformAddress } from "../src/hosts"
import { publicLookup, seesProof } from "../src/proof"
import { butAddress, withDomains } from "../src/record"
import { pretendDns } from "./pretend-domains"

const settings = { PLATFORM_DOMAIN: "shops.platform.com", PLATFORM_TARGET: "customers.platform.net", DASHBOARD_ORIGIN: "https://desk.platform.org", IMPORT_FILE: "../config/test.json" }
beforeEach(() => { Object.assign(process.env, settings) })
afterEach(() => { for (const name of [...Object.keys(settings), "DNS_SERVERS"]) delete process.env[name] })

describe("a domain", () => {
  it("is kept in the one form DNS uses", () => {
    expect([" WWW.Brand.com. ", "bücher.de", "a.b-c.com.gh"].map(cleanHost)).toEqual(["www.brand.com", "xn--bcher-kva.de", "a.b-c.com.gh"])
  })
  it("is no address of a page, no number, no name of an inner network and nothing half", () => {
    for (const wrong of ["", null, 7, "https://brand.com", "brand.com/shop", "brand.com:80", "a@brand.com", "192.0.2.4", "0x7f.1", "127.1", "::1", "[::1]", "brand", "*.brand.com", "_x.brand.com", "-a.com", "a..com", "brand.local", "a.localhost", "a.123", `${"a".repeat(64)}.com`, `${"abcdefgh.".repeat(28)}com`]) expect(() => cleanHost(wrong), String(wrong)).toThrow()
  })
  it("is never the platform's own, or below it", () => {
    for (const own of ["shops.platform.com", "x.shops.platform.com", "customers.platform.net", "desk.platform.org", "south.localhost"]) expect(isPlatforms(own), own).toBe(true)
    for (const other of ["platform.com", "myshops.platform.com", "brand.com"]) expect(isPlatforms(other), other).toBe(false)
  })
  it("gets other advice when nothing stands in front of it", () => expect(["brand.com", "brand.com.gh", "www.brand.com", "www.brand.com.gh", "shop.brand.gh"].map(isBare)).toEqual([true, true, false, false, false]))
})

describe("an address from the platform", () => {
  it("is filled in where nobody typed one, and follows the short name", () => {
    const first = withPlatformAddress({}, "blue-door", undefined)
    expect(first).toEqual({ publicOrigin: "https://blue-door.shops.platform.com", hosts: [{ host: "blue-door.shops.platform.com" }] })
    expect(withPlatformAddress(first, "red-door", "blue-door").publicOrigin).toBe("https://red-door.shops.platform.com")
    const typed = { publicOrigin: "https://typed.com", hosts: [{ host: "typed.com" }] }
    expect(withPlatformAddress(typed, "red-door", "blue-door")).toEqual(typed)
  })
  it("never takes a name that the platform speaks with, and is off without the setting", () => {
    for (const key of ["admin", "www", "a.b", "", undefined]) expect(platformHost(key)).toBeUndefined()
    delete process.env.PLATFORM_DOMAIN
    expect(withPlatformAddress({}, "blue-door", undefined)).toEqual({})
  })
})

describe("the proof", () => {
  const now = Date.parse("2026-12-25T12:00:00Z"), at = (ago: number) => new Date(now - ago).toISOString()
  const d = (more: Partial<Domain>): Domain => ({ id: 1, shop: 1, host: "www.brand.com", status: "waiting", token: "t", createdAt: at(1000), updatedAt: at(1000), ...more })
  it("counts from the moment it is seen, and gives the name to this shop", () => expect(afterLook(d({}), "there", now)).toMatchObject({ status: "proven", held: "www.brand.com" }))
  it("warns when it is gone, and takes the domain out of use after seven days", () => {
    const live = d({ status: "live", provenAt: at(9e9), held: "www.brand.com" })
    expect(afterLook(live, "gone", now)).toMatchObject({ missingSince: at(0), reason: expect.stringContaining("1 January 2027") }); expect(afterLook(live, "gone", now).status).toBeUndefined()
    expect(afterLook({ ...live, missingSince: at(GRACE - 1) }, "gone", now).status).toBeUndefined()
    expect(afterLook({ ...live, missingSince: at(GRACE) }, "gone", now)).toMatchObject({ status: "failed", held: null, main: false })
    expect(afterLook({ ...live, missingSince: at(GRACE) }, "there", now)).toMatchObject({ missingSince: null, reason: null })
  })
  it("is never called gone because DNS didn't answer", () => {
    expect(afterLook(d({ status: "live", missingSince: at(GRACE * 3) }), "unknown", now)).toEqual({ checkedAt: at(0) })
    expect(afterLook(d({ status: "live" }), "unknown", now)).toEqual({ checkedAt: at(0) })
  })
  it("stops being looked for after 30 days", () => expect(afterLook(d({ createdAt: at(31 * 86_400_000) }), "gone", now).status).toBe("failed"))
  it("is read from a real DNS answer: there, gone, or no answer", async () => {
    const dns = await pretendDns()
    try {
      process.env.DNS_SERVERS = dns.address
      dns.txt.set("_shop-verify.a.com", ["v=spf1 -all", "shop-verify=token-that-is-longer-than-one-piece"]); dns.txt.set("_shop-verify.b.com", ["shop-verify=other"]); dns.special.set("_shop-verify.c.com", "broken"); dns.special.set("_shop-verify.d.com", "silent")
      const ask = (host: string) => seesProof(publicLookup(), host, "token-that-is-longer-than-one-piece")
      expect(await Promise.all(["a.com", "b.com", "nowhere.com", "c.com", "d.com"].map(ask))).toEqual(["there", "gone", "gone", "unknown", "unknown"])
    } finally { dns.stop() }
  })
})

it("Cloudflare's states: a renewal keeps a working shop, a lost name or certificate doesn't", () => {
  const s = (status: string, cert: string) => { const { live, lost } = stateOf({ id: "1", hostname: "a", status, ssl: { status: cert } }); return live ? "live" : lost ? "lost" : "waits" }
  expect([s("active", "active"), s("active_redeploying", "active"), s("active", "pending_validation"), s("pending", "active"), s("moved", "active"), s("blocked", "active"), s("active", "expired")]).toEqual(["live", "live", "waits", "waits", "lost", "lost", "lost"])
})

describe("the shop's record", () => {
  const r = { publicOrigin: "https://front.com", publicPath: "/shop", hosts: ["inner.front.com"], edgeKeyEnv: "X_EDGE_KEY", name: "X" }
  const d = (host: string, status: string, more = {}) => ({ host, status, ...more })
  it("is untouched without a working domain", () => { expect(withDomains(r, [])).toBe(r); expect(withDomains(r, [d("a.com", "proven", { main: true })])).toBe(r) })
  it("moves to the main domain, and the earlier addresses lead there", () => {
    const now = withDomains(r, [d("www.a.com", "live", { main: true }), d("a.com", "live"), d("old.com", "certificate", { wasLive: true }), d("new.com", "certificate")])
    expect(now).toEqual({ publicOrigin: "https://www.a.com", publicPath: "/shop", hosts: ["a.com", "www.a.com"], formerHosts: ["inner.front.com", "old.com"], name: "X" })
  })
  it("stays where it is without a main domain, and the others lead there", () => expect(withDomains(r, [d("a.com", "live")])).toEqual({ ...r, formerHosts: ["a.com"] }))
  it("lets a brand's owner change the address and nothing else", () => {
    expect(butAddress(withDomains(r, [d("a.com", "live", { main: true })]))).toEqual(butAddress(r))
    expect(butAddress({ ...r, payments: [1] })).not.toEqual(butAddress(r)); expect(butAddress({ ...r, publicPath: "" })).not.toEqual(butAddress(r))
  })
})
