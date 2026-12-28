// The dashboard's first start on a server copies that server's own file of shops. This does it with staging's real file, and compares.
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { afterAll, beforeAll, expect, it } from "vitest"
import { parseStorefronts, type Storefront } from "@/lib/config"
import { published, startDashboard } from "./start"

const FILE = resolve("../config/cetech-staging.json"), shops = parseStorefronts(JSON.parse(readFileSync(FILE, "utf8")))
let board: Awaited<ReturnType<typeof startDashboard>>
beforeAll(async () => { board = await startDashboard({ IMPORT_FILE: FILE }) })
afterAll(() => board?.stop())

it("copies every shop of the file as a draft, with its menus and its rules for customers of other shops", async () => {
  const drafts = (await published()).body.drafts as typeof shops
  const told = (list: typeof shops) => list.map((s) => ({ id: s.id, access: s.access ?? null })).sort((a, b) => a.id.localeCompare(b.id))
  expect(told(drafts)).toEqual(told(shops))
  const menus = (await (await board.signIn(board.owner)).call("GET", "/menus?draft=true&limit=100&depth=1")).body.docs as { shop: { key: string }; place: string; items: unknown[] }[]
  const count = (list: { shop: string; place: string; items: number }[]) => list.map((m) => `${m.shop} ${m.place} ${m.items}`).sort()
  expect(count(menus.map((m) => ({ shop: m.shop.key, place: m.place, items: m.items.length })))).toEqual(count(shops.flatMap((s) => s.content.menus.map((m) => ({ shop: s.id, place: m.place, items: m.items.length })))))
})
const byName = <T extends { name: string }>(all: T[]) => [...all].sort((a, b) => a.name.localeCompare(b.name))
/** The dashboard shows only pictures that were uploaded to it, so those of a file stay behind. */
const said = ({ content: { home, pages, articles, topics } }: Storefront) => JSON.parse(JSON.stringify({ home, pages: byName(pages), articles: byName(articles), topics: byName(topics) }, (k, v) => (k === "picture" ? undefined : v)))

it("copies the home page, pages, articles and topics too, and each says the same as in the file", async () => {
  const drafts = parseStorefronts((await published()).body.drafts)
  for (const kind of ["home", "pages", "articles", "topics"] as const) expect(shops.some((s) => s.content[kind].length), kind).toBe(true)
  for (const shop of shops) expect(said(drafts.find((d) => d.id === shop.id)!), shop.id).toEqual(said(shop))
})
it("makes nothing public", async () => { expect((await published()).body.storefronts).toEqual([]) })
it("each text can be published as it came, by the form's own rules", async () => {
  const owner = await board.signIn(board.owner), refused: string[] = []
  for (const kind of ["pages", "articles"]) for (const { id, name, shop } of (await owner.call("GET", `/${kind}?draft=true&limit=200&depth=1`)).body.docs) {
    const done = await owner.call("PATCH", `/${kind}/${id}`, { _status: "published" })
    if (done.status !== 200) refused.push(`${shop.key} ${kind} ${name}: ${JSON.stringify(done.body)}`)
  }
  expect(refused).toEqual([])
})
it("gives every shop a name of its own for staff, also when customers see the same one", async () => {
  const called = ((await (await board.signIn(board.owner)).call("GET", "/shops?draft=true&depth=0&limit=100")).body.docs as { called: string }[]).map((s) => s.called)
  expect(called.length).toBe(shops.length); expect(new Set(called).size).toBe(shops.length)
})
