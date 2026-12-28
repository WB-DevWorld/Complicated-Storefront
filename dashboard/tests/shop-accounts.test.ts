// Asking AccessLobby for customer accounts of a new shop, with a pretend AccessLobby that checks the service's signature: nothing goes out before the platform owner sends it.
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { pretendLobbyService } from "./pretend-lobby-service"
import { published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, lobby: Awaited<ReturnType<typeof pretendLobbyService>>, platform: Caller, ama: Caller, north: number, south: number, line: number
const extra: Record<string, string> = { REGISTRY_SECONDS: "1" }
const next = async (id = line) => (await platform.call("GET", `/shop-accounts/${id}/next`)).body
const press = (what: string, id = line, who = platform) => who.call("POST", `/shop-accounts/${id}/${what}`, {})
/** As if the last look were a while ago. */
const look = async (id = line) => { board.sql(`update shop_accounts set checked_at = now() - interval '2 minutes' where id = ${id}`); const a = await press("look", id); expect(a.status, JSON.stringify(a.body)).toBe(200); return a.body }
const said = (a: { body: unknown }) => JSON.stringify(a.body)
const history = async (shop: number) => ((await platform.call("GET", `/history?depth=0&limit=200&where[shop][equals]=${shop}&where[what][equals]=accounts`)).body.docs as { words: string }[]).map((l) => l.words)
const publicSignIn = async () => (await published()).body.storefronts.find((s: { id: string }) => s.id === "north").signIn

beforeAll(async () => {
  lobby = await pretendLobbyService(); board = await startDashboard(extra, true); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
  const open = await platform.call("PATCH", `/shops/${north}`, { address: { publicOrigin: "https://north.example.com", hosts: [{ host: "north.example.com" }], ours: true }, selling: { ratesUrl: null }, _status: "published" }); expect(open.status, said(open)).toBe(200)
  const person = board.lobby.person("Ama North")
  expect((await platform.call("POST", "/staff", { name: "Ama North", person: person.id, shops: [{ shop: north, role: "owner" }] })).status).toBe(201); ama = await board.signIn(person)
})
afterAll(async () => { await board?.stop(); lobby?.stop() })

it("prepares a request without asking AccessLobby anything, also before the service is set up", async () => {
  expect((await platform.call("POST", "/shop-accounts", { shop: north, name: "North", clientId: "Not An Id" })).status).toBe(400)
  const made = await platform.call("POST", "/shop-accounts?depth=0", { shop: north, name: "North", clientId: "north-shop", description: "Tools and parts from Accra.", status: "active", address: "https://evil.example.com", proofValue: "x" })
  expect(made.status, said(made)).toBe(201); line = made.body.doc.id
  expect(made.body.doc).toMatchObject({ status: "prepared", address: expect.stringMatching(/^https:\/\/north\.example\.com/) }); expect(made.body.doc.proofValue ?? null).toBeNull()
  expect(await next()).toMatchObject({ on: false, may: { send: false, look: false, use: false }, record: null }); expect((await press("send")).status).toBe(409)
  expect((await platform.call("POST", "/shop-accounts", { shop: north, name: "North", clientId: "north-two" })).status).toBe(409)
  // Its address is this computer's.
  const local = await platform.call("POST", "/shop-accounts", { shop: south, name: "South", clientId: "south-shop" }); expect(local.status).toBe(400); expect(said(local)).toContain("public https address")
  expect(lobby.calls).toEqual([])
})
it("is the platform owner's alone", async () => {
  expect((await ama.call("GET", "/shop-accounts")).status).toBe(403); expect((await ama.call("GET", `/shop-accounts/${line}/next`)).status).toBe(403)
  for (const what of ["send", "look", "use"]) expect((await press(what, line, ama)).status).toBe(403)
  expect((await ama.call("POST", "/shop-accounts", { shop: north, name: "Mine", clientId: "mine" })).status).toBe(403)
  expect((await ama.call("PATCH", `/shop-accounts/${line}`, { name: "Mine" })).status).toBeGreaterThanOrEqual(403); expect((await ama.call("DELETE", `/shop-accounts/${line}`)).status).toBeGreaterThanOrEqual(403)
  expect(lobby.calls).toEqual([])
})
it("sends it once the owner has said that the shop is their own company's, and shows the record to add", async () => {
  Object.assign(extra, lobby.settings); await board.nextDay(); platform = await board.signIn(board.owner)
  const early = await press("send"); expect(early.status).toBe(409); expect(said(early)).toContain("your own companies"); expect(lobby.calls).toEqual([])
  expect((await platform.call("PATCH", `/shop-accounts/${line}`, { ours: true })).status).toBe(200)
  lobby.state.down = true; const away = await press("send"); expect(away.status).toBe(502); expect(said(away)).toContain("doesn't answer"); expect((await next()).status).toBe("prepared"); lobby.state.down = false
  // Where the registry is on, the tick isn't enough: the shop's business has to be marked there too, and no answer is a no.
  extra.BACKEND_PARTS = "registry"; await board.nextDay(); platform = await board.signIn(board.owner)
  await vi.waitFor(() => { if (board.back!.sql("select count(*) from registry.stores where key = 'north'")[0] !== "1") throw new Error("Not handed over") }, { timeout: 30_000, interval: 300 })
  board.back!.sql("update registry.businesses set ours = false"); const outside = await press("send"); expect(outside.status).toBe(409); expect(said(outside)).toContain("Mark its company there first")
  await board.back!.away(); expect((await press("send")).status).toBeGreaterThanOrEqual(500); await board.back!.starts()
  expect(lobby.apps.size).toBe(0); expect((await next()).status).toBe("prepared"); board.back!.sql("update registry.businesses set ours = true where id = (select business from registry.stores where key = 'north')")
  // Two presses at once are one request.
  const both = await Promise.all([press("send"), press("send")]); expect(both.map((a) => a.status).sort()).toEqual([200, 409])
  const { address } = (await platform.call("GET", `/shop-accounts/${line}?depth=0`)).body
  expect(lobby.apps.get("north-shop")).toMatchObject({ name: "North", redirectUri: `${address}/account/callback`, logoutUri: `${address}/account/signed-out`, visibility: "hidden", admission: "authenticated_open" })
  expect(await next()).toMatchObject({ status: "address_proof_needed", record: { name: "_accesslobby-verify.north.example.com", value: "accesslobby=abc" }, may: { send: false, look: true, use: false } })
  await platform.call("PATCH", `/shop-accounts/${line}`, { name: "Other" }); await platform.call("DELETE", `/shop-accounts/${line}`)
  expect((await platform.call("GET", `/shop-accounts/${line}?depth=0`)).body.name).toBe("North")
})
it("follows it to the end, one look a minute, and says why when AccessLobby refuses", async () => {
  expect((await press("look")).status).toBe(429)
  expect((await look()).reason).toContain("doesn't see the DNS record yet"); expect((await press("use")).status).toBe(409)
  lobby.state.dns = true; expect(await look()).toMatchObject({ status: "in_review", record: null, reason: null })
  lobby.state.denied = true; expect(await look()).toMatchObject({ status: "in_review", reason: expect.stringContaining("doesn't let this dashboard ask") }); lobby.state.denied = false
  lobby.apps.get("north-shop")!.status = "active"; expect(await look()).toMatchObject({ status: "active", reason: null, may: { use: true } })
  expect((await history(north)).join()).toContain("Asked AccessLobby for customer accounts as north-shop")
})
it("puts the sign-in in the shop's draft, and nothing changes for customers before a publish", async () => {
  const before = await publicSignIn(); const used = await press("use"); expect(used.status, said(used)).toBe(200)
  expect(await publicSignIn()).toEqual(before)
  const { connection } = (await platform.call("GET", `/shops/${north}?draft=true&depth=0`)).body
  expect(connection.signIn).toMatchObject({ clientId: "north-shop", website: "https://www.example.com" })
  // The pretend AccessLobby is on http, which a shop never takes. The real one's addresses go out as they are.
  const signIn = { ...connection.signIn, issuer: "https://id.example.com/realms/one", api: "https://id.example.com" }
  const open = await platform.call("PATCH", `/shops/${north}`, { connection: { ...connection, signIn }, _status: "published" }); expect(open.status, said(open)).toBe(200)
  expect(await publicSignIn()).toEqual({ clientId: "north-shop", issuer: signIn.issuer, api: signIn.api, website: "https://www.example.com", organizations: false })
})
it("says when the shop has moved away from the address that was registered", async () => {
  expect((await platform.call("PATCH", `/shops/${north}`, { address: { publicOrigin: "https://moved.example.com", hosts: [{ host: "moved.example.com" }], ours: true }, _status: "published" })).status).toBe(200)
  expect(await next()).toMatchObject({ moved: expect.stringMatching(/^https:\/\/moved\.example\.com/), may: { use: false } }); expect((await press("use")).status).toBe(409)
  // For the new address a new request may be prepared. A used app ID can't come back.
  expect((await platform.call("POST", "/shop-accounts", { shop: north, name: "North", clientId: "north-shop" })).status).toBe(409)
  const made = await platform.call("POST", "/shop-accounts?depth=0", { shop: north, name: "North", clientId: "north-moved", ours: true }); expect(made.status, said(made)).toBe(201)
  lobby.apps.set("north-moved", { clientId: "north-moved", status: "active" }); const taken = await press("send", made.body.doc.id); expect(taken.status).toBe(502); expect(said(taken)).toContain("can't be used twice")
})
it("shows the list and the page of a request, and never the key", async () => {
  const list = await (await platform.go("/admin/collections/shop-accounts")).text(); expect(list).toContain("Customer accounts of new shops")
  expect((await platform.go(`/admin/collections/shop-accounts/${line}`)).status).toBe(200)
  expect(await (await ama.go("/admin")).text()).not.toContain("/admin/collections/shop-accounts")
  expect(JSON.stringify(await next())).not.toContain("PRIVATE"); expect(board.sql("select count(*) from shop_accounts s where s::text like '%PRIVATE%'")).toEqual(["0"])
})
