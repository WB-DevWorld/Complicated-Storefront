import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, historyOf, type Person, refuse, Rounds, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import { ANSWERED, type JoinAsk, type Kind, UNANSWERED } from "./shapes.js"

/**
 * Businesses that ask to sell in a shop or to open a store of their own (docs/architecture/ASKING-TO-JOIN.md). It keeps
 * what a stranger typed until staff answer, and not for long after. A yes gives nobody anything here: the dashboard then
 * makes the same one-time link that staff could always make.
 */
type Row = { id: number; shop: string; kind: Kind; business_name: string; country: string; email: string; sells: string; lang: string; state: "waiting" | "yes" | "no"; brand: number | null; answered_at: Date | null; created_at: Date }
type Takes = { sell: boolean; store: boolean }

/** Far more than staff can read: beyond them somebody is filling the list on purpose. One address can't use up a shop's day. */
const MOST_WAITING = 300, MOST_A_DAY = 60, MOST_OF_ONE = 3
const HOUR = 3600, PAGE = 100
const history = historyOf("joining")
const listed = (r: Row) => ({ id: r.id, shop: r.shop, kind: r.kind, business: r.business_name, country: r.country, state: r.state, at: r.created_at })
const known = async (tx: Tx, shop: string, id: number) => (await tx.query<Row>("select * from joining.requests where shop = $1 and id = $2 for update", [shop, id]))[0] ?? refuse("There is no such request in this shop. It may have been deleted.", 404)

@Injectable()
export class Joining implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Registry) private readonly registry: Registry) {}
  onModuleInit() { this.rounds.every("joining.old", () => HOUR, () => this.forget()) }
  private in<T>(shop: string, work: (tx: Tx) => Promise<T>) { return this.registry.inShop(shop, "joining", work) }

  /** From the shop's server. The same form again changes nothing, and nobody hears what others asked. */
  ask(ask: JoinAsk): Promise<{ takes: Takes; kept?: true }> {
    return this.in(ask.shop, async (tx) => {
      const takes = await this.takes(tx, ask.shop)
      if (ask.do === "look") return { takes }
      const { request: r, shop } = ask
      if (!takes[r.kind]) refuse("This shop doesn't take such requests", 404)
      // One after the other, or a flood would pass the counts below together.
      await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`joining ${shop}`])
      if ((await tx.query("select 1 from joining.requests where shop = $1 and request_id = $2", [shop, r.request_id])).length) return { takes, kept: true }
      const [n] = await tx.query<{ waiting: number; today: number; theirs: number }>(`select count(*) filter (where state = 'waiting')::int waiting, count(*) filter (where created_at > now() - interval '1 day')::int today,
        count(*) filter (where lower(email) = lower($2) and created_at > now() - interval '1 day')::int theirs from joining.requests where shop = $1`, [shop, r.email])
      if (n!.waiting >= MOST_WAITING || n!.today >= MOST_A_DAY || n!.theirs >= MOST_OF_ONE) refuse("Too many requests came in", 429)
      const made = await tx.query("insert into joining.requests (shop, request_id, kind, business_name, country, email, sells, lang) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (request_id) do nothing returning id", [shop, r.request_id, r.kind, r.business, r.country, r.email, r.sells, r.lang])
      if (!made.length) refuse("This number belongs to another request", 409)
      return { takes, kept: true }
    })
  }
  private async takes(tx: Tx, shop: string): Promise<Takes> { return (await tx.query<Takes>("select may_sell sell, may_open store from joining.shops where shop = $1", [shop]))[0] ?? { sell: false, store: false } }

  // ---- For staff. The dashboard has checked that they may ----
  /** Those who want to sell in this shop, and what it takes. Whoever wants a store of their own is the platform's matter: `stores`. */
  list(shop: string) {
    return this.in(shop, async (tx) => ({ takes: await this.takes(tx, shop), requests: (await tx.query<Row>("select * from joining.requests where shop = $1 and kind = 'sell' order by state <> 'waiting', id desc limit $2", [shop, PAGE])).map(listed) }))
  }
  /** For the platform's owner, over every shop. */
  stores() { return this.db.as("joining", async (tx) => ({ requests: (await tx.query<Row>("select * from joining.requests where kind = 'store' order by state <> 'waiting', id desc limit $1", [PAGE])).map(listed) })) }
  one(shop: string, id: number) {
    return this.in(shop, async (tx) => { const r = await known(tx, shop, id); return { ...listed(r), email: r.email, sells: r.sells, lang: r.lang, brand: r.brand, answeredAt: r.answered_at } })
  }
  take(shop: string, person: Person, { sell, store }: Takes) {
    return this.in(shop, async (tx) => {
      await tx.query("insert into joining.shops (shop, may_sell, may_open) values ($1, $2, $3) on conflict (shop) do update set may_sell = excluded.may_sell, may_open = excluded.may_open, updated_at = now()", [shop, sell, store])
      await history.note(tx, shop, person, "joining", sell || store ? `Businesses may ask ${[sell && "to sell here", store && "for a store of their own"].filter(Boolean).join(" and ")}` : "Businesses can't ask to join here any more")
      return { done: true }
    })
  }
  /**
   * `yes` again after a yes changes nothing: the link was lost or too old, and the dashboard made a new one. A no can become
   * a yes as long as the request is here, and never the other way, because the link may be out. `brand`: the dashboard's
   * number of the company that this yes let open stores.
   */
  answer(shop: string, person: Person, id: number, what: "yes" | "no" | "remove", brand?: number) {
    return this.in(shop, async (tx) => {
      const r = await known(tx, shop, id)
      if ((brand !== undefined) !== (what === "yes" && r.kind === "store")) refuse("A yes to a store of their own names the company, and nothing else does.", 400)
      const says = (words: string) => history.note(tx, shop, person, "joining", `${words} request ${id} to ${r.kind === "sell" ? "sell here" : "open a store"}`)
      if (what === "remove") { await tx.query("delete from joining.requests where id = $1", [id]); await says("Deleted"); return { done: true } }
      if (r.state === what) return { done: true }
      if (r.state === "yes") refuse("Somebody said yes already, and the link may be on its way.", 409)
      await tx.query("update joining.requests set state = $2, brand = $3, answered_at = now() where id = $1", [id, what, brand ?? null]); await says(what === "yes" ? "Said yes to" : "Said no to")
      return { done: true }
    })
  }

  private forget() { return this.db.as("joining", async (tx) => { await tx.query("delete from joining.requests where coalesce(answered_at + make_interval(days => $2), created_at + make_interval(days => $1)) < now()", [UNANSWERED, ANSWERED]) }) }

  history() { return this.db.as("joining", history.waiting) }
  taken(ids: string[]) { return this.db.as("joining", (tx) => history.taken(tx, ids)) }
}
