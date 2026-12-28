// A seller's own ways of delivery and their prices: set on their own page, with the built back end, and closed to everybody else.
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "sellers" }, uuid = (x: number) => `00000000-0000-4000-8000-${String(x).padStart(12, "0")}`
const host = `biz_${uuid(1)}`, store = `sto_${uuid(1)}`, app = (x: number) => `app_${uuid(x)}`, at = `/selling/${app(2)}?see=delivery`, path = `/selling/${app(2)}/delivery`
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, ama: Caller, kofi: Caller, stranger: Caller, browser: Browser, p: Page
const text = async (c: Caller, where = at) => (await c.go(where)).text(), errors: string[] = []
const shot = async (name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }) }
const kept = () => board.back!.sql("select concat_ws('|', place, name, way, country, array_to_string(regions, ','), price, currency, live::text, before, array_to_string(off_days, ',')) from delivery.options order by name")
const holds = (x: number, person: string, name: string, owner: boolean, rights = "") => `insert into registry.people (person, name, business, place, owner, rights, given_by) values ('${person}', '${name}', 'biz_${uuid(x)}', 'plc_${uuid(x)}', ${owner}, '{${rights}}', 'test')`
/** Joining has its own test. This seller is approved. */
async function seller(x: number, name: string) {
  const person = board.lobby.person(name), business = `biz_${uuid(x)}`, place = `plc_${uuid(x)}`
  board.back!.sql(`insert into registry.businesses (id, name, country) values ('${business}', '${name}', 'GH'); insert into registry.places (id, business, host, store, name, handle) values ('${place}', '${business}', '${host}', '${store}', '${name}', 'seller-${x}');
    insert into sellers.applications (id, business, store, seller, place, number, status, name, approved_at, person, person_name) values ('${app(x)}', '${host}', '${store}', '${business}', '${place}', ${x}, 'approved', '${name}', now(), '${person.id}', '${name}'); ${holds(x, person.id, name, true)}`)
  return board.signIn(person)
}
const countries = async (checkoutCountries: string[]) => expect((await platform.call("PATCH", `/shops/${board.sql("select id from shops where key = 'north'")[0]}?draft=true`, { selling: { checkoutCountries } })).status).toBe(200)
beforeAll(async () => {
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner)
  board.back!.sql(`insert into registry.businesses (id, name, country) values ('${host}', 'Host', 'GH'); insert into registry.stores (id, business, key, name, kind, status) values ('${store}', '${host}', 'north', 'The north market', 'marketplace', 'open'); insert into sellers.stores (store, business) values ('${store}', '${host}')`)
  ama = await seller(2, "Ama Pots"); kofi = await seller(3, "Kofi Pans"); stranger = await board.signIn(board.lobby.person("Yaw Stranger"))
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); await context.addCookies([...ama.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); p = await context.newPage(); p.on("pageerror", (e) => errors.push(e.message))
})
afterAll(async () => { await browser?.close(); await board?.stop() })

const way = { do: "save", way: "standard", name: "Delivery", words: "", where: "all", regions: [], price: "10", freeFrom: "" }
it("isn't there until deliveries are switched on", async () => {
  expect(await text(ama)).not.toContain("How your goods reach customers"); expect((await ama.call("POST", path, way)).status).toBe(404)
  settings.BACKEND_PARTS = "sellers delivery"; await board.nextDay()
  expect(await text(ama)).toContain("Customers can’t pay for your goods before")
})

it("lets a seller say how the goods arrive and what that costs", async () => {
  await countries(["gh"]); await p.goto(`${ORIGIN}/selling/${app(2)}`); await p.getByRole("link", { name: "Delivery" }).click(); await p.getByRole("heading", { name: "Add the first way" }).waitFor()
  // In a market the goods of others would count too, so nothing is free from an amount on.
  expect(await p.getByLabel("Free for orders from").count()).toBe(0); expect(await p.getByLabel("Country").count()).toBe(0)
  await p.getByRole("radio", { name: /the next day/ }).check(); await p.getByRole("radio", { name: "Only some regions" }).check(); await p.getByRole("checkbox", { name: "Ashanti" }).check(); await p.getByLabel("Order by").fill("16:00"); await p.getByRole("checkbox", { name: "Sunday" }).check(); await p.getByLabel("Price in GHS").fill("30.50"); await shot("ways-first")
  await p.getByRole("button", { name: "Add it" }).click(); await p.getByRole("heading", { name: "Add another way" }).waitFor(); await p.getByText("Order by 16:00. Not on Sunday").waitFor()
  expect(kept()).toEqual([`plc_${uuid(2)}|Next-day delivery|next-day|GH|Ashanti|3050|GHS|true|16:00|sunday`])
  await p.getByText("Change “Next-day delivery”").click(); const had = p.locator("details"); expect(await had.getByLabel("Price in GHS").inputValue()).toBe("30.50"); await had.getByLabel("Price in GHS").fill("35"); await had.getByRole("button", { name: "Save" }).click(); await p.getByText("35.00").waitFor()
  await p.getByRole("button", { name: "Switch off" }).click(); await p.getByText("All of them are switched off.").waitFor(); await shot("ways-off"); expect(kept()[0]).toContain("|3500|GHS|false|"); await p.getByRole("button", { name: "Switch on" }).click(); await p.getByRole("button", { name: "Switch off" }).waitFor()
  expect(await p.evaluate("document.documentElement.scrollWidth <= innerWidth")).toBe(true); expect(errors).toEqual([])
  expect(board.sql("select who || ': ' || words from history where what = 'delivery' order by id limit 1")[0]).toBe("Ama Pots: Added the way of delivery \"Next-day delivery\" of Ama Pots")
})

