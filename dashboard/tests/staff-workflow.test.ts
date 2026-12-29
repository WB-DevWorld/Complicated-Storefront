// A day's work in the built dashboard, in a real browser: each kind of staff begins at "Your work" and is led from one thing to the next. How it is meant: docs/architecture/STAFF-WORKFLOW.md.
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { type FakeOrder, medusaAdmin, SECRET } from "./medusa"
import { KEY, ORIGIN, startDashboard } from "./start"

let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof medusaAdmin>>, browser: Browser, platform: Awaited<ReturnType<typeof board.signIn>>, north = 0
const jars = {} as Record<"support" | "packer" | "buyer", Map<string, string>>, errors: string[] = []
const order = (number: number, more: object = {}) => ({ id: `order_${number}`, display_id: number, created_at: new Date(Date.now() - (2000 - number) * 60_000).toISOString(), sales_channel_id: "n", metadata: { storefront: "north" }, status: "pending", is_draft_order: false, email: "esi@example.test", currency_code: "ghs", payment_status: "captured", fulfillment_status: "not_fulfilled", total: 50,
  shipping_address: { first_name: "Esi", address_1: "1 Test Street", city: "Accra", country_code: "gh" }, items: [{ product_title: "Hammer", variant_sku: "HA-1", quantity: 2, detail: { fulfilled_quantity: 0 } }], shipping_methods: [{ name: "Next-day delivery", total: 5 }], payment_collections: [], promotions: [], ...more }) as unknown as FakeOrder
