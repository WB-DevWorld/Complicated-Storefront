// The help for people who run a store or sell in one: that each screen leads to its page, and that what a page says still stands on the screen.
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { ALL } from "../src/help/pages"
import { helpFor, screenOf, WITHOUT } from "../src/help/words"
import { ORIGIN, startDashboard } from "./start"

const pages = ALL.flatMap((g) => g.list.map((h) => ({ ...h, to: `${g.who}/${h.id}` }))), read = (file: string) => readFileSync(file, "utf8")
const config = read("src/payload.config.ts"), menu = read("src/components/menu.tsx"), slugs = new Map<string, string>()
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]))
for (const f of readdirSync("src").filter((x) => x.endsWith(".ts"))) for (const m of read(`src/${f}`).matchAll(/^\s*(?:\{ )?slug: "([a-z-]+)",/gm)) slugs.set(m[1]!, `src/${f}`)

/** Every screen there is, and the file that draws it. */
const screens = new Map<string, string>([["/admin", "src/components/home.tsx"]])
for (const m of config.matchAll(/path: "(\/[a-z-]+)", exact: true, Component: "(\/components\/[a-z-]+)#/g)) screens.set(`/admin${m[1]}`, `src${m[2]}.tsx`)
for (const m of menu.matchAll(/list: "([a-z-]+)"/g)) screens.set(`/admin/collections/${m[1]}`, slugs.get(m[1]!)!)
for (const group of ["(business)", "(selling)"]) for (const f of files(`src/app/${group}`)) if (f.endsWith("page.tsx")) screens.set(`/${relative(`src/app/${group}`, dirname(f))}`, f)
/** The file of a screen. A few lists, such as that of the partners, have no line in the menu, so nobody has to write about them. */
const fileOf = (at: string) => screens.get(route(at)) ?? slugs.get(route(at).replace("/admin/collections/", ""))
/** A page of a business is one file for a store, a seller's place and the whole business. */
const route = (at: string) => at.split("?")[0]!.replace(/\[(store|place|business|app)\]/, "[id]")

/** The file with everything of ours that it brings along. */
function whole(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen
  seen.add(file)
  // Payload names a component of ours by its place below src.
  for (const m of read(file).matchAll(/(?:from|import) "(\.[^"]+)"|"(\/components\/[a-z-]+)#/g)) { const to = m[1] ? resolve(dirname(file), m[1]) : resolve(`src${m[2]}`), found = [`${to}.tsx`, `${to}.ts`].find(existsSync); if (found) whole(relative(".", found), seen) }
  return seen
}
const plain = (x: string) => x.replaceAll("’", "'").replaceAll("&apos;", "'").replaceAll("\\'", "'")
/** Names of the menu stand on every page. */
const EVERYWHERE = [menu, read("src/app/(business)/layout.tsx"), read("src/app/(business)/business/parts.tsx"), config].map(plain).join("\n")

it("has a page of help for every screen, or says why not", () => {
  const helped = new Set(pages.flatMap((p) => p.at.map(route)))
  expect([...screens.keys()].filter((s) => !helped.has(s) && !WITHOUT[s])).toEqual([])
  // Whoever writes a missing page takes its line out of the list.
  expect(Object.keys(WITHOUT).filter((s) => helped.has(s) || !screens.has(s))).toEqual([])
  expect([...helped].filter((s) => !fileOf(s))).toEqual([])
  const all = pages.flatMap((p) => p.at); expect(all.filter((a, i) => all.indexOf(a) !== i)).toEqual([])
})

it("names only what stands on the screen, leads only to pages that exist, and rests on code that is still there", () => {
  const wrong: string[] = [], linked = new Set(pages.flatMap((p) => [...p.text.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]!))), about = new Map(pages.map((p) => [p.to, p]))
  expect(new Set(pages.map((p) => p.to)).size).toBe(pages.length)
  for (const p of pages) {
    // A page that no screen leads to speaks of the screens of the pages that lead to it.
    const at = p.at.length ? p.at : pages.filter((x) => x.text.includes(`](${p.to})`)).flatMap((x) => x.at)
    const seen = EVERYWHERE + [...new Set(at.flatMap((a) => [...whole(fileOf(a)!)]))].map((f) => plain(read(f))).join("\n")
    for (const [, words] of [p.text, ...(p.open ?? []).map((o) => o.say)].join("\n").matchAll(/“([^”]+)”/g)) if (!seen.includes(plain(words!))) wrong.push(`${p.to}: “${words}” is on none of its screens`)
    if (/"/.test(p.text)) wrong.push(`${p.to}: words of the screen stand in “these”, examples in *these*`)
    if (!p.at.length && !linked.has(p.to)) wrong.push(`${p.to}: nothing leads there`)
    for (const m of p.text.matchAll(/\]\(([^)]+)\)/g)) if (!about.has(m[1]!)) wrong.push(`${p.to}: there is no page ${m[1]}`)
    for (const { file, has } of p.rests ?? []) if (!existsSync(file) || !read(file).includes(has)) wrong.push(`${p.to}: read it again, because “${has}” is no longer in ${file}`)
  }
  expect(wrong).toEqual([])
})

it("knows a screen by its address", () => {
  const list = [{ to: "a", at: ["/selling/[app]"] }, { to: "b", at: ["/selling/[app]?see=offers"] }, { to: "c", at: ["/business/[place]/orders", "/business/[place]/orders/[part]"] }]
  expect(screenOf("/admin/collections/pages/12/versions")).toBe("/admin/collections/pages"); expect(screenOf("/business/sto_1/money/rules")).toBe("/business/[store]/money/rules")
  expect(["", "see=offers&offer=1", "see=terms"].map((q) => helpFor(list, "/selling/app_1", q))).toEqual(["a", "b", "a"])
  expect(helpFor(list, "/business/plc_1/orders/prt_2", "")).toBe("c"); expect(helpFor(list, "/business/sto_1/orders", "")).toBeUndefined()
})

const settings: Record<string, string> = { BACKEND_PARTS: "registry catalogue" }
let board: Awaited<ReturnType<typeof startDashboard>>, browser: Browser
beforeAll(async () => { board = await startDashboard(settings, true); browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] }) })
afterAll(async () => { await browser?.close(); await board?.stop() })

