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
  await board.back!.starts()
  expect(await list()).toEqual([expect.objectContaining({ ref })])
})

it("is not used by a dashboard that holds requests of its own", async () => {
  settings.BACKEND_PARTS = ""; await board.nextDay(); expect(await list()).toEqual([])
  expect((await says("Kept here")).status).toBe(200); const [own] = await list(); expect(board.sql("select ref from requests")).toEqual([own!.ref])
  settings.BACKEND_PARTS = "service"; await board.nextDay()
  expect(await list()).toEqual([own]); expect((await says("Kept here too")).status).toBe(200); expect(await list()).toHaveLength(2)
  expect(board.kept("select count(*) from requests")).toEqual(["1"])
})
