// A new shop without anybody at its server: its keys, its first publishing, and what is still missing.
import { generateKeyPairSync, createPublicKey, verify } from "node:crypto"
import http from "node:http"
import { calculateJwkThumbprint, exportJWK, importPKCS8, importSPKI } from "jose"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { note } from "@/auth/customer"
import { parseStorefronts, type Storefront } from "@/lib/config"
import { open, seal } from "@/lib/vault"
import { answers, type Line, type Ready } from "../src/ready"
import { KEY, ORIGIN, published, startDashboard } from "./start"

const VAULT = "test-only-vault-test-only-vault-1234", PK = `pk_${"0123456789abcdef".repeat(3)}beef`, PK2 = `pk_${"fedcba9876543210".repeat(3)}cafe`
process.env.VAULT_KEY = VAULT
type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
/** A pretend Medusa with only what these checks ask for. */
const store = { keys: [PK, PK2], providers: {} as Record<string, string[]>, products: 0, delivery: 0, down: false, carts: 0, seen: [] as string[] }
const medusa = http.createServer((req, res) => {
  const url = new URL(req.url!, "http://x"), send = (o: object, code = 200) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)) }
  store.seen.push(`${req.method} ${url.pathname}`); req.resume()
  if (store.down) return send({ message: "down" }, 502)
  if (!store.keys.includes(String(req.headers["x-publishable-api-key"]))) return send({ type: "not_allowed", message: "A valid publishable key is required to proceed with the request" }, 400)
  if (url.pathname === "/store/regions") return send({ regions: [{ id: "reg_gh", currency_code: "ghs", countries: [{ iso_2: "gh" }] }] })
  if (url.pathname === "/store/payment-providers") return send({ payment_providers: (store.providers[url.searchParams.get("region_id")!] ?? []).map((id) => ({ id })) })
  if (url.pathname === "/store/products") return send({ products: [], count: store.products })
  if (url.pathname === "/store/carts") return send({ cart: { id: `cart_${++store.carts}` } })
  if (url.pathname === "/store/shipping-options") return send({ shipping_options: Array(store.delivery).fill({ id: "so_1" }) })
  send({}, 404)
})
let board: Awaited<ReturnType<typeof startDashboard>>, owner: Caller, publisher: Caller, other: Caller, north: number, shop: number, key: number
const publish = (who: Caller, data: object = {}, id = shop) => who.call("PATCH", `/shops/${id}`, { ...data, _status: "published" })
const draft = (data: object, id = shop) => owner.call("PATCH", `/shops/${id}?draft=true`, { ...data, _status: "draft" })
const live = async (id = "blue-door") => (await published()).body.storefronts.find((s: { id: string }) => s.id === id)
const said = (r: { body: unknown }) => JSON.stringify(r.body)
/** The shop's server asks, with what it has and what it could not use. */
const server = async (tag: string | null, refused: object = {}) => (await published({ ...(tag ? { "if-none-match": tag } : {}), "x-refused": encodeURIComponent(JSON.stringify(refused)) })).tag
const ready = async (who = owner, id = shop) => { await new Promise((r) => setTimeout(r, 3100)); return (await who.call("GET", `/shops/${id}/ready`)).body as Ready }
const line = (r: Ready, id: string) => r.lines.find((l) => l.id === id) as Line

beforeAll(async () => {
  await new Promise<void>((done) => medusa.listen(0, "127.0.0.1", done))
  board = await startDashboard({ VAULT_KEY: VAULT, MEDUSA_URL: `http://127.0.0.1:${(medusa.address() as { port: number }).port}` })
  owner = await board.signIn(board.owner)
  north = (await owner.call("GET", "/shops?draft=true&depth=0&where[key][equals]=north")).body.docs[0].id
  const made = await owner.call("POST", "/shops?draft=true", { name: "Blue", key: "blue", look: { primary: "#112233", accent: "#445566", header: "#778899" }, _status: "draft" })
  expect(made.status, said(made)).toBe(201); shop = made.body.doc.id
  const add = async (name: string, shops: object[]) => { const p = board.lobby.person(name); expect((await owner.call("POST", "/staff", { name, person: p.id, shops })).status).toBe(201); return board.signIn(p) }
  publisher = await add("Esi Publisher", [{ shop, role: "publisher" }]); other = await add("Kojo North", [{ shop: north, role: "owner" }])
})
afterAll(async () => { medusa.close(); await board?.stop() })

