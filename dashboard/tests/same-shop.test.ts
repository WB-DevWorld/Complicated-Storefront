// Two shops of two companies. Nobody gets a key to the other's draft, or learns what is in it by pointing at it.
import { readFileSync } from "node:fs"
import sharp from "sharp"
import { afterAll, beforeAll, expect, it } from "vitest"
import { published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, north: Caller, south: Caller, parcels: Caller, nobody: Caller
const shops: Record<string, number> = {}
const root = { type: "root", format: "", indent: 0, version: 1, direction: "ltr" }
const text = (t: string) => ({ root: { ...root, children: [{ ...root, type: "paragraph", textFormat: 0, children: [{ type: "text", text: t, format: 0, mode: "normal", style: "", detail: 0, version: 1 }] }] } })
const article = (shop: string, name: string, more = {}) => ({ shop: shops[shop], name, title: name, date: "2026-01-01T00:00:00Z", body: text("Words"), ...more })
const colour = (background: string) => sharp({ create: { width: 900, height: 500, channels: 3, background } }).png().toBuffer()

beforeAll(async () => {
  board = await startDashboard(); platform = await board.signIn(board.owner)
  for (const s of (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs) shops[s.key] = s.id
  const add = async (name: string, rows: object[]) => { const p = board.lobby.person(name); expect((await platform.call("POST", "/staff", { name, person: p.id, shops: rows })).status).toBe(201); return board.signIn(p) }
  north = await add("Writer of north", [{ shop: shops.north, role: "content" }]); south = await add("Owner of south", [{ shop: shops.south, role: "owner" }])
  parcels = await add("Parcels of north", [{ shop: shops.north, role: "fulfilment" }]); nobody = await add("Nowhere yet", [])
}, 120_000)
afterAll(() => board?.stop())

/** What a form's own page asks the server while somebody types. Payload answers it from what the browser sends. */
async function links(who: Caller, collectionSlug: string, id: unknown, data: object) {
  let said = ""
  for (const action of Object.keys(JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8")).node)) {
    const args = { collectionSlug, schemaPath: collectionSlug, id, operation: "update", data, formState: {}, docPermissions: { fields: true }, returnLivePreviewURL: true, returnPreviewURL: true, skipValidation: true }
    said += await (await who.go("/admin", { method: "POST", headers: { "next-action": action, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component" }, body: JSON.stringify([{ name: "form-state", args }]) })).text()
  }
  return [...said.matchAll(/"(?:livePreviewURL|previewURL)":"([^"]+)"/g)].map((m) => m[1]!)
}
it("gives the key to a draft only to who may read that shop, whatever their browser says", async () => {
  // Their own works, so the others are refused and not merely broken.
  expect((await links(north, "shops", shops.north, { id: shops.north, key: "north" })).join()).toMatch(/\/north\/[^,]*preview=/)
  expect((await links(north, "pages", 1, { id: 1, shop: shops.north, name: "x" })).join()).toMatch(/\/north\/[^,]*pages\/x\?preview=/)
  // The number is theirs and the short name is not: the number counts.
  expect((await links(north, "shops", shops.north, { id: shops.north, key: "south" })).join()).not.toContain("/south")
  for (const who of [north, parcels, nobody]) for (const [list, data] of [["shops", { key: "south" }], ["shops", { id: shops.south, key: "south" }], ["shops", { id: { id: shops.south }, key: "south" }], ["pages", { id: 1, shop: shops.south, name: "x" }], ["articles", { id: 1, shop: { id: shops.south }, name: "x" }], ["menus", { id: 1, shop: shops.south, place: "beside" }]] as const)
    expect(await links(who, list, shops.south, data), JSON.stringify([list, data])).toEqual([])
})

it("lets nothing point to another shop's picture or text, not even a draft", async () => {
  const theirs = (await south.upload(shops.south!, "A secret launch", await colour("#a01"))).body.doc.id, mine = (await north.upload(shops.north!, "Our own", await colour("#0a1"))).body.doc.id
  const secret = (await south.call("POST", "/articles?draft=true&depth=0", article("south", "secret"))).body.doc.id
  for (const more of [{ picture: theirs }, { related: [secret] }, { share: { picture: theirs } }, { picture: 999_999 }]) expect((await north.call("POST", "/articles?draft=true", article("north", "probe", more))).status, JSON.stringify(more)).toBe(400)
  const made = await north.call("POST", "/articles?draft=true&depth=0", article("north", "own", { picture: mine }))
  expect(made.status).toBe(201)
  expect((await north.call("PATCH", `/articles/${made.body.doc.id}?draft=true`, { picture: theirs })).status).toBe(400); expect((await north.call("PATCH", `/articles/${made.body.doc.id}?draft=true`, { title: "Another title" })).status).toBe(200)
  const parts = [{ blockType: "banners", banners: [{ title: "A", picture: theirs }] }]
  expect((await north.call("POST", "/pages?draft=true", { shop: shops.north, name: "land", title: "Land", parts })).status).toBe(400)
  expect((await platform.call("PATCH", `/shops/${shops.north}?draft=true`, { look: { logo: theirs } })).status).toBe(400); expect((await platform.call("PATCH", `/shops/${shops.north}?draft=true`, { look: { logo: mine } })).status).toBe(200)
})

it("doesn't let one shop's damaged draft take the settings away from all the others", async () => {
  const broken = [{ root: { ...root, children: [{ type: "paragraph", version: 1, children: "x" }] } }, { root: { ...root, children: [{ type: "paragraph", version: 1, children: [{ type: "text", version: 1, text: { a: 1 } }] }] } }]
  for (const [i, body] of broken.entries()) expect((await north.call("POST", "/pages?draft=true", { shop: shops.north, name: `broken-${i}`, title: "T", body })).status).toBe(400)
  // However one got there: the other shop's draft is still told, and this one's is left out.
  const page = (await north.call("POST", "/pages?draft=true&depth=0", { shop: shops.north, name: "later", title: "T", body: text("Fine") })).body.doc.id
  const spoil = JSON.stringify(broken[0]); board.sql(`update _pages_v_locales set version_body = '${spoil}' where _parent_id in (select id from _pages_v where parent_id = ${page})`)
  const { status, body } = await published(); expect(status).toBe(200)
  expect(body.drafts.map((s: { id: string }) => s.id)).toEqual(["south"])
})
