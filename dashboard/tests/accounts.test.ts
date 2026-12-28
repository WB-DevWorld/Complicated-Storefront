// Where the money of a seller goes who sells in somebody else's store: only the right people, after a fresh password, and a change that waits. The back end is the real one, Paystack a pretend one, every number made up.
import { readFileSync } from "node:fs"
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { PAYSTACK_KEY, pretendPaystack } from "../../backend/tests/paystack"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const id = (kind: string, n: number) => `${kind}_00000000-0000-4000-8000-00000000000${n}`, place = id("plc", 1), theirs = id("plc", 2), app = id("app", 1), at = `/business/${place}/account`, FIRST = "0244123456", SECOND = "0555000111"
const settings: Record<string, string> = { BACKEND_PARTS: "registry sellers receiving", REGISTRY_SECONDS: "1" }, open: BrowserContext[] = [], errors: string[] = []
let board: Awaited<ReturnType<typeof startDashboard>>, bank: Awaited<ReturnType<typeof pretendPaystack>>, browser: Browser, ama: Caller, own = ""
/** The same person each time for one name. */
const people = new Map<string, ReturnType<typeof board.lobby.person>>(), someone = (name: string) => people.get(name) ?? people.set(name, board.lobby.person(name)).get(name)!
const page = async (c: Caller, more: object = {}) => { const x = await browser.newContext(more); open.push(x); await x.addCookies([...c.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); const p = await x.newPage(); p.setDefaultTimeout(15_000); p.on("dialog", (d) => void d.accept()); p.on("pageerror", (e) => errors.push(e.message)); return p }
const act = (c: Caller, body: object, of = place) => c.call("POST", `/receiving/${of}`, body), said = (a: { body: any }) => a.body?.errors?.[0]?.message as string
const sees = (p: Page, words: string) => p.getByText(words).first().waitFor()
/** Fits, and can be read by everybody. */
const checked = async (p: Page, name: string) => {
  if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/account-${name}.png`, fullPage: true })
  expect(await p.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(p.viewportSize()!.width); await p.evaluate(readFileSync("../node_modules/axe-core/axe.min.js", "utf8"))
  expect(await p.evaluate(async () => (await (window as unknown as { axe: { run: (on: unknown, how: object) => Promise<{ violations: { id: string }[] }> } }).axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v) => v.id)), name).toEqual([])
}
/** Goes to AccessLobby and types the password, as the person would. */
const confirm = async (p: Page, who: ReturnType<typeof someone>) => { board.lobby.state.person = who; const to = await p.getByRole("link", { name: "Confirm that it is you" }).getAttribute("href"); expect(to).toContain("fresh=1")
  const asked = await p.context().request.get(`${ORIGIN}${to}`, { maxRedirects: 0 }); expect(asked.headers().location).toContain("prompt=login"); await p.goto(board.lobby.approve(asked.headers().location!)); await p.waitForURL((u) => u.pathname === at) }
const type = async (p: Page, number: string) => { await p.getByLabel("Network").selectOption("MTN"); await p.getByLabel("Phone number of the wallet").fill(number); await p.getByRole("button", { name: "Show the name on it" }).click() }

beforeAll(async () => {
  bank = await pretendPaystack(); Object.assign(settings, { RECEIVING_KEY: PAYSTACK_KEY, RECEIVING_URL: bank.url }); bank.state.names.set(FIRST, "AMA POTS"); bank.state.names.set(SECOND, "SOMEBODY ELSE")
  board = await startDashboard(settings, true); const sql = board.back!.sql, person = someone("Ama Pots")
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  await vi.waitFor(() => { if (!sql("select id from registry.stores where key = 'north'")[0]) throw new Error("Nothing was handed over") }, { timeout: 30_000, interval: 300 })
  const [sto, host] = sql("select id || ' ' || business from registry.stores where key = 'north'")[0]!.split(" "); own = sql(`select id from registry.places where store = '${sto}' and own`)[0]!
  sql(`update registry.stores set kind = 'marketplace', status = 'open', name = 'The north market' where key = 'north'; update registry.businesses set country = 'GH' where id = '${host}'`)
  // Ama's business is in another country than the store, and is still paid in the store's money.
  for (const [n, name, country] of [[1, "Ama Pots", "TG"], [2, "Kofi Paints", "GH"]] as const) sql(`insert into registry.businesses (id, name, country) values ('${id("biz", n)}', '${name}', '${country}'); insert into registry.places (id, business, host, store, name, handle, status) values ('${id("plc", n)}', '${id("biz", n)}', '${host}', '${sto}', '${name}', 'seller-${n}', 'active')`)
  sql(`insert into sellers.stores (store, business, trial) values ('${sto}', '${host}', true); insert into sellers.applications (id, store, business, number, status, seller, place, approved_at, name, person, person_name, commission, payout_days, new_payout_days, new_days) values ('${app}', '${sto}', '${host}', 1, 'approved', '${id("biz", 1)}', '${place}', now(), 'Ama Pots', '${person.id}', 'Ama Pots', 1000, 7, 14, 90)`)
  for (const [who, n, holds] of [["Ama Pots", 1, "true, '{}'"], ["Esi Helps", 1, "false, '{orders.see,account.see}'"], ["Yaw Packs", 1, "false, '{orders.see}'"], ["Kofi Paints", 2, "true, '{}'"]] as const) sql(`insert into registry.people (business, place, person, name, owner, rights, given_by) values ('${id("biz", n)}', '${id("plc", n)}', '${someone(who).id}', '${who}', ${holds}, 'test')`)
  ama = await board.signIn(person)
}, 120_000)
afterAll(async () => { for (const c of open) await c.close(); await browser?.close(); await board?.stop(); await bank?.stop() })

it("shows a seller the next step, and takes the account only after a fresh password", async () => {
  const p = await page(ama, { viewport: { width: 360, height: 780 } }), me = someone("Ama Pots"); await p.goto(`${ORIGIN}/selling/${app}`); await sees(p, "Nobody can pay for your goods until you do."); await checked(p, "next")
  await p.goto(`${ORIGIN}/selling/${app}?see=terms`); await sees(p, "as soon as Paystack pays it out"); expect(await p.content()).not.toContain("days after delivery"); await p.goto(`${ORIGIN}/selling/${app}`)
  await p.getByRole("link", { name: "Say where your money goes" }).click(); await p.waitForURL((u) => u.pathname === at); await sees(p, "Confirm that it is you"); expect(await p.getByLabel("Network").count()).toBe(0); await checked(p, "confirm")
  // Whoever goes round the page is stopped as well, and Paystack is asked to make nothing.
  const early = await act(ama, { do: "add", currency: "GHS", bank: "MTN", account: FIRST, nameThere: "AMA POTS" }); expect(early.status).toBe(409); expect(said(early)).toContain("Confirm first that it is you"); expect(bank.state.made).toEqual([])
  await confirm(p, me); await sees(p, "that takes GHS"); await checked(p, "form"); await type(p, "024 412 3456"); await sees(p, "AMA POTS"); await checked(p, "name"); await p.getByRole("button", { name: "Yes, add this account" }).click()
  await sees(p, "Made for trying"); await sees(p, "Yellow Money, ends in 3456"); await sees(p, "Money goes to the account that ends in 3456"); await checked(p, "there")
  expect(await p.content()).not.toContain(FIRST); await p.goto(`${ORIGIN}/selling/${app}`); await sees(p, "You can sell here"); expect(await p.content()).not.toContain("Nobody can pay for your goods"); expect(errors).toEqual([])
}, 60_000)

it("lets a changed account wait and be taken back, and leaves a trace of who did it", async () => {
  const p = await page(ama), me = someone("Ama Pots"); await p.goto(`${ORIGIN}${at}`); await confirm(p, me)
  // Another name than the business's, so the platform looks. Adding it changes nothing yet.
  await type(p, SECOND); await sees(p, "This name is another than your business’s"); await p.getByRole("button", { name: "Yes, add this account" }).click(); await p.getByRole("button", { name: "Use this one" }).click()
  await sees(p, "Wasn’t it you?"); await sees(p, "in the name of"); expect(await p.getByRole("button", { name: "Use this one" }).count()).toBe(0); await checked(p, "waits")
  expect(board.back!.sql(`select counts_from > now() + interval '2 days' from receiving.choices where place = '${place}' order by id desc limit 1`)).toEqual(["t"]); await sees(p, "Asked that money goes to the account that ends in 0111 from"); expect(await p.locator("body").innerText()).not.toMatch(/T\d\d:\d\d/)
  // Taking it back needs no password.
  const old = await board.signIn(me); expect(said(await act(old, { do: "choose", account: id("rcv", 1) }))).toContain("Confirm first"); expect((await act(old, { do: "take-back" })).status).toBe(200); await p.reload(); await sees(p, "Took back the change of account"); expect(await p.getByText("Wasn’t it you?").count()).toBe(0)
  expect(board.back!.sql(`select distinct who from receiving.history where business = '${id("biz", 1)}'`)).toEqual([me.id])
}, 60_000)

it("shows it to whoever may look, and says nothing to anybody else", async () => {
  const esi = await board.signIn(someone("Esi Helps")), yaw = await board.signIn(someone("Yaw Packs")), kofi = await board.signIn(someone("Kofi Paints")), read = async (c: Caller, path = at) => { const a = await c.go(path); return { status: a.status, text: await a.text() } }
  const seen = await read(esi); expect(seen.text).toContain("ends in 3456"); expect(seen.text).not.toMatch(/Confirm that it is you|Add your account/)
  const no = await read(yaw); expect(no.status).toBe(200); expect(no.text).not.toMatch(/3456|AMA POTS/); expect((await read(yaw, `/selling/${app}`)).text).not.toContain(at); expect((await read(kofi)).status).toBe(404)
  board.lobby.state.ago = 0
  const fresh = { esi: await board.signIn(someone("Esi Helps")), kofi: await board.signIn(someone("Kofi Paints")) }, account = board.back!.sql(`select id from receiving.accounts where last = '0111'`)[0]!
  for (const body of [{ do: "add", currency: "GHS", bank: "MTN", account: FIRST, nameThere: "AMA POTS" }, { do: "choose", account }, { do: "take-back" }, { do: "name", currency: "GHS", bank: "MTN", account: FIRST }]) { expect((await act(fresh.esi, body)).status, body.do).toBe(403); expect((await act(fresh.kofi, body)).status, body.do).toBe(404) }
  // An account of somebody else can't be chosen for one's own place, and nobody but the platform allows one.
  expect((await act(fresh.kofi, { do: "choose", account }, theirs)).status).toBe(404); expect((await act(await board.signIn(someone("Ama Pots")), { do: "allow", account })).status).toBe(403)
  expect((await fetch(`${ORIGIN}/api/receiving/${place}`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: "{}" })).status).toBe(401)
  board.lobby.state.ago = 3600
})

it("lets the platform's owner look at an account and stop it, and is gone when switched off", async () => {
  const boss = await board.signIn(board.owner), p = await page(boss); await p.goto(`${ORIGIN}${at}`); await p.getByRole("button", { name: "Allow" }).click(); await p.getByRole("button", { name: "Allow" }).waitFor({ state: "detached" }); await checked(p, "platform")
  await p.locator("li", { hasText: "ends in 3456" }).getByRole("button", { name: "Stop" }).click(); await sees(p, "Nothing can be sent there any more"); const a = await page(ama); await a.goto(`${ORIGIN}/selling/${app}`); await sees(a, "Your account was stopped")
  // The store's own account has its page elsewhere.
  await p.goto(`${ORIGIN}/business/${own}/account`); await sees(p, "Money and plan"); expect((await act(boss, { do: "name", currency: "GHS", bank: "MTN", account: FIRST }, own)).status).toBe(409)
  settings.BACKEND_PARTS = "registry sellers"; await board.nextDay()
  expect((await ama.go(at)).status).toBe(404); expect((await act(ama, { do: "take-back" })).status).toBe(404); expect(await (await ama.go(`/selling/${app}`)).text()).not.toContain(at); expect(errors).toEqual([])
}, 60_000)
