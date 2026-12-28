import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { costly } from "@/lib/limit"
import { visitorOf } from "@/lib/visitor-address"
import { allow, mayRead } from "@/lib/visitor-limits"
import { publish } from "../../deploy/release.mjs"
import { render } from "../../deploy/render.mjs"
import worker from "../../edge/worker.mjs"

const open = {}, behind = { edgeKeyEnv: "KEY" }, h = (all: Record<string, string>) => new Headers(all)
/** One of Cloudflare's machines, as the router sees it. */
const CF = "2400:cb00::7"
beforeEach(() => { vi.stubEnv("ADDRESS_FROM", "router") })
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

it("believes the router about who called, and nothing that the visitor wrote before it", () => {
  expect(visitorOf(open, h({ "x-forwarded-for": "192.0.2.1" }))).toBe("192.0.2.1")
  expect(visitorOf(open, h({ "x-forwarded-for": "192.0.2.99, 192.0.2.1", "cf-connecting-ip": "192.0.2.98", "x-client-ip": "192.0.2.97", "x-real-ip": "192.0.2.96" }))).toBe("192.0.2.1")
})
it("asks Cloudflare who its visitor is, but not a program that runs at Cloudflare", () => {
  expect(visitorOf(open, h({ "x-forwarded-for": CF, "cf-connecting-ip": "192.0.2.1" }))).toBe("192.0.2.1")
  expect(visitorOf(open, h({ "x-forwarded-for": `192.0.2.99, 192.0.2.1, ${[104, 16, 0, 9].join(".")}`, "cf-connecting-ip": "192.0.2.1" }))).toBe("192.0.2.1")
  expect(visitorOf(open, h({ "x-forwarded-for": CF, "cf-connecting-ip": "192.0.2.1", "cf-worker": "elsewhere.example" }))).toBe("2400:cb00:0:0::/64")
  // Without the name, everybody who comes through that machine would be one visitor.
  expect(visitorOf(open, h({ "x-forwarded-for": CF }))).toBeNull()
})
it("names nobody when it can't know, so that nobody is stopped for another", () => {
  for (const said of ["", "made-up", "127.0.0.1", "10.0.1.4", "::1", "::ffff:127.0.0.1", "fd00::4", "fe80::1", [172, 18, 0, 1].join("."), [192, 168, 1, 1].join(".")]) expect(visitorOf(open, h({ "x-forwarded-for": said })), said).toBeNull()
  expect(visitorOf(open, h({}))).toBeNull()
  // Not declared, or something else than we know: x-forwarded-for may come from the visitor.
  for (const from of ["", "yes"]) { vi.stubEnv("ADDRESS_FROM", from); expect(visitorOf(open, h({ "x-forwarded-for": "192.0.2.1", "cf-connecting-ip": "192.0.2.1" }))).toBeNull() }
})
it("believes only the website in front, for a shop that has one", () => {
  expect(visitorOf(behind, h({ "x-client-ip": "192.0.2.1", "x-forwarded-for": "192.0.2.2" }))).toBe("192.0.2.1")
  expect(visitorOf(behind, h({ "x-client-ip": "", "x-forwarded-for": "192.0.2.2" }))).toBeNull()
})
it("counts a whole IPv6 household as one, however its address is written", () => {
  const of = (a: string) => visitorOf(open, h({ "x-forwarded-for": a }))
  expect(of("2001:db8:1:2::1")).toBe("2001:db8:1:2::/64")
  for (const same of ["2001:0db8:1:2:ffff:ffff:ffff:ffff", "2001:DB8:1:2::9"]) expect(of(same)).toBe(of("2001:db8:1:2::1"))
  expect(of("2001:db8:1:3::1")).not.toBe(of("2001:db8:1:2::1")); expect(of("2001:db8::1")).toBe("2001:db8:0:0::/64")
  expect(of("::ffff:192.0.2.1")).toBe("192.0.2.1")
})
it("lets the Worker name the visitor, whatever the visitor named", async () => {
  let sent = new Headers()
  vi.stubGlobal("fetch", async (_: string, init: { headers: Headers }) => { sent = init.headers; return new Response("ok") })
  await worker.fetch(new Request("https://company.example/shop/gh/en", { headers: { "x-client-ip": "192.0.2.99", "x-edge-key": "forged", "cf-connecting-ip": "192.0.2.1" } }), { SHOP_PATH: "/shop", SHOP_HOST: "shop.example", EDGE_KEY: "k" })
  expect([sent.get("x-client-ip"), sent.get("x-edge-key")]).toEqual(["192.0.2.1", "k"])
})

it("counts only what makes the shop search", () => {
  const of = (path: string, asked = "") => costly(`/s/north/gh/en/${path}`, new URLSearchParams(asked))
  expect([of("search", "q=paint"), of("search/suggest", "q=pa"), of("quick-order", "list=A,1"), of("basket/shared", "p=A.1"), of("quote", "p=A.1"), of("%73earch", "q=a")]).toEqual(["search", "suggest", "quick-order", "quick-order", "quick-order", "search"])
  for (const [path, asked] of [["search"], ["search", "q=%20"], ["quick-order"], ["basket/shared"], ["quote"], ["products", "sort=name&page=2"], ["products/search", "q=x"], ["categories/paint", "brand=x"], ["search/brief", "id=1"], ["%", "q=1"]] as const) expect(of(path, asked), path).toBeNull()
})
it("gives each kind of search its own count, apart from forms", async () => {
  let fine = 0
  for (let i = 0; i < 400; i++) if (await mayRead("search", "x", 0)) fine++
  expect(fine).toBe(300); expect(await mayRead("suggest", "x", 0)).toBe(true); expect(await mayRead("quick-order", "x", 0)).toBe(true); expect(await mayRead("search", "y", 0)).toBe(true); expect(await allow("x", 0)).toBe(true)
  expect(await mayRead("search", "x", 60_000)).toBe(true)
})

it("tells the shop about its router, and opens no port beside it", () => {
  const today = render("production", publish({}, "1".repeat(40), "x:1"))
  expect(today).toMatch(/^ {4}ADDRESS_FROM: router$/m); expect(today).not.toMatch(/^\s*ports:/m)
})
