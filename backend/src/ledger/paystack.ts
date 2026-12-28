import { z } from "zod"

// Fields as Paystack's documentation shows them on 28 December 2026 (paystack.com/docs/api: transaction, refund). Not
// tried with a real account yet. Nothing about the customer is taken out of an answer.
const id = z.union([z.number(), z.string()]).transform(Number).pipe(z.int()), amount = z.union([z.number(), z.string().regex(/^\d+$/)]).transform(Number).pipe(z.int())
const nothing = (x: unknown) => (x && typeof x === "object" && Object.keys(x).length ? x : null)
const payment = z.object({
  id, reference: z.string(), status: z.string(), domain: z.string(), amount, currency: z.string(), fees: amount.nullish(),
  metadata: z.unknown(), split: z.preprocess(nothing, z.object({ shares: z.object({ subaccounts: z.array(z.object({ amount, subaccount_code: z.string() })).nullish(), integration: amount.nullish() }).nullish() }).nullable()).nullish(),
}).transform((t) => ({ id: t.id, reference: t.reference, status: t.status, test: t.domain !== "live", amount: t.amount, currency: t.currency, fee: t.fees ?? null, source: sourceOf(t.metadata),
  /** What it gave each receiving account. Null: the payment wasn't divided, or Paystack doesn't say. */
  shares: t.split?.shares?.subaccounts ? new Map(t.split.shares.subaccounts.map((s) => [s.subaccount_code, s.amount])) : null, main: t.split?.shares?.integration ?? null }))
const refund = z.object({ id, transaction: z.union([id, z.object({ id }).transform((t) => t.id)]), status: z.string(), amount })
export type PaystackPayment = z.output<typeof payment>
export type PaystackRefund = z.output<typeof refund>

function sourceOf(x: unknown): string | null {
  let m = x
  if (typeof m === "string") try { m = JSON.parse(m) } catch { return null }
  const s = m && typeof m === "object" ? (m as { source?: unknown }).source : null
  return typeof s === "string" ? s : null
}

const PAGE = 100, MOST_PAGES = 2000
/** Null without a key, and with a live key unless this server may touch real money. */
export function paystackNow(): Paystack | null {
  const key = process.env.PAYSTACK_SECRET_KEY
  if (!key || !/^sk_(test|live)_/.test(key)) return null
  if (key.startsWith("sk_live_") && process.env.LEDGER_LIVE !== "yes") return null
  return new Paystack(process.env.PAYSTACK_URL || "https://api.paystack.co", key)
}

/** The only calls to Paystack, and they only read. */
export class Paystack {
  constructor(private readonly url: string, private readonly key: string) {}
  get test() { return !this.key.startsWith("sk_live_") }

  private async ask(path: string, query: Record<string, string> = {}): Promise<unknown> {
    const answer = await fetch(`${this.url.replace(/\/+$/, "")}/${path}?${new URLSearchParams(query)}`, { headers: { authorization: `Bearer ${this.key}` }, redirect: "error", signal: AbortSignal.timeout(20_000) })
    if (answer.status === 404 || answer.status === 400) return null
    if (!answer.ok) throw new Error(`Paystack answered ${answer.status}`)
    return z.object({ data: z.unknown() }).parse(await answer.json()).data
  }
  private async *pages(path: string, query: Record<string, string>) {
    for (let page = 1; page <= MOST_PAGES; page++) {
      const rows = z.array(z.unknown()).parse(await this.ask(path, { ...query, perPage: String(PAGE), page: String(page) }))
      yield rows
      if (rows.length < PAGE) return
    }
    throw new Error("Paystack sends more pages than there can be")
  }

  /** Payments that succeeded, by when they were begun. */
  async *payments(from: Date, to: Date): AsyncGenerator<PaystackPayment> {
    for await (const rows of this.pages("transaction", { status: "success", from: from.toISOString(), to: to.toISOString() })) for (const r of rows) yield payment.parse(r)
  }
  /** Null when Paystack doesn't know it. */
  async payment(reference: string): Promise<PaystackPayment | null> { const found = await this.ask(`transaction/verify/${encodeURIComponent(reference)}`); return found ? payment.parse(found) : null }
  async *refunds(query: { from: Date; to: Date } | { payment: number }): AsyncGenerator<PaystackRefund> {
    const q: Record<string, string> = "payment" in query ? { transaction: String(query.payment) } : { from: query.from.toISOString(), to: query.to.toISOString() }
    for await (const rows of this.pages("refund", q)) for (const r of rows) yield refund.parse(r)
  }
}
