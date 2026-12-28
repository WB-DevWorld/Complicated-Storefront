import { createHash } from "node:crypto"
import type { Person } from "./history.js"
import type { StoreId } from "./ids.js"
import { refuse } from "./refuse.js"

/** Whom somebody asks about who wants to know what is kept of them, or wants it erased (docs/architecture/ONE-PERSONS-DATA.md). Never written down. */
export type Somebody = {
  /** One store only, by its short name; `store` is empty when nothing was ever kept here for it, and then fits no row. Null: every store. */ shop: { key: string; store: StoreId | "" } | null
  /** In small letters. */ emails: string[]
  /** Digits alone, in every way that this number may have been typed. */ phones: string[]
  /** AccessLobby's number. */ person: string | null
  /** Medusa's numbers of the orders with one of these emails. */ orders: string[]
}
/** One thing that is kept. `stays`: why it can't go now, and with `again` that it can later. */
export type Held = { what: string; shop: string | null; stays: { why: string; again: boolean } | null; /** For the copy that the person gets. No name of staff, and nothing of a third person's. */ facts: Record<string, unknown> }
/** What each area with something about people gives to `privacy`. It answers for its own tables alone. */
export interface Keeper {
  find(of: Somebody): Promise<Held[]>
  /** Takes away exactly what `print` stands for, or refuses. Gives what stayed. */
  erase(of: Somebody, print: string, by: Person): Promise<{ gone: number; stays: Held[] }>
}

/** Of what would go now. An erasure names it, so that nothing goes that nobody saw. */
export const printOf = (held: Held[]) => createHash("sha256").update(JSON.stringify(held.filter((h) => !h.stays))).digest("hex")
/** To be asked in the transaction that takes it away, after the rows are locked. */
export function asSeen(held: Held[], print: string) {
  if (printOf(held) !== print) refuse("Something changed here since you looked. Look again, and then decide.", 409)
  const stays = held.filter((h) => h.stays)
  return { gone: held.length - stays.length, stays }
}
/** What was typed by hand, as digits. In SQL: `regexp_replace(phone, '\D', '', 'g')`. */
export const digitsOf = (phone: string) => phone.replace(/\D/g, "")
