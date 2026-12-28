import type { z } from "zod"
import { type Ask, ASKS, type Compare, foundShape, type Good, offersShape, turnsShape } from "@/settings/all-stores"
import { brandHandle, brandOf, numbersOf, specificationsOf } from "./catalogue"
import { anyStorefront, live, type Storefront, storefronts } from "./config"
import { openCountries } from "./countries"
import { call, isAvailable, ownWords, type Product, realPrice, type Region, regions, sale } from "./medusa"
import { sellerFor } from "./seller"

/**
 * The search over all stores. This server hands the public goods of the stores that take part to the dashboard, whose
 * back end keeps them in one index, and asks it for the pages under /shops. Off unless this server has a dashboard and
 * that dashboard has a back end for it. How it works: docs/architecture/SEARCH-ALL-STORES.md.
 */
const EVERY = 60_000, OFF = 10 * 60_000, PATIENCE = 5_000, PIECE = 20_000, PAGE = 200
// On globalThis, because Next.js bundles the start of the server and the pages apart.
const state = ((globalThis as { __allStores?: { on: boolean; said?: string } }).__allStores ??= { on: false })
const settings = () => ({ url: process.env.SETTINGS_URL, key: process.env.SETTINGS_KEY })

/** Whether this shop has the pages that search the others. */
export const searchesAll = (shop: Storefront) => Boolean(shop.access?.showsOthers) && state.on
/** Whose goods stand in the index: stores that others may name, and those that search the others and so find their own goods there too. */
export const takesPart = (s: Storefront) => !s.preview && !s.closed && Boolean(s.access?.found || s.access?.showsOthers)

class Off extends Error {}
/** This store's reading was given to another server. */
class Taken extends Error {}
async function ask(what: Ask, body: unknown, patience = PATIENCE): Promise<unknown> {
  const { url, key } = settings()
  if (!url || !key) throw new Off()
  const answer = await fetch(new URL(`/all-stores/${what}`, url), { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(patience), headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(ASKS[what].parse(body)) })
  if (answer.status === 404) throw new Off()
  if (answer.status === 409) throw new Taken()
  if (!answer.ok) throw new Error(`the dashboard answered ${answer.status} to ${what}`)
  return answer.status === 204 ? undefined : answer.json()
}

/** Null when it can't answer now. A page then says so, and the rest of the shop goes on. */
async function orNothing<T>(work: () => Promise<T>): Promise<T | null> {
  try { return await work() } catch (error) {
    if (!(error instanceof Off)) console.error(JSON.stringify({ event: "all_stores_silent", reason: (error as Error).name }))
    return null
  }
}
export const searchAll = (x: z.input<(typeof ASKS)["search"]>) => orNothing(async () => foundShape.parse(await ask("search", x)))
export const offersOf = (x: Compare) => orNothing(async () => offersShape.parse(await ask("compare", x)).offers)

const cut = (list: (string | null | undefined)[], most: number, long: number) => [...new Set(list.flatMap((x) => { const w = x?.trim().slice(0, long); return w ? [w] : [] }))].slice(0, most)
/** What every shopper may see of a product in this store and money. Null: it isn't sold here. */
export function goodOf(s: Storefront, currency: string, p: Product): Good | null {
  const kinds = p.variants.filter((v) => sellerFor(s, currency, p, v).sold)
  if (!kinds.length || !p.title.trim()) return null
  const priced = kinds.flatMap((v) => { const price = realPrice(v.calculated_price)?.calculated_amount; return price === undefined ? [] : [{ v, price }] }), there = priced.filter(({ v }) => isAvailable(v))
  const [low] = (there.length ? there : priced).sort((a, b) => a.price - b.price), seller = sellerFor(s, currency, p, low?.v ?? kinds[0]).name
  const facts = specificationsOf(p), rows = Array.isArray(p.metadata?.cetech_local_texts) ? p.metadata.cetech_local_texts as ({ text?: { title?: unknown } } | null)[] : []
  const names = rows.flatMap((r) => (typeof r?.text?.title === "string" ? [r.text.title] : [])), slug = seller ? brandHandle(seller).slice(0, 100) : ""
  return {
    item: p.id, handle: p.handle, title: p.title.trim().slice(0, 500), brand: brandOf(p)?.slice(0, 500), picture: p.thumbnail && p.thumbnail.length <= 2000 && /^https?:\/\//.test(p.thumbnail) && URL.canParse(p.thumbnail) ? p.thumbnail : undefined,
    codes: cut([p.external_id, ...kinds.flatMap(numbersOf)], 200, 100), more: cut([...names, ...(p.categories ?? []).map((c) => c.name), ...kinds.map((v) => v.title), ...facts.flatMap((f) => (f.value === "true" ? f.name : f.value === "false" ? [] : f.value))], 200, 500),
    ...(seller && slug ? { seller: { name: slug, title: seller.slice(0, 500) } } : {}),
    price: low?.price, was: sale(low?.v)?.was, from: new Set((there.length ? there : priced).map((x) => x.price)).size > 1, inStock: there.length > 0,
  }
}

