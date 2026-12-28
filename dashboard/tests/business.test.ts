// Who works for a business, in a store or in a place as a seller: one page for all three, for people who are mostly no staff here.
import { readFileSync } from "node:fs"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { known } from "../src/components/right-words"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "registry", REGISTRY_SECONDS: "1" }
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, browser: Browser, north: string, south: string, store: string, seat: string
const act = (c: Caller, what: string, body: object = {}) => c.call("POST", `/business/${what}`, body)
const read = async (c: Caller, path: string) => { const a = await c.go(path), html = await a.text(); return { status: a.status, html, words: html.replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "").replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ") } }
const said = (a: { body: any }) => a.body?.errors?.[0]?.message as string
const tokenOf = (link: string) => link.split("#")[1]!
const context = async (c?: Caller, more: object = {}) => { const x = await browser.newContext(more); if (c) await x.addCookies([...c.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); return x }
const picture = async (p: Page, name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }) }
const joins = async (from: Caller, id: string, name: string, holds: object) => { const c = await board.signIn(board.lobby.person(name)), made = await act(from, "invite", { id, holds }); expect(made.status, JSON.stringify(made.body)).toBe(200); expect(await act(c, "accept", { token: tokenOf(made.body.link) })).toMatchObject({ status: 200, body: { id } }); return c }

beforeAll(async () => {
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner); browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const one = (line: string) => board.back!.sql(line)[0]!
  // The dashboard hands its brands and shops over by itself. Two more businesses are of the test alone.
  await vi.waitFor(() => { if (Number(one("select count(*) from registry.stores")) < 2) throw new Error("Nothing was handed over") }, { timeout: 30_000, interval: 300 })
  const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
  board.back!.sql(`insert into registry.businesses (id, name, country) values ('biz_${id(1)}', 'Host Ltd', 'GH'), ('biz_${id(2)}', 'Pots Ltd', 'GH'); insert into registry.stores (id, business, key, name, kind, status) values ('sto_${id(1)}', 'biz_${id(1)}', 'host-market', 'Host market', 'marketplace', 'open')`)
  board.back!.sql(`insert into registry.places (id, store, host, business, name, handle, status) values ('plc_${id(1)}', 'sto_${id(1)}', 'biz_${id(1)}', 'biz_${id(2)}', 'Clay Pots', 'clay-pots', 'active')`)
  north = `biz_${id(1)}`; south = `biz_${id(2)}`; store = `sto_${id(1)}`; seat = `plc_${id(1)}`
})
afterAll(async () => { await browser?.close(); await board?.stop() })

it("has words for every right the back end knows", () => {
  const rights = readFileSync("../backend/src/registry/rights.ts", "utf8").match(/export const RIGHTS\b[\s\S]*?\n\}/)![0]
  expect([...rights.matchAll(/"([a-z]+\.[a-z]+)":/g)].map((m) => m[1]).sort()).toEqual([...known].sort())
})

