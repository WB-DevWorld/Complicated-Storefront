// Sellers in a marketplace store: staff invite and check them, they apply and agree on pages of their own, and nobody reaches what isn't theirs. A store with one seller reads nothing of it.
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "registry sellers ledger", REGISTRY_SECONDS: "1" }
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, clerk: Caller, other: Caller, plain: Caller, north: number, south: number, browser: Browser, n = 0
const add = async (shop: number, permissions: string[]) => {
  const name = `Person ${++n}`, person = board.lobby.person(name), role = await platform.call("POST", "/roles/save", { shop, name: `Role ${n}`, permissions }); expect(role.status).toBe(200)
  expect((await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role: "custom", custom: role.body.id }] })).status).toBe(201)
  return board.signIn(person)
}
const act = (c: Caller, what: string, body: object = {}, shop = north) => c.call("POST", `/shops/${shop}/sellers/${what}`, body)
const mine = (c: Caller, what: string, body: object = {}) => c.call("POST", `/selling/${what}`, body)
const read = async (c: Caller, path: string) => { const a = await c.go(path), html = await a.text(); return { status: a.status, html, words: html.replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "").replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ") } }
const said = (a: { body: any }) => a.body?.errors?.[0]?.message as string
const context = async (c?: Caller, more: object = {}) => { const x = await browser.newContext({ ...more }); if (c) await x.addCookies([...c.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); return x }
const picture = async (p: Page, name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }) }
const tokenOf = (link: string) => link.split("#")[1]!
const open: BrowserContext[] = []

beforeAll(async () => {
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner); browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
  // The dashboard hands its shops over by itself. That one of them takes other sellers is decided in the registry, which has no page for it yet.
  await vi.waitFor(() => { if (Number(board.back!.sql("select count(*) from registry.stores where key in ('north', 'south')")[0]) < 2) throw new Error("Nothing was handed over") }, { timeout: 30_000, interval: 300 })
  board.back!.sql("update registry.stores set kind = 'marketplace', status = 'open' where key = 'north'")
  clerk = await add(north, ["sellers.manage", "staff.manage", "history.see"]); other = await add(south, ["sellers.manage", "staff.manage"]); plain = await add(north, ["orders.see"])
})
afterAll(async () => { for (const c of open) await c.close(); await browser?.close(); await board?.stop() })

it("shows no word about sellers in a store of one business, or to whoever doesn't look after them", async () => {
  for (const path of ["/admin", "/admin/access", "/admin/people?see=roles&role=owner", "/admin/people?see=roles&role=new"]) expect((await read(other, path)).words, path).not.toMatch(/Sellers|sellers in this store/)
  expect((await read(other, "/admin/sellers")).words).toContain("In none of the shops you look after"); expect((await read(other, "/admin/sellers?shop=north")).words).not.toContain("North")
  expect((await read(clerk, "/admin")).html).toContain("/admin/sellers"); expect((await read(clerk, "/admin/access")).words).toContain("suspend and close the sellers")
  expect((await read(plain, "/admin")).html).not.toContain("/admin/sellers"); expect((await read(plain, "/admin/sellers?shop=north")).words).not.toContain("Invite a seller")
  for (const what of ["invite", "settings", "terms", "decide", "limits", "withdraw"]) { expect((await act(plain, what)).status, what).toBe(403); expect((await act(clerk, what, {}, south)).status, what).toBe(403); expect((await act(other, what)).status, what).toBe(403) }
  expect((await act(clerk, "history")).status).toBe(404); expect(said(await act(platform, "invite", {}, south))).toContain("Only its own business sells")
  // Judging is another right. Without it there is no list of disputes, and nothing to press.
  for (const what of ["judge", "say", "letter", "read"]) expect(said(await act(clerk, what)), what).toContain("may not judge")
  expect((await read(clerk, "/admin/sellers?shop=north&see=disputes")).words).not.toContain("Disputes"); expect((await read(clerk, "/admin/sellers?shop=north&dispute=dsp_00000000-0000-4000-8000-000000000001")).words).not.toContain("There is no such dispute")
  // Whatever a page says about who it is doesn't count.
  expect((await act(clerk, "settings", { open: true, person: { id: 1, name: "Boss", account: "x", platform: true } })).status).toBe(403)
})

