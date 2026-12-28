// The back end's registry follows the brands and shops of this dashboard, with the built back end beside it.
import { afterAll, beforeAll, expect, it } from "vitest"
import { startDashboard } from "./start"

const settings: Record<string, string> = { BACKEND_PARTS: "", REGISTRY_SECONDS: "1" }
let board: Awaited<ReturnType<typeof startDashboard>>, owner: Awaited<ReturnType<typeof board.signIn>>, north: number, south: number
const stores = () => board.back!.sql("select s.key || '|' || b.name || '|' || b.country || '|' || b.status || '|' || s.status || '|' || s.found from registry.stores s join registry.businesses b on b.id = s.business order by s.key").filter(Boolean)
const soon = (lines: string[]) => expect.poll(stores, { timeout: 15_000, interval: 300 }).toEqual(lines)
const patch = async (path: string, body: object) => expect((await owner.call("PATCH", path, body)).status).toBe(200)

beforeAll(async () => {
  board = await startDashboard(settings, true); owner = await board.signIn(board.owner)
  const { docs } = (await owner.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
})
afterAll(() => board?.stop())

it("tells nothing until it is switched on, and then follows every change by itself", async () => {
  await patch(`/shops/${north}`, { selling: { ratesUrl: null, shipsFrom: "gh" }, connection: { salesChannelId: "sc_north" }, _status: "published" })
  await new Promise((r) => setTimeout(r, 2500)); expect(stores()).toEqual([])
  settings.BACKEND_PARTS = "service registry"; await board.nextDay()
  await soon(["north|The platform|ZZ|active|open|false", "south|The platform|ZZ|active|preparing|false"])

  const brand = (await owner.call("POST", "/brands", { name: "Efua Paints" })).body.doc.id as number
  // As a draft: whose a shop is counts at once.
  await patch(`/shops/${north}?draft=true`, { brand })
  await soon(["north|Efua Paints|GH|active|open|false", "south|The platform|ZZ|active|preparing|false"])
  expect(board.back!.sql("select system || ' ' || theirs from registry.names n join registry.stores s on s.id = n.store where s.key = 'north' order by 1")).toEqual([`dashboard ${north}`, "medusa sc_north"])

  expect((await owner.call("POST", `/shops/${north}/closing`, { closed: true })).status).toBe(200); await soon(["north|Efua Paints|GH|active|paused|false", "south|The platform|ZZ|active|preparing|false"])
  expect((await owner.call("POST", `/shops/${north}/closing`, { closed: false })).status).toBe(200); await patch(`/brands/${brand}`, { status: "suspended" })
  await patch(`/shops/${south}`, { selling: { ratesUrl: null }, _status: "published" }); await soon(["north|Efua Paints|GH|suspended|open|false", "south|The platform|ZZ|active|open|false"])
  await patch(`/shops/${south}`, { _status: "draft" }); await soon(["north|Efua Paints|GH|suspended|open|false", "south|The platform|ZZ|active|paused|false"])
})

it("tries again after the back end was away", async () => {
  await board.back!.away(); await owner.call("PATCH", `/shops/${south}`, { _status: "published" }); await new Promise((r) => setTimeout(r, 1500)); await board.back!.starts()
  await soon(["north|Efua Paints|GH|suspended|open|false", "south|The platform|ZZ|active|open|false"])
})
