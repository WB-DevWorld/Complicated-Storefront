// A business asks in a shop to sell there or to open a store of its own. Staff answer, and a yes ends in the link that exists already. Made-up businesses only; the back end is the real one.
import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { KEY, ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, clerk: Caller, plain: Caller, judge: Caller, north: number, south: number, browser: Browser
const errors: string[] = []
const shop = async (body: object, key = KEY) => { const a = await fetch(`${ORIGIN}/joining`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const asks = (more: object = {}) => ({ request_id: randomUUID(), kind: "sell", business: "Ama Clay Works", country: "GH", email: "ama@example.test", sells: "Clay pots", lang: "en", ...more })
const keep = (more: object = {}, key = "north") => shop({ do: "keep", shop: key, request: asks(more) }), look = async (key = "north") => (await shop({ do: "look", shop: key })).body
const act = (c: Caller, what: string, body: object = {}, of = north) => c.call("POST", `/shops/${of}/joining/${what}`, body), said = (a: { body: any }) => a.body?.errors?.[0]?.message as string
const sql = (q: string) => board.back!.sql(q), last = () => Number(sql("select max(id) from joining.requests")[0]), brands = async () => (await platform.call("GET", "/brands?limit=0&depth=0&sort=id")).body.docs as { id: number; name: string; opens: boolean; status: string; country: string }[]
const read = async (c: Caller, path: string) => { const a = await c.go(path), html = await a.text(); return { status: a.status, words: html.replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " "), html } }
const as = async (who: Caller, width = 1280, scheme: "light" | "dark" = "light") => { const c = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" }); await c.addCookies([...who.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); const p = await c.newPage(); p.setDefaultTimeout(15_000); p.on("pageerror", (e) => errors.push(e.message)); p.on("dialog", (d) => void d.accept()); return p }
const checked = async (p: Page, name: string) => {
  // Until its script runs, a page is light for everybody and its buttons are asleep and pale. Colours count once it is awake.
  await p.waitForFunction(() => document.documentElement.dataset.theme === (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") && [...document.querySelectorAll<HTMLButtonElement | HTMLInputElement>(".work button, .work input")].every((x) => !x.disabled && getComputedStyle(x).opacity === "1") && document.getAnimations().length === 0)
  if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true })
  expect(await p.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(p.viewportSize()!.width)
  await p.evaluate(readFileSync("../node_modules/axe-core/axe.min.js", "utf8"))
  expect(await p.evaluate(async () => (await (window as unknown as { axe: { run: (on: unknown, how: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run({ include: [[".work"]] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0]!.html.slice(0, 160)}`)), name).toEqual([])
}

beforeAll(async () => {
  board = await startDashboard({ BACKEND_PARTS: "registry sellers opening joining", REGISTRY_SECONDS: "1", PLATFORM_DOMAIN: "shops.test", VAULT_KEY: "test-only-vault-test-only-vault-1234", OPENING_LIKE: "north" }, true); platform = await board.signIn(board.owner)
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id; north = find("north"); south = find("south")
  // Only a shop that customers can see takes requests.
  expect((await shop({ do: "look", shop: "north" })).status).toBe(404)
  for (const id of [north, south]) expect((await platform.call("PATCH", `/shops/${id}`, { _status: "published", ...(id === north ? { selling: { ratesUrl: null } } : {}) })).status).toBe(200)
  await vi.waitFor(() => { if (Number(sql("select count(*) from registry.stores where key in ('north', 'south')")[0]) < 2) throw new Error("Nothing was handed over") }, { timeout: 30_000, interval: 300 })
  sql("update registry.stores set kind = 'marketplace', status = 'open' where key = 'north'")
  const add = async (name: string, permissions: string[]) => { const person = board.lobby.person(name), role = await platform.call("POST", "/roles/save", { shop: north, name: `Role ${name}`, permissions }); expect((await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop: north, role: "custom", custom: role.body.id }] })).status).toBe(201); return board.signIn(person) }
  clerk = await add("Kofi Clerk", ["sellers.manage"]); plain = await add("Esi Plain", ["orders.see"]); judge = await add("Yaw Judge", ["sellers.judge"])
}, 120_000)
afterAll(async () => { await browser?.close(); await board?.stop() })

it("takes nothing until the platform's owner switches it on, and only what is possible in that shop", async () => {
  expect((await shop({ do: "look", shop: "north" }, "wrong")).status).toBe(401); expect((await shop({ do: "look", shop: "nowhere" })).status).toBe(404); expect((await shop({ do: "keep", shop: "north" })).status).toBe(400)
  expect(await look()).toEqual({ sell: false, store: false, countries: [] }); expect((await keep()).status).toBe(404)
  for (const c of [clerk, plain]) expect((await act(c, "takes", { sell: true, store: true })).status).toBe(403)
  for (const what of ["yes", "no", "remove"]) expect((await act(plain, what, { id: 1 })).status).toBe(403)
  // The page hears late that the first tick was kept, and the second must not undo it.
  const p = await as(platform); await p.route((to) => to.searchParams.has("_rsc"), async (r) => { await new Promise((go) => setTimeout(go, 1500)); await r.continue().catch(() => {}) }); await p.goto(`${ORIGIN}/admin/joining?shop=north`); await p.getByText("The page for it isn’t switched on").waitFor(); for (const box of ["To sell in this shop", "To open a store of their own"]) { await p.getByRole("checkbox", { name: box }).click(); await expect.poll(() => p.getByRole("checkbox", { name: box }).isChecked()).toBe(true) } await expect.poll(() => look()).toEqual({ sell: true, store: true, countries: ["GH", "NG", "KE", "ZA", "CI"] }); await checked(p, "joining-1-off")
  // One seller in the other shop, so nobody can sell there, whatever was ticked.
  expect((await act(platform, "takes", { sell: true, store: false }, south)).status).toBe(200); expect(await look("south")).toEqual({ sell: false, store: false, countries: [] }); expect((await keep({}, "south")).status).toBe(404)
  expect((await read(plain, "/admin")).html).not.toContain("/admin/joining"); expect((await read(clerk, "/admin")).html).toContain("/admin/joining")
})

it("leads a yes for a seller into the invitation that exists, and leaves the request while the store takes nobody", async () => {
  expect((await keep()).status).toBe(200); const id = last(), s = await as(clerk, 390, "dark"); await s.goto(`${ORIGIN}/admin/joining?shop=north`); await checked(s, "joining-2-list"); expect(await s.content()).not.toContain("ama@example.test")
  // Judging disputes there is another right.
  for (const path of ["/admin", "/admin/joining", `/admin/joining?shop=north&request=${id}`]) { const seen = await read(judge, path); expect(seen.words, path).not.toMatch(/Asking to join North|Ama Clay|ama@example/); if (path === "/admin") expect(seen.html).not.toContain("/admin/joining") } expect((await act(judge, "no", { id })).status).toBe(403)
  // Settings and stores of their own are the platform's.
  expect(await s.getByText("To open a store of their own").count()).toBe(0); await s.getByRole("link", { name: "Ama Clay Works" }).click(); await s.getByText("Nobody has checked any of this").waitFor(); await s.getByText("ama@example.test").waitFor(); await checked(s, "joining-3-seller")
  await s.getByRole("button", { name: "Yes, make a link" }).click(); await s.getByText("takes no sellers yet").waitFor(); expect(sql(`select state from joining.requests where id = ${id}`)).toEqual(["waiting"])
  for (const [what, body] of [["settings", { open: true, trial: true, commission: 1000 }], ["terms", { words: "Made-up terms", lawyer: false }]] as const) expect((await platform.call("POST", `/shops/${north}/sellers/${what}`, body)).status).toBe(200)
  await s.reload(); await s.getByRole("button", { name: "Yes, make a link" }).click(); const link = await s.getByLabel("Send this link to ama@example.test yourself").inputValue(); expect(link).toMatch(new RegExp(`^${ORIGIN}/selling/invitation#[\\w-]{43}$`)); await checked(s, "joining-4-link")
  // It is the seller's own link of old: they can begin with it.
  const ama = await board.signIn(board.lobby.person("Ama Clay")); expect((await ama.call("POST", "/selling/accept", { token: link.split("#")[1] })).status).toBe(200)
  await s.getByRole("button", { name: "Done" }).click(); await s.getByRole("button", { name: "Make a new link" }).waitFor(); expect((await act(clerk, "no", { id })).status).toBe(409)
  const lines = board.sql("select words from history order by id").join("\n"); expect(lines).toContain(`Said yes to request ${id} to sell here`); expect(lines).toContain(`Looked at request ${id}`); expect(lines).not.toMatch(/ama@example/)
  expect(errors).toEqual([])
}, 60_000)

it("lets only the platform's owner approve a store of their own, and never makes one company twice", async () => {
  await keep({ kind: "store", business: "Kwame Paints", email: "kwame@example.test" }); const id = last(), before = await brands()
  expect((await act(clerk, "yes", { id })).status).toBe(404); expect((await read(clerk, `/admin/joining?shop=north&request=${id}`)).words).not.toContain("Kwame"); expect((await read(clerk, "/admin/joining?shop=north")).words).not.toContain("Kwame")
  const p = await as(platform); await p.goto(`${ORIGIN}/admin/joining?shop=south`); await p.getByRole("link", { name: "Kwame Paints" }).click(); await p.getByText("may open shops by itself and take money there").waitFor(); await checked(p, "joining-5-store"); await p.getByRole("button", { name: "Yes, make a link" }).hover(); await checked(p, "joining-5-under-the-mouse")
  // Two presses at the same moment: one company, and the older link is replaced.
  const two = await Promise.all([act(platform, "yes", { id }), act(platform, "yes", { id })]); expect(two.map((x) => x.status)).toEqual([200, 200])
  const made = (await brands()).filter((b) => !before.some((x) => x.id === b.id)); expect(made).toEqual([expect.objectContaining({ name: "Kwame Paints", opens: true, status: "active", country: "GH" })]); expect(sql(`select state, brand from joining.requests where id = ${id}`)).toEqual([`yes|${made[0]!.id}`])
  const kwame = await board.signIn(board.lobby.person("Kwame Owner")), tokens = two.map((x) => x.body.link.split("#")[1]), seen = await Promise.all(tokens.map((token) => kwame.call("POST", "/invitation/look", { token }))); expect(seen.map((x) => x.status).sort()).toEqual([200, 410])
  expect((await kwame.call("POST", "/invitation/accept", { token: tokens[seen.findIndex((x) => x.status === 200)] })).status).toBe(200); expect((await read(kwame, "/admin/open")).words).toContain("there is no plan to choose")
  // The back end has heard of the company, as when it is typed by hand.
  expect(sql("select count(*) from registry.businesses where name = 'Kwame Paints'")).toEqual(["1"])
}, 60_000)

it("asks whether it is the company of the same name, and refuses where nobody can be paid", async () => {
  await keep({ kind: "store", business: "kwame  PAINTS", email: "other@example.test" }); const id = last(), there = (await brands()).find((b) => b.name === "Kwame Paints")!, count = (await brands()).length
  const no = await act(platform, "yes", { id }); expect(no.status).toBe(409); expect(said(no)).toContain("A company with this name is here already")
  const p = await as(platform, 390); await p.goto(`${ORIGIN}/admin/joining?shop=north&request=${id}`); await p.getByRole("radio", { name: "It is this one: Kwame Paints" }).check(); await checked(p, "joining-6-same"); await p.getByRole("button", { name: "Yes, make a link" }).click(); await p.getByLabel("Send this link to other@example.test yourself").waitFor()
  expect((await brands()).length).toBe(count); expect(sql(`select brand from joining.requests where id = ${id}`)).toEqual([String(there.id)])
  await keep({ kind: "store", business: "Kwame Paints", email: "third@example.test" }); expect((await act(platform, "yes", { id: last(), brand: "new" })).status).toBe(200); expect((await brands()).length).toBe(count + 1)
  await keep({ kind: "store", business: "Lyon Tools", country: "FR", email: "lyon@example.test" }); const far = await act(platform, "yes", { id: last() }); expect(far.status).toBe(409); expect(said(far)).toContain("Nobody can be paid in this country"); expect((await read(platform, `/admin/joining?shop=north&request=${last()}`)).words).toContain("Not in France yet"); expect((await brands()).length).toBe(count + 1)
  expect((await act(platform, "no", { id: last() })).status).toBe(200); expect((await act(platform, "remove", { id: last() })).status).toBe(200); expect(errors).toEqual([])
}, 60_000)