describe("a shop's keys", () => {
  it("go in and never come out", async () => {
    const made = await owner.call("POST", "/keys", { shop, kind: "medusa", value: ` ${PK}\n` })
    expect(made.status, said(made)).toBe(201); key = made.body.doc.id
    const kept = board.sql(`select sealed from keys where id = ${key}`)[0]!
    expect(open("blue", "BLUE_MEDUSA_KEY", kept)).toBe(PK)
    const all = [made, await owner.call("GET", "/keys?depth=2"), await owner.call("GET", `/keys/${key}?showHiddenFields=true&draft=true`), await owner.call("PATCH", `/keys/${key}`, { ready: false }), await owner.call("GET", `/shops/${shop}?draft=true&depth=2`)].map(said).join("")
    expect(all).not.toContain(PK); expect(all).not.toContain(PK.slice(4, 30)); expect(all).not.toContain(kept.slice(0, 30))
    expect(made.body.doc).toMatchObject({ setting: "BLUE_MEDUSA_KEY", last: "beef", kind: "medusa" }); expect(made.body.doc.changedBy).toBeTruthy()
    expect(board.sql(`select count(*) from keys k where k::text like '%${PK}%'`)).toEqual(["0"])
    expect(open("blue", "BLUE_MEDUSA_KEY", board.sql(`select sealed from keys where id = ${key}`)[0]!)).toBe(PK) // the change without a value left it alone
  })
  it("are nothing brand staff can read, add, change or remove, not even a brand's owner", async () => {
    for (const who of [publisher, other]) {
      for (const [method, path, body] of [["GET", "/keys"], ["GET", `/keys/${key}`], ["GET", "/keys/count"], ["GET", `/keys?where[shop][equals]=${shop}`], ["POST", "/keys", { shop: who === other ? north : shop, kind: "signin", make: true }], ["PATCH", `/keys/${key}`, { value: PK2 }], ["DELETE", `/keys/${key}`]] as const)
        expect((await who.call(method, path, body)).status, `${method} ${path}`).toBe(403)
    }
    expect((await fetch(`${ORIGIN}/api/keys`)).status).toBe(403)
    expect(await (await publisher.go("/admin/collections/keys")).text()).not.toContain("BLUE_MEDUSA_KEY")
  })
  it("can't be put in wrong, twice, or as another one's", async () => {
    for (const [body, status, say] of [[{ shop, kind: "medusa", value: PK2 }, 409, "already"], [{ shop: north, kind: "medusa", value: "sk_secret" }, 400, "secret key"], [{ shop: north, kind: "medusa", value: "hello" }, 400, "pk_"], [{ shop: north, kind: "customer", value: "hello" }, 400, "not a private key"], [{ shop: north, kind: "medusa", make: true }, 400, "Medusa makes"], [{ shop: north, kind: "customer" }, 400, "Paste the key"]] as const) {
      const r = await owner.call("POST", "/keys", body); expect(r.status, said(r)).toBe(status); expect(said(r)).toContain(say); expect(said(r)).not.toContain("sk_secret")
    }
    await owner.call("PATCH", `/keys/${key}`, { shop: north, kind: "signin", sealed: "v1.a.b", setting: "MEDUSA_URL", last: "xxxx" })
    expect(board.sql(`select shop_id, kind, setting, last from keys where id = ${key}`)).toEqual([`${shop}|medusa|BLUE_MEDUSA_KEY|beef`])
  })
  it("open only for their own shop and name, and only whole", () => {
    const locked = seal("blue-door", "BLUE_DOOR_MEDUSA_KEY", PK)
    expect(locked).toMatch(/^v1\.[\w-]{16}\.[\w-]+$/); expect(open("blue-door", "BLUE_DOOR_MEDUSA_KEY", locked)).toBe(PK); expect(seal("blue-door", "BLUE_DOOR_MEDUSA_KEY", PK)).not.toBe(locked)
    expect(() => open("north", "BLUE_DOOR_MEDUSA_KEY", locked)).toThrow(); expect(() => open("blue-door", "BLUE_DOOR_CUSTOMER_KEY", locked)).toThrow()
    expect(() => open("blue-door", "BLUE_DOOR_MEDUSA_KEY", `${locked.slice(0, -3)}AAA`)).toThrow(); expect(() => open("blue-door", "BLUE_DOOR_MEDUSA_KEY", "plain")).toThrow()
    process.env.VAULT_KEY = "x".repeat(40); expect(() => open("blue-door", "BLUE_DOOR_MEDUSA_KEY", locked)).toThrow()
    process.env.VAULT_KEY = "short"; expect(() => seal("a", "A_MEDUSA_KEY", "x")).toThrow("VAULT_KEY"); process.env.VAULT_KEY = VAULT
  })
  it("follow a short name that changes before the shop is public", async () => {
    expect((await draft({ key: "blue-door" })).status).toBe(200)
    const [name, sealed] = board.sql(`select setting, sealed from keys where id = ${key}`)[0]!.split("|")
    expect(name).toBe("BLUE_DOOR_MEDUSA_KEY"); expect(open("blue-door", name!, sealed!)).toBe(PK)
  })
})

