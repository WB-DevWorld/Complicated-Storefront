// Three shops with something of every kind, and each owner tried on everything of the others. A new collection that belongs to a shop fails here until it is added.
import { readFileSync } from "node:fs"
import sharp from "sharp"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ORIGIN, published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
type Shop = "north" | "south" | "east"
const SHOPS: Shop[] = ["north", "south", "east"]
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller
const id = {} as Record<Shop, number>, owner = {} as Record<Shop, Caller>, has = {} as Record<Shop, Record<string, number>>
const text = (t: string) => ({ root: { type: "root", format: "", indent: 0, version: 1, direction: "ltr", children: [{ type: "paragraph", format: "", indent: 0, version: 1, direction: "ltr", textFormat: 0, children: [{ type: "text", text: t, format: 0, mode: "normal", style: "", detail: 0, version: 1 }] }] } })

/** What a shop has, how one is made, and a change to try on it. */
const OWN: Record<string, { make: (shop: Shop) => object; change: object }> = {
  pages: { make: (s) => ({ name: "about", title: `Page of ${s}`, body: text(`Words of ${s}`) }), change: { title: "Taken" } },
  articles: { make: (s) => ({ name: "news", title: `Article of ${s}`, description: "News", date: "2026-01-01T00:00:00Z", body: text(`Words of ${s}`) }), change: { title: "Taken" } },
  topics: { make: (s) => ({ name: "tips", title: `Topic of ${s}` }), change: { title: "Taken" } },
  menus: { make: (s) => ({ name: `Menu of ${s}`, place: "header", items: [{ label: { en: `Link of ${s}` }, to: "/products" }] }), change: { name: "Taken" } },
  "shop-access": { make: () => ({ found: true }), change: { found: false } },
  "ready-answers": { make: (s) => ({ name: `Answer of ${s}`, words: "We are open" }), change: { name: "Taken" } },
  referrers: { make: (s) => ({ code: "KOFI2345", name: `Partner of ${s}` }), change: { name: "Taken" } },
  domains: { make: (s) => ({ host: `www.${s}-example.com` }), change: { path: "/taken" } },
  roles: { make: (s) => ({ name: `Role of ${s}`, permissions: ["content.edit"] }), change: { name: "Taken" } },
}
/** They belong to a shop too. Each is tried in the test it names. */
const ELSEWHERE: Record<string, string> = { "shop-accounts": "shop-accounts.test.ts", pictures: "dashboard.test.ts and texts.test.ts", reviews: "roles.test.ts", requests: "requests.test.ts", "request-messages": "requests.test.ts", wants: "wants.test.ts", "want-lines": "want-lines.test.ts", keys: "brands.test.ts", history: "below", closings: "brands.test.ts", invitations: "brands.test.ts", "total-rows": "texts.test.ts", "total-batches": "texts.test.ts" }

beforeAll(async () => {
  board = await startDashboard(); platform = await board.signIn(board.owner)
  const shops = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs
  for (const s of ["north", "south"] as const) id[s] = shops.find((x: { key: string }) => x.key === s).id
  id.east = (await platform.call("POST", `/shops/${id.north}/duplicate?draft=true`, { name: "East", key: "east" })).body.doc.id
  for (const s of SHOPS) {
    const person = board.lobby.person(`Owner of ${s}`)
    expect((await platform.call("POST", "/staff", { name: `Owner of ${s}`, person: person.id, shops: [{ shop: id[s], role: "owner" }] })).status).toBe(201)
    owner[s] = await board.signIn(person); has[s] = {}
    for (const [slug, { make }] of Object.entries(OWN)) {
      const made = slug === "roles" ? await owner[s].call("POST", "/roles/save", { shop: id[s], ...make(s) }) : await owner[s].call("POST", `/${slug}?draft=true&depth=0`, { shop: id[s], ...make(s) })
      expect(made.status, `${slug} of ${s}: ${JSON.stringify(made.body)}`).toBeLessThan(300)
      has[s][slug] = made.body.doc?.id ?? made.body.id
    }
  }
}, 120_000)
afterAll(() => board?.stop())

const listed = async (c: Caller, slug: string) => (await c.call("GET", `/${slug}?draft=true&depth=0&limit=500`)).body?.docs as { id: number; shop: number }[] ?? []
const as = async (slug: string, s: Shop) => JSON.stringify((await platform.call("GET", `/${slug}/${has[s][slug]}?draft=true&depth=0`)).body)

