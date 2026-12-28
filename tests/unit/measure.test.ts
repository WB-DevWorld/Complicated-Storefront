import { beforeEach, expect, it, vi } from "vitest"
import type { Storefront } from "@/lib/config"
import { isPerson, opensPage, sourceOf, wordsOf } from "@/measure/visitor"
import { countBasket, countProduct, countRead, countSearch, countVisit, sameBasket, send, take } from "@/measure/tally"
import { totalsSchema } from "@/settings/measure"

const asked = { headers: new Headers() }
vi.mock("next/headers", () => ({ headers: async () => asked.headers }))

const shop = { id: "north", publicOrigin: "https://www.company.test", publicPath: "/shop", measure: true, preview: false, payments: [{ hosts: ["checkout.pay.test"] }], signIn: { issuer: "https://id.lobby.test" } } as unknown as Storefront
const w = { shop, country: "gh" }
const phone = "Mozilla/5.0 (Linux; Android 14; CUBOT KINGKONG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141 Mobile Safari/537.36"
const head = (more: Record<string, string> = {}) => new Headers({ "user-agent": phone, "sec-fetch-mode": "navigate", ...more })

/** A clean count for each test, and what a send says. */
beforeEach(() => {
  Object.assign((globalThis as unknown as { __tally: object }).__tally, { rows: new Map(), baskets: new Map(), sending: undefined, said: undefined })
  vi.stubEnv("SETTINGS_URL", "http://dashboard.test"); vi.stubEnv("SETTINGS_KEY", "k"); vi.unstubAllGlobals(); vi.restoreAllMocks()
  asked.headers = head()
})
const counted = () => take()?.totals ?? []

it("knows what brought a visit, and that a customer who comes back from paying is not a new one", () => {
  const from = (referer: string | null, query = "", more = {}) => sourceOf(shop, new URLSearchParams(query), head({ ...(referer ? { referer } : {}), ...more }))
  expect(from(null)).toBe("direct")
  expect(from("https://www.google.com/")).toBe("search"); expect(from("android-app://com.google.android.googlequicksearchbox/")).toBe("search")
  expect(from("https://mail.google.com/")).toBe("email"); expect(from("android-app://com.google.android.gm/")).toBe("email")
  expect(from("https://gemini.google.com/")).toBe("ai"); expect(from("https://chatgpt.com/", "utm_source=chatgpt.com")).toBe("ai")
  expect(from("https://l.facebook.com/", "fbclid=abc")).toBe("social"); expect(from("https://t.co/")).toBe("social")
  expect(from(null, "utm_source=whatsapp")).toBe("chat"); expect(from(null, "utm_source=news&utm_medium=email")).toBe("email")
  expect(from("https://www.google.com/", "gclid=abc")).toBe("ad"); expect(from(null, "utm_source=facebook&utm_medium=paid_social")).toBe("ad")
  expect(from("https://www.company.test/gh/")).toBe("own"); expect(from("https://company.test/")).toBe("own"); expect(from("https://www.company.test/shopping")).toBe("own")
  expect(from("https://blog.test/a")).toBe("other"); expect(from("not an address")).toBe("direct")
  for (const inside of ["https://www.company.test/shop", "https://www.company.test/shop/gh/en", "https://checkout.pay.test/x", "https://id.lobby.test/x"]) expect(from(inside), inside).toBeNull()
  expect(from(null, "", { "sec-fetch-site": "same-origin" })).toBeNull()
})

it("counts people, and no program, copy, reload or page fetched ahead", () => {
  expect(isPerson(head())).toBe(true)
  for (const name of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "WhatsApp/2.23", "curl/8", "storefront-release-check", "Mozilla/5.0 (X11) HeadlessChrome/141", ""]) expect(isPerson(head({ "user-agent": name })), name).toBe(false)
  for (const [name, value] of [["x-kept-copy", "1"], ["sec-purpose", "prefetch;prerender"], ["purpose", "prefetch"], ["cache-control", "max-age=0"]] as const) expect(isPerson(head({ [name]: value })), name).toBe(false)
  expect(opensPage(head())).toBe(true); expect(opensPage(head({ "sec-fetch-mode": "cors", accept: "text/html" }))).toBe(false)
  expect(opensPage(new Headers({ accept: "text/html,*/*" }))).toBe(true); expect(opensPage(new Headers({ accept: "*/*" }))).toBe(false)
})

it("keeps the words of a search only when nothing in it can tell who searched", () => {
  expect(wordsOf("  Green   PAINT ")).toBe("green paint"); expect(wordsOf("4L paint")).toBe("paint"); expect(wordsOf("échelle d'atelier")).toBe("échelle d'atelier")
  for (const q of ["ama@example.test", "Ama Test ama @ example.test", "Ama 020 000 0000", "Ama 0200000000", "٠٢٠٠٠٠٠٠٠٠ ama", "https://example.test/ama", "www.example.test", "please call Ama at the shop in Accra", "12", "--", "P4-20", "a".repeat(80)]) expect(wordsOf(q), q).toBeNull()
})

