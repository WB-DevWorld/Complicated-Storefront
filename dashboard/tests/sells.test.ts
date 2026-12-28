// What sells, on the pages for the people of a business: one for a store and one for each seller in it, and nobody sees another's.
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "registry goods" }
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`, store = `sto_${uuid(1)}`, pots = `plc_${uuid(1)}`, cloth = `plc_${uuid(2)}`, biz = (n: number) => `biz_${uuid(n)}`
let board: Awaited<ReturnType<typeof startDashboard>>, host: Caller, ama: Caller, clerk: Caller, packer: Caller, browser: Browser
const sql = (line: string) => board.back!.sql(line)
const read = async (c: Caller, path: string) => { const a = await c.go(path), html = await a.text(); return { status: a.status, words: html.replaceAll("<!-- -->", "").replace(/<(script|head)\b.*?<\/\1>/gs, "").replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replaceAll("\u00a0", " ").replace(/\s+/g, " ") } }
const sold = (n: number, place: string, business: string, product: string, title: string, pieces: number, goods: number) => sql(`insert into parts.orders (id, number, business, store, currency, total, test, placed_at) values ('o${n}', ${n}, '${biz(1)}', '${store}', 'GHS', ${goods}, false, now() - interval '2 days');
  insert into parts.parts (id, business, host, store, place, order_id, currency, placed_at, paid_at, test, goods, goods_tax, delivery, delivery_tax, state, return_days) values ('prt_${uuid(n)}', '${business}', '${biz(1)}', '${store}', '${place}', 'o${n}', 'GHS', now() - interval '2 days', now(), false, ${goods}, 0, 0, 0, 'ready', 14);
  insert into parts.lines (id, part, business, host, store, place, product, variant, title, pieces, total, tax) values ('l${n}', 'prt_${uuid(n)}', '${business}', '${biz(1)}', '${store}', '${place}', '${product}', '${product}_one', '${title}', ${pieces}, ${goods}, 0)`)
const kind = (product: string, title: string, available: number) => sql(`insert into stock.variants values ('sc_host', '${product}', '${product}_one', '${title}', '${product}', true, now() - interval '400 days', '{}', 'One size', null, true, false, true, ${available}, current_date - 60, true)`)

beforeAll(async () => {
  board = await startDashboard(settings, true); browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  sql(`insert into registry.businesses (id, name, country) values ('${biz(1)}', 'Host Ltd', 'GH'), ('${biz(2)}', 'Pots Ltd', 'GH'), ('${biz(3)}', 'Cloth Ltd', 'GH');
    insert into registry.stores (id, business, key, name, kind, status) values ('${store}', '${biz(1)}', 'host-market', 'Host market', 'marketplace', 'open');
    insert into registry.places (id, store, host, business, name, handle, status) values ('${pots}', '${store}', '${biz(1)}', '${biz(2)}', 'Clay Pots', 'clay-pots', 'active'), ('${cloth}', '${store}', '${biz(1)}', '${biz(3)}', 'Fine Cloth', 'fine-cloth', 'active');
    insert into registry.names (system, kind, theirs, business, store) values ('medusa', 'sales_channel', 'sc_host', '${biz(1)}', '${store}')`)
  const joins = async (name: string, business: string, place: string | null, rights: string[] | null) => { const person = board.lobby.person(name); sql(`insert into registry.people (person, business, place, owner, rights, given_by) values ('${person.id}', '${business}', ${place ? `'${place}'` : "null"}, ${!rights}, '{${(rights ?? []).join(",")}}', 'test')`); return board.signIn(person) }
  host = await joins("Efua Host", biz(1), null, null); ama = await joins("Ama Pots", biz(2), null, null); clerk = await joins("Yaw Clerk", biz(2), pots, ["reports.see"]); packer = await joins("Kojo Packer", biz(2), pots, ["orders.see"])
})
afterAll(async () => { await browser?.close(); await board?.stop() })

it("says that nothing is known yet instead of nothing sold", async () => {
  const { status, words } = await read(ama, `/business/${pots}/sells`); expect(status).toBe(200); expect(words).toContain("What you sell in Host market"); expect(words).toContain("were not read so far"); expect(words).not.toContain("Nothing sold")
})

it("shows a seller their own goods on a phone, and the store everybody's", async () => {
  sql("insert into parts.reach (complete_at) values (now()); insert into stock.channels (channel, read_at) values ('sc_host', now()); insert into stock.days values ('sc_host', current_date - 1); insert into stock.out_days values ('sc_host', 'prod_bowl_one', current_date - 1)")
  sql(`insert into engine.links (kind, id, business, medusa, version) values ('version', 'v1', '${biz(2)}', 'prod_pot_one', 1), ('version', 'v2', '${biz(2)}', 'prod_bowl_one', 1), ('version', 'v3', '${biz(2)}', 'prod_jug_one', 1), ('version', 'v4', '${biz(3)}', 'prod_silk_one', 1)`)
  kind("prod_pot", "Red clay pot", 40); kind("prod_bowl", "Deep bowl", 0); kind("prod_jug", "Old jug", 9); kind("prod_silk", "Blue silk", 5)
  sold(1, pots, biz(2), "prod_pot", "Red clay pot", 12, 123_400); sold(2, pots, biz(2), "prod_bowl", "Deep bowl", 1, 5000); sold(3, cloth, biz(3), "prod_silk", "Blue silk", 30, 777_700)
  const x = await browser.newContext({ viewport: { width: 360, height: 740 } }); await x.addCookies([...ama.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); const p = await x.newPage()
  await p.goto(`${ORIGIN}/business`); await p.getByRole("link", { name: "Pots Ltd" }).first().waitFor(); await p.goto(`${ORIGIN}/business/${pots}`); await p.getByRole("link", { name: "What sells" }).click(); await p.getByRole("heading", { name: "What you sell in Host market" }).waitFor()
  await p.getByText(/brought GHS\s1,234\.00/).waitFor(); await p.getByText("12 pieces").waitFor(); await p.getByText("All of it. Without stock on 1 of 1 days that we looked").waitFor(); await p.getByText("9 pieces in stock").waitFor()
  expect(await p.content()).not.toMatch(/silk|Cloth|7,777/); expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360); if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/sells.png`, fullPage: true })
  await p.getByRole("link", { name: "Last 7 days" }).click(); await p.locator('a[aria-current="page"]', { hasText: "Last 7 days" }).waitFor(); await x.close()
  const all = (await read(host, `/business/${store}/sells`)).words; for (const words of ["What sells in Host market", "Blue silk", "Red clay pot", "30 pieces"]) expect(all).toContain(words)
})

