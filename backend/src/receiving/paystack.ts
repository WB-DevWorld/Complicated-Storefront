import { Injectable } from "@nestjs/common"
import { z } from "zod"
import { refuse } from "../platform/index.js"

export type Way = "bank" | "mobile_money"
export type Bank = { code: string; name: string; way: Way }
const PATIENCE = 15_000, DAY = 86_400_000
const AWAY = "The payment service doesn't answer. Nothing was changed. Try again in a few minutes."
/** Paystack's own words for the kinds of places that money can go to in Ghana. */
const WAYS: Record<string, Way> = { ghipss: "bank", mobile_money: "mobile_money" }
const banks = z.array(z.object({ code: z.string(), name: z.string(), type: z.string().nullish(), active: z.boolean().nullish() }))
const made = z.object({ id: z.union([z.number(), z.string()]), subaccount_code: z.string().startsWith("ACCT_") })

/** RECEIVING_KEY, or nothing. A real key counts only with RECEIVING_LIVE=yes, so that no real account is made by mistake. */
export function keyNow(): { key: string; test: boolean } | null {
  const key = (process.env.RECEIVING_KEY ?? "").trim()
  if (/^sk_test_\w+$/.test(key)) return { key, test: true }
  return /^sk_live_\w+$/.test(key) && process.env.RECEIVING_LIVE === "yes" ? { key, test: false } : null
}

/** The payment service, for accounts only. An account number passes through here and is never kept, logged or repeated in an error. */
@Injectable()
export class Paystack {
  private readonly lists = new Map<string, { at: number; banks: Bank[] }>()

  /** The banks and Mobile Money networks of a currency, asked once a day. */
  async banks(currency: string): Promise<Bank[]> {
    const had = this.lists.get(currency)
    if (had && Date.now() - had.at < DAY) return had.banks
    const all = banks.parse(await this.ask("GET", `/bank?${new URLSearchParams({ currency, perPage: "100" })}`)).filter((b) => b.active !== false && WAYS[b.type ?? ""]).map((b) => ({ code: b.code, name: b.name, way: WAYS[b.type!]! }))
    this.lists.set(currency, { at: Date.now(), banks: all })
    return all
  }

  /** The name on an account, as its bank gives it. */
  async nameOf(bank: string, account: string): Promise<string> {
    return z.object({ account_name: z.string().min(1) }).parse(await this.ask("GET", `/bank/resolve?${new URLSearchParams({ account_number: account, bank_code: bank })}`, undefined, "This number isn't known there. Look at the number and at the bank or network once more.")).account_name.trim()
  }

  /** Paystack's record of an account that money can be sent to. Our fee is named with each payment, so none is set here. */
  async make(x: { business: string; name: string; bank: string; account: string }): Promise<{ code: string; number: string }> {
    const { id, subaccount_code } = made.parse(await this.ask("POST", "/subaccount", { business_name: x.name, settlement_bank: x.bank, account_number: x.account, percentage_charge: 0, metadata: JSON.stringify({ core_business: x.business }) }, "The payment service doesn't take this account. Look at the number once more, or use another account."))
    return { code: subaccount_code, number: String(id) }
  }

  private async ask(method: "GET" | "POST", path: string, body?: object, no = AWAY): Promise<unknown> {
    const now = keyNow()
    if (!now) return refuse("Receiving accounts are not switched on yet.", 503)
    let answer: Response, said: unknown
    try {
      answer = await fetch(`${process.env.RECEIVING_URL || "https://api.paystack.co"}${path}`, { method, redirect: "error", signal: AbortSignal.timeout(PATIENCE), headers: { authorization: `Bearer ${now.key}`, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
      said = await answer.json()
    } catch { return this.away(0) }
    if ([400, 404, 422].includes(answer.status)) return refuse(no, 400)
    const read = z.object({ status: z.literal(true), data: z.unknown() }).safeParse(said)
    return answer.ok && read.success ? read.data.data : this.away(answer.status)
  }
  private away(status: number): never { console.error(JSON.stringify({ event: "payment_service_away", status })); return refuse(AWAY, 503) }
}
