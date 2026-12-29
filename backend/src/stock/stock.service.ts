import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, Events, reasonOf, Rounds, type Tx } from "../platform/index.js"
import { Registry, storeChanged } from "../registry/index.js"
import { type Kind, Shelves } from "./medusa.js"

/** How often the worker sees whether a channel is due, and how soon it tries again after a failure. */
const GLANCE = 60, AGAIN = 300
/** A channel that nobody asked about for so long is no longer read. Days are kept a little over a year. */
const FORGET_DAYS = 90, KEEP_DAYS = 400
const seconds = () => (process.env.MEDUSA_URL && process.env.MEDUSA_ADMIN_KEY ? Math.max(0, Number(process.env.STOCK_SECONDS) || 0) : 0)

export type Held = Omit<Kind, "made_at"> & { made_at: Date; first_day: string; seen_in_stock: boolean; /** Days of the period on which nobody could buy it. */ out_days: number }
/** `readAt`: how old this is. Null: never read, so nothing is known. `daysRead`: the days of the period on which we looked. */
export type Shelf = { readAt: Date | null; daysRead: number; kinds: Held[] }

/**
 * What each sales channel has in stock, as Medusa said at the last look. Medusa sells by its own numbers, never by these.
 * Medusa moves no time when stock changes, so a look reads all products of a channel.
 */