it("counts how a text was opened, what brought the reader, and a product opened from it", async () => {
  const own = { ...shop, content: { articles: [{ name: "how-to" }], pages: [] } } as unknown as Storefront, here = { shop: own, country: "gh", path: "/shop/gh/en" }, inside = "https://www.company.test/shop/gh/en"
  asked.headers = head({ referer: "https://www.google.com/" }); await countRead(here, "/articles/how-to", {})
  asked.headers = head({ referer: `${inside}/articles` }); await countRead(here, "/articles/how-to", {})
  // The same page again, and a program.
  asked.headers = head({ referer: `${inside}/articles/how-to` }); await countRead(here, "/articles/how-to", {})
  asked.headers = head({ "user-agent": "curl/8" }); await countRead(here, "/articles/how-to", {})
  asked.headers = head({ referer: `${inside}/articles/how-to` }); await countProduct(here, "/shop/gh/en/products/paint")
  // A name nobody wrote is not kept, whoever sends it.
  asked.headers = head({ referer: `${inside}/articles/ama-020000` }); await countProduct(here, "/shop/gh/en/products/paint")
  const [row] = counted()
  expect(row).toMatchObject({ reads: { "articles/how-to": 2 }, landed: { "search articles/how-to": 1 }, led: { "articles/how-to": 1 }, steps: { product: 2 } })
  expect(() => totalsSchema.parse({ batch: crypto.randomUUID(), totals: [row] })).not.toThrow()
})

it("lets no personal data into what is sent", async () => {
  const private_ = { email: "ama@example.test", phone: "+233200000000", basket: "cart_01SECRET", ip: "198.51.100.7", ref: "https://blog.test/ama-test", cookie: "sf_north_cart_gh=cart_01SECRET" }
  asked.headers = head({ referer: private_.ref, "x-client-ip": private_.ip, cookie: private_.cookie })
  countVisit(w, sourceOf(shop, new URLSearchParams({ utm_source: private_.email, utm_campaign: private_.phone }), asked.headers)!)
  await countProduct(w, "/shop/gh/en/products/paint")
  for (const q of [private_.email, `Ama ${private_.phone}`, "green paint", "constructor", "constructor"]) await countSearch(w, "/shop/gh/en/search", q, 0)
  for (const step of ["basket", "address", "delivery", "pay", "sent", "order"] as const) countBasket(w, step, private_.basket)
  const sent = JSON.stringify(take())
  for (const x of [...Object.values(private_), "SECRET", "Ama", "Android", "blog", "example"]) expect(sent).not.toContain(x)
  expect(counted()).toEqual([{ shop: "north", day: new Date().toISOString().slice(0, 10), country: "gh", steps: { visit: 1, product: 1, search: 5, empty: 5, basket: 1, address: 1, delivery: 1, pay: 1, sent: 1, order: 1 }, sources: { other: 1 }, emptyFor: { "green paint": 1, constructor: 2 } }])
  // And the shape has no room for any.
  const good = take()!, row = good.totals[0]!
  expect(totalsSchema.safeParse(good).success).toBe(true)
  for (const bad of [{ ...row, email: private_.email }, { ...row, emptyFor: { [private_.email]: 1 } }, { ...row, emptyFor: { "ama 0200000000": 1 } }, { ...row, steps: { [private_.basket]: 1 } }, { ...row, sources: { [private_.ref]: 1 } }, { ...row, day: "2026-12-24T10:00:00Z" }, { ...row, country: private_.ip }])
    expect(totalsSchema.safeParse({ ...good, totals: [bad] }).success).toBe(false)
  expect(totalsSchema.safeParse({ ...good, visitor: "x" }).success).toBe(false)
})

it("counts each step once for a basket, also for the copy made after a payment page was opened", () => {
  for (const id of ["a", "a", "b"]) countBasket(w, "address", id)
  sameBasket("a", "a2"); countBasket(w, "address", "a2"); countBasket(w, "sent", "a2")
  expect(counted()[0]!.steps).toEqual({ address: 2, sent: 1 })
})

it("takes another size, page or filter for the same look", async () => {
  asked.headers = head({ referer: "https://www.company.test/shop/gh/en/products/paint?v=1" }); await countProduct(w, "/shop/gh/en/products/paint")
  asked.headers = head({ referer: "https://www.company.test/shop/gh/en/search?q=paint&page=2" }); await countSearch(w, "/shop/gh/en/search", "paint", 3)
  expect(counted()).toEqual([])
  await countSearch(w, "/shop/gh/en/search", "brush", 3); await countProduct(w, "/shop/gh/en/products/paint")
  expect(counted()[0]!.steps).toEqual({ search: 1, product: 1 })
})

it("counts nothing for a draft, a shop that didn't ask for it, or a server without a dashboard", () => {
  countBasket({ shop: { ...shop, measure: false }, country: "gh" }, "order", "x"); countBasket({ shop: { ...shop, preview: true }, country: "gh" }, "order", "x")
  vi.stubEnv("SETTINGS_URL", ""); countBasket(w, "order", "x"); expect(counted()).toEqual([])
})

it("sends the same batch until the dashboard has it, and never holds the next back for one that doesn't fit", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {}), got: { batch: string; totals: { steps: object }[] }[] = []
  let status = 500
  vi.stubGlobal("fetch", async (_: URL, init: RequestInit) => { got.push(JSON.parse(String(init.body))); return new Response(null, { status }) })
  countBasket(w, "order", "a"); await send(); countBasket(w, "order", "b"); await send()
  expect(got[1]).toEqual(got[0]); expect(log).toHaveBeenCalledTimes(1)
  status = 200; await send(); await send()
  expect(got[2]!.batch).toBe(got[0]!.batch); expect(got[3]!.batch).not.toBe(got[0]!.batch); expect(got[3]!.totals[0]!.steps).toEqual({ order: 1 })
  await send(); expect(got).toHaveLength(4)
  status = 400; countBasket(w, "order", "c"); await send(); expect(take()).toBeUndefined()
})
