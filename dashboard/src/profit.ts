import { countries } from "countries-list"
import type { Endpoint, Payload, PayloadRequest } from "payload"
import { CAMPAIGN_WORD } from "@/settings/campaigns"
import { may } from "./access"
import { Away, askBackend, backendOf, told } from "./backend"
import { note } from "./history"
import { Say, type Shop, shopOf } from "./orders"
import type { Permission } from "./permissions"
import { atOnce, sent } from "./together"

/**
 * What a shop sold, what brought it, and what campaigns cost (docs/architecture/BACK-END.md). The back end counts and
 * keeps it. This file asks who may, and finds the shop's sales channel. Off until BACKEND_PARTS names `profit`.
 */
export const reportsOn = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("profit") && backendOf() !== null
/** Whoever may stop a referral code decides what brings customers, so they also write down what it cost. Seeing the page takes `reports.see`. */
export const WRITES: Permission = "referrals.manage"

type Named = { source: string; medium: string | null; name: string | null }
export type Credit = ({ kind: "campaign" } & Named) | { kind: "partner"; code: string } | { kind: "none" }
export type Cost = "goods" | "payment" | "packing" | "delivery" | "commission" | "spent"
/** Amounts are whole minor units. Null: not known, or not for this person. */
type Line = { credit: Credit; orders: number; generated: number | null; beforeMarketing: number | null; spent: number | null; profit: number | null; spentPerOrder: number | null }
export type Report = { currency: string; orders: { counted: number; unpaid: number; cancelled: number; paidBack: number; test: number; perhapsTest: number }
  generated: number | null; attributed: number | null; beforeMarketing: number | null; spent: number | null; profit: number | null; missing: Partial<Record<Cost, number>>; lines: Line[] }
/** `ordersUntil`: all orders placed before then are surely in the report. Null: nobody can tell. */
type Overview = { ordersUntil: string | null; complete: boolean; reports: Report[] }
export type Written = Named & { id: string; firstDay: string; lastDay: string; currency: string; amount: number; by: string; at: string; takenBackBy: string | null; takenBackAt: string | null }

const DAY = 86_400_000, day = (ago: number) => new Date(Date.now() - ago * DAY).toISOString().slice(0, 10)
const AWAY = "The numbers can't be reached right now. Try again in a few minutes, and look first whether your last change is there."
export async function ask<T>(what: string, body: object): Promise<T> {
  try { return await askBackend<T>(what, body) } catch (error) {
    if (!(error instanceof Away)) throw error
    if (error.words) throw new Say(error.status, error.words)
    console.error(JSON.stringify({ event: "profit_away", reason: told(error) }))
    throw new Say(503, AWAY)
  }
}
/** Spending is kept by channel, so with two shops in one nobody could say whose it is, and each would see the other's. */
export async function shopFor(payload: Payload, user: unknown, id: number): Promise<Shop> {
  const shop = await shopOf(payload, user, id, "reports.see")
  if (shop.shared) throw new Say(409, "This shop shares its sales channel in Medusa with another shop, so its sales and costs can't be told apart. The platform owner gives it a channel of its own under Connections.")
  return shop
}

/** Amounts of orders are only for whoever may see them, as on the pages of orders. How many, and what a campaign cost, stays. */
const hidden = (r: Report): Report => ({ ...r, generated: null, attributed: null, beforeMarketing: null, profit: null, lines: r.lines.map((l) => ({ ...l, generated: null, beforeMarketing: null, profit: null })) })
/** The last so many whole days. Today isn't over, so it isn't in them. */
export async function reportOf(shop: Shop, days: number) {
  const from = day(days), before = day(0)
  const [found, written] = await Promise.all([ask<Overview>("insight/profit", { channel: shop.channel, shop: shop.key, from, before }), ask<{ entries: Written[]; more: boolean }>("marketing/spending/list", { channel: shop.channel })])
  return { ...found, reports: shop.money ? found.reports : found.reports.map(hidden), from, last: day(1), written }
}

// ---- What a campaign cost ----
const decimals = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits!
export const major = (minor: number, currency: string) => minor / 10 ** decimals(currency)
export const campaignName = (c: Named) => [c.source, c.medium, c.name].filter(Boolean).join(" / ")
/** The money of the countries where the shop sells, and that of its orders and entries. */
export const currenciesOf = (sells: string[], seen: string[]) => [...new Set([...sells.flatMap((c) => countries[c.toUpperCase() as keyof typeof countries]?.currency[0] ?? []), ...seen])]