it("is nowhere while it is switched off", async () => {
  const me = await board.signIn(board.owner)
  for (const path of ["/help", "/help/store", "/help/store/people"]) expect((await me.go(path)).status, path).toBe(404)
  for (const path of ["/admin", "/business"]) expect(await (await me.go(path)).text(), path).not.toContain("help-link")
})

it("leads from a screen to its page, and opens without signing in", async () => {
  settings.BACKEND_PARTS = "registry catalogue opening delivery parts ledger goods profit receiving sellers joining help"; await board.nextDay()
  const me = await board.signIn(board.owner), c = await browser.newContext({ viewport: { width: 390, height: 800 } }), p = await c.newPage(), errors: string[] = []; p.on("pageerror", (e) => errors.push(e.message))
  for (const { to, title } of pages) {
    expect((await p.goto(`${ORIGIN}/help/${to}`))!.status(), to).toBe(200); expect(await p.getByRole("heading", { level: 1 }).innerText()).toBe(title)
    // No mark of the writer is left over.
    expect(await p.locator("main").innerText(), to).not.toMatch(/\*\*|\]\(|^#|\|/m)
    expect(await p.evaluate(() => document.documentElement.scrollWidth), to).toBeLessThanOrEqual(390)
    await p.evaluate(read("../node_modules/axe-core/axe.min.js"))
    expect(await p.evaluate(async () => (await (window as any).axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v: any) => `${v.id}: ${v.nodes[0].html}`)), to).toEqual([])
    if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/help-${to.replace("/", "-")}.png`, fullPage: true })
  }
  await p.goto(`${ORIGIN}/help`); expect(await p.locator(".help-list a").count()).toBe(pages.length); if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/help.png`, fullPage: true })
  expect((await p.goto(`${ORIGIN}/help/store/nothing`))!.status()).toBe(404)

  await c.addCookies([...me.jar].map(([name, value]) => ({ name, value, url: ORIGIN })))
  const leads = async (path: string, name: string) => { await p.goto(`${ORIGIN}${path}`); const link = p.getByRole("link", { name: new RegExp(`^${name}\\s+\\(new tab\\)$`)}); await link.waitFor({ timeout: 10_000 }); if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/from${path.replace(/\W+/g, "-")}.png` }); return link.getAttribute("href") }
  expect(await leads("/admin/people", "Help with this page")).toBe("/help/store/people")
  expect(await leads("/admin/people?see=shop", "Help with this page")).toBe("/help/store/close")
  expect(await leads("/admin/collections/reviews", "Help with this page")).toBe("/help/store/reviews")
  expect(await leads("/admin/access", "Help")).toBe("/help"); expect(await leads("/business", "Help")).toBe("/help"); expect(errors).toEqual([])
})

it("leaves out a page whose screens are switched off, and every way to it", async () => {
  settings.BACKEND_PARTS = "registry help"; await board.nextDay()
  const me = await board.signIn(board.owner), text = async (path: string) => (await me.go(path)).text()
  expect((await me.go("/help/store/sellers")).status).toBe(404); expect(await text("/help/store")).not.toContain("/help/store/sellers"); expect(await text("/help/store/close")).not.toContain('href="/help/store/products"')
})
