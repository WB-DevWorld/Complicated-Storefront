import { Inject, Injectable } from "@nestjs/common"
import { Database, minorOf, type Tx } from "../platform/index.js"
import type { Compare, Search } from "./shapes.js"
import { queryOf, slip, telling } from "./words.js"

/** More than these aren't counted one by one: a page says "more than". */
const MOST = 1000
type Row = { store: string; item: string; product: string; handle: string; title: string; brand: string | null; picture: string | null; seller_name: string | null; condition: string; price: string | null; was: string | null; price_from: boolean; in_stock: boolean; currency: string }
const COLUMNS = "g.store, g.item, g.product, g.handle, g.title, g.brand, g.picture, g.seller_name, g.condition, g.price::text, g.was::text, g.price_from, g.in_stock, g.currency"
/** Amounts leave in minor units. */
const shown = (r: Row) => ({ store: r.store, item: r.item, handle: r.handle, title: r.title, brand: r.brand, picture: r.picture, seller: r.seller_name,
  condition: r.condition, currency: r.currency, price: r.price === null ? null : Number(r.price), was: r.was === null ? null : Number(r.was), from: r.price_from, inStock: r.in_stock })

/** Answers what a page asks. The stores it may name come with each question, so a store that closes or hides is gone at once. */
@Injectable()
export class Finding {
  constructor(@Inject(Database) private readonly db: Database) {}

  search(x: Search) {
    return this.db.as("search", async (tx) => {
      const typed = x.q?.trim() ? telling(x.q) : null
      if (typed && !typed.length) return { goods: [], count: 0, more: false, partly: false, stores: [] }
      if (!typed) return { ...(await this.look(tx, x, null)), partly: false }
      // Compiling a statement took longer than the statement: 130 ms for a word that nothing has, against 6 (measured with 500,000 offers).
      await tx.query("set local jit = off")
      const others = (x.also ?? []).flatMap((q) => { const w = telling(q); return w.length ? [`(${queryOf(w, q)})`] : [] })
      // What was typed as a code still counts when its letters look like a slip.
      const all = (words: string[]) => this.look(tx, x, [`(${queryOf(words, x.q!)})`, ...others].join(" | "))
      const asTyped = await all(typed)
      if (asTyped.count) return { ...asTyped, partly: false }
      const { words, slipped } = await this.meant(tx, x, typed), full = slipped ? await all(words) : asTyped
      if (full.count || words.length < 2) return { ...full, partly: false, ...(slipped ? { read: words.join(" ") } : {}) }
      return { ...(await this.look(tx, x, queryOf(words, x.q!, "|"))), partly: true }
    })
  }

  /**
   * A word that no product has is read as the likeliest one that some product has. Only products that this page may show
   * count: the list of words holds those of every store, and another store's word must not be answered.
   */
  private async meant(tx: Tx, x: Search, typed: string[]) {
    const has = async (word: string) => (await tx.query(`select 1 from search.goods g join search.sold_in c on c.store = g.store and c.currency = g.currency and c.country = $2
      where g.store = any($1) and g.words @@ $3::tsquery limit 1`, [x.stores, x.country, word])).length > 0
    const words: string[] = []
    let slipped = false
    for (const w of typed) {
      let read = w
      if (w.length >= 5 && !/\p{N}/u.test(w) && !(await has(`'${w.replace(/s$/, "")}':*`))) {
        const close = await tx.query<{ word: string }>("select word from search.words where word % $1 order by similarity(word, $1) desc, word limit 50", [w])
        for (const c of close) if (slip(w, c.word) && (await has(`'${c.word}'`))) { read = c.word; slipped = true; break }
      }
      words.push(read)
    }
    return { words, slipped }
  }

  private async look(tx: Tx, x: Search, query: string | null) {
    const values: unknown[] = [x.stores, x.country, x.currency], put = (v: unknown) => `$${values.push(v)}`
    const where = ["g.store = any($1)"]
    const rank = query ? (() => { const q = put(query); where.push(`g.words @@ ${q}::tsquery`); return `ts_rank(g.words, ${q}::tsquery, 1)` })() : "0"
    if (x.store) where.push(`g.store = ${put(x.store)}`)
    if (x.inStock) where.push("g.in_stock")
    // Two currencies are never compared, so a filter on the price leaves the other ones out.
    if (x.min !== undefined) where.push(`g.currency = $3 and g.price >= ${put(minorOf(x.min, x.currency))}`)
    if (x.max !== undefined) where.push(`g.currency = $3 and g.price <= ${put(minorOf(x.max, x.currency))}`)
    const found = `found as materialized (select g.id, g.product, g.store, g.in_stock, g.currency = $3 as own, g.price, ${rank} as rank from search.goods g join search.sold_in c on c.store = g.store and c.currency = g.currency and c.country = $2 where ${where.join(" and ")})`
    // The same thing in several stores is one line: the one in stock, then the cheapest in the page's own currency.
    const one = "one as materialized (select distinct on (product) id, in_stock, own, price, rank, count(*) over (partition by product)::int as offers from found order by product, in_stock desc, own desc, price nulls last, store)"
    const order = x.sort === "relevance" ? "rank desc" : `own desc, price ${x.sort === "price-asc" ? "asc" : "desc"} nulls last`
    const [all] = await tx.query<{ count: number; stores: { store: string; count: number }[] | null; rows: (Row & { offers: number })[] | null }>(`with ${found}, ${one},
      page as (select id, offers, row_number() over (order by in_stock desc, ${order}, id) as at from one order by at limit ${put(x.limit)} offset ${put(x.offset)})
      select (select count(*)::int from one) as count,
        (select jsonb_agg(s) from (select store, count(*)::int as count from found group by store order by count(*) desc, store limit 50) s) as stores,
        (select jsonb_agg(r order by r.at) from (select ${COLUMNS}, p.offers, p.at from page p join search.goods g using (id)) r) as rows`, values)
    return { goods: (all!.rows ?? []).map((r) => ({ ...shown(r), offers: r.offers })), count: Math.min(all!.count, MOST), more: all!.count > MOST, stores: all!.stores ?? [] }
  }

  /** The same thing in every store that sells it to this country: what can be bought now first, then the lowest price. */
  compare(x: Compare) {
    return this.db.as("search", async (tx) => {
      const rows = await tx.query<Row>(`select ${COLUMNS} from search.goods g join search.sold_in c on c.store = g.store and c.currency = g.currency and c.country = $2
        where g.store = any($1) and g.product = (select h.product from search.goods h join search.sold_in d on d.store = h.store and d.currency = h.currency and d.country = $2 where h.store = $4 and h.store = any($1) and h.handle = $5 limit 1)
        order by g.in_stock desc, g.currency = $3 desc, g.price nulls last, g.store limit 200`, [x.stores, x.country, x.currency, x.store, x.handle])
      return { offers: rows.map(shown) }
    })
  }
}
