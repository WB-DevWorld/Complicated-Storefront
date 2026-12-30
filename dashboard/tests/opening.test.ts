// A company that opens its shop without the platform owner: from the invitation to a public shop where customers can pay. The back end is the real one, Medusa and Paystack are pretend ones.
import { readFileSync } from "node:fs"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { pretendAdmin } from "../../backend/tests/medusa-admin"
import { PAYSTACK_KEY, pretendPaystack } from "../../backend/tests/paystack"
import { ORIGIN, published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof pretendAdmin>>, bank: Awaited<ReturnType<typeof pretendPaystack>>, platform: Caller, ama: Caller, browser: Browser, brand = 0, plan = ""
const errors: string[] = [], NUMBER = "0244123456", settings: Record<string, string> = {}
const back = async (what: string, body: object) => { const a = await fetch(`${board.back!.settings.BACKEND_URL}/${what}`, { method: "POST", headers: { "x-person": board.owner.id, authorization: `Bearer ${board.back!.settings.BACKEND_KEY}`, "content-type": "application/json" }, body: JSON.stringify(body) }); expect(a.ok, what).toBe(true); return a.json() }
const terms = (x: object = {}) => ({ currency: "GHS", price: 5000, percent: 200, fixed: 0, trialDays: 3, introMonths: 3, introPrice: 1200, marketplace: false, limits: { products: 100, people: null, domains: null }, ...x })
const makePlan = async (name: string, x: object = {}) => { const { id } = await back("plans/make", { name, words: "Made up for this test.", terms: terms(x) }); await back("plans/change", { plan: id, offered: true }); return id as string }
const said = (r: { body: { errors?: { message: string }[] } }) => r.body.errors?.[0]?.message ?? ""
const as = async (who: Caller, width = 1280, scheme: "light" | "dark" = "light") => { const c = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme }); await c.addCookies([...who.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); const p = await c.newPage(); p.setDefaultTimeout(15_000); p.on("pageerror", (e) => errors.push(e.message)); return p }
const checked = async (p: Page, name: string) => {
  // Until React has taken over, the buttons are asleep and pale (awake.ts), and axe would measure one while it wakes. Some stay disabled for good, so waiting for "enabled" won't do.
  await p.waitForFunction(() => [...document.querySelectorAll(".work button, .desk button")].every((x) => Object.keys(x).some((k) => k.startsWith("__reactFiber"))) && !document.getAnimations().some((a) => a.playState === "running"))
  await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true })
  expect(await p.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(p.viewportSize()!.width)
  await p.evaluate(readFileSync("../node_modules/axe-core/axe.min.js", "utf8"))
  expect(await p.evaluate(async () => (await (window as unknown as { axe: { run: (on: unknown, how: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run({ include: [[".work, .desk"]] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0]!.html.slice(0, 160)}`)), name).toEqual([])
}
/** A person who isn't staff accepts this link. */
const accept = async (link: string, name: string) => { const c = await board.signIn(board.lobby.person(name)), token = link.split("#")[1]!; return { c, look: await c.call("POST", "/invitation/look", { token }), done: await c.call("POST", "/invitation/accept", { token }) } }
const invited = async (name: string, of = brand) => { const { body } = await platform.call("POST", "/people/invite-opener", { brand: of, note: name }); const x = await accept(body.link, name); expect(x.done.status, JSON.stringify(x.done.body)).toBe(200); return x.c }
const shopNamed = async (key: string) => (await platform.call("GET", `/shops?draft=true&depth=0&where[key][equals]=${key}`)).body.docs[0]

beforeAll(async () => {
  medusa = await pretendAdmin(); bank = await pretendPaystack()
  Object.assign(settings, { PLATFORM_DOMAIN: "shops.test", VAULT_KEY: "test-only-vault-test-only-vault-1234", OPENING_LIKE: "north", BACKEND_PARTS: "opening delivery registry catalogue", REGISTRY_SECONDS: "0.05", MEDUSA_URL: medusa.url, MEDUSA_ADMIN_KEY: medusa.key, RECEIVING_KEY: PAYSTACK_KEY, RECEIVING_URL: bank.url,
    // Nobody answers at that port. What was to go out is read in the database.
    MAIL_SENDERS: JSON.stringify({ platform: { name: "The platform", address: ORIGIN, host: "localhost", port: 1, from: "help@platform.test" } }), MAIL_PASSWORDS: "platform=test-only" })
  board = await startDashboard(settings, true)
  // Everybody here has just typed their password. What happens otherwise is in accounts.test.ts.
  board.lobby.state.ago = 0; platform = await board.signIn(board.owner); bank.state.names.set(NUMBER, "AMA CLAY WORKS")
  brand = (await platform.call("POST", "/brands", { name: "Ama Clay Works", status: "active", opens: true, country: "gh" })).body.doc.id
  plan = await makePlan("Small"); await makePlan("Small", { price: 0, percent: 400, trialDays: 0, introMonths: 0, introPrice: 0 }); await makePlan("Small", { price: 7000, percent: 0 })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
}, 120_000)
afterAll(async () => { await browser?.close(); await board?.stop(); await medusa?.stop(); await bank?.stop() })

it("leads an invited company from nothing to a public shop where customers can pay", async () => {
  const p = await as(platform); await p.goto(`${ORIGIN}/admin/open`); await p.getByRole("heading", { name: "Who may open shops" }).waitFor(); await checked(p, "opening-1-platform")
  await p.getByRole("button", { name: "Make an invitation link" }).click(); const link = await p.getByLabel("Invitation link").inputValue()
  const { c, look, done } = await accept(link, "Ama Owner"); expect(look.body).toMatchObject({ shops: ["Ama Clay Works"], by: expect.any(String) }); expect(done.status, JSON.stringify(done.body)).toBe(200)
  ama = c; expect((await accept(link, "Somebody Else")).done.status).toBe(410)

  const a = await as(c, 390, "dark"); await a.goto(`${ORIGIN}/admin`); await a.getByRole("heading", { name: "Open your first shop" }).waitFor(); await checked(a, "opening-2-first"); await a.getByRole("link", { name: "Open a shop" }).click()
  await a.getByLabel("The name customers see").fill("Ama's Clay"); await a.getByText("ama-s-clay.shops.test").waitFor(); await a.getByLabel("Its short name").fill("ama-clay"); await checked(a, "opening-3-new")
  // First how to pay, then the plans of that way only.
  const plans = a.getByRole("group", { name: "Plan" }); await a.getByRole("radio", { name: /^A fixed price each month/ }).check(); expect(await plans.innerText()).toMatch(/70\.00 a month, and nothing of each sale/); expect(await plans.getByRole("radio").count()).toBe(1)
  await a.getByRole("radio", { name: /^A share of each sale/ }).check(); expect(await plans.innerText()).toMatch(/Nothing each month, and 4% of each sale/); await a.getByRole("radio", { name: /^A lower price each month/ }).check(); expect(await plans.innerText()).toMatch(/50\.00 a month, and 2% of each sale/); expect(await plans.innerText()).toMatch(/The first 3 days cost nothing each month, and the next 3 months cost GH₵12\.00 each\./); await checked(a, "opening-3-way")
  await a.getByRole("button", { name: "Make the shop" }).click(); await a.waitForURL(/admin\/setup\?shop=ama-clay/).catch(async (e) => { console.log("SEEN", await a.locator(".work").innerText()); throw e }); await a.goto(`${ORIGIN}/admin/setup?shop=ama-clay&step=address`)
  // Medusa's part comes by itself, while the page is open.
  await a.locator('.setup-tasks li[data-done]', { hasText: "place for products and orders" }).waitFor({ timeout: 30_000 }); await checked(a, "opening-4-address")
  const shop = await shopNamed("ama-clay"); expect(shop).toMatchObject({ connection: { salesChannelId: medusa.rows.sales_channels![0]!.id }, selling: { checkoutCountries: ["gh"] }, address: { publicOrigin: "https://ama-clay.shops.test" } }); expect(shop.selling.payments.length).toBeGreaterThan(0)

  // Not without an account, whichever way somebody tries.
  await c.call("PATCH", `/shops/${shop.id}?draft=true`, { look: { primary: "#1246ab", accent: "#f2a516", header: "#ffffff" } })
  const early = await c.call("PATCH", `/shops/${shop.id}`, { _status: "published" }); expect(early.status).toBe(409); expect(said(early)).toContain("Say where your money goes")
  await a.getByRole("link", { name: /^Do this.*Add the account/ }).click(); await a.getByText("Nobody can pay in your shop before").waitFor(); await checked(a, "opening-5-money")
  await a.getByLabel("Network").selectOption("MTN"); await a.getByLabel("Phone number of the wallet").fill("024 412 3456"); await a.getByRole("button", { name: "Show the name on it" }).click()
  await a.getByText("AMA CLAY WORKS").waitFor(); await checked(a, "opening-6-name"); await a.getByRole("button", { name: "Yes, add this account" }).click(); await a.getByText("Everything is there.").waitFor(); await checked(a, "opening-7-ready")
  await a.getByRole("link", { name: "Publish it" }).click(); await a.getByText("Checked: nothing stands in the way.").waitFor(); await checked(a, "opening-8-publish")
  // Trying it out opened nothing.
  expect((await published()).body.storefronts.map((s: { id: string }) => s.id)).not.toContain("ama-clay"); expect(medusa.rows.sales_channels![0]!.metadata.core.receiving).toBeUndefined()
  await a.getByRole("button", { name: "Publish the shop" }).click(); await a.getByRole("heading", { name: "Customers see everything you made" }).waitFor()
  expect((await published()).body.storefronts.map((s: { id: string }) => s.id)).toContain("ama-clay")
  await expect.poll(() => medusa.rows.sales_channels![0]!.metadata.core, { timeout: 20_000 }).toMatchObject({ kind: "single", label: "ama-clay", returnTo: "https://ama-clay.shops.test/payment/return", receiving: "ACCT_made1", percent: 200, fixed: 0, currency: "GHS" })
  await a.goto(`${ORIGIN}/admin/money?shop=ama-clay`); await a.getByText("Customers can pay in this shop.").waitFor(); await a.getByText(/12\.00 a month until/).waitFor(); await checked(a, "opening-9-open")
  // No number, neither here nor in what the browser holds.
  expect(await a.content()).not.toContain(NUMBER); expect(board.sql("select coalesce(string_agg(words, ' '), '') from history")[0]).not.toContain(NUMBER); expect(errors).toEqual([])
}, 120_000)

it("makes a changed account wait, and shows it to every owner", async () => {
  const id = (await shopNamed("ama-clay")).id, c = ama, other = "0555000111"; bank.state.names.set(other, "AMA CLAY WORKS LTD")
  await c.call("POST", `/shops/${id}/opening`, { do: "add", currency: "GHS", bank: "MTN", account: other, nameThere: "AMA CLAY WORKS LTD" })
  const a = await as(c); a.on("dialog", (d) => void d.accept()); await a.goto(`${ORIGIN}/admin/money?shop=ama-clay`); await a.getByRole("button", { name: "Use this one" }).click(); await a.getByText("Wasn’t it you?").waitFor(); await checked(a, "opening-10-waits")
  // Only this shop's owners hear of it.
  expect(board.back!.sql("select address || ' ' || (words like '%/admin/money?shop=ama-clay%') from messages.mails")).toEqual([`${board.sql("select email from staff where name = 'Ama Owner'")[0]!.toLowerCase()} true`])
  expect(board.sql(`select words from history where what = 'money' order by id desc limit 1`)[0]).toContain("Asked for another account"); await a.getByRole("button", { name: "Take it back" }).click(); await a.getByText("Wasn’t it you?").waitFor({ state: "detached" })
  await makePlan("Large", { price: 9000, percent: 100, limits: { products: null, people: null, domains: null } }); await a.reload(); await a.getByText("Change the plan").click(); await a.getByRole("radio", { name: /Large/ }).check(); await a.getByRole("button", { name: "Choose this plan" }).click(); await expect.poll(() => a.locator(".facts").last().innerText(), { timeout: 20_000 }).toContain("Large"); await checked(a, "opening-11-plan")
})

it("leads the owner to the shop's first product, and knows when customers find one", async () => {
  const [store] = board.back!.sql("select id from registry.stores where key = 'ama-clay'") as [string], at = `${ORIGIN}/admin/setup?shop=ama-clay&step=address`, a = await as(ama, 390)
  const task = a.locator(".setup-tasks li", { hasText: "Add your first products" }); await a.goto(at); await task.waitFor(); expect(await task.getAttribute("data-done")).toBeNull(); expect(await task.locator("a").getAttribute("href")).toBe(`/business/${store}/products`); await a.getByText("It shows in the shop once your first product does.").waitFor(); await a.getByText("Your turn").waitFor(); expect(await a.getByText("The platform owner’s turn").count()).toBe(0); await checked(a, "opening-products")
  await task.locator("a").click(); await a.getByRole("heading", { name: "Products of Ama's Clay" }).waitFor()
  // One that is only written down is nothing that customers find.
  const made = await ama.call("POST", `/business/${store}/offers/save`, { what: { name: "Pot" } }); expect(made.status, JSON.stringify(made.body)).toBe(200)
  await a.goto(at); await task.waitFor(); expect(await task.getAttribute("data-done")).toBeNull()
  board.back!.sql("update catalogue.offers set state = 'live'"); await a.reload(); await a.locator(".setup-tasks li[data-done]", { hasText: "Add your first products" }).waitFor(); expect(await a.getByText("It shows in the shop once").count()).toBe(0)
  board.back!.sql("update catalogue.offers set state = 'ended'"); expect(errors).toEqual([])
}, 60_000)

it("lets the owner say where the shop delivers and what it costs", async () => {
  const id = (await shopNamed("ama-clay")).id, path = `/shops/${id}/delivery`, kept = () => board.back!.sql("select name || '|' || way || '|' || array_to_string(regions, ',') || '|' || price || '|' || coalesce(free_from::text, '') || '|' || currency || '|' || live || '|' || coalesce(before, '') || '|' || array_to_string(off_days, ',') from delivery.options order by name")
  const a = await as(ama, 390, "dark"); await a.goto(`${ORIGIN}/admin/setup?shop=ama-clay&step=address`); await a.locator(".setup-tasks li", { hasText: "Say where you deliver" }).getByRole("link").first().click(); await a.getByText("Customers can’t order before").waitFor()
  await a.getByRole("radio", { name: /the next day/ }).check(); await a.getByRole("radio", { name: "Only some regions" }).check(); await a.getByRole("checkbox", { name: "Greater Accra" }).check(); await a.getByRole("checkbox", { name: "Ashanti" }).check()
  await a.getByLabel("Price in GHS").fill("30,5"); await a.getByRole("button", { name: "Add it" }).click(); await a.getByRole("alert").filter({ hasText: "without a sign or a comma" }).waitFor(); await a.getByLabel("Price in GHS").fill("30.50"); await a.getByLabel("Free for orders from").fill("500"); await a.getByLabel("Order by").fill("17:00"); await a.getByRole("checkbox", { name: "Sunday" }).check(); await checked(a, "delivery-1-first")
  await a.getByRole("button", { name: "Add it" }).click(); await a.getByRole("heading", { name: "Add another way" }).waitFor(); expect(kept()).toEqual(["Next-day delivery|next-day|Ashanti,Greater Accra|3050|50000|GHS|true|17:00|sunday"]); await a.getByText("Order by 17:00. Not on Sunday").waitFor()
  // The rider is paid at the door, so there is no price to write.
  const more = a.locator("form").last(); await more.getByRole("radio", { name: /A rider brings it/ }).check(); expect(await more.getByLabel("Price in GHS").count()).toBe(0); await more.getByRole("button", { name: "Add it" }).click(); await a.getByRole("cell", { name: "The customer pays the rider" }).waitFor()
  const row = a.getByRole("row", { name: /Next-day delivery/ }); await row.getByRole("button", { name: "Switch off" }).click(); await row.getByText("Switched off").waitFor(); await a.getByText("Change “Next-day delivery”").click(); const had = a.locator("details", { hasText: "Change “Next-day delivery”" }); expect(await had.getByLabel("Price in GHS").inputValue()).toBe("30.50")
  // A change of the price leaves it switched off.
  await had.getByLabel("Price in GHS").fill("35"); await had.getByRole("button", { name: "Save" }).click(); await row.getByText("35.00").waitFor(); await checked(a, "delivery-2-list"); expect(kept()).toEqual(["By rider, paid to the rider|rider||0||GHS|true||", "Next-day delivery|next-day|Ashanti,Greater Accra|3500|50000|GHS|false|17:00|sunday"])
  // The back end knows the person only by a number. The history names them.
  expect(board.sql("select who || ': ' || words from history where what = 'delivery' order by id limit 1")[0]).toBe("Ama Owner: Added the way of delivery \"Next-day delivery\" of Ama's Clay")
  await a.goto(`${ORIGIN}/admin/setup?shop=ama-clay&step=address`); await a.locator(".setup-tasks li[data-done]", { hasText: "Say where you deliver" }).waitFor()

  const way = { do: "save", way: "standard", name: "Delivery", words: "", where: "all", regions: [], price: "10", freeFrom: "" }
  for (const [x, words] of [[{ way: "teleport" }, "Choose what kind"], [{ name: " " }, "Write the name"], [{ where: "some" }, "at least one region"], [{ where: "some", regions: ["Atlantis"] }, "from the list"], [{ price: "" }, "Write the price"], [{ id: "dlo_00000000-0000-4000-8000-000000000000" }, "no such way"], [{ way: "next-day", before: "25:00" }, "like 17:00"], [{ off: ["someday"] }, "days from the list"], [{ off: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] }, "at least one day"], [{ way: "pickup", name: "Collect" }, "Pick up"]] as const) { const no = await ama.call("POST", path, { ...way, ...x }); expect(no.status, words).toBeGreaterThanOrEqual(400); expect(said(no)).toContain(words) }
  // Only the owner of this shop, and never of one that the platform made.
  const stranger = await invited("Yaw Other"); expect((await stranger.call("POST", path, way)).status).toBe(403); expect((await platform.call("POST", `/shops/${(await shopNamed("north")).id}/delivery`, way)).status).toBe(409); expect(kept()).toHaveLength(2); expect(errors).toEqual([])
}, 90_000)

it("opens a marketplace, on the plans that are for one", async () => {
  const a = await as(ama, 390); await a.goto(`${ORIGIN}/admin/open`); await a.getByRole("group", { name: "Plan" }).waitFor(); expect(await a.getByText("Who sells in it?").count()).toBe(0)
  await makePlan("Market", { price: 9000, marketplace: true }); await a.reload(); await a.getByLabel("The name customers see").fill("Clay Market")
  const plans = a.getByRole("group", { name: "Plan" }), before = await plans.innerText(); await a.getByRole("radio", { name: /^Other businesses too/ }).check()
  expect(before).toContain("Small"); expect(await plans.innerText()).not.toContain("Small"); expect(await plans.getByRole("radio").count()).toBe(1); await a.getByRole("radio", { name: /^Market/ }).waitFor(); await checked(a, "opening-market")
  await a.getByRole("button", { name: "Make the shop" }).click(); await a.waitForURL(/admin\/setup\?shop=clay-market/)
  const shop = await shopNamed("clay-market"); expect(shop.connection.marketplace).toBe(true)
  await expect.poll(() => medusa.rows.sales_channels!.find((c) => c.metadata.core?.store && c.name === "Clay Market")?.metadata.core, { timeout: 20_000 }).toMatchObject({ kind: "marketplace" })
  expect((await published()).body.drafts.find((s: { id: string }) => s.id === "clay-market")).toMatchObject({ marketplace: true })
  await a.goto(`${ORIGIN}/admin/setup?shop=clay-market&step=address`); await a.getByText("Your own, if you sell here yourself. Sellers bring theirs.").waitFor()
  // A plan for one seller only, or a word nobody knows, opens none. The same short name again gives the one that is there, as it is.
  const start = (x: object) => ama.call("POST", "/opening/start", { brand, name: "Clay Market", key: "clay-two", plan, ...x })
  expect(said(await start({ kind: "marketplace" }))).toContain("isn't for a marketplace"); expect((await start({ kind: "both" })).status).toBe(400); expect((await start({ key: "clay-market", kind: "single" })).body.id).toBe(shop.id)
  expect((await shopNamed("clay-market")).connection.marketplace).toBe(true)
  // Its own people can't say that it is something else.
  await ama.call("PATCH", `/shops/${shop.id}?draft=true`, { connection: { marketplace: false } }); expect((await shopNamed("clay-market")).connection.marketplace).toBe(true); expect(errors).toEqual([])
}, 60_000)

it("lets in nobody whom the platform didn't approve", async () => {
  const id = (await shopNamed("ama-clay")).id, person = board.lobby.person("Kofi Manager"); await platform.call("POST", "/staff", { name: "Kofi Manager", person: person.id, shops: [{ shop: id, role: "administrator" }] })
  const manager = await board.signIn(person), start = { brand, name: "Mine", key: "mine", plan }
  expect((await manager.call("POST", "/opening/start", start)).status).toBe(403); expect((await manager.call("POST", "/people/invite-opener", { brand })).status).toBe(403)
  for (const x of ["look", "name", "add", "choose", "take-back", "plan", "allow", "stop", "again"]) expect((await manager.call("POST", `/shops/${id}/opening`, { do: x })).status, x).toBe(403)
  // Another company's opener owns nothing here, and can't take this company's names or withdraw its invitations.
  const other = (await platform.call("POST", "/brands", { name: "Efua Books", status: "active", opens: true, country: "GH" })).body.doc.id as number, efua = await invited("Efua Opener", other)
  expect((await efua.call("POST", "/opening/start", start)).status).toBe(403); expect((await efua.call("POST", "/opening/start", { ...start, brand: other, key: "ama-clay" })).status).toBe(409); expect((await efua.call("POST", `/shops/${id}/opening`, { do: "look" })).status).toBe(403)
  const { body: { link } } = await platform.call("POST", "/people/invite-opener", { brand, note: "x" }), open = Number(board.sql("select max(id) from invitations")[0])
  for (const c of [efua, manager]) expect((await c.call("POST", "/people/withdraw", { id: open })).status).toBe(404); expect((await platform.call("POST", "/people/withdraw", { id: open })).status).toBe(200); expect((await accept(link, "Late")).done.status).toBe(410)
  // Pressed twice, it is one shop.
  const twice = await Promise.all([0, 1].map(() => efua.call("POST", "/opening/start", { brand: other, name: "Efua", key: "efua-books", plan }))); expect(twice.map((t) => t.status), JSON.stringify(twice)).toEqual([200, 200]); expect(twice[0]!.body.id).toBe(twice[1]!.body.id)
  // Only the platform allows an account under another name. An owner can't, and can't publish before.
  const shop = twice[0]!.body.id; bank.state.names.set("0244777777", "YAW STRANGER"); expect((await efua.call("POST", `/shops/${shop}/opening`, { do: "add", currency: "GHS", bank: "MTN", account: "0244777777", nameThere: "YAW STRANGER" })).status).toBe(200)
  const account = board.back!.sql("select id from receiving.accounts where name_there = 'YAW STRANGER'").at(-1)!; expect((await efua.call("POST", `/shops/${shop}/opening`, { do: "allow", account })).status).toBe(403); expect((await platform.call("POST", `/shops/${shop}/opening`, { do: "allow", account })).status).toBe(200)
  // An owner whom only this dashboard knows is told what to do. The back end has never heard of them.
  const second = board.lobby.person("Second Owner"); await platform.call("POST", "/staff", { name: "Second Owner", person: second.id, shops: [{ shop, role: "owner" }] })
  const no = await (await board.signIn(second)).call("POST", `/shops/${shop}/opening`, { do: "plan", plan }); expect(no.status).toBe(403); expect(said(no)).toContain("doesn't know you as an owner of this shop yet")
  // A suspended company looks and changes nothing, and the back end knows it at once.
  await platform.call("PATCH", `/brands/${other}`, { status: "suspended" }); expect((await efua.call("POST", "/opening/start", { ...start, brand: other, key: "efua-two" })).status).toBe(403); expect((await efua.call("POST", `/shops/${shop}/opening`, { do: "plan", plan })).status).toBe(403)
  const known = () => board.back!.sql("select status from registry.businesses where name = 'Efua Books'").at(-1)
  expect(known()).toBe("suspended")
  // The whole list goes out by itself too. One that was read just before may not bring the company back.
  for (let i = 0; i < 12; i++) {
    await platform.call("PATCH", `/brands/${other}`, { status: "active" }); expect(known()).toBe("active")
    const rename = platform.call("PATCH", `/brands/${brand}`, { company: `Ama Clay ${i} Ltd` })
    await platform.call("PATCH", `/brands/${other}`, { status: "suspended" }); expect(known(), `round ${i}`).toBe("suspended")
    await rename; await new Promise((r) => setTimeout(r, 150)); expect(known(), `round ${i}, a moment later`).toBe("suspended")
  }
  // And the list still goes out, once nobody changes a brand.
  await expect.poll(() => board.back!.sql("select legal_name from registry.businesses where legal_name like 'Ama Clay % Ltd'"), { timeout: 10_000 }).toEqual(["Ama Clay 11 Ltd"]); expect(known()).toBe("suspended")
})

it("lets the platform owner write the plans, and shows what waits for them", async () => {
  for (const x of [{ do: "offer", plan, offered: false }, { name: "Mine", words: "", currency: "GHS" }]) expect((await ama.call("POST", "/opening/plans", x)).status).toBe(403)
  const p = await as(platform); await p.goto(`${ORIGIN}/admin/plans`); const form = p.locator("form").last()
  await form.getByLabel("Name", { exact: true }).fill("Growing"); await form.getByLabel("Currency").fill("GHS"); await form.getByLabel("Price for each month").fill("12,50"); await form.getByRole("button", { name: "Write the plan" }).click(); await form.getByRole("alert").filter({ hasText: "without a sign or a comma" }).waitFor()
  await form.getByLabel("Price for each month").fill("12.50"); await form.getByLabel("Share of each sale").fill("0.07"); await form.getByLabel("Products").fill("40"); await form.getByLabel("The lower price").fill("20"); await form.getByLabel("Months at a lower price").fill("3"); await form.getByRole("button", { name: "Write the plan" }).click(); await form.getByRole("alert").filter({ hasText: "above the price" }).waitFor(); await form.getByLabel("The lower price").fill("1.50"); await form.getByRole("button", { name: "Write the plan" }).click()
  const row = p.getByRole("row", { name: /Growing/ }); await row.getByText("Not offered").waitFor(); expect(await row.innerText()).toMatch(/12\.50 a month, and 0\.07% of each sale/); await checked(p, "opening-12-plans")
  await row.getByRole("button", { name: "Offer it" }).click(); await row.getByRole("button", { name: "Stop offering" }).waitFor(); const id = board.back!.sql("select id from plans.plans where name = 'Growing'").at(-1)!; expect((await back("plans/offered", { kind: "single", country: "GH" })).plans.find((x: { id: string }) => x.id === id).terms).toMatchObject({ price: 1250, introMonths: 3, introPrice: 150, percent: 7, fixed: 0, limits: { products: 40, people: null, domains: null } })
  // What was written comes back as it was typed.
  await p.getByText("Change Growing").click(); const had = p.locator("details", { hasText: "Change Growing" }); expect(await had.getByLabel("Price for each month").inputValue()).toBe("12.50"); await had.getByLabel("Price for each month").fill("15"); await had.getByRole("button", { name: "Save" }).click(); await p.getByRole("row", { name: /15\.00 a month/ }).waitFor()

  // An account under another name, and a month to pay.
  const shop = (await shopNamed("ama-clay")).id; bank.state.names.set("0244888888", "KOJO SOMEBODY"); expect((await ama.call("POST", `/shops/${shop}/opening`, { do: "add", currency: "GHS", bank: "MTN", account: "0244888888", nameThere: "KOJO SOMEBODY" })).status).toBe(200)
  await p.reload(); await p.getByText("KOJO SOMEBODY").waitFor(); await checked(p, "opening-13-waits"); await p.getByRole("link", { name: "Look at it" }).first().click(); await p.getByRole("button", { name: "Allow" }).waitFor()
  board.back!.sql("insert into plans.charges (id, store, business, first_day, until, amount, currency, test, terms) select 'chg_' || gen_random_uuid(), id, business, '2026-11-01', '2026-12-01', 5000, 'GHS', false, (select max(id) from plans.terms) from registry.stores where key = 'ama-clay'")
  expect((await ama.call("POST", `/shops/${shop}/opening`, { do: "settle", charge: board.back!.sql("select id from plans.charges").at(-1)!, how: "waived", why: "x" })).status).toBe(403)
  await p.reload(); await p.getByLabel("Why, or how it was paid").fill("Paid by transfer"); await checked(p, "opening-14-charge"); await p.getByRole("button", { name: "It is paid" }).click(); await expect.poll(() => board.back!.sql("select status || ' ' || settled_why from plans.charges").at(-1), { timeout: 20_000 }).toBe("paid Paid by transfer"); await p.getByRole("cell", { name: "Paid", exact: true }).waitFor(); expect(errors).toEqual([])
}, 60_000)

it("shows a dollar price in cedis in Ghana, once the platform owner has said the rate, and takes an account in the country's money", async () => {
  const dollars = await makePlan("Dollars", { currency: "USD", price: 3900, trialDays: 0, introMonths: 0, introPrice: 0 }), of = async (country: string, name: string, key: string) => {
    const id = (await platform.call("POST", "/brands", { name, status: "active", opens: true, country })).body.doc.id as number, c = await invited(`${name} Opener`, id)
    expect((await c.call("POST", "/opening/start", { brand: id, name, key, plan: dollars })).status).toBe(200); const p = await as(c); await p.goto(`${ORIGIN}/admin/money?shop=${key}`); return { c, p, id: (await shopNamed(key)).id }
  }
  // Without a rate nobody in Ghana sees the plan or can take it.
  const first = await as(platform); await first.goto(`${ORIGIN}/admin/plans`); await first.getByText("Nobody has said yet how many GHS one USD is.").waitFor(); expect((await back("plans/offered", { kind: "single", country: "GH" })).plans.some((x: { id: string }) => x.id === dollars)).toBe(false)
  expect((await ama.call("POST", "/opening/plans", { do: "rate", base: "USD", currency: "GHS", rate: "99" })).status).toBe(403)
  await first.getByLabel("GHS for one USD").fill("12,5"); await first.getByRole("button", { name: "Use this rate" }).click(); await first.getByRole("alert").filter({ hasText: "without a sign or a comma" }).waitFor(); await first.getByLabel("GHS for one USD").fill("12"); await first.getByRole("button", { name: "Use this rate" }).click(); await first.getByText("1 USD is 12 GHS").waitFor(); await checked(first, "opening-15-rate")
  const { c, p, id } = await of("GH", "Kente House", "kente-house"); await p.getByText(/468\.00 a month/).first().waitFor(); expect(await p.locator(".work").innerText()).not.toMatch(/\$|USD/); await p.getByLabel("Network").selectOption("MTN")
  bank.state.names.set("0244999999", "KENTE HOUSE"); expect((await c.call("POST", `/shops/${id}/opening`, { do: "add", currency: "GHS", bank: "MTN", account: "0244999999", nameThere: "KENTE HOUSE" })).status).toBe(200)
  const { business, store } = JSON.parse(board.back!.sql("select json_build_object('business', business, 'store', id) from registry.stores where key = 'kente-house'")[0]!); expect((await back("opening/state", { business, store })).missing).toEqual([])
  const paris = await of("FR", "Paris Shop", "paris-shop"); await paris.p.getByText(/39\.00 a month/).first().waitFor(); await paris.p.getByText("doesn’t pay out in your company’s country yet").waitFor()
})

it("holds a shop to the people and domains of its plan, and takes nothing away", async () => {
  // The owner and Kofi work there already.
  const id = (await shopNamed("ama-clay")).id, two = await makePlan("Two people", { price: 1, trialDays: 0, introMonths: 0, introPrice: 0, limits: { products: null, people: 2, domains: 1 } })
  const { body: { link } } = await ama.call("POST", "/people/invite", { role: "editor", shops: [id] }); expect((await ama.call("POST", `/shops/${id}/opening`, { do: "plan", plan: two })).status).toBe(200)
  const late = await accept(link, "Third Person"); expect(late.done.status).toBe(409); expect(said(late.done)).toBe("The plan Two people allows 2 people in this shop. Its owner can choose a larger plan under Money and plan.")
  const more = await ama.call("POST", "/people/invite", { role: "editor", shops: [id] }); expect(more.status).toBe(409); expect(said(more)).toContain("allows 2 people")
  // Switched off, Kofi makes room, and comes back only while there is some.
  const kofi = Number(board.sql("select id from staff where name = 'Kofi Manager'")[0]), off = (x: boolean) => ama.call("POST", "/people/switch", { staff: kofi, shop: id, off: x }); expect((await off(true)).status).toBe(200)
  expect((await late.c.call("POST", "/invitation/accept", { token: link.split("#")[1] })).status).toBe(200); expect((await off(false)).status).toBe(409)
  expect((await ama.call("POST", "/domains", { shop: id, host: "www.ama-clay-test.com" })).status).toBe(201); const second = await ama.call("POST", "/domains", { shop: id, host: "shop.ama-clay-test.com" }); expect(second.status).toBe(409); expect(said(second)).toContain("allows 1 web domain of its own")
  // While the back end is away nobody new comes in, and access can still be taken away.
  await board.back!.away()
  try { expect((await off(false)).status).toBe(503); expect((await ama.call("POST", "/people/remove", { staff: kofi, shop: id })).status).toBe(200) } finally { await board.back!.starts() }
  // The platform's own shops have no plan.
  expect((await platform.call("POST", "/people/invite", { role: "editor", shops: [(await shopNamed("north")).id] })).status).toBe(200)
})

it("says so when the back end is away, and leaves the platform's own shops as they were", async () => {
  await board.back!.away()
  try { const id = (await shopNamed("ama-clay")).id, no = await platform.call("POST", `/shops/${id}/opening`, { do: "look" }); expect(no.status).toBe(503); expect(said(no)).toContain("Nothing was changed")
  const north = (await shopNamed("north")).id; expect((await platform.call("PATCH", `/shops/${north}`, { selling: { ratesUrl: null }, _status: "published" })).status).toBe(200) } finally { await board.back!.starts() }
})