const address = { ours: true, publicOrigin: "http://blue.localhost:3100", hosts: [{ host: "blue.localhost:3100" }] }
describe("the first publishing", () => {
  it("is refused without a key, or with one that Medusa doesn't take", async () => {
    expect((await publish(owner)).status).toBe(400) // no address
    expect((await owner.call("DELETE", `/keys/${key}`)).status).toBe(200)
    const none = await publish(owner, { address }); expect(none.status).toBe(400); expect(said(none)).toContain("no Medusa key")
    key = (await owner.call("POST", "/keys", { shop, kind: "medusa", value: "pk_wrong" })).body.doc.id
    const wrong = await publish(owner, { address }); expect(wrong.status).toBe(400); expect(said(wrong)).toContain("doesn't take this shop's key")
    expect((await owner.call("PATCH", `/keys/${key}`, { value: PK })).body.doc.last).toBe("beef")
  })
  it("is refused for a name the shop's server has no value for", async () => {
    await owner.call("DELETE", `/keys/${key}`); await server(null, { "blue-door--draft": "This server has no value for BLUE_DOOR_MEDUSA_KEY" })
    const connection = { urlEnv: "MEDUSA_URL", publishableKeyEnv: "BLUE_DOOR_MEDUSA_KEY" }
    const lacks = await publish(owner, { address, connection }); expect(lacks.status).toBe(400); expect(said(lacks)).toContain("no value for BLUE_DOOR_MEDUSA_KEY")
    await server(null); await draft({ address, connection: { urlEnv: null, publishableKeyEnv: null } })
    key = (await owner.call("POST", "/keys", { shop, kind: "medusa", value: PK })).body.doc.id
  })
  it("is refused where Medusa lets nobody pay, and asks for words only in the shop's own language", async () => {
    const selling = { checkoutCountries: ["gh"], payments: [{ provider: "pp_card", label: "Card" }] }
    const unpaid = await publish(owner, { selling }); expect(unpaid.status).toBe(400); expect(said(unpaid)).toContain("no way to pay in Ghana")
    store.providers.reg_gh = ["pp_card"]
    const wide = await publish(owner, { selling: { ...selling, checkoutCountries: ["gh", "ng"] } }); expect(said(wide)).toContain("no way to pay in Nigeria")
    const french = await publish(owner, { selling: { ...selling, languages: ["en", "fr"] } }); expect(french.status).toBe(400); expect(said(french)).toContain("number 1, French")
    const done = await publish(owner, { selling: { ...selling, languages: ["en"] } }); expect(done.status, said(done)).toBe(200)
    const record = await live()
    expect(record).toMatchObject({ payments: [{ provider: "pp_card", label: { en: "Card" } }], medusa: { urlEnv: "MEDUSA_URL", publishableKeyEnv: "BLUE_DOOR_MEDUSA_KEY" } })
    expect(open("blue-door", "BLUE_DOOR_MEDUSA_KEY", record.keys.BLUE_DOOR_MEDUSA_KEY)).toBe(PK)
    expect(parseStorefronts([record])[0]!.payments[0]!.label).toEqual({ en: "Card" })
    for (const own of ["orderEmails", "visitors", "discountCodes"]) expect(record).not.toHaveProperty(own)
    expect((await published()).body.drafts.find((s: Storefront) => s.id === "blue-door").keys).toEqual(record.keys)
  })
  it("says Open only once the shop's server has taken it, else what it said", async () => {
    const stands = async () => (await ready()).standing
    const tag = await server(null); expect((await stands()).state).toBe("waiting")
    await server(tag, { "blue-door": "This server has no value for X" }); expect(await stands()).toMatchObject({ state: "refused", say: "This server has no value for X" })
    await server(tag); expect((await stands()).name).toBe("Open")
    // Another shop's draft changes the whole answer, but not what customers of this one see.
    await draft({ name: "North, soon" }, north); expect((await stands()).name).toBe("Open")
    expect((await publish(publisher, { look: { tagline: "Doors in blue" } })).status).toBe(200); expect((await stands()).state).toBe("waiting")
  })
  it("replaces a key at once, without standing in a publisher's way", async () => {
    const before = await published(), had = await live()
    expect((await owner.call("PATCH", `/keys/${key}`, { value: PK2 })).body.doc.last).toBe("cafe")
    const after = await published(), now = await live()
    expect(after.tag).not.toBe(before.tag); expect(now.keys).not.toEqual(had.keys); expect(open("blue-door", "BLUE_DOOR_MEDUSA_KEY", now.keys.BLUE_DOOR_MEDUSA_KEY)).toBe(PK2)
    const again = await publish(publisher, { look: { tagline: "Doors in every blue" } }); expect(again.status, said(again)).toBe(200)
    const gone = await owner.call("DELETE", `/keys/${key}`); expect(gone.status).toBe(400); expect((await live()).keys).toEqual(now.keys)
  })
  it("never holds up a public shop while Medusa is away, wrong or without a way to pay", async () => {
    store.down = true; expect((await publish(publisher, { look: { tagline: "One" } })).status).toBe(200); store.down = false
    store.providers.reg_gh = []; store.keys = []; expect((await publish(owner, { look: { tagline: "Two" } })).status).toBe(200)
    store.providers.reg_gh = ["pp_card"]; store.keys = [PK, PK2]
    const more = await publish(owner, { selling: { checkoutCountries: ["gh", "ng"] } }); expect(more.status).toBe(400)
    await draft({ selling: { checkoutCountries: ["gh"] } })
    // A shop whose key stands on its own server can't be asked about, and is left alone.
    expect((await publish(owner, { selling: { ratesUrl: null } }, north)).status).toBe(200); expect((await live("north")).keys).toBeUndefined()
  })
})