it("goes from a business without an owner to a helper of its store, in the browser", async () => {
  const b = await (await context(platform)).newPage(); b.on("dialog", (d) => void d.accept())
  await b.goto(`${ORIGIN}/admin`); expect(await b.locator('a[href="/business"]').count()).toBe(1)
  await b.goto(`${ORIGIN}/business`); await b.getByLabel("Name of a business or a store").fill("host"); await b.getByRole("button", { name: "Find" }).click(); await b.getByText("No owner yet").waitFor(); expect(await b.getByText("Pots Ltd").count()).toBe(0); await picture(b, "list")
  await b.getByRole("link", { name: "Host Ltd" }).click(); await b.getByText("Nobody has been given anything here.").waitFor(); await b.getByLabel("Whom it is for").fill("Ama, who runs it"); await b.getByLabel(/Everything, as an owner/).check(); expect(await b.getByLabel("Invite sellers").count()).toBe(0)
  await b.getByRole("button", { name: "Make an invitation link" }).click(); const link = await b.getByLabel("The link").inputValue(); expect(link).toMatch(new RegExp(`^${ORIGIN}/business/invitation#[A-Za-z0-9_-]{43}$`)); await picture(b, "link")
  await b.getByRole("button", { name: "Done" }).click(); await b.getByText("Ama, who runs it").waitFor(); expect(await b.content()).not.toContain(tokenOf(link))

  // Not signed in: the page says what this is, and the secret leaves the address. Signing in comes back to it.
  const visitor = await context(), v = await visitor.newPage(); v.on("dialog", (d) => void d.accept())
  await v.goto(link); await v.getByRole("heading", { name: "invites you to work for Host Ltd" }).waitFor(); expect(v.url()).toBe(`${ORIGIN}/business/invitation`); expect(await v.getByRole("link", { name: "Sign in with AccessLobby" }).getAttribute("href")).toBe("/auth/sign-in?returnTo=/business/invitation"); await picture(v, "invitation")
  const ama = await board.signIn(board.lobby.person("Ama Host")); await visitor.addCookies([...ama.jar].map(([name, value]) => ({ name, value, url: ORIGIN })))
  await v.reload(); await v.getByText("Ama Host").first().waitFor(); await v.getByRole("button", { name: "Accept" }).click(); await v.getByRole("heading", { name: "Where you work" }).waitFor(); await v.getByText("You are an owner").waitFor(); expect(await v.content()).not.toContain("Every business"); await picture(v, "mine")

  // The owner lets somebody do two things in the store, until a day.
  await v.getByRole("link", { name: "Host Ltd" }).click(); await v.getByRole("link", { name: "Host market" }).click(); await v.getByText("Everybody of Host Ltd who reaches this too").waitFor()
  await v.getByLabel("See the store's sellers").check(); await v.getByLabel("Invite sellers").check(); await v.getByLabel("Last day, if there is one").fill("2099-12-31"); await v.getByRole("button", { name: "Make an invitation link" }).click()
  const kofi = await board.signIn(board.lobby.person("Kofi Help")), k = await (await context(kofi)).newPage(); k.on("dialog", (d) => void d.accept())
  await k.goto(await v.getByLabel("The link").inputValue()); await k.getByText("Until").waitFor(); await k.getByRole("button", { name: "Accept" }).click(); await k.getByRole("heading", { name: "Where you work" }).waitFor(); await k.getByText("Invite sellers").waitFor(); expect(await k.getByRole("link", { name: "Host market" }).count()).toBe(0)
  await k.goto(`${ORIGIN}/business/${store}`); await k.getByRole("heading", { name: "Who works here" }).waitFor(); expect(await k.content()).not.toContain("Ama Host")

  await v.reload(); await v.getByText("Kofi Help").waitFor(); const his = v.locator("li", { hasText: "Kofi Help" }); await his.locator("summary").click(); await his.getByLabel("Invite sellers").uncheck(); await picture(v, "store"); await his.getByRole("button", { name: "Save" }).click()
  await expect.poll(() => board.back!.sql(`select rights from registry.people where store = '${store}'`).join()).toBe("{sellers.see}")
  // The page then shows the new rights, and its word stays.
  await expect.poll(() => his.locator("p.soft").first().innerText()).not.toContain("Invite sellers"); await v.waitForTimeout(500); expect(await his.getByText("Saved. It counts at once.").count()).toBe(1); expect(await his.getByLabel("Invite sellers").isChecked()).toBe(false)
  await k.goto(`${ORIGIN}/business`); await k.getByText("See the store's sellers").waitFor(); expect(await k.getByText("Invite sellers").count()).toBe(0)
  await v.reload(); await v.locator("li", { hasText: "Kofi Help" }).getByRole("button", { name: "Remove" }).click(); await v.getByText("Nobody has been given anything here.").waitFor()
  await k.reload(); await k.getByText("You don’t work for any business here yet").waitFor()

  const phone = await (await context(ama, { viewport: { width: 360, height: 740 } })).newPage()
  for (const [i, path] of ["/business", `/business/${north}`, `/business/${store}`].entries()) { await phone.goto(`${ORIGIN}${path}`); expect(await phone.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360); await picture(phone, `phone-${i}`) }
}, 120_000)