it("keeps what was typed before the page was awake", async () => {
  // A slow phone shows the form long before its scripts are there.
  let letGo = () => {}; const typed = new Promise<void>((done) => { letGo = done }); await p.route(/\.js(\?|$)/, async (r) => { await typed; await r.continue() })
  await p.goto(`${ORIGIN}${at}`, { waitUntil: "commit" }); const form = p.locator("form").last(), add = form.getByRole("button", { name: "Add it" }); await add.waitFor(); expect(await add.isDisabled()).toBe(true)
  await form.getByRole("radio", { name: /picks it up/ }).check(); await form.getByLabel("What customers read").fill("Pick up in Osu"); await form.getByRole("radio", { name: "Only some regions" }).check(); await form.getByLabel("Price in GHS").fill("5")
  letGo(); await expect.poll(() => add.isEnabled()).toBe(true); await p.unroute(/\.js(\?|$)/)
  expect(await form.getByLabel("What customers read").inputValue()).toBe("Pick up in Osu"); await form.getByText("It begins with “Pick up”.").waitFor(); await form.getByRole("checkbox", { name: "Volta" }).check(); await add.click(); await p.getByText("Pick up in Osu", { exact: true }).waitFor()
  expect(kept()).toContain(`plc_${uuid(2)}|Pick up in Osu|pickup|GH|Volta|500|GHS|true|`)
  // The name follows the kind until somebody writes another one.
  const name = p.locator("form").last().getByLabel("What customers read"), kind = (k: RegExp) => p.locator("form").last().getByRole("radio", { name: k }).check(); expect(await name.inputValue()).toBe("Delivery"); await kind(/bus station/); expect(await name.inputValue()).toBe("By bus, to your station"); await name.fill("By bus to Tamale"); await kind(/in some days/); expect(await name.inputValue()).toBe("By bus to Tamale"); expect(errors).toEqual([])
})

it("asks for the country where the store sells in several, each with its own money", async () => {
  await countries(["gh", "us"]); await p.reload(); const form = p.locator("form").last(); await form.getByLabel("Country").selectOption("US"); await form.getByLabel("Price in USD").fill("12"); await form.getByRole("button", { name: "Add it" }).click(); await p.getByText("All of United States: ").waitFor(); await shot("ways-two")
  expect(kept()).toContain(`plc_${uuid(2)}|Delivery|standard|US||1200|USD|true|`); const no = await ama.call("POST", path, { ...way, country: "FR" }); expect(no.status).toBe(400)
  expect((await ama.call("POST", path, way)).status).toBe(400); expect((await ama.call("POST", path, { ...way, country: "GH", freeFrom: "500" })).status).toBe(400)
  await countries([]); expect(await text(ama)).toContain("said yet in which countries it sells"); await countries(["gh"])
})

it("shows somebody only what they may do for the seller, and nothing to anybody else", async () => {
  const helper = async (name: string, rights: string) => { const person = board.lobby.person(name); board.back!.sql(holds(2, person.id, name, false, rights)); return board.signIn(person) }, before = kept()
  const looks = await helper("Esi Looks", "offers.see"), money = await helper("Yaw Money", "money.see")
  expect(await text(looks)).toContain("Next-day delivery"); expect(await text(looks)).not.toMatch(/<form class="people-form"|Switch off/); expect((await looks.call("POST", path, way)).status).toBe(403)
  expect(await text(money)).not.toContain("Next-day delivery"); expect((await money.call("POST", path, way)).status).toBe(403)
  const id = board.back!.sql("select id from delivery.options where name = 'Next-day delivery'")[0]
  for (const c of [kofi, stranger]) { expect((await c.go(at)).status).toBe(404); expect((await c.call("POST", path, { do: "switch", id, live: false })).status).toBe(404) }
  // Through one's own place it is no better, and a place in the question counts for nothing.
  expect((await kofi.call("POST", `/selling/${app(3)}/delivery`, { do: "switch", id, live: false, place: `plc_${uuid(2)}` })).status).toBe(404); expect(await text(kofi, `/selling/${app(3)}?see=delivery`)).not.toContain("Next-day delivery"); expect(kept()).toEqual(before)
})
