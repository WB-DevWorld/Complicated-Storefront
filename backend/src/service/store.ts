import { HttpException } from "@nestjs/common"
import type { Tx } from "../platform/index.js"
import type { Buyer, Channel, Kind, Missing, Stage, State, Step, TOPICS, WayBack } from "./shapes.js"

/** The rows of this area's tables, in the names that the dashboard's pages use. */
export type Request = {
  id: number; shop: string; ref: string; kind: Kind; topic: (typeof TOPICS)[number]; state: State; stage: Stage | null; agreedAt: Date | null; wayBack: WayBack | null; urgent: boolean
  name: string; email: string | null; phone: string | null; lang: string; country: string; product: string | null; productTitle: string | null; order: string | null; orderOwn: boolean; assigned: number | null
  waits: Date | null; firstAnswer: Date | null; closedAt: Date | null; helped: boolean | null
  wantId: number | null; missing: Missing | null; quantity: number | null; buyer: Buyer | null; place: string | null; neededBy: string | null; channel: Channel | null; told: Date | null; gone: boolean; createdAt: Date; updatedAt: Date
}
export type Message = { id: number; shop: string; requestId: number; from: "customer" | "staff" | "note"; words: string; who: string | null; mail: "waiting" | "sending" | "sent" | "failed" | null; same: string | null; createdAt: Date; updatedAt: Date }
export type Want = { id: number; shop: string; key: string | null; title: string; missing: Missing; handle: string | null; product: string | null; variant: string | null; code: string | null; sku: string | null; step: Step; expected: string | null; material: string | null; createdAt: Date; updatedAt: Date }
export const LINE_STATUS = ["new", "waiting", "in_stock", "on_order", "arrived", "told", "closed", "lost"] as const
export type LineStatus = (typeof LINE_STATUS)[number]
export type WantLine = { id: number; shop: string; wantId: number | null; ref: string; sku: string | null; asked: string; town: string | null; quantity: number; customers: number; needed: string | null; buying: string | null; status: LineStatus; fixed: boolean; material: string | null; due: string | null; problem: string | null; tried: Date | null }
type Tables = { requests: Request; request_messages: Message; wants: Want; want_lines: WantLine }

/** Said to a person or to the shop's server in these very words. */
export class Refused extends HttpException { constructor(status: number, readonly words: string) { super({ error: words }, status) } }
export function refuse(words: string, status = 400): never { throw new Refused(status, words) }

const snake = (name: string) => name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), camel = (name: string) => name.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
export const read = <T>(row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).map(([k, v]) => [camel(k), v])) as T
// Names of columns come from this area's own code, never from a request.
export async function find<K extends keyof Tables>(tx: Tx, table: K, where: string, values: unknown[] = []): Promise<Tables[K][]> { return (await tx.query(`select * from service.${table} where ${where}`, values)).map((r) => read<Tables[K]>(r)) }
export async function add<K extends keyof Tables>(tx: Tx, table: K, data: Partial<Tables[K]>): Promise<Tables[K]> {
  const all = Object.entries(data).filter(([, v]) => v !== undefined)
  const [row] = await tx.query(`insert into service.${table} (${all.map(([k]) => `"${snake(k)}"`).join(", ")}) values (${all.map((_, i) => `$${i + 1}`).join(", ")}) returning *`, all.map(([, v]) => v))
  return read(row!)
}
export async function change<K extends keyof Tables>(tx: Tx, table: K, id: number, data: Partial<Tables[K]>) {
  const all = Object.entries(data).filter(([, v]) => v !== undefined)
  await tx.query(`update service.${table} set ${[...all.map(([k], i) => `"${snake(k)}" = $${i + 2}`), ...(table === "want_lines" ? [] : ["updated_at = clock_timestamp()"])].join(", ")} where id = $1`, [id, ...all.map(([, v]) => v)])
}
/** Whoever names the same words waits until this transaction is over. */
export const inLine = (tx: Tx, words: string) => tx.query("select pg_advisory_xact_lock(hashtextextended($1, 1))", [words])
export const wishes = (shop: string) => `wants|${shop}`, talking = (shop: string, ref: string) => `request|${shop}|${ref}`

/** Who asks, as the dashboard knows them. It has checked that they may. */
export type Person = { id: number; name: string }
/** One line of history, in the change's own transaction. It never names a customer. */
export const note = (tx: Tx, shop: string, person: Person | null, what: "request" | "want", words: string) => tx.query("insert into service.history (shop, staff, who, what, words) values ($1, $2, $3, $4, $5)", [shop, person?.id ?? null, person?.name ?? null, what, words])

export const byRef = async (tx: Tx, shop: string, ref: string) => (await find(tx, "requests", "shop = $1 and ref = $2", [shop, ref]))[0]
export const messagesOf = (tx: Tx, request: number) => find(tx, "request_messages", "request_id = $1 order by id", [request])
/** The same person, whichever way the number was typed. */
export const personOf = (r: Pick<Request, "email" | "phone">) => r.email ?? (r.phone ?? "").replace(/\D/g, "")
