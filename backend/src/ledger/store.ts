import { randomUUID } from "node:crypto"
import { type Database, type Tx, type Whom } from "../platform/index.js"
import { type Rules, rulesShape, USUAL } from "./shares.js"

/** For whom something is asked: one business, or the platform's own staff, who see all. */
export type For = Whom | "platform"
export const forOf = (db: Database) => <T>(whom: For, work: (tx: Tx) => Promise<T>): Promise<T> => (whom === "platform" ? db.as("ledger", work) : db.within(whom, "ledger", work))
/** Whether this one decides about the store's money, and isn't only a seller there. */
export const decides = (whom: For, about: { host: string; store: string }) => whom === "platform" || (whom.business === about.host && (!whom.store || whom.store === about.store) && !whom.place)

/** Real money only when a person has said so on the server. */
export const forReal = () => process.env.LEDGER_LIVE === "yes"

export type Kind = "sale" | "share" | "fee" | "refund" | "taken_back" | "set_aside" | "paid_out" | "given_back" | "correction" | "plan_charge" | "plan_paid" | "plan_waived"
export type Where = { business: string; host: string; store: string; currency: string; test: boolean }
export type Entry = Where & { cause: string; kind: Kind; order?: string | null; part?: string | null; note?: string | null; at?: string | Date }
export type Line = { account: "main" | "cash" | "store" | "platform" | /** What the store owes for its plan, below nothing. */ "plan"; amount: number } | { account: "place" | "on_its_way"; place: string; amount: number }

/** Writes an entry with its lines. False when this cause is booked already. The database refuses lines that don't add up. */
export async function book(tx: Tx, e: Entry, lines: Line[]): Promise<boolean> {
  const id = `led_${randomUUID()}`, place = lines.flatMap((l) => ("place" in l ? [l.place] : []))[0] ?? null
  const [fresh] = await tx.query(`insert into ledger.entries (id, cause, kind, business, host, store, currency, test, order_id, part, note, place, happened_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, coalesce($13, now()))
    on conflict (cause) do nothing returning id`, [id, e.cause, e.kind, e.business, e.host, e.store, e.currency, e.test, e.order ?? null, e.part ?? null, e.note ?? null, place, e.at ?? null])
  if (!fresh) return false
  const real = lines.filter((l) => l.amount).map((l) => ({ account: l.account, place: "place" in l ? l.place : null, business: "place" in l ? e.business : l.account === "platform" ? null : e.host, amount: l.amount }))
  if (real.length) await tx.query(`insert into ledger.lines (entry, account, place, business, host, store, currency, test, amount) select $1, x.account, x.place, x.business, $2, $3, $4, $5, x.amount
    from jsonb_to_recordset($6::jsonb) x (account text, place text, business text, amount bigint)`, [id, e.host, e.store, e.currency, e.test, JSON.stringify(real)])
  return true
}

export async function rulesNow(tx: Tx, store: string): Promise<Rules> {
  const [row] = await tx.query<{ rules: unknown }>("select rules from ledger.rules where store = $1 order by id desc limit 1", [store])
  return row ? rulesShape.parse(row.rules) : USUAL
}

export type Balance = { place: string; business: string; currency: string; /** All that belongs to the seller. Below nothing, they owe it. */ balance: number; /** Of that, what a payout may take now. */ free: number; /** In a payout that isn't finished. */ onItsWay: number }

/** Of these places, or of a whole store. Money of a part counts as free only from its day on, and never while something is open about it. */
export async function balancesOf(tx: Tx, test: boolean, which: { store: string } | { places: string[] }): Promise<Balance[]> {
  const rows = await tx.query<{ place: string; business: string; currency: string; balance: string; waiting: string; on_its_way: string }>(`with mine as (
      select l.place, l.business, l.currency, l.account, e.part, sum(l.amount) amount from ledger.lines l join ledger.entries e on e.id = l.entry
      where l.test = $1 and ${"store" in which ? "l.store = $2 and l.place is not null" : "l.place = any($2)"} group by 1, 2, 3, 4, 5)
    select m.place, m.business, m.currency, coalesce(sum(m.amount) filter (where m.account = 'place'), 0) balance, coalesce(sum(m.amount) filter (where m.account = 'on_its_way'), 0) on_its_way,
      coalesce(sum(greatest(m.amount, 0)) filter (where m.account = 'place' and p.part is not null and (p.held or p.free_at is null or p.free_at > now())), 0) waiting
    from mine m left join ledger.parts p on p.part = m.part group by 1, 2, 3 order by 1, 3`, [test, "store" in which ? which.store : which.places])
  return rows.map((r) => ({ place: r.place, business: r.business, currency: r.currency, balance: Number(r.balance), free: Number(r.balance) - Number(r.waiting), onItsWay: Number(r.on_its_way) }))
}
/** What belongs to a store itself. Below nothing, it owes the platform. `plan`: only what it owes for its plan, which no sale pays. */
export async function storeBalances(tx: Tx, test: boolean, store: string, account: "store" | "plan" = "store") {
  return (await tx.query<{ currency: string; balance: string }>("select currency, sum(amount) balance from ledger.lines where store = $1 and test = $2 and account = $3 group by 1 order by 1", [store, test, account])).map((r) => ({ currency: r.currency, balance: Number(r.balance) }))
}
