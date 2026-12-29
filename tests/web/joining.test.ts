// A business asks to sell in the shop or to open a store of its own: only while the dashboard says so, only from a form that this shop drew, and never as a flood.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { board, KEY } from "./board.mjs"
import { APP, startShop, visitor } from "./start"

const BOARD = 4913, page = "/shop/gh/en/sell-with-us", there = { port: APP, host: "south.localhost:3100" }
let shop: Awaited<ReturnType<typeof startShop>>, desk: ReturnType<typeof board>
beforeAll(async () => { desk = board(BOARD); shop = await startShop({ env: { SETTINGS_URL: `http://127.0.0.1:${BOARD}`, SETTINGS_KEY: KEY } }) })
afterAll(async () => { await shop?.stop(); desk?.server.close() })
beforeEach(() => { Object.assign(desk.state, { joining: { sell: true, store: true, countries: ["GH", "KE"] }, joined: [], joinSays: 0, deaf: false, down: false }) })
const plain = (html: string) => html.replace(/<!-- -->/g, "").replace(/[\u00a0\u202f]/g, " ")
const typed = (more: Record<string, string> = {}) => ({ kind: "sell", business: "Ama Clay Works", country: "GH", email: "ama@example.test", sells: "Clay pots\nand bowls", website: "", ...more })
const markIn = (body: string) => body.match(/name="mark" value="([^"]+)"/)![1]!
/** Somebody with the form open, long enough to have typed it. */
async function opened(ip?: string) { const go = visitor(), mark = markIn((await go(page, undefined, { ip })).body); await new Promise((r) => setTimeout(r, 3100)); return { go, send: (more: Record<string, string> = {}) => go(`${page}/send`, typed({ mark, ...more }), { ip }), mark } }
const says = async (go: ReturnType<typeof visitor>, to: string | undefined) => plain((await go(to!)).body)

it("isn't there, and takes nothing, in a shop where nobody switched it on", async () => {
  desk.state.joining = null
  expect((await visitor()("/tg/fr/sell-with-us", undefined, there)).status).toBe(404)
  expect((await visitor()("/tg/fr/sell-with-us/send", typed(), { ...there, origin: "http://south.localhost:3100" })).status).toBe(404); expect(desk.state.joined).toEqual([])
})

it("says plainly what this is, and that it can't tell when the dashboard is away", async () => {
  desk.state.down = true; const away = await visitor()(page); expect(away.status).toBe(200); expect(plain(away.body)).toContain("This page can’t be used right now"); expect(away.body).not.toContain("<textarea"); desk.state.down = false
  const { body } = await visitor()(page), all = plain(body)
  for (const words of ["not an application", "promises nothing", "businesses in Ghana or Kenya", "90 days after you send it, or 30 days after our answer", "Sell my goods in"]) expect(all).toContain(words)
  expect(body).toMatch(/noindex, follow/); expect(all).not.toMatch(/commission|payout/i); expect(body).toContain('<option value="GH" selected=""')
  expect(plain((await visitor()("/shop/tg/fr/sell-with-us")).body)).toContain("Vendre avec nous")
})

it("gives the dashboard what was typed and nothing about the visitor, once however often it is sent", async () => {
  const { go, send } = await opened("203.0.113.7"), done = (await send()).to; expect(done).toContain("sent=")
  expect(desk.state.joined).toEqual([{ shop: "north", kind: "sell", business: "Ama Clay Works", country: "GH", email: "ama@example.test", sells: "Clay pots and bowls", lang: "en", request_id: expect.stringMatching(/^[0-9a-f-]{36}$/) }])
  const thanks = await says(go, done); expect(thanks).toContain("We have your request"); expect(thanks).toContain("never ask for a payment"); expect(thanks).not.toContain("ama@example.test")
  await send(); expect(new Set(desk.state.joined.map((j) => j.request_id)).size).toBe(1)
  // Nobody can show such a page about a request that was never sent.
  expect(await says(visitor(), `${page}?sent=yes`)).not.toContain("We have your request")
})

it("refuses what no person sends from this form, and keeps what a person typed", async () => {
  const go = visitor()
  expect((await go(`${page}/send`, typed({ website: "https://spam.example" }))).to).toContain("sent=")
  const without = await go(`${page}/send`, typed()); expect(without.to).toContain("error=join_again"); const back = await says(go, without.to); expect(back).toContain("look at the form once more"); expect(back).toContain('value="Ama Clay Works"'); expect(back).toContain("Clay pots")
  expect((await go(`${page}/send`, typed({ mark: "x".repeat(80) }))).to).toContain("join_again")
  // Faster than anybody types. The same mark counts from when it was drawn, so one more press is enough.
  const fast = visitor(), mark = markIn((await fast(page)).body); expect((await fast(`${page}/send`, typed({ mark }))).to).toContain("join_again"); expect(desk.state.joined).toEqual([])
  const { go: slow, send } = await opened()
  for (const wrong of <Record<string, string>[]>[{ email: "ama" }, { business: "" }, { business: "Buy at www.spam.example" }, { sells: "https://spam.example" }, { sells: "x".repeat(501) }, { country: "Ghana" }, { kind: "own" }, { kind: "" }]) expect((await send(wrong)).to, JSON.stringify(wrong)).toContain("join_details")
  expect(await says(slow, (await send({ email: "ama" })).to)).toContain("without web addresses"); expect(desk.state.joined).toEqual([])
  expect((await send()).to).toContain("sent="); expect(desk.state.joined).toHaveLength(1)
})

it("says when there are too many or nobody answered, and stops one internet address", async () => {
  const { go, send } = await opened("203.0.113.8")
  desk.state.joinSays = 429; expect(await says(go, (await send()).to)).toContain("many requests today")
  desk.state.joinSays = 503; expect(await says(go, (await send()).to)).toContain("was not sent")
  // It was kept and the answer was lost: pressing again is the same request.
  desk.state.joinSays = 0; desk.state.deaf = true; expect((await send()).to).toContain("join_failed"); desk.state.deaf = false; expect((await send()).to).toContain("sent="); expect(new Set(desk.state.joined.map((j) => j.request_id)).size).toBe(1)
  for (let i = 0; i < 6; i++) await send(); const before = desk.state.joined.length; expect((await send()).to).toContain("join_enough"); expect(desk.state.joined).toHaveLength(before)
  expect((await (await opened("203.0.113.9")).send()).to).toContain("sent=")
}, 30_000)