it("goes from the first setting to a seller who sells, in the browser", async () => {
  const boss = await context(platform), staff = await context(clerk), ama = board.lobby.person("Ama Pots"), visitor = await context(); open.push(boss, staff, visitor)
  const b = await boss.newPage(); await b.goto(`${ORIGIN}/admin/sellers?shop=north&see=terms`); for (const box of ["New sellers can be invited", "A trial with sellers we know"]) { await b.getByRole("checkbox", { name: box }).click(); await expect.poll(() => b.getByRole("checkbox", { name: box }).isChecked(), { timeout: 10_000 }).toBe(true) } await picture(b, "platform")
  // Emails need a sender first, and this store has none.
  await b.getByRole("checkbox", { name: "Sellers get emails" }).click(); await b.getByText("no sender").waitFor(); expect((await act(clerk, "settings", { emails: true })).status).toBe(403); expect(board.back!.sql("select count(*) from sellers.stores where emails")).toEqual(["0"])
  const s = await staff.newPage(); await s.goto(`${ORIGIN}/admin/sellers?shop=north`); await s.getByText("Before anybody can be invited").waitFor(); await s.getByRole("link", { name: "Terms and settings" }).first().click()
  s.on("dialog", (d) => void d.accept())
  await s.getByLabel("Commission of the store, in percent").fill("12.5"); await s.getByRole("button", { name: "Save" }).click()
  // The page then loads the new figures. Its word stays, or nobody has time to read it.
  await expect.poll(() => s.locator("input[name=commission]").getAttribute("value")).toBe("12.5"); await s.waitForTimeout(500); expect(await s.getByText("Saved.").count()).toBe(1)
  // Staff choose where they are told what waits, and never read where the platform is.
  await s.getByLabel("For this store’s staff").fill("market-team@example.com"); await s.getByRole("button", { name: "Use this address" }).click(); await s.getByText("There is no sender for these emails").waitFor(); expect(await s.getByLabel("For the platform").count()).toBe(0)
  board.back!.sql("update sellers.stores set store_inbox = 'market-team@example.com', platform_inbox = 'platform-team@example.com'"); await s.reload(); expect(await s.getByLabel("For this store’s staff").inputValue()).toBe("market-team@example.com"); expect(await s.content()).not.toContain("platform-team"); await b.reload(); expect(await b.getByLabel("For the platform").inputValue()).toBe("platform-team@example.com")
  await s.getByLabel("For this store’s staff").fill(""); await s.getByRole("button", { name: "Use this address" }).click(); await s.getByText("Kept.").waitFor(); expect(board.back!.sql("select store_inbox is null, platform_inbox from sellers.stores")).toEqual(["t|platform-team@example.com"])
  await s.getByRole("button", { name: "Publish" }).click(); await s.getByText("No: this is a draft").waitFor(); await picture(s, "settings")
  await s.goto(`${ORIGIN}/admin/sellers?shop=north`); await s.getByLabel("For whom").fill("Ama from the market"); await s.getByRole("button", { name: "Make a link" }).click()
  const link = await s.getByLabel("Send this link to the seller").inputValue(); expect(link).toMatch(new RegExp(`^${ORIGIN}/selling/invitation#[A-Za-z0-9_-]{43}$`))

  // Not signed in yet: the page says what this is, and the secret leaves the address.
  const v = await visitor.newPage(); await v.goto(link); await v.getByRole("heading", { name: "invites you to sell there" }).waitFor(); expect(v.url()).toBe(`${ORIGIN}/selling/invitation`); await picture(v, "invitation")
  const seller = await board.signIn(ama); await visitor.addCookies([...seller.jar].map(([name, value]) => ({ name, value, url: ORIGIN })))
  await v.reload(); await v.getByRole("button", { name: "Begin" }).click(); await v.getByRole("heading", { name: "1. Who you are" }).waitFor(); await picture(v, "filling")
  await v.getByRole("button", { name: "Send to the store" }).click(); await v.getByText("Still missing").waitFor()
  for (const [box, words] of [["Name customers see", "Ama Pots"], ["Address", "1 Clay Road, Accra"], ["Email", "ama@example.test"], ["Phone", "+233200000001"], ["What you want to sell", "Clay pots <b>by hand</b>"]] as const) await v.getByLabel(box).fill(words)
  await v.getByLabel("Country").selectOption("GH"); await v.getByLabel("The language we write to you in").selectOption("fr"); await v.getByRole("button", { name: "Save" }).click(); await v.getByText("Saved.").waitFor()
  await v.getByText("This is a draft.").waitFor(); await v.getByLabel("I have read these terms").check(); await v.getByRole("button", { name: "Agree to the terms" }).click(); await v.getByText("You have agreed to these terms.").waitFor()
  await v.getByText("12.5% of each sale").waitFor(); await v.getByRole("button", { name: "Send to the store" }).click(); await v.getByRole("heading", { name: "The store is checking" }).waitFor(); await picture(v, "waiting")

  await s.goto(`${ORIGIN}/admin/sellers?shop=north`); await s.getByText("1 application waits").waitFor(); await picture(s, "list"); await s.getByRole("link", { name: "Ama Pots" }).click(); await s.getByText("Clay pots <b>by hand</b>").waitFor(); await s.getByText("French", { exact: true }).waitFor(); await picture(s, "check")
  await s.locator("summary", { hasText: "Send back" }).click(); await s.getByLabel("What has to change?").fill("Add your company"); await s.getByRole("button", { name: "Send back" }).click(); await s.getByText("Said to the seller").waitFor()
  await v.reload(); await v.getByText("“Add your company”").first().waitFor(); await v.getByLabel("Company, as registered").fill("Ama Pots Ltd"); await v.getByRole("button", { name: "Save" }).click(); await v.getByText("Saved.").waitFor(); await v.getByRole("button", { name: "Send to the store" }).click(); await v.getByRole("heading", { name: "The store is checking" }).waitFor()
  await s.reload(); await s.getByRole("button", { name: "Approve" }).click(); await s.getByText("Sells", { exact: true }).waitFor(); await picture(s, "approved")
  await v.reload(); await v.getByRole("heading", { name: "You can sell here" }).waitFor(); await picture(v, "sells"); expect(await v.content()).not.toContain("Person 1")
  expect(board.back!.sql("select name, handle, status from registry.places where not own")).toEqual(["Ama Pots|ama-pots|active"])

  // Pausing, somebody who helps, and leaving nothing out on a phone.
  await v.getByRole("button", { name: "Pause", exact: true }).click(); await v.getByRole("button", { name: "Sell again" }).click(); await v.getByRole("heading", { name: "You can sell here" }).waitFor()
  const id = v.url().split("/").at(-1)!; await v.getByRole("link", { name: "Money" }).click(); await v.getByRole("heading", { name: /^Your money in/ }).waitFor(); await v.getByText("Nothing was sold yet.").waitFor(); await v.goBack(); await v.getByRole("link", { name: "People" }).click(); await v.getByRole("heading", { name: "Invite somebody" }).waitFor(); const place = v.url().split("/").at(-1)!; expect(place).toMatch(/^plc_/)
  const joins = async (name: string, rights: string[]) => { const c = await board.signIn(board.lobby.person(name)), made = await seller.call("POST", "/business/invite", { id: place, holds: { rights } }); expect((await c.call("POST", "/business/accept", { token: tokenOf(made.body.link) })).status).toBe(200); return c }
  const kwame = await joins("Kwame Help", ["seller.see", "offers.see"]), stands = await read(kwame, `/selling/${id}`); expect(stands.words).toContain("You can sell here"); expect(stands.words).not.toContain("Leave this store"); expect(stands.html).not.toContain(`/business/${place}`)
  expect((await read(kwame, `/selling/${id}?see=details`)).words).not.toContain("Change the rest"); expect((await mine(kwame, "act", { id, do: "leave" })).status).toBe(403)
  const offers = await read(await joins("Esi Offers", ["offers.edit"]), `/selling/${id}?see=details`); expect(offers.words).toContain("The owner lets you do some things"); expect(offers.html).not.toMatch(/Clay Road|ama@example/)
  await s.reload(); await s.getByText("Kwame Help").waitFor()
  // On a slow line the page shows before its script runs. A form that is pressed then must not send itself in the address.
  const line = await context(seller); open.push(line); const slow = await line.newPage(); await slow.route("**/*.js*", async (r) => { await new Promise((done) => setTimeout(done, 1500)); await r.continue() })
  await slow.goto(`${ORIGIN}/selling/${id}?see=details`, { waitUntil: "commit" }); await slow.getByLabel("Phone").fill("+233200000002"); await slow.getByRole("button", { name: "Save" }).click(); await slow.getByText("Saved.").waitFor({ timeout: 10_000 }); expect(slow.url()).not.toContain("2332")
  const phone = await context(seller, { viewport: { width: 360, height: 740 } }); open.push(phone); const small = await phone.newPage()
  for (const see of ["", "details", "terms"]) { await small.goto(`${ORIGIN}/selling/${id}?see=${see}`); expect(await small.evaluate(() => document.documentElement.scrollWidth), see).toBeLessThanOrEqual(360); await picture(small, `phone-${see || "stands"}`) }

  await s.locator("summary", { hasText: "Suspend" }).click(); await s.getByLabel("Why?").first().fill("Late parcels"); await s.getByRole("button", { name: "Suspend" }).click(); await s.getByRole("button", { name: "End the suspension" }).waitFor()
  await v.goto(`${ORIGIN}/selling`); await v.getByRole("heading", { name: "suspended you" }).waitFor(); expect(await v.content()).toContain("Late parcels"); expect(await v.getByRole("button", { name: "Leave this store" }).count()).toBe(0)
  // The dashboard's history has it with who did it, and names the seller only by its number.
  const lines = (await platform.call("GET", `/history?limit=200&depth=0&where[what][equals]=sellers`)).body.docs.map((l: { who: string; words: string }) => `${l.who}: ${l.words}`) as string[]
  expect(lines).toContain("Person 1: Suspended seller 1"); expect(JSON.stringify(lines)).not.toMatch(/Ama|Pots|example/)
}, 120_000)