const text = (x: unknown) => (typeof x === "string" ? x.trim() : "")
const isDay = (x: string) => /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().startsWith(x)
function word(x: unknown, what: string): string | null {
  const w = text(x).toLowerCase().replace(/\s+/g, "_")
  if (!w) return null
  if (!CAMPAIGN_WORD.test(w)) throw new Say(400, `${what} doesn't fit. Use letters without accents, digits, dots, _ and -, 40 at most. No email address and no phone number.`)
  return w
}
/** What the form sent, or words for whoever filled it in. The back end checks it again. */
function entryIn(body: Record<string, unknown>) {
  const id = text(body.id), source = word(body.source, "Where the link stands"), medium = word(body.medium, "The kind of link"), name = word(body.name, "The campaign's name")
  const firstDay = text(body.firstDay), lastDay = text(body.lastDay), currency = text(body.currency).toUpperCase(), typed = text(body.amount)
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) throw new Say(400, "Load the page again, and write it down once more.")
  if (!source) throw new Say(400, "Say where the link stands, such as facebook.")
  if (!isDay(firstDay) || !isDay(lastDay)) throw new Say(400, "Choose the first and the last day.")
  const days = (Date.parse(lastDay) - Date.parse(firstDay)) / DAY
  if (days < 0) throw new Say(400, "The last day comes before the first.")
  if (days >= 366) throw new Say(400, "One entry is for a year at most.")
  if (!Intl.supportedValuesOf("currency").includes(currency)) throw new Say(400, "Choose the currency.")
  // Never a guess: 1,50 is one and a half to some, and a hundred and fifty to others.
  const [, whole, part = ""] = /^(\d{1,10})(?:\.(\d+))?$/.exec(typed) ?? [], places = decimals(currency)
  if (!whole || part.length > places) throw new Say(400, `Write the amount in digits, with a point before the smaller coins${places ? `, such as 1250.${"5".padEnd(places, "0")}` : ""}. A campaign that cost nothing is 0.`)
  return { id, source, medium, name, firstDay, lastDay, currency, amount: Number(whole + part.padEnd(places, "0")) }
}

const said = (e: Pick<Written, "id" | "source" | "medium" | "name" | "firstDay" | "lastDay" | "currency" | "amount">) =>
  `${e.currency} ${major(e.amount, e.currency).toFixed(decimals(e.currency))} spent on ${campaignName(e)}, ${e.firstDay} to ${e.lastDay} (entry ${e.id.slice(0, 8)})`
/** Changes it there, and writes the line here once, also when an answer got lost and somebody presses again. */
const change = (req: PayloadRequest, shop: Shop, id: string, work: () => Promise<string>) => atOnce(req.payload, async () => {
  const words = await work()
  if (!(await req.payload.count({ collection: "history", overrideAccess: true, req, where: { and: [{ shop: { equals: shop.id } }, { what: { equals: "spending" } }, { words: { equals: words } }] } })).totalDocs) await note(req, { shop: shop.id, what: "spending", words })
}, req, `spending ${id}`)

/** Over the web: /api/shops/<number>/spending. An entry is written down or taken back, and never changed. */
export const spendingEndpoint: Endpoint = { path: "/:id/spending", method: "post", handler: async (req) => {
  const answer = (status: number, body: object) => Response.json(body, { status, headers: { "cache-control": "private, no-store" } })
  try {
    if (!reportsOn()) throw new Say(404, "Not found")
    const shop = await shopFor(req.payload, req.user, Number(req.routeParams?.id))
    if (!may(req.user, shop.id, WRITES)) throw new Say(403, "You may look at this, but not write down what campaigns cost. Ask whoever runs the shop.")
    const body = await sent(req), by = String(req.user!.id)
    if (body.do === "write") {
      const entry = entryIn(body)
      await change(req, shop, entry.id, async () => { await ask("marketing/spending/write", { ...entry, channel: shop.channel, by }); return `Wrote down ${said(entry)}` })
    } else if (body.do === "take-back" && /^[0-9a-f-]{36}$/.test(text(body.entry))) {
      const id = text(body.entry)
      await change(req, shop, id, async () => `Took back ${said(await ask<Written>("marketing/spending/take-back", { channel: shop.channel, id, by }))}`)
    } else throw new Say(400, "Nothing we can read came with this")
    return answer(200, { done: true })
  } catch (error) {
    if (!(error instanceof Say)) throw error
    return answer(error.status, { errors: [{ message: error.message }] })
  }
} }
