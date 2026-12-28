// What customers ask, kept by the back end: whether it is used at all, and what staff and the shop hear while it is away.
import { createHash } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { KEY, ORIGIN, startDashboard } from "./start"

const settings: Record<string, string> = {}
let board: Awaited<ReturnType<typeof startDashboard>>, owner: Awaited<ReturnType<typeof board.signIn>>, north: number
const says = (words: string) => fetch(`${ORIGIN}/requests`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ do: "new", shop: "north", same: createHash("sha256").update(words).digest("base64url"), kind: "question", topic: "product", name: "Ama Secret", email: "ama@example.test", words, lang: "en", country: "gh" }) })
const list = async () => (await owner.call("GET", `/shops/${north}/requests`)).body.list as { ref: string }[]
const page = async (path: string) => { const a = await owner.go(path); return { status: a.status, text: (await a.text()).replace(/<script.*?<\/script>/gs, "") } }
const history = async () => (await owner.call("GET", `/history?limit=500&depth=0&where[shop][equals]=${north}`)).body.docs.map((l: { words: string }) => l.words) as string[]

beforeAll(async () => {
  board = await startDashboard(settings, true); owner = await board.signIn(board.owner)
  north = (await owner.call("GET", "/shops?where[key][equals]=north&draft=true&depth=0")).body.docs[0].id
  expect((await owner.call("PATCH", `/shops/${north}`, { selling: { ratesUrl: null }, support: { on: true, list: true }, _status: "published" })).status).toBe(200)
})
afterAll(() => board?.stop())

it("keeps nothing here, writes each line of the history once, and says so while the back end is away", async () => {
  expect((await says("Is it heavy?")).status).toBe(200)
  const [{ ref }] = await list() as [{ ref: string }], act = (body: object) => owner.call("POST", `/shops/${north}/requests/${ref}`, body)
  expect(board.sql("select count(*) from requests")).toEqual(["0"]); expect(board.kept("select count(*) from requests")).toEqual(["1"])
  // The line was written, and the back end never heard that it was: it gives it again.
  board.kept("create function again() returns trigger language plpgsql as 'begin return null; end'; create trigger again before delete on history for each row execute function again()")
  expect((await act({ do: "urgent", on: true })).status).toBe(200); expect((await act({ do: "note", words: "Four kilos" })).status).toBe(200)
  board.kept("drop trigger again on history"); expect((await act({ do: "urgent", on: false })).status).toBe(200)
  expect((await history()).filter((w) => w.includes(ref)).sort()).toEqual([`Marked request ${ref} as urgent`, `No longer marks request ${ref} as urgent`, `Wrote a note at request ${ref}`]); expect(board.kept("select count(*) from history")).toEqual(["0"])

  await board.back!.away()
  expect((await says("And now?")).status).toBe(500); expect((await fetch(`${ORIGIN}/requests`, { headers: { authorization: `Bearer ${KEY}` } })).status).toBe(503)
  expect((await act({ do: "close" })).status).toBe(503)
  for (const path of ["/admin/requests?shop=north", `/admin/requests?shop=north&request=${ref}`, "/admin/wants?shop=north", "/admin"]) expect((await page(path)).text, path).toContain("What customers ask can&#x27;t be reached right now")
  const health = () => fetch(`${ORIGIN}/healthz`).then((a) => a.json())
  expect(await health()).toMatchObject({ ok: true, backend: "away" }); await board.back!.starts(); expect(await health()).toMatchObject({ ok: true, backend: "on" })
  expect(await list()).toEqual([expect.objectContaining({ ref })])
})

it("is not used by a dashboard that holds requests of its own", async () => {
  settings.BACKEND_PARTS = ""; await board.nextDay(); expect(await list()).toEqual([])
  expect((await says("Kept here")).status).toBe(200); const [own] = await list(); expect(board.sql("select ref from requests")).toEqual([own!.ref])
  settings.BACKEND_PARTS = "service"; await board.nextDay()
  expect(await list()).toEqual([own]); expect((await says("Kept here too")).status).toBe(200); expect(await list()).toHaveLength(2)
  expect(board.kept("select count(*) from requests")).toEqual(["1"])
})