@Injectable()
export class Stock implements OnModuleInit {
  constructor(@Inject(Events) private readonly events: Events, @Inject(Registry) private readonly registry: Registry, @Inject(Database) private readonly db: Database, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Shelves) private readonly shelves: Shelves) {}
  onModuleInit() {
    this.rounds.every("stock.look", () => Math.min(GLANCE, seconds()), () => this.look())
    // A channel may be followed before anybody says whose it is. The database looks again whenever a row is touched.
    this.events.on(storeChanged, "stock", "whose-stock", async (tx, { store }) => {
      const channel = await this.registry.nameOf(store, "medusa", "sales_channel", tx)
      if (channel) for (const table of ["channels", "variants", "days", "out_days"]) await tx.query(`update stock.${table} set channel = channel where channel = $1 and store is null`, [channel])
    })
  }
  private as<T>(work: (tx: Tx) => Promise<T>) { return this.db.as("stock", work) }

  /**
   * What we know of a channel, and its days out of stock from one day until before another. Asking is what makes a
   * channel followed: only the dashboard knows which channels belong to a shop, and this way no second list of them has
   * to be kept right.
   */
  of(channel: string, from: string, before: string): Promise<Shelf> {
    return this.as(async (tx) => {
      await this.follow(tx, channel)
      const [state] = await tx.query<{ read_at: Date | null; days: number }>("select read_at, (select count(*)::int from stock.days d where d.channel = c.channel and d.day >= $2 and d.day < $3) days from stock.channels c where channel = $1", [channel, from, before])
      const kinds = await tx.query<Held>(`select product, variant, title, handle, on_sale, made_at, categories, variant_title, sku, counted, backorder, placed, available::float8, first_day::text, seen_in_stock, coalesce(o.n, 0)::int out_days
        from stock.variants v left join (select variant, count(*) n from stock.out_days where channel = $1 and day >= $2 and day < $3 group by variant) o using (variant) where channel = $1 order by product, variant`, [channel, from, before])
      return { readAt: state!.read_at, daysRead: state!.days, kinds }
    })
  }

  /** The pieces that customers can still have of these alone, by `sku`. One that Medusa doesn't count at a place of this channel is left out. Asking follows the channel, as with `of`. */
  left(channel: string, skus: string[]): Promise<{ readAt: Date | null; pieces: Map<string, number> }> {
    return this.as(async (tx) => {
      await this.follow(tx, channel)
      const [state] = await tx.query<{ read_at: Date | null }>("select read_at from stock.channels where channel = $1", [channel])
      const rows = await tx.query<{ sku: string; available: number }>("select sku, available::float8 from stock.variants where channel = $1 and sku = any($2) and counted and placed", [channel, skus])
      return { readAt: state!.read_at, pieces: new Map(rows.map((r) => [r.sku, r.available])) }
    })
  }
  private follow(tx: Tx, channel: string) { return tx.query("insert into stock.channels as c (channel) values ($1) on conflict (channel) do update set asked_at = now() where c.asked_at < now() - interval '1 day'", [channel]) }

  /** Reads what is due, one channel after another. One that fails holds up no other. */
  private async look() {
    const channels = await this.as(async (tx) => {
      await tx.query("delete from stock.days where day < current_date - $1::int", [KEEP_DAYS])
      await tx.query("delete from stock.out_days where day < current_date - $1::int", [KEEP_DAYS])
      return tx.query<{ channel: string }>("select channel from stock.channels where due_at <= now() and asked_at > now() - make_interval(days => $1) order by due_at", [FORGET_DAYS])
    })
    for (const { channel } of channels) {
      const wait = await this.read(channel).then(() => seconds(), (error: Error) => { console.error(JSON.stringify({ event: "stock_not_read", channel, reason: reasonOf(error).slice(0, 200) })); return Math.min(AGAIN, seconds()) })
      await this.as((tx) => tx.query("update stock.channels set due_at = now() + make_interval(secs => $2) where channel = $1", [channel, wait]))
    }
  }

  /** All of it is asked first and then written at once, so a look that stops halfway changes nothing. */
  private async read(channel: string) {
    const began = await this.as(async (tx) => (await tx.query<{ now: Date }>("select clock_timestamp() now"))[0]!.now), kinds = await this.shelves.all(channel)
    await this.as(async (tx) => {
      // An answer asked for earlier never replaces a later one.
      if (!(await tx.query("update stock.channels set read_at = $2 where channel = $1 and (read_at is null or read_at < $2) returning channel", [channel, began])).length) return
      const day = began.toISOString().slice(0, 10), first = (await tx.query("insert into stock.days (channel, day) values ($1, $2) on conflict do nothing returning day", [channel, day])).length > 0
      const rows = JSON.stringify(kinds.map((k) => ({ ...k, first_day: day, seen_in_stock: buyable(k) })))
      await tx.query("delete from stock.variants v where channel = $1 and not exists (select 1 from jsonb_to_recordset($2::jsonb) n (product text, variant text) where n.product = v.product and n.variant = v.variant)", [channel, rows])
      await tx.query(`insert into stock.variants as v (channel, ${COLUMNS}, first_day, seen_in_stock) select $1, ${COLUMNS}, first_day, seen_in_stock from jsonb_populate_recordset(null::stock.variants, $2::jsonb)
        on conflict (channel, product, variant) do update set (${COLUMNS}, seen_in_stock) = row (${COLUMNS.split(", ").map((c) => `excluded.${c}`).join(", ")}, v.seen_in_stock or excluded.seen_in_stock)`, [channel, rows])
      // The first look of a day writes down what nobody can buy, and a later one takes out what somebody could after all.
      if (first) await tx.query("insert into stock.out_days (channel, variant, day) select $1, unnest($3::text[]), $2 on conflict do nothing", [channel, day, kinds.filter((k) => k.variant && !buyable(k)).map((k) => k.variant)])
      else await tx.query("delete from stock.out_days where channel = $1 and day = $2 and variant = any($3)", [channel, day, kinds.filter(buyable).map((k) => k.variant)])
    })
  }
}
const COLUMNS = "product, variant, title, handle, on_sale, made_at, categories, variant_title, sku, counted, backorder, placed, available"
/** Whether a customer could order one, as far as stock decides. */
export const buyable = (k: Pick<Kind, "variant" | "counted" | "backorder" | "available">) => k.variant !== "" && (!k.counted || k.backorder || (k.available ?? 0) > 0)