/**
 * In which money each country sees this store's prices, as `market` decides it for a page. Two regions with the same money
 * can have different prices, and the index holds one for each money: the region with most countries speaks for it, and the
 * countries of the other one don't find this store.
 */
export function pricedIn(s: Storefront, list: Region[]) {
  const by = new Map<string, Region>()
  for (const r of [...list].sort((a, b) => b.countries.length - a.countries.length || (a.id < b.id ? -1 : 1))) if (!by.has(r.currency_code)) by.set(r.currency_code, r)
  const of = (c?: string) => list.find((r) => r.countries.some((x) => x.iso_2 === c)), usual = of(s.priceCountry)
  const sold = openCountries(s, "en").flatMap(({ code }) => { const r = of(code) ?? usual; return r && by.get(r.currency_code) === r ? [{ country: code, currency: r.currency_code }] : [] })
  return { sold, regions: [...by.values()].filter((r) => sold.some((x) => x.currency === r.currency_code)) }
}

/** Reads one store from Medusa page by page and hands each page over. No more than a page is held at a time. */
async function read(s: Storefront, turn: string) {
  const own = ownWords(s), { sold, regions: all } = pricedIn(s, await regions(s))
  const fields = "id,title,handle,thumbnail,external_id,+metadata,*categories,*variants,*variants.calculated_price,+variants.inventory_quantity"
  for (const region of all) for (let offset = 0, count = 1; offset < count; offset += PAGE) {
    const got = await call<{ products: Product[]; count: number }>(s, `/store/products?${new URLSearchParams({ region_id: region.id, limit: String(PAGE), offset: String(offset), order: "id", fields })}`)
    count = got.count
    const goods = got.products.flatMap((p) => goodOf(s, region.currency_code, own(p)) ?? [])
    if (goods.length) await ask("goods", { store: s.id, turn, currency: region.currency_code, goods }, PIECE)
  }
  await ask("done", { store: s.id, turn, sold }, PIECE)
}

const say = (reason: string | undefined) => { if (reason && reason !== state.said) console.error(JSON.stringify({ event: "all_stores_not_read", reason })); state.said = reason }
/** By name: those in memory, and where shops are loaded one at a time, also those that the dashboard says want to be found. */
const taking = () => [...new Set([...storefronts().filter(takesPart).map((s) => s.id), ...(live.each?.known() ?? []).filter((s) => s.found && !s.closed).map((s) => s.id)])]
/** Reads the stores whose turn it is. Several servers share the work: the back end gives each store to one of them. */
export async function round() {
  const stores = taking()
  if (!stores.length) { state.on = false; return }
  try {
    const { turns } = turnsShape.parse(await ask("turn", { stores }))
    state.on = true
    let fault: string | undefined
    for (const { store, turn } of turns) {
      const s = stores.includes(store) ? await anyStorefront(store).catch(() => undefined) : undefined
      // One store whose Medusa is away doesn't hold back the others. What was read of it stays.
      if (s && takesPart(s)) await read(s, turn).catch((error: Error) => { if (!(error instanceof Taken)) fault = `${store}: ${error.message.slice(0, 300)}` })
    }
    say(fault)
  } catch (error) {
    if (error instanceof Off) state.on = false
    else say((error as Error).message.slice(0, 300))
  }
}
export function followStores() {
  if (!settings().url || !settings().key) return
  const next = () => void setTimeout(() => void round().finally(next), state.on || !taking().length ? EVERY : OFF).unref()
  void round().finally(next)
}