describe("a pair of keys", () => {
  const cut = (text: string) => ({ pem: text.split("\n\n")[0]!, jwk: JSON.parse(text.split("\n").at(-1)!) })
  it("is made here for Medusa, and used only once somebody says that Medusa has the public half", async () => {
    const made = await owner.call("POST", "/keys", { shop, kind: "customer", make: true, ready: true }), doc = made.body.doc
    expect(made.status, said(made)).toBe(201); expect(doc).toMatchObject({ setting: "BLUE_DOOR_CUSTOMER_KEY", ready: false }); expect(doc.last ?? null).toBeNull()
    expect(said(made)).not.toContain("PRIVATE"); expect(JSON.parse(doc.publicHalf)["blue-door"]).toEqual({ kty: "EC", crv: "P-256", x: expect.any(String), y: expect.any(String) })
    expect((await live()).medusa.customerKeyEnv).toBeUndefined()
    expect((await owner.call("PATCH", `/keys/${doc.id}`, { ready: true })).status).toBe(200)
    const record = await live(); expect(record.medusa.customerKeyEnv).toBe("BLUE_DOOR_CUSTOMER_KEY")
    const [head, body, sign] = note({ id: "blue-door" } as Storefront, "person-1", open("blue-door", "BLUE_DOOR_CUSTOMER_KEY", record.keys.BLUE_DOOR_CUSTOMER_KEY)).split(".")
    expect(verify("sha256", Buffer.from(`${head}.${body}`), { key: createPublicKey({ key: JSON.parse(doc.publicHalf)["blue-door"], format: "jwk" }), dsaEncoding: "ieee-p1363" }, Buffer.from(sign!, "base64url"))).toBe(true)
    // A new pair waits again, and the shop goes on without it.
    expect((await owner.call("PATCH", `/keys/${doc.id}`, { make: true, ready: true })).body.doc.publicHalf).not.toBe(doc.publicHalf)
    expect((await live()).keys).not.toHaveProperty("BLUE_DOOR_CUSTOMER_KEY")
  })
  it("has the form and the number the sign-in kit wants", async () => {
    const { doc } = (await owner.call("POST", "/keys", { shop, kind: "signin", make: true })).body, { pem, jwk } = cut(doc.publicHalf)
    await owner.call("PATCH", `/keys/${doc.id}`, { ready: true })
    expect((await live()).keys).not.toHaveProperty("BLUE_DOOR_SIGNIN_KEY") // nothing signs in yet
    expect((await publish(owner, { connection: { signIn: { clientId: "blue-door", issuer: "https://id.example.com/realms/one", api: "https://id.example.com", website: "https://www.example.com" } } })).status).toBe(200)
    const record = await live(); expect(record.signIn.privateKeyEnv).toBe("BLUE_DOOR_SIGNIN_KEY")
    const mine = await exportJWK(await importPKCS8(open("blue-door", "BLUE_DOOR_SIGNIN_KEY", record.keys.BLUE_DOOR_SIGNIN_KEY), "ES256", { extractable: true }))
    expect(await exportJWK(await importSPKI(pem, "ES256", { extractable: true }))).toEqual({ kty: "EC", crv: "P-256", x: mine.x, y: mine.y })
    expect(jwk).toMatchObject({ x: mine.x, y: mine.y, kid: await calculateJwkThumbprint(mine) }); expect(jwk.d).toBeUndefined()
    const typed = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" }).toString()
    expect((await owner.call("PATCH", `/keys/${doc.id}`, { value: typed })).status).toBe(200)
    expect(open("blue-door", "BLUE_DOOR_SIGNIN_KEY", (await live()).keys.BLUE_DOOR_SIGNIN_KEY)).toBe(typed)
  })
  it("and no other key comes along with a copy of the shop", async () => {
    const made = await owner.call("POST", `/shops/${shop}/duplicate`, { _status: "draft" }); expect(made.status).toBe(200)
    expect((await owner.call("GET", `/keys?where[shop][equals]=${made.body.doc.id}`)).body.totalDocs).toBe(0)
    expect(JSON.stringify((await published()).body.drafts.find((s: Storefront) => s.id === made.body.doc.key))).not.toContain("BLUE_DOOR")
  })
})