const ask = async (words: string, more: object = {}) => {
  const a = await fetch(`${ORIGIN}/requests`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ do: "new", shop: "north", same: createHash("sha256").update(words).digest("base64url"), kind: "question", topic: "product", name: "Esi Example", email: "esi@example.test", words, lang: "en", country: "gh", ...more }) })
  const body = await a.json(); expect(a.status, JSON.stringify(body)).toBe(200); return body.talk.ref as string
}
const open = async (who: keyof typeof jars, width = 1280, scheme: "light" | "dark" = "light") => {
  const c = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme }); await c.addCookies([...jars[who]].map(([name, value]) => ({ name, value, url: ORIGIN })))
  const page = await c.newPage(); page.setDefaultTimeout(10_000); page.on("pageerror", (e) => errors.push(e.message)); await page.goto(`${ORIGIN}/admin`); await page.getByRole("heading", { name: "Your work" }).waitFor(); return page
}
const step = (page: Page, say: string) => page.locator(".way-now").getByRole("heading", { name: say }).waitFor()
const checked = async (page: Page, name: string) => {
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(page.viewportSize()!.width)
  await page.evaluate(readFileSync("../node_modules/axe-core/axe.min.js", "utf8"))
  expect(await page.evaluate(async () => (await (window as unknown as { axe: { run: (on: unknown, how: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run({ include: [[".work, .desk"]] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0]!.html}`)), name).toEqual([])
}

beforeAll(async () => {
  medusa = await medusaAdmin(); Object.assign(process.env, { MEDUSA_URL: medusa.url, MEDUSA_ADMIN_KEY: SECRET })
  medusa.state.orders = [order(1041), order(1042), order(1043, { payment_status: "authorized" }), order(1044, { fulfillment_status: "fulfilled", shipping_methods: [{ name: "Pick up at the store", total: 0 }] })]
  board = await startDashboard(); platform = await board.signIn(board.owner)
  north = (await platform.call("GET", "/shops?draft=true&depth=0&where[key][equals]=north")).body.docs[0].id
  const on = await platform.call("PATCH", `/shops/${north}`, { selling: { ratesUrl: null }, connection: { salesChannelId: "n" }, support: { on: true, answerHours: 24, list: true, wanted: true }, _status: "published" }); expect(on.status, JSON.stringify(on.body)).toBe(200)
  for (const [who, role] of [["support", "support"], ["packer", "fulfilment"], ["buyer", "products"]] as const) { const p = board.lobby.person(who); expect((await platform.call("POST", "/staff", { name: who, person: p.id, shops: [{ shop: north, role }] })).status).toBe(201); jars[who] = (await board.signIn(p)).jar }
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
}, 120_000)
afterAll(async () => { await browser?.close(); await board?.stop(); medusa?.stop(); delete process.env.MEDUSA_URL; delete process.env.MEDUSA_ADMIN_KEY })

it("answers one question after the other, without going back to a list", async () => {
  const first = await ask("Is the hammer heavy?"), second = await ask("Do you have nails?"), page = await open("support")
  await checked(page, "work-support")
  await page.locator(".tasks").getByRole("link", { name: "Answer the customer" }).first().click(); await step(page, "Answer the customer"); await page.getByText("Step 2 of 4: We answer").waitFor(); await page.getByText("Is the hammer heavy?").waitFor()
  // Looking changes nothing, and what was typed is still there after another page.
  const before = board.kept("select state, updated_at from requests order by id"); await page.getByLabel("Your words.").fill("It weighs"); await page.getByRole("link", { name: "Back to “Waiting for us”" }).click(); await page.getByRole("link", { name: first }).click()
  await expect.poll(() => page.getByLabel("Your words.").inputValue()).toBe("It weighs"); expect(board.kept("select state, updated_at from requests order by id")).toEqual(before)
  // The customer writes in between: nothing goes out, the new words show, and the answer isn't lost.
  board.kept(`with r as (select * from requests where ref = '${first}') insert into request_messages (${process.env.TEST_BACKEND ? "shop" : "shop_id"}, request_id, "from", who, words, updated_at, created_at) select ${process.env.TEST_BACKEND ? "shop" : "shop_id"}, id, 'customer', 'Esi', 'For a child, I mean', now(), now() from r`)
  await page.getByLabel("Your words.").fill("It weighs one kilo."); await page.getByRole("button", { name: "Send answer" }).click(); await page.getByText("For a child, I mean").waitFor(); expect(await page.getByLabel("Your words.").inputValue()).toBe("It weighs one kilo.")
  // One press answers it and shows the next, with the keyboard on what to do there.
  await page.getByRole("button", { name: "Send answer" }).click(); await page.getByText(`${first} is answered.`).waitFor(); await page.getByText("Do you have nails?").waitFor(); expect(page.url()).toContain(`request=${second}`)
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe("Answer the customer"); expect(await page.getByLabel("Your words.").inputValue()).toBe("")
  await page.getByLabel("Your words.").fill("Yes, in three sizes."); await page.getByRole("button", { name: "Send and close" }).click(); await page.getByText("Nothing else waits for you in this shop.").waitFor(); await page.getByText(`${second} is closed.`).waitFor(); await checked(page, "nothing-left")
}, 90_000)

it("leads a return from the question to the money, on a phone", async () => {
  const ref = await ask("The handle broke", { kind: "return", topic: "return", order: { number: "1041", own: true } }), page = await open("support", 390, "dark"), at = async (say: string, name: string) => { await step(page, say); await checked(page, name) }
  await page.locator(".tasks").getByRole("link", { name: "Decide about the return" }).click(); await at("Decide about this return", "return-1")
  await page.getByRole("button", { name: "Agree: the customer brings it" }).click(); await at("Tell the customer how to send the goods back", "return-2")
  await page.getByLabel("Your words.").fill("Bring it to the store."); await page.getByRole("button", { name: "Send answer" }).click(); await page.getByText(`${ref} is answered.`).waitFor(); await at("Wait for the goods", "return-3")
  // The next day: it has its own place in the list.
  await page.goto(`${ORIGIN}/admin`); await page.locator(".tasks").getByRole("link", { name: "Wait for the goods" }).click(); await page.getByRole("link", { name: "Back to “Returns under way”" }).waitFor()
  await page.getByRole("button", { name: "The goods are here, and checked" }).click(); await at("Pay the customer back", "return-4")
  await page.getByRole("button", { name: "It is paid back" }).click(); await at("Tell the customer that the money is on its way", "return-5")
  await page.getByLabel("Your words.").fill("The money is on its way."); await page.getByRole("button", { name: "Send and close" }).click(); await page.getByText(`${ref} is closed.`).waitFor()
  expect(board.kept(`select concat(state, stage, way_back) from requests where ref = '${ref}'`)).toEqual(["closedrefundedbrought"])
}, 90_000)

it("leads a buyer through what customers ask for, and whoever answers tells them when it can't be got", async () => {
  const want = (title: string) => ask(`I want a ${title}`, { kind: "wanted", wanted: { missing: "new", title, quantity: 2, buyer: "retail" } }); await want("Saw"); await want("Ladder")
  const page = await open("buyer", 768); await checked(page, "work-buyer")
  await page.locator(".tasks").getByRole("link", { name: "Saw" }).click(); await step(page, "Decide whether to buy it"); await checked(page, "want-1")
  await page.getByLabel("Material Request in ERPNext, if you made one").fill("MAT-MR-1"); await page.getByRole("button", { name: "We are buying it" }).click()
  await page.getByText("“Saw”: We are buying it").or(page.getByText("“Saw”:")).first().waitFor(); await page.locator(".work-head").getByRole("heading", { name: "Ladder" }).waitFor()
  await page.getByRole("button", { name: "We can’t get it" }).click(); await page.getByText("No other wish waits for a decision").waitFor(); await page.getByText("Whoever answers customers").waitFor() // This person may not write to customers.
  expect(board.kept("select title || step || coalesce(material, '') from wants order by id")).toEqual(["SawbuyingMAT-MR-1", "Ladderdeclined"])

  const desk = await open("support"); await desk.locator(".tasks__group", { hasText: "Customers to tell that we can’t get it" }).getByRole("link", { name: "Ladder" }).click(); await step(desk, "Tell 1 customer that we can’t get it")
  desk.on("dialog", (d) => void d.accept()); await desk.getByLabel("Your words, the same for everybody").fill("We can't get it."); await desk.getByRole("button", { name: "Write to everybody who waits" }).click(); await step(desk, "We can’t get it, and everybody knows"); await checked(desk, "want-told")
  // A new product comes with a number, or the shop would never see that it is here.
  await page.goto(`${ORIGIN}/admin/wants?shop=north`); await page.getByRole("link", { name: "Saw" }).click(); await page.getByRole("button", { name: "It is on its way to us" }).click(); await step(page, "Write down the item number ERPNext gave it")
  await page.getByLabel("Item number in ERPNext", { exact: true }).first().fill("SAW-1"); await page.getByRole("button", { name: "Save the item number" }).click(); await step(page, "Nothing to do here now")
}, 90_000)

it("shows whoever packs what to press where, and goes from order to order", async () => {
  const page = await open("packer", 390); await checked(page, "work-packer")
  await page.locator(".tasks").getByRole("link", { name: "Order #1041" }).click(); await step(page, "Pack this order"); await page.getByText("1 of 2 under “To pack”").waitFor(); await checked(page, "order-1")
  await page.getByRole("button", { name: "Done? Look again" }).click(); await page.getByText("Medusa still says: Paid, not packed.").waitFor()
  medusa.state.orders[0]!.fulfillment_status = "fulfilled"; await page.getByRole("button", { name: "Done? Look again" }).click(); await step(page, "Give this parcel to the rider"); await page.getByText("Order #1041 is no longer under “To pack”.").waitFor()
  await page.getByRole("link", { name: "Go to order #1042" }).click(); await page.getByRole("heading", { name: "Order #1042" }).waitFor(); await page.getByRole("link", { name: "Back to “To pack”" }).click()
  await page.getByRole("link", { name: "Payment to check (1)" }).click(); await page.getByRole("link", { name: "#1043" }).click(); await step(page, "Somebody has to find this payment first. Don’t pack it yet"); expect(await page.getByText("submit its Delivery Note").count()).toBe(0)
  await page.goto(`${ORIGIN}/admin/orders?shop=north&do=send`); await page.getByRole("link", { name: "#1044" }).click(); await step(page, "Tell the customer that it is ready, and where to come"); await checked(page, "order-pickup")
}, 90_000)
it("nothing slides away under the mouse when a window changes its width", async () => {
  const page = await open("packer", 1280); await page.goto(`${ORIGIN}/admin/orders?shop=north&do=pack`); await page.locator(".template-default--nav-animate.template-default--nav-open").waitFor()
  const at = () => page.evaluate(() => { const link = document.querySelector(".pick a")!, seen: string[] = [], until = performance.now() + 1500; return new Promise<string[]>((done) => { const look = () => { const x = `${innerWidth}: ${Math.round(link.getBoundingClientRect().x)}`; if (x !== seen.at(-1)) seen.push(x); if (performance.now() < until) requestAnimationFrame(look); else done(seen) }; look() }) })
  // It may jump once, when the menu closes. A slide shows as many places on the way.
  const narrow = at(); await page.setViewportSize({ width: 1100, height: 900 }); await page.setViewportSize({ width: 390, height: 844 }); await narrow
  const wide = at(); await page.setViewportSize({ width: 1280, height: 900 }); for (const seen of [await narrow, await wide]) for (const width of ["1280", "1100", "390"]) expect(seen.filter((x) => x.startsWith(`${width}:`)).length, seen.join(", ")).toBeLessThanOrEqual(2)
  await page.reload(); await page.locator(".template-default--nav-animate.template-default--nav-open").waitFor(); const both = at(); await page.setViewportSize({ width: 390, height: 844 }); await page.setViewportSize({ width: 1280, height: 900 }); const seen = await both
  expect(seen.filter((x) => x.startsWith("1280:")).length, seen.join(", ")).toBeLessThanOrEqual(3)
  await page.context().close()
})
it("nothing moves away under a finger while a page loads", async () => {
  for (const width of [390, 1024, 1280]) {
    const page = await open("packer", width); await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 6 }) // As on a cheap phone.
    await page.addInitScript(() => { const seen: number[] = []; Object.assign(window, { seen }); new MutationObserver(() => { if ([...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].some((l) => !l.sheet)) return; const link = document.querySelector(".pick a"), x = link && Math.round(link.getBoundingClientRect().x); if (x !== null && x !== seen.at(-1)) seen.push(x) }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] }) })
    // On a slow computer Payload's tenth of a second is over before it has measured the screen. Here it always is.
    await page.addInitScript(() => { const later = window.setTimeout; window.setTimeout = ((f: TimerHandler, ms?: number, ...rest: unknown[]) => later(f, ms === 100 ? 0 : ms, ...rest)) as typeof window.setTimeout })
    // Until its styles are there, the browser paints nothing, so a place measured then is one that nobody saw.
    // Pressed as soon as it can be, which is before the menu has settled.
    for (let i = 0; i < 3; i++) { await page.goto(`${ORIGIN}/admin/orders?shop=north&do=pack`); await page.getByRole("link", { name: "Payment to check (1)" }).click(); await page.getByRole("link", { name: "#1043" }).waitFor({ timeout: 5000 }) }
    await page.locator(".template-default--nav-animate").waitFor(); await page.waitForTimeout(300)
    expect(await page.evaluate(() => (window as unknown as { seen: number[] }).seen), `${width} pixels wide`).toHaveLength(1)
    // The menu itself still opens.
    if (width < 1025) await page.locator(".app-header__mobile-nav-toggler, .template-default__nav-toggler").filter({ visible: true }).first().click()
    await page.getByRole("link", { name: "Orders", exact: true }).waitFor(); await page.context().close()
  }
}, 90_000)
it("no page broke in the browser", () => expect(errors).toEqual([]))