it("shows amounts only with the right to see money, and another's page to nobody", async () => {
  const seen = (await read(clerk, `/business/${pots}/sells`)).words; expect(seen).toContain("Red clay pot"); expect(seen).not.toMatch(/GHS|brought/); expect((await read(clerk, "/business")).words).toContain("What sells")
  const refused = await read(packer, `/business/${pots}/sells`); expect(refused.words).toContain("You may not do this"); expect(refused.words).not.toContain("Red clay pot"); expect((await read(packer, "/business")).words).not.toContain("What sells")
  for (const [c, path] of [[ama, cloth], [ama, store], [clerk, cloth], [host, biz(1)], [host, "sto_x"]] as const) expect((await read(c, `/business/${path}/sells`)).status, path).toBe(404)
  expect(await (await fetch(`${ORIGIN}/business/${pots}/sells`)).text()).not.toMatch(/Host market|clay pot/i)
})

it("says so while the back end is away, and is gone when switched off", async () => {
  // An open connection of the browser would keep the servers from stopping.
  await browser.close()
  await board.back!.away(); expect((await read(ama, `/business/${pots}/sells`)).words).toContain("The numbers can't be reached right now")
  await board.back!.starts(); settings.BACKEND_PARTS = "registry"; await board.nextDay()
  expect((await read(ama, `/business/${pots}/sells`)).status).toBe(404); expect((await read(ama, "/business")).words).not.toContain("What sells")
})