it("sets order emails, statistics, codes and what customers may do with a basket or an order for the platform owner only, and leaves them out again", async () => {
  const again = { shareBasket: true, buyAgain: true, returnRequests: true, quoteRequests: true, buyerDetails: true }, off = { shareBasket: false, buyAgain: false, returnRequests: false, quoteRequests: false, buyerDetails: false }
  const connection = { marketplace: true, orderEmails: { host: "smtp.example.com", from: "orders@example.com", passwordEnv: "ORDER_MAIL_PASSWORD", news: true }, visitors: { urlEnv: "VISITS_URL", websiteId: "00000000-0000-4000-8000-000000000000" } }
  await publish(publisher, { connection, selling: { discountCodes: true, ...again } }); for (const own of ["orderEmails", "discountCodes", "marketplace", ...Object.keys(again)]) expect(await live()).not.toHaveProperty(own)
  const half = await publish(owner, { connection: { orderEmails: { host: "smtp.example.com" } } }); expect(half.status).toBe(400); expect(said(half)).toContain("Order emails")
  expect((await publish(owner, { connection, selling: { discountCodes: true, ...again } })).status).toBe(200)
  const record = await live(); expect(record).toMatchObject({ ...connection, discountCodes: true, ...again }); expect(parseStorefronts([record])[0]!.orderEmails).toMatchObject({ port: 465 })
  expect((await publish(owner, { connection: { marketplace: false, orderEmails: { host: null, from: null, passwordEnv: null, news: false }, visitors: { urlEnv: null, websiteId: null } }, selling: { discountCodes: false, ...off } })).status).toBe(200)
  for (const own of ["orderEmails", "visitors", "discountCodes", "marketplace", ...Object.keys(again)]) expect(await live()).not.toHaveProperty(own)
})