it("keeps two businesses apart, on the pages and behind them", async () => {
  const host = await joins(platform, north, "Host Owner", { owner: true }), seller = await joins(platform, seat, "Seller Owner", { owner: true }), stranger = await board.signIn(board.lobby.person("Nobody Here"))
  for (const [who, theirs] of [[host, [south, seat]], [seller, [north, store, south]], [stranger, [north, south, store, seat]]] as const) for (const id of theirs) {
    expect((await read(who, `/business/${id}`)).status, id).toBe(404)
    for (const [what, more] of [["give", { person: board.owner.id, holds: { owner: true } }], ["take", { person: board.owner.id }], ["invite", { holds: { owner: true } }], ["withdraw", { invitation: 1 }]] as const) expect((await act(who, what, { id, ...more })).status, `${what} ${id}`).toBe(404)
  }
  expect((await read(seller, `/business/${seat}`)).words).toContain("The place of Pots Ltd as a seller in Host market"); expect((await read(seller, `/business/${seat}`)).words).not.toContain("Approve, suspend and close sellers")
  for (const c of [host, seller, stranger]) { const { words } = await read(c, "/business?find=a"); expect(words).not.toContain("Every business on the platform") }
  // Only the platform's owner reads and says whose company it is.
  expect((await read(host, `/business/${north}`)).words).not.toContain("Whose company it is"); for (const c of [host, seller, stranger]) expect((await act(c, "ours", { id: north, ours: true })).status).toBe(404)
  expect((await read(platform, `/business/${north}`)).words).toContain("An outside company"); expect((await act(platform, "ours", { id: store, ours: true })).status).toBe(404); expect((await act(platform, "ours", { id: north, ours: true })).status).toBe(200); expect((await read(platform, `/business/${north}`)).words).toContain("One of your own companies")
  // Whatever the browser says about who asks doesn't count, nor does the name it gives.
  expect((await act(stranger, "give", { id: north, who: { id: board.owner.id, platform: true }, name: "Boss", person: board.owner.id, holds: { owner: true } })).status).toBe(404)
  expect((await stranger.call("POST", "/business/invite", { id: north, holds: { owner: true } }, { "x-person": board.owner.id })).status).toBe(404)
  for (const id of ["", "biz_x", `${north}'`, null, { business: north }]) expect((await act(host, "take", { id, person: "me" })).status).toBe(404)
})

it("lets nobody give more than they have, and turns away whoever isn't signed in", async () => {
  const chief = await joins(platform, store, "Store Chief", { rights: ["store.people", "sellers.see"], lastDay: null }), over = await act(chief, "invite", { id: store, holds: { rights: ["sellers.decide"], lastDay: null } }); expect(over.status).toBe(403); expect(said(over)).toBeTruthy()
  const page = await read(chief, `/business/${store}`); expect(page.words).toContain("See the store's sellers"); expect(page.words).not.toContain("Everything, as an owner Also"); expect(page.words).not.toContain("Prepare payouts")
  const nobody = { ...chief, call: async (_: string, path: string, body?: object) => { const a = await fetch(`${ORIGIN}/api${path}`, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify(body) }); return { status: a.status, body: await a.json() } } } as Caller
  for (const what of ["give", "take", "invite", "withdraw", "accept"]) expect((await act(nobody, what, { id: store })).status, what).toBe(401)
  const bare = await fetch(`${ORIGIN}/business/${store}`); expect(bare.status).toBe(200); const html = await bare.text(); expect(html).toContain("Sign in with AccessLobby"); expect(html).not.toContain("Host market")
  expect((await act(nobody, "look", { token: "x" })).status).toBeGreaterThanOrEqual(400); expect((await act(chief, "anything", { id: store })).status).toBe(404)
  // Leaving is everybody's own.
  expect((await act(chief, "take", { id: store, person: "me" })).status).toBe(200); expect((await read(chief, `/business/${store}`)).status).toBe(404)
})

it("says so when the back end is away, and is not there at all when the part is off", async () => {
  // A server waits with stopping for connections that a browser keeps open.
  await browser.close()
  await board.back!.away(); const page = await read(platform, "/business"); expect(page.words).toContain("can't be reached right now"); expect((await act(platform, "take", { id: north, person: "me" })).status).toBeGreaterThanOrEqual(500); await board.back!.starts()
  settings.BACKEND_PARTS = ""; await board.nextDay(); platform = await board.signIn(board.owner)
  expect((await read(platform, "/business")).status).toBe(404); expect((await act(platform, "invite", { id: north, holds: { owner: true } })).status).toBe(404); expect((await read(platform, "/admin")).html).not.toContain('href="/business"')
}, 60_000)
