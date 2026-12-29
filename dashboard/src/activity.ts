import { sql } from "@payloadcms/db-postgres"
import type { Endpoint, Payload, Where } from "payload"
import { type Id, sees } from "./access"
import { note } from "./history"
import { cell } from "./orders"

/** Finding something in one shop's history: by kind, person, time and words. For the page and for the file, so that both show the same lines. */
export const KINDS = {
  public: ["Publishing", ["published", "unpublished", "deleted"]],
  people: ["People, roles and invitations", ["staff", "role", "invited", "withdrawn"]],
  customers: ["Looking at orders and customers", ["saw order", "saw customers", "saw download", "saw request"]],
  requests: ["Customers' questions, wishes and returns", ["request", "want"]],
  reviews: ["Reviews", ["review"]],
  offers: ["What other businesses sell here", ["offers"]],
  sellers: ["Sellers, and who asks to join", ["sellers", "joining"]],
  shop: ["The shop, its domains and its data", ["closed", "opened", "domain", "access", "referrals", "spending", "brand", "export", "activity"]],
} as const satisfies Record<string, readonly [name: string, what: readonly string[]]>
export type Kind = keyof typeof KINDS
export const DAYS = { 7: "7 days", 30: "30 days", 90: "90 days", 365: "A year", 0: "All time" } as const
const PER_PAGE = 50, MOST = 20_000

export type Asked = { kind: Kind | null; person: number | null; days: number; words: string; page: number }
/** What an address asks for. Anything it can't mean is left out. */
export function wanted(get: (name: string) => unknown): Asked {
  const one = (name: string) => { const x = [get(name)].flat()[0]; return typeof x === "string" ? x : "" }, number = (x: string) => (/^\d{1,9}$/.test(x) ? Number(x) : null)
  const kind = one("kind"), days = number(one("days"))
  return { kind: Object.hasOwn(KINDS, kind) ? kind as Kind : null, person: number(one("by")), days: days !== null && days in DAYS ? days : 30, words: one("words").trim().slice(0, 100), page: Math.min(Math.max(number(one("page")) ?? 1, 1), 1000) }
}
/** The same as an address, without what is the ordinary choice. */
export const inAddress = ({ kind, person, days, words, page }: Asked) => new URLSearchParams([["kind", kind ?? ""], ["by", String(person ?? "")], ["days", days === 30 ? "" : String(days)], ["words", words], ["page", page > 1 ? String(page) : ""]].filter(([, x]) => x) as [string, string][]).toString()

const where = (shop: Id, { kind, person, days, words }: Asked): Where => ({ and: [{ shop: { equals: shop } }, ...(kind ? [{ what: { in: [...KINDS[kind][1]] } }] : []), ...(person ? [{ staff: { equals: person } }] : []),
  ...(days ? [{ createdAt: { greater_than: new Date(Date.now() - days * 86_400_000).toISOString() } }] : []), ...(words ? [{ or: [{ words: { contains: words } }, { who: { contains: words } }] }] : [])] })
/** Whoever calls this has asked for `history.see` first. */
export const activityOf = (payload: Payload, shop: Id, asked: Asked) => payload.find({ collection: "history", where: where(shop, asked), sort: "-createdAt", limit: PER_PAGE, page: asked.page, depth: 0, overrideAccess: true })

type Db = { execute: (query: unknown) => Promise<{ rows: Record<string, unknown>[] }> }
/** When each person last did something in this shop that writes a line. Only of this shop: what they do elsewhere is nobody's business here. */
export async function lastDid(payload: Payload, shop: number): Promise<Map<number, string>> {
  const { rows } = await (payload.db as unknown as { drizzle: Db }).drizzle.execute(sql`select staff_id, max(created_at) as at from history where shop_id = ${shop} and staff_id is not null group by staff_id`)
  return new Map(rows.map((r) => [Number(r.staff_id), new Date(r.at as string).toISOString()]))
}

export const activitySheet: Endpoint = { path: "/:id/activity.csv", method: "get", handler: async (req) => {
  const { payload, user } = req, shop = Number(req.routeParams?.id)
  if (!user) return new Response(null, { status: 401 })
  if (!Number.isSafeInteger(shop) || !sees(user, shop, "history.see")) return new Response(null, { status: 404 })
  const asked = wanted((name) => req.searchParams.get(name))
  const { docs } = await payload.find({ collection: "history", where: where(shop, asked), sort: "-createdAt", limit: MOST, depth: 0, overrideAccess: true })
  await note(req, { shop, what: "activity", words: "Downloaded the list of who did what" })
  const lines = [["Time (UTC)", "Who", "What happened", "Kind"], ...docs.map((l) => [l.createdAt.slice(0, 19).replace("T", " "), l.who, l.words, l.what])]
  return new Response(`\uFEFF${lines.map((l) => l.map(cell).join(",")).join("\r\n")}\r\n`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="activity-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "private, no-store" } })
} }