it("knows every kind of thing that belongs to a shop", () => {
  const types = readFileSync(new URL("../src/payload-types.ts", import.meta.url), "utf8"), slugs = [.../collections: \{([^}]*)\}/.exec(types)![1]!.matchAll(/^\s+'?([a-z-]+)'?: (\w+);$/gm)]
  const owned = slugs.filter(([, , name]) => /^ {2}shop\??: \(?number/m.test(new RegExp(`export interface ${name} \\{(.*?)\\n\\}`, "s").exec(types)![1]!)).map(([, slug]) => slug)
  expect(owned.length).toBeGreaterThan(6)
  expect(owned.filter((s) => !(s! in OWN) && !(s! in ELSEWHERE))).toEqual([])
})
describe.each(Object.keys(OWN))("%s", (slug) => {
  it("stay with their own shop, whatever another shop's owner sends", async () => {
    for (const mine of SHOPS) {
      const c = owner[mine]
      expect((await listed(c, slug)).filter((d) => d.shop).map((d) => d.shop).filter((x) => x !== id[mine]), `${mine} lists`).toEqual([])
      // Roles are read in a page of their own, by the platform's owner alone over the API.
      if (slug !== "roles") expect((await listed(c, slug)).map((d) => d.id)).toContain(has[mine][slug])
      for (const other of SHOPS.filter((s) => s !== mine)) {
        const at = `/${slug}/${has[other][slug]}`, before = await as(slug, other), count = (await listed(platform, slug)).length
        const tries = [await c.call("GET", `${at}?draft=true`), await c.call("PATCH", `${at}?draft=true`, OWN[slug]!.change), await c.call("PATCH", at, { ...OWN[slug]!.change, _status: "published" }), await c.call("PATCH", `/${slug}?where[shop][equals]=${id[other]}`, OWN[slug]!.change), await c.call("POST", `${at}/duplicate`, {}),
          await c.call("POST", `/${slug}?draft=true`, { ...OWN[slug]!.make(other), name: "planted", host: "planted.example.com", shop: id[other] }), await c.call("DELETE", at), await c.call("DELETE", `/${slug}?where[shop][equals]=${id[other]}`)]
        // A change to all of a list that fits nobody may answer 200 with an empty list, so what is stored counts.
        for (const [i, a] of tries.entries()) if (![3, 7].includes(i)) expect(a.status, `${mine} on ${other}, try ${i}`).toBeGreaterThanOrEqual(400)
        // Its own goes nowhere else either.
        await c.call("PATCH", `/${slug}/${has[mine][slug]}?draft=true`, { shop: id[other] })
        expect(JSON.parse(await as(slug, mine)).shop).toBe(id[mine])
        expect(await as(slug, other)).toBe(before)
        expect((await listed(platform, slug)).length).toBe(count)
      }
    }
  })
  it("say nothing to somebody without a sign-in", async () => {
    for (const s of SHOPS) expect((await fetch(`${ORIGIN}/api/${slug}/${has[s][slug]}?draft=true`)).status).toBeGreaterThanOrEqual(400)
  })
})
it("no role of one shop can be given in another", async () => {
  const guest = await owner.north.call("POST", "/people/invite", { role: "custom", custom: has.south.roles, shops: [id.north] })
  expect(guest.status).toBeGreaterThanOrEqual(400)
})
it("each owner reads only the own shop's history, and what the shops get never mixes", async () => {
  for (const s of SHOPS) { const docs = await listed(owner[s], "history"); expect(docs.length).toBeGreaterThan(0); expect(docs.filter((d) => d.shop !== id[s])).toEqual([]) }
  for (const record of (await published()).body.drafts as { id: Shop }[]) for (const other of SHOPS.filter((s) => s !== record.id)) expect(JSON.stringify(record), `${record.id} holds ${other}`).not.toMatch(new RegExp(`(Page|Article|Topic|Menu|Link|Words) of ${other}`))
})
it("a draft that points at another shop's things shows nothing of them, and can't go public", async () => {
  const picture = (await owner.south.upload(id.south, "Picture of south", await sharp({ create: { width: 60, height: 40, channels: 3, background: "#884400" } }).png().toBuffer())).body.doc
  const theirs = { picture: picture.id, topics: [has.south.topics], related: [has.south.articles] }
  for (const [field, value] of Object.entries(theirs)) {
    const at = `/articles/${has.north.articles}`, saved = await owner.north.call("PATCH", `${at}?draft=true&depth=2`, { [field]: value })
    // Refused at once, or kept as a bare number that opens nothing.
    for (const a of [saved, await owner.north.call("GET", `${at}?draft=true&depth=5`), await owner.north.call("GET", "/articles?draft=true&depth=5")]) expect(JSON.stringify(a.body), field).not.toMatch(/of south/)
    expect((await owner.north.call("PATCH", at, { [field]: value, _status: "published" })).status, field).toBeGreaterThanOrEqual(400)
    expect(JSON.stringify((await published()).body.drafts.find((r: { id: string }) => r.id === "north")), field).not.toMatch(/of south/)
    await owner.north.call("PATCH", `${at}?draft=true`, { [field]: field === "picture" ? null : [] })
  }
})
it("sorting and searching by what lies behind a link is refused where the person may not read it", async () => {
  // The order of an answer would tell what is in it, although the answer itself leaves it out.
  for (const path of ["pages?sort=changedBy.email", "pages?sort=-shop.brand.notes", "articles?sort=changedBy.person", "history?sort=staff.email", "pages?where[changedBy.email][like]=a", "pages?where[shop.brand.notes][like]=a", "history?where[staff.email][like]=a"]) {
    const { status, body } = await owner.north.call("GET", `/${path}&draft=true&depth=0`); expect(status, `${path} ${JSON.stringify(body).slice(0, 200)}`).toBeGreaterThanOrEqual(400)
  }
})