it("gives somebody else's place to nobody, and nothing to whoever isn't signed in or comes from elsewhere", async () => {
  const id = board.back!.sql("select id from sellers.applications")[0]!, stranger = await board.signIn(board.lobby.person("Kofi Stranger")), nobody = { ...stranger, jar: new Map() }
  expect((await read(stranger, "/selling")).words).toContain("You don’t sell in any store yet"); expect((await read(stranger, `/selling/${id}`)).status).toBe(404); expect((await read(clerk, `/selling/${id}`)).status).toBe(404); expect((await read(stranger, "/selling/app_x")).status).toBe(404)
  for (const [what, body] of [["save", { details: { phone: "1" } }], ["agree", { terms: 1 }], ["act", { do: "pause" }], ["send", { offer: { commission: 1, payout_days: 1, new_payout_days: 1, new_days: 1 } }]] as const) expect((await mine(stranger, what, { id, ...body })).status, what).toBe(404)
  // Naming somebody else doesn't make you them.
  expect((await mine(stranger, "act", { id, do: "pause", person: { id: board.lobby.state.person.id, name: "Ama" } })).status).toBe(404); expect((await mine(stranger, "list")).status).toBe(404); expect((await mine(stranger, "one", { id })).status).toBe(404)
  expect((await stranger.call("POST", "/selling/act", { id, do: "pause" }, { origin: "https://evil.test" })).status).toBe(403)
  const out = await fetch(`${ORIGIN}/api/selling/act`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ id, do: "pause" }) }); expect(out.status).toBe(401); expect(nobody.jar.size).toBe(0)
  // The whole name: every page of the dashboard has random letters in its script, and three of them can be "Ama".
  expect(await (await fetch(`${ORIGIN}/selling/${id}`)).text()).not.toContain("Ama Pots"); expect(await (await fetch(`${ORIGIN}/admin/sellers?shop=north`)).text()).not.toMatch(/Ama Pots|Invite a seller/)
  // Selling gives nothing in the dashboard.
  expect((await stranger.call("GET", "/shops")).status).toBe(403); expect((await act(stranger, "invite")).status).toBe(401)
})

it("says so while the back end is away, and is gone when switched off", async () => {
  const id = board.back!.sql("select id from sellers.applications")[0]!, person = await board.signIn(board.lobby.person("Late Visitor")); await read(clerk, "/admin/sellers?shop=north")
  // An open page keeps its connection, and a server waits for that before it stops.
  for (const c of open.splice(0)) await c.close()
  await board.back!.away()
  expect((await read(clerk, "/admin/sellers?shop=north")).words).toContain("The sellers can't be reached right now"); expect((await read(person, "/selling")).words).toContain("The sellers can't be reached right now"); expect((await read(clerk, "/admin")).status).toBe(200); expect((await act(clerk, "invite")).status).toBe(503)
  await board.back!.starts(); settings.BACKEND_PARTS = ""; await board.nextDay()
  for (const path of ["/selling", "/selling/invitation", `/selling/${id}`]) expect((await read(person, path)).status, path).toBe(404)
  expect((await read(clerk, "/admin/sellers?shop=north")).status).toBe(404); expect((await read(clerk, "/admin")).words).not.toContain("Sellers"); expect((await act(clerk, "invite")).status).toBe(409)
})