it("moves what this dashboard holds, once and only when told to, and never over what is there", async () => {
  const own = await list(), here = (words: string) => { settings.BACKEND_PARTS = words; return board.nextDay() }
  // The back end has a request of its own, so a person has to look.
  await here("service move"); expect(await list()).toEqual(own); expect(board.kept("select count(*) from requests")).toEqual(["1"]); expect(board.kept("select count(*) from carried")).toEqual(["0"])

  board.kept("truncate requests, wants, want_lines, request_messages, history")
  board.sql(`insert into wants (id, shop_id, key, title, missing, variant, step) values (41, ${north}, 'v1', 'Blue kettle', 'back', 'v1', 'buying');
    insert into requests (shop_id, ref, kind, topic, state, stage, agreed_at, way_back, urgent, name, phone, lang, country, "order", assigned_id, waits, helped, want_id, missing, quantity, buyer, place, needed_by, channel, gone, created_at)
      select ${north}, 'R' || n, 'wanted', 'other', 'waiting', 'agreed', '2026-12-01T08:00:00.123Z', 'collected', null, 'Kofi "' || n, '0244', 'fr', 'gh', 'o1', (select min(id) from staff), '2026-12-02T08:00:00Z', false, 41, 'back', n, 'retail', 'Accra', '2027-01-05', 'phone', null, '2026-11-01T08:00:00Z' from generate_series(1, 450) n;
    insert into request_messages (shop_id, request_id, "from", words, who, mail, same) select shop_id, id, 'staff', E'Two\nlines, déjà ' || ref, 'Esi', 'sending', ref from requests where ref like 'R%';
    insert into want_lines (shop_id, want_id, ref, sku, asked, quantity, customers, status, fixed, tried) values (${north}, 41, 'line-1', 'SKU-1', 'home', 3, 2, 'on_order', null, '2026-12-03T08:00:00Z')`)
  await board.back!.away(); await here("service move"); expect((await owner.call("GET", `/shops/${north}/requests`)).status).toBe(503) // Nobody can tell which list is the right one.
  await board.back!.starts(); expect((await owner.call("GET", `/shops/${north}/requests`)).status).toBe(200)
  // Whose a row is, the back end adds itself (backend/tests/walls.test.ts).
  const no = (x: string) => `select ${x} from`, plain = (table: string, ids: string) => ({ here: board.sql(`${no(`(to_jsonb(t) - 'shop_id' - 'assigned_id' - 'updated_at' || jsonb_build_object(${ids}))::text`)} ${table} t order by id`), there: board.kept(`${no("(to_jsonb(t) - 'shop' - 'business' - 'store' - 'updated_at')::text")} ${table} t order by id`) })
  for (const [table, ids] of [["wants", "'outside', coalesce(outside, false)"], ["requests", "'assigned', assigned_id, 'urgent', coalesce(urgent, false), 'gone', coalesce(gone, false), 'order_own', coalesce(order_own, false)"], ["request_messages", ""], ["want_lines", "'fixed', coalesce(fixed, false)"]] as const) {
    const both = plain(table, ids), read = (x: string[]) => x.map((l) => JSON.parse(l)); expect(read(both.there).map((l) => ({ ...l, created_at: undefined })), table).toEqual(read(both.here).map((l) => ({ ...l, created_at: undefined })))
  }
  expect(board.kept("select distinct shop from requests")).toEqual(["north"]); expect(board.sql("select count(*) from requests")).toEqual(["452"])

  // From here on it is kept there, with new numbers after the old ones, also without the word.
  expect((await says("After the move")).status).toBe(200); expect(board.kept("select count(*) from requests")).toEqual(["453"]); expect(board.sql("select count(*) from requests")).toEqual(["452"])
  await here("service"); expect(board.kept("select count(*) from requests")).toEqual(["453"]); expect((await owner.call("GET", `/shops/${north}/requests`)).body.list[0]).toBeDefined()
  expect((await says("Still there")).status).toBe(200); expect(board.kept("select count(*) from requests")).toEqual(["454"])
  // Gone back, and something was written here: neither list may be hidden without a person knowing.
  await here(""); expect((await says("Here again")).status).toBe(200)
  await here("service move"); expect((await says("And here")).status).toBe(200); expect(board.sql("select count(*) from requests")).toEqual(["454"]); expect(board.kept("select count(*) from requests")).toEqual(["454"])
})
