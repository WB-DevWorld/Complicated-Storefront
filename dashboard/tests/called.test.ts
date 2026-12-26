// Shops that customers see under one name are told apart by staff, and nobody learns that way of a shop they don't see.
import { afterAll, beforeAll, expect, it } from "vitest"
import { published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, north: number, south: number
const change = async (c: Caller, id: number, data: object) => { const r = await c.call("PATCH", `/shops/${id}?draft=true`, data); expect(r.status, JSON.stringify(r.body)).toBe(200); return r.body.doc.called as string }
beforeAll(async () => {
  board = await startDashboard(); platform = await board.signIn(board.owner)
  const shops = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs as { id: number; key: string }[]
  north = shops.find((s) => s.key === "north")!.id; south = shops.find((s) => s.key === "south")!.id
}, 120_000)
afterAll(() => board?.stop())

it("follows the shop's name, and adds the short name when another shop has it too", async () => {
  expect(await change(platform, north, { name: "Same" })).toBe("Same")
  expect(await change(platform, south, { name: "Same" })).toBe("Same (south)")
  expect(await change(platform, south, { name: "Alone" })).toBe("Alone")
})
it("keeps what staff typed, and follows the name again when it is emptied", async () => {
  expect(await change(platform, south, { called: "The southern one" })).toBe("The southern one")
  expect(await change(platform, south, { name: "Same" })).toBe("The southern one")
  expect(await change(platform, south, { called: "" })).toBe("Same (south)")
})
it("doesn't tell a shop's owner that a shop they don't see has the same name", async () => {
  const person = board.lobby.person("Owner of south")
  await platform.call("POST", "/staff", { name: "Owner of south", person: person.id, shops: [{ shop: south, role: "owner" }] })
  const owner = await board.signIn(person)
  await change(platform, south, { name: "Other", called: "" })
  expect(await change(owner, south, { name: "Same" })).toBe("Same")
})
it("shows the names for staff in the pages that ask for a shop, and never publishes them", async () => {
  await change(platform, south, { called: "The southern one" })
  for (const page of ["", "/texts", "/people", "/totals", "/collections/shops"]) expect(await (await platform.go(`/admin${page}`)).text(), page).toContain("The southern one")
  expect(JSON.stringify((await published()).body)).not.toContain("The southern one")
})
it("names the shops that were there before this field, at the next start", async () => {
  await change(platform, south, { name: "Same", called: "" }); await change(platform, north, { called: "Mine" })
  board.sql(`alter table shops drop column called; alter table _shops_v drop column version_called; delete from payload_migrations where name like '%name_for_staff'`)
  await board.nextDay(); platform = await board.signIn(board.owner)
  const now = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs as { key: string; called: string }[]
  expect(now.map((s) => s.called).sort()).toEqual(["Same (north)", "Same (south)"])
}, 120_000)
