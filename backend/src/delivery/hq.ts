import { Injectable } from "@nestjs/common"
import { createHmac } from "node:crypto"
import { z } from "zod"

export const ENDED = ["delivered", "collected", "returned_to_origin", "cancelled"] as const
export const STATUSES = ["packed", "ready_for_collection", "handed_to_courier", "out_for_delivery", "failed_attempt", ...ENDED] as const
export type Status = (typeof STATUSES)[number]
export type Destination = { country: string; region?: string; town?: string; postcode?: string }
export type QuoteLine = { line_key: string; product_code: string; quantity: number; fulfilment_choice: "delivery" | "store_pickup" }

/** Delivery HQ understood and says no. Asking the same again would change nothing. `code` is its own word for why. */
export class HqNo extends Error { constructor(readonly code: string) { super(`Delivery HQ said no: ${code}`) } }

const money = z.object({ amount: z.string().regex(/^\d+(\.\d+)?$/), currency: z.string() }), time = z.string().refine((x) => !Number.isNaN(Date.parse(x)))
const quote = z.object({ quote_id: z.string().min(1), payable: z.boolean(), currency: z.string(), cart_hash: z.string().min(1), total: money, groups: z.array(z.object({ group_id: z.string().min(1), line_keys: z.array(z.string()) })), unpriced_lines: z.array(z.object({ line_key: z.string(), reason: z.string() })).nullish() })
const record = z.object({ record_id: z.string().min(1), quote_id: z.string(), groups_status: z.array(z.object({ group_id: z.string(), status: z.enum(STATUSES), at: time, needs_attention: z.boolean().nullish(),
  // Not in the contract yet. We asked for them, and take them when they come.
  courier: z.string().max(200).nullish(), tracking_url: z.string().max(1000).nullish() })) })
const confirmed = z.object({ record_id: z.string().min(1), mismatches: z.array(z.string()) })
export type HqRecord = z.infer<typeof record>

const PATIENCE = 8000
type Role = "SHOP" | "BRIDGE"

/**
 * The Delivery Engine's central service, by its contract 0.2 (docs/architecture/DELIVERIES.md). It gives one right to a
 * key, so there are two: one asks for prices and books, the other reads what became of it and cancels.
 */
@Injectable()
export class Hq {
  async quote(x: { channel: string; currency: string; destination: Destination; lines: QuoteLine[] }) { return quote.parse(await this.ask("SHOP", "POST", "/quotes", x)) }
  /** Asked again for the same trip and the same quote it gives the same answer. */
  async confirm(id: string, x: { channel: string; store_order_id: string; charged_total: { amount: string; currency: string }; cart_hash: string }) { return confirmed.parse(await this.ask("SHOP", "POST", `/quotes/${encodeURIComponent(id)}/confirm`, x)) }
  /** Null when it has no such record. */
  async record(channel: string, trip: string): Promise<HqRecord | null> {
    try { return record.parse(await this.ask("BRIDGE", "GET", `/records/${encodeURIComponent(channel)}/${encodeURIComponent(trip)}`)) } catch (error) { if (error instanceof HqNo && ["record_unknown", "not_found"].includes(error.code)) return null; throw error }
  }
  /** The same `event_id` again is passed over there. */
  async say(id: string, x: { event_id: string; group_id: string; status: Status; at: string; note?: string }) { await this.ask("BRIDGE", "POST", `/records/${encodeURIComponent(id)}/events`, x) }

  private async ask(role: Role, method: "GET" | "POST", path: string, x?: object): Promise<unknown> {
    const { DELIVERY_HQ_URL: url, [`DELIVERY_HQ_${role}_KEY`]: key, [`DELIVERY_HQ_${role}_SECRET`]: secret } = process.env
    if (!url || !key || !secret) throw new Error(`DELIVERY_HQ_URL, DELIVERY_HQ_${role}_KEY or DELIVERY_HQ_${role}_SECRET is missing`)
    const body = x ? JSON.stringify(x) : "", at = String(Math.floor(Date.now() / 1000)), signature = createHmac("sha256", secret).update(`${at}\n${method}\n${path}\n${body}`).digest("base64")
    const answer = await fetch(url.replace(/\/+$/, "") + path, { method, redirect: "error", signal: AbortSignal.timeout(PATIENCE), headers: { authorization: `Bearer ${key}`, "x-hq-timestamp": at, "x-hq-signature": signature, ...(x ? { "content-type": "application/json" } : {}) }, ...(x ? { body } : {}) })
    if (answer.ok) return answer.json()
    const said = z.object({ code: z.string().regex(/^[a-z_]{1,40}$/) }).safeParse(await answer.json().catch(() => null)), code = said.success ? said.data.code : null
    // Our keys, the clock, a pause and a rush are repaired or pass. An answer without its code isn't from HQ at all.
    if (code && [400, 404, 409, 422].includes(answer.status) && !["stale_timestamp", "stale_masters"].includes(code)) throw new HqNo(code)
    throw new Error(`Delivery HQ answered ${answer.status}${code ? ` ${code}` : ""}`)
  }
}