describe("what is still missing", () => {
  it("says so for each thing, with who does it, and never calls something good that nobody looked at", async () => {
    const r = await ready()
    expect(line(r, "key").state).toBe("ok"); expect(line(r, "providers").state).toBe("ok"); expect(line(r, "regions").state).toBe("ok")
    expect(line(r, "products")).toMatchObject({ state: "missing", who: "Medusa's team" }); expect(line(r, "choices")).toMatchObject({ state: "missing", what: expect.stringContaining("Ghana") }); expect(new Set(r.lines.map((l) => l.id)).size).toBe(r.lines.length)
    expect(line(r, "returns")).toMatchObject({ state: "missing", who: "The brand's staff" }); expect(line(r, "address").state).toBe("not checked"); expect(line(r, "server").state).toBe("not checked")
    expect(line(r, "orderEmails")).toMatchObject({ state: "missing", fine: true }); expect(line(r, "products").fine).toBeUndefined(); expect(line(r, "tagline").state).toBe("ok")
    store.products = 3; store.delivery = 1; const carts = store.carts, better = await ready()
    expect([line(better, "products").state, line(better, "choices").state]).toEqual(["ok", "ok"]); expect(store.carts).toBe(carts) // the same empty basket
    store.down = true; const away = await ready(); store.down = false
    for (const id of ["key", "products", "regions", "providers", "choices"]) expect(line(away, id).state, id).toBe("not checked")
  })
  it("wants pages that are public, and ways to pay that Medusa has", async () => {
    const body = { root: { type: "root", format: "", indent: 0, version: 1, direction: "ltr", children: [{ type: "paragraph", format: "", indent: 0, version: 1, direction: "ltr", textFormat: 0, children: [{ type: "text", text: "Seven days", format: 0, detail: 0, mode: "normal", style: "", version: 1 }] }] } }
    const page = (await owner.call("POST", "/pages?draft=true", { shop, name: "returns", title: "Returns", body })).body.doc.id; store.providers.reg_gh = ["pp_other"]
    const r = await ready(); expect(line(r, "returns")).toMatchObject({ state: "missing", what: expect.stringContaining("not public yet") }); expect(line(r, "providers")).toMatchObject({ state: "missing", what: expect.stringContaining("pp_card") })
    expect((await publisher.call("PATCH", `/pages/${page}`, { _status: "published" })).status).toBe(200); expect(line(await ready(), "returns").state).toBe("ok")
  })
  it("is for the people of that shop", async () => {
    const own = await publisher.call("GET", `/shops/${shop}/ready`); expect(own.status).toBe(200); expect(said(own)).not.toContain("/admin/collections/keys"); expect(said(own)).not.toMatch(/v1\.|pk_/)
    expect((await other.call("GET", `/shops/${shop}/ready`)).status).toBe(404); expect((await fetch(`${ORIGIN}/api/shops/${shop}/ready`)).status).toBe(401)
    expect(line((await other.call("GET", `/shops/${north}/ready`)).body, "key")).toMatchObject({ state: "not checked", fine: true, what: expect.stringContaining("on the shop's server") })
  })
  it("tries an address, but never one inside our own network", async () => {
    const at = (address: string) => async () => [{ address, family: address.includes(":") ? 6 : 4 }], get = (status: number) => (async () => new Response(null, { status })) as unknown as typeof fetch, never = (async () => { throw new Error("asked") }) as unknown as typeof fetch
    expect(await answers("https://a.example", "", true, get(200), at("192.0.2.10"))).toEqual({ state: "ok" })
    expect((await answers("https://a.example", "", true, get(404), at("192.0.2.10"))).state).toBe("missing"); expect((await answers("https://a.example", "", false, get(404), at("192.0.2.10"))).state).toBe("ok"); expect((await answers("https://a.example", "", true, get(530), at("192.0.2.10"))).state).toBe("missing")
    for (const inside of ["127.0.0.1", ...[[10, 0, 0, 5], [192, 168, 1, 1], [169, 254, 169, 254]].map((x) => x.join(".")), "::1", "::ffff:127.0.0.1", "fd00::1"]) expect((await answers("https://a.example", "", true, never, at(inside))).state, inside).toBe("not checked")
    for (const origin of ["http://a.example", "https://127.0.0.1", "https://[::1]", "https://a.example:8443"]) expect((await answers(origin, "", true, never, at("192.0.2.10"))).state, origin).toBe("not checked")
    expect((await answers("https://a.example", "", true, never, async () => { throw new Error("none") })).state).toBe("missing")
  })
})
