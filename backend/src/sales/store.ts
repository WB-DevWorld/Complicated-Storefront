import type { Events, Tx } from "../platform/index.js"
import { orderChanged } from "./events.js"
import type { OrderFacts } from "./medusa.js"

const CHANGING = ["number", "status", "payment", "channel", "shop", "currency", "cancelled", "goods", "delivery", "tax", "discount", "total", "paid", "refunded", "referral_code", "referral_at", "campaign_source", "campaign_medium", "campaign_name", "campaign_at"]
const ALL = ["id", "placed_at", "read_at", ...CHANGING].join(", "), each = (of: string) => CHANGING.map((c) => `${of}.${c}`).join(", ")
const rowOf = (o: OrderFacts) => ({ ...o, placed_at: o.placedAt, referral_code: o.referral?.code, referral_at: o.referral?.at,
  campaign_source: o.campaign?.source, campaign_medium: o.campaign?.medium, campaign_name: o.campaign?.name, campaign_at: o.campaign?.at })

/** This database's clock. Take it before asking Medusa: the answer is at least as new. */
export const clock = async (tx: Tx) => (await tx.query<{ now: Date }>("select clock_timestamp() now"))[0]!.now

/** Keeps what Medusa answered, and says `orderChanged` for what is new or different. An answer asked for earlier never replaces a later one. */
export async function keep(tx: Tx, events: Events, facts: OrderFacts[], asked: Date) {
  // Always in the same order, so that two workers with the same orders can't wait for each other.
  const changed = await tx.query<{ id: string; business: string | null }>(`insert into sales.orders as o (${ALL}) select ${ALL.replace("read_at", "$2::timestamptz")} from jsonb_populate_recordset(null::sales.orders, $1::jsonb) order by id
    on conflict (id) do update set ${CHANGING.map((c) => `${c} = excluded.${c}`).join(", ")}, read_at = excluded.read_at
    where o.read_at < excluded.read_at and (${each("o")}) is distinct from (${each("excluded")}) returning id, business`, [JSON.stringify(facts.map(rowOf)), asked])
  for (const { id, business } of changed) await events.say(tx, orderChanged, { order: id }, business)
}
