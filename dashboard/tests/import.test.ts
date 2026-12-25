// The dashboard's first start on a server copies that server's own file of shops. This does it with staging's real file, and compares.
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { afterAll, beforeAll, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { published, startDashboard } from "./start"

const FILE = resolve("../config/cetech-staging.json"), shops = parseStorefronts(JSON.parse(readFileSync(FILE, "utf8")))
let board: Awaited<ReturnType<typeof startDashboard>>
beforeAll(async () => { board = await startDashboard({ IMPORT_FILE: FILE }) })
afterAll(() => board?.stop())

it("copies every shop of the file as a draft, with its menus and its rules for customers of other shops", async () => {
  // Staff bring over pages and articles themselves, so a draft may still link to one that isn't there yet.
  const drafts = (await published()).body.drafts as typeof shops
  const told = (list: typeof shops) => list.map((s) => ({ id: s.id, access: s.access ?? null })).sort((a, b) => a.id.localeCompare(b.id))
  expect(told(drafts)).toEqual(told(shops))
  const menus = (await (await board.signIn(board.owner)).call("GET", "/menus?draft=true&limit=100&depth=1")).body.docs as { shop: { key: string }; place: string; items: unknown[] }[]
  const count = (list: { shop: string; place: string; items: number }[]) => list.map((m) => `${m.shop} ${m.place} ${m.items}`).sort()
  expect(count(menus.map((m) => ({ shop: m.shop.key, place: m.place, items: m.items.length })))).toEqual(count(shops.flatMap((s) => s.content.menus.map((m) => ({ shop: s.id, place: m.place, items: m.items.length })))))
})
