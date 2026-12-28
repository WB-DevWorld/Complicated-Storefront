// What sellers earned, payouts and corrections: a page for the store's people and one for each seller, and nobody reaches another's money.
import { randomUUID } from "node:crypto"
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "registry ledger" }, open: BrowserContext[] = []
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`, store = `sto_${uuid(1)}`, elsewhere = `sto_${uuid(2)}`, pots = `plc_${uuid(1)}`, cloth = `plc_${uuid(2)}`, far = `plc_${uuid(3)}`
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, first: Caller, second: Caller, clerk: Caller, ama: Caller, browser: Browser
const act = (c: Caller, what: string, body: object) => c.call("POST", `/money/${what}`, body)
const read = async (c: Caller, path: string) => { const a = await c.go(path), html = await a.text(); return { status: a.status, words: html.replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ") } }
const said = (a: { body: any }) => a.body?.errors?.[0]?.message as string
const show = async (c: Caller, more: object = {}) => { const x = await browser.newContext(more); open.push(x); await x.addCookies([...c.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); const p = await x.newPage(); p.on("dialog", (d) => void d.accept()); return p }
const picture = async (p: Page, name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }) }
const sql = (line: string) => board.back!.sql(line)
/** A test payment for one seller: 100.00 in the main account, of which the store keeps ten. */
const sold = (n: number, place: string, business: string, host: string, at: string) => sql(`with e as (insert into ledger.entries (id, cause, kind, business, host, store, place, currency, test, order_id, happened_at) values ('led_${n}', 'sale ${n}', 'sale', '${business}', '${host}', '${at}', '${place}', 'GHS', true, 'order_0123456${n}', now()) returning id)
  insert into ledger.lines (entry, account, place, business, host, store, currency, test, amount) select e.id, x.account, x.place, x.business, '${host}', '${at}', 'GHS', true, x.amount from e, (values ('main', null, '${host}', 10000), ('place', '${place}', '${business}', 9000), ('store', null, '${host}', 1000)) x (account, place, business, amount)`)

beforeAll(async () => {
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner); browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const biz = (n: number) => `biz_${uuid(n)}`, joins = async (name: string, business: string, at: { store?: string; place?: string }, rights: string[] | null) => {
    const person = board.lobby.person(name)
    sql(`insert into registry.people (person, business, store, place, owner, rights, given_by) values ('${person.id}', '${business}', ${at.store ? `'${at.store}'` : "null"}, ${at.place ? `'${at.place}'` : "null"}, ${!rights}, '{${(rights ?? []).join(",")}}', 'test')`)
    return board.signIn(person)
  }
  sql(`insert into registry.businesses (id, name, country) values ('${biz(1)}', 'Host Ltd', 'GH'), ('${biz(2)}', 'Pots Ltd', 'GH'), ('${biz(3)}', 'Cloth Ltd', 'GH'), ('${biz(4)}', 'Far Ltd', 'GH');
    insert into registry.stores (id, business, key, name, kind, status) values ('${store}', '${biz(1)}', 'host-market', 'Host market', 'marketplace', 'open'), ('${elsewhere}', '${biz(4)}', 'far-market', 'Far market', 'marketplace', 'open');
    insert into registry.places (id, store, host, business, name, handle, status) values ('${pots}', '${store}', '${biz(1)}', '${biz(2)}', 'Clay Pots', 'clay-pots', 'active'), ('${cloth}', '${store}', '${biz(1)}', '${biz(3)}', 'Fine Cloth', 'fine-cloth', 'active'), ('${far}', '${elsewhere}', '${biz(4)}', '${biz(3)}', 'Far Cloth', 'far-cloth', 'active')`)
  sold(1, pots, biz(2), biz(1), store); sold(2, cloth, biz(3), biz(1), store); sold(3, far, biz(3), biz(4), elsewhere)
  first = await joins("Efua First", biz(1), {}, null); second = await joins("Kofi Second", biz(1), { store }, ["money.see", "payouts.approve", "ledger.correct"]); clerk = await joins("Yaw Clerk", biz(1), { store }, ["sellers.see"]); ama = await joins("Ama Pots", biz(2), {}, null)
})
afterAll(async () => { for (const c of open) await c.close(); await browser?.close(); await board?.stop() })

it("takes a payout from one person to the next, in the browser", async () => {
  const f = await show(first), s = await show(second), money = `${ORIGIN}/business/${store}/money`
  await f.goto(`${ORIGIN}/business/${store}`); await f.getByRole("link", { name: "Money" }).click(); await f.getByRole("heading", { name: "Money in Host market" }).waitFor(); await f.getByText("Only test payments").waitFor(); await f.getByRole("link", { name: "Clay Pots" }).click()
  await f.getByText("Sale, less commission and fees").waitFor(); await picture(f, "one"); await f.getByRole("button", { name: /Prepare a payout of GHS\s90\.00/ }).click(); await f.getByRole("heading", { name: "Payouts to finish" }).waitFor()
  await f.getByText("You prepared it, so another person has to approve it.").waitFor(); expect(await f.getByRole("button", { name: "Approve" }).count()).toBe(0); await picture(f, "store")
  await f.getByRole("link", { name: "Clay Pots" }).click(); await f.getByText("In a payout that isn’t finished").waitFor(); expect(await f.getByRole("button", { name: /Prepare a payout/ }).count()).toBe(0)
  await s.goto(money); await s.getByText("by somebody else here").waitFor(); await s.getByRole("button", { name: "Approve" }).click(); await s.getByText("This page sends no money.").waitFor(); await picture(s, "to-pay")
  await s.locator("summary", { hasText: "It is paid" }).click(); await s.getByLabel("The reference").fill("BANK-77"); await s.getByRole("button", { name: "It is paid" }).click(); await s.getByRole("heading", { name: "Finished payouts" }).waitFor(); await s.getByText("reference BANK-77").waitFor(); expect(await s.getByRole("heading", { name: "Payouts to finish" }).count()).toBe(0)

  // The seller sees it, on a phone, and has nothing to press. Who decided is not theirs to know.
  const a = await show(ama, { viewport: { width: 360, height: 740 } }); await a.goto(`${ORIGIN}/business/${pots}/money`); await a.getByRole("heading", { name: "Your money in Host market" }).waitFor(); await a.getByText("reference BANK-77").waitFor(); await a.getByText("Set aside for a payout").waitFor(); await picture(a, "seller")
  expect(await a.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360); expect(await a.locator("main button").count()).toBe(0); expect(await a.content()).not.toMatch(/Efua|Kofi|Fine Cloth/)
}, 60_000)

it("shows the store's people what the store owes for its plan, and no seller", async () => {
  sql(`with e as (insert into ledger.entries (id, cause, kind, business, host, store, currency, test, happened_at) values ('led_plan', 'plan 1', 'plan_charge', 'biz_${uuid(1)}', 'biz_${uuid(1)}', '${store}', 'GHS', true, now()) returning id)
    insert into ledger.lines (entry, account, business, host, store, currency, test, amount) select e.id, x.account, x.business, 'biz_${uuid(1)}', '${store}', 'GHS', true, x.amount from e, (values ('platform', null, 15000), ('plan', 'biz_${uuid(1)}', -15000)) x (account, business, amount)`)
  expect((await read(first, `/business/${store}/money`)).words).toMatch(/Not paid yet for the store’s plan\s+GHS\s150\.00/); expect((await read(ama, `/business/${pots}/money`)).words).not.toMatch(/150\.00|plan/)
})

it("books a correction only after a second person's yes", async () => {
  const f = await show(first), s = await show(second)
  await f.goto(`${ORIGIN}/business/${store}/money?seller=${cloth}`); await f.locator("summary", { hasText: "Ask for a correction" }).click(); await f.getByLabel(/The store gets it/).check(); await f.getByLabel("Amount").fill("12.345"); await f.getByLabel("Why").fill("Broken on the way"); await f.getByRole("button", { name: "Ask for this correction" }).click(); await f.getByText("Write an amount above nothing, such as 12.50").waitFor()
  await f.getByLabel("Amount").fill("12.5"); await f.getByRole("button", { name: "Ask for this correction" }).click(); await expect.poll(() => sql("select amount, state from ledger.corrections")).toEqual(["-1250|proposed"])
  await f.goto(`${ORIGIN}/business/${store}/money`); await f.getByText("You asked for it, so another person has to say yes.").waitFor()
  await s.goto(`${ORIGIN}/business/${store}/money`); await s.getByText(/The store gets GHS\s12\.50 from Fine Cloth/).waitFor(); await picture(s, "correction"); await s.getByRole("button", { name: "Yes, book it" }).click(); await s.getByRole("heading", { name: "Decided corrections" }).waitFor()
  expect(sql(`select sum(amount) from ledger.lines where place = '${cloth}' and account = 'place'`)).toEqual(["7750"])
}, 60_000)

it("shows nobody another's money, and does nothing for whoever may not", async () => {
  for (const [c, path] of [[ama, `${store}/money`], [ama, `${cloth}/money`], [ama, `${far}/money`], [first, `${elsewhere}/money`], [first, `${store}/money?seller=${far}`], [first, "compared"], [ama, "compared"], [first, `biz_${uuid(1)}/money`], [first, "sto_x/money"]] as const) expect((await read(c, `/business/${path}`)).status, path).toBe(404)
  const refused = await read(clerk, `/business/${store}/money`); expect(refused.words).toContain("You may not do this"); expect(refused.words).not.toMatch(/GHS|Clay Pots/); expect((await read(clerk, "/business")).words).not.toContain("Money")
  const theirs = { store, seller: cloth, id: randomUUID(), currency: "GHS" }
  expect((await act(ama, "propose", theirs)).status).toBe(404); expect((await act(clerk, "propose", theirs)).status).toBe(403); expect((await act(second, "propose", theirs)).status).toBe(403); expect((await act(first, "propose", { ...theirs, store: elsewhere })).status).toBe(404); expect((await act(first, "propose", { ...theirs, seller: far })).status).toBe(404)
  expect((await act(first, "explain", { id: "1", why: "Because" })).status).toBe(404); expect((await act(first, "nothing", { store })).status).toBe(404)
  // One's own proposal, and a name for somebody else in the request.
  const id = randomUUID(); expect((await act(first, "propose", { ...theirs, id })).status).toBe(200); expect(said(await act(first, "approve", { store, id, person: "x", who: board.owner.id }))).toContain("A second person")
  expect((await first.call("POST", "/money/stop", { store, id, why: "Not now" }, { origin: "https://evil.test" })).status).toBe(403); expect((await act(second, "stop", { store, id, why: "Not now" })).status).toBe(200)
  const out = await fetch(`${ORIGIN}/api/money/propose`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(theirs) }); expect(out.status).toBe(401); expect(await (await fetch(`${ORIGIN}/business/${store}/money`)).text()).not.toMatch(/Host market|GHS/)
})

it("lets the platform's staff change how a store's money is handled, and its people read it", async () => {
  const f = await show(first), page = `${ORIGIN}/business/${store}/money/rules`; await f.goto(`${ORIGIN}/business/${store}/money`); await f.getByRole("link", { name: "How money is handled here" }).click(); await f.getByText("At once, from Paystack").waitFor(); expect(await f.locator("main button").count()).toBe(0); await picture(f, "rules-read")
  const p = await show(platform, { viewport: { width: 360, height: 740 } }); await p.goto(page); await p.getByLabel("When a seller owes money").selectOption({ label: "Keep nothing back" }); await p.getByLabel("The most that Paystack’s fee can be").fill("1,95"); await p.getByLabel("The smallest payout").fill("500"); await picture(p, "rules"); expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await p.getByRole("button", { name: "Save" }).click(); await expect.poll(() => p.locator("input[name=feeAtMost]").getAttribute("value")).toBe("1.95"); await p.waitForTimeout(500); expect(await p.getByText("Saved.").count()).toBe(1)
  expect(sql(`select rules->>'recover', rules->>'feeAtMost', rules->>'leastPayout', rules->>'way', written_by from ledger.rules where store = '${store}'`)).toEqual([`false|195|500|divided|${board.owner.id}`])
  await f.goto(page); await f.getByText("Keep nothing back").waitFor(); await f.getByText("1.95%").waitFor()
  // Older rules than those that count now, and people who may not.
  const rules = { way: "later" }; expect((await act(platform, "rules", { store, rules, was: {} })).status).toBe(409); for (const c of [first, second, ama]) expect((await act(c, "rules", { store, rules })).status).toBe(404); expect((await act(clerk, "rules", { store, rules, person: { platform: true } })).status).toBe(404)
  for (const [c, at] of [[ama, store], [ama, pots], [first, elsewhere], [first, pots]] as const) expect((await read(c, `/business/${at}/money/rules`)).status, at).toBe(404)
  expect((await read(clerk, `/business/${store}/money/rules`)).words).toContain("You may not do this")
}, 60_000)

it("shows the platform's staff where Paystack differs", async () => {
  sql("insert into ledger.looks (day, test, began_at, ended_at, compared, differ, others) values ('2026-12-27', true, now(), now(), 3, 1, 0); insert into ledger.differences (kind, reference, test, currency, ours, theirs) values ('amount', 'core-1', true, 'GHS', 10000, 9000)")
  const p = await show(platform); await p.goto(`${ORIGIN}/business`); await p.getByRole("link", { name: "Compared with Paystack" }).click(); await p.getByText(/Our books say GHS\s100\.00, Paystack says GHS\s90\.00/).waitFor(); await p.getByText("3 compared, 1 differ").waitFor(); await picture(p, "compared")
  await p.locator("summary", { hasText: "Write down why" }).click(); await p.getByLabel("Why do they differ?").fill("Paid in two parts"); await p.getByRole("button", { name: "Write down why" }).click(); await p.getByText("“Paid in two parts”").waitFor(); await p.getByRole("heading", { name: "Nothing to look at" }).waitFor()
})

it("says so while the back end is away, and is gone when switched off", async () => {
  // An open connection of the browser would keep the servers from stopping.
  await browser.close(); open.length = 0
  await board.back!.away(); expect((await read(ama, `/business/${pots}/money`)).words).toContain("The money can't be reached right now".replace("'", "&#x27;")); expect((await act(first, "approve", { store, id: randomUUID() })).status).toBe(503)
  await board.back!.starts(); settings.BACKEND_PARTS = "registry"; await board.nextDay()
  for (const path of [`${store}/money`, `${store}/money/rules`, `${pots}/money`, "compared"]) expect((await read(platform, `/business/${path}`)).status, path).toBe(404)
  expect((await read(ama, "/business")).words).not.toContain("Money"); expect((await act(first, "approve", { store, id: randomUUID() })).status).toBe(404)
})
