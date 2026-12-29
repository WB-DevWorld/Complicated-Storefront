import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { createHash, randomUUID } from "node:crypto"
import type { z } from "zod"
import { Database, Events, minorOf, type PlaceId, reasonOf, refuse, type Tx } from "../platform/index.js"
import { type Place, placeChanged, Registry, selling } from "../registry/index.js"
import type { doneShape, Good, goodsShape } from "./shapes.js"
import { vectorOf } from "./words.js"

/** How long goods count as fresh, and after how long a reading that never ended is given to somebody else. In seconds. */
const EVERY = 600, PATIENCE = 900
/** A store that nobody read for so many days is gone. */
const GONE_DAYS = 14
const every = () => Number(process.env.SEARCH_SECONDS || EVERY)

/**
 * Takes in what the stores sell. A shop's server asks which stores need reading (`turn`), hands over their goods in
 * pieces, and says when it is done. Only then does what is no longer sold go, so a reading that stops half way loses nothing.
 */
@Injectable()
export class Filling implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Registry) private readonly registry: Registry) {}

  /** A seller who may no longer sell is gone from here within seconds, and not only after the next reading. */
  onModuleInit() {
    const follow = async (tx: Tx, { place }: { place: PlaceId }) => {
      const p = await this.registry.place(place, tx), store = p && (await this.registry.store(p.store, tx))
      // Waits for a piece that is being taken in, which may have asked before this change.
      if (!store || !(await tx.query("select 1 from search.stores where store = $1 for update", [store.key])).length) return
      const now = (await this.registry.place(place, tx))!
      if (now.sells) await tx.query("update search.goods set seller_name = $2, print = '' where place = $1 and seller_name <> $2", [place, now.name])
      else await tx.query("delete from search.goods where place = $1", [place])
    }
    this.events.on(selling, "search", "selling", follow); this.events.on(placeChanged, "search", "names", follow)
  }

  /** The stores that this server should read now. Another server that asks at the same time gets the others. */
  turn(stores: string[]) {
    const all = [...new Set(stores)].sort()
    return this.db.as("search", async (tx) => {
      await tx.query("insert into search.stores (store) select unnest($1::text[]) on conflict do nothing", [all])
      await tx.query("delete from search.stores where read_at < now() - make_interval(days => $1) and store <> all($2)", [GONE_DAYS, all])
      await tx.query("delete from search.met m where not exists (select 1 from search.stores s where s.turn = m.turn and s.turn_at > now() - make_interval(secs => $1))", [PATIENCE])
      const due = await tx.query<{ store: string }>(`select store from search.stores where store = any($1) and (read_at is null or read_at < now() - make_interval(secs => $2))
        and (turn is null or turn_at < now() - make_interval(secs => $3)) order by read_at nulls first, store limit 50 for update skip locked`, [all, every(), PATIENCE])
      const turns = due.map(({ store }) => ({ store, turn: randomUUID() as string }))
      await tx.query("update search.stores s set turn = t.turn, turn_at = now() from unnest($1::text[], $2::uuid[]) t (store, turn) where s.store = t.store", [turns.map((t) => t.store), turns.map((t) => t.turn)])
      return { turns }
    })
  }

  goods({ store, turn, currency, goods }: z.infer<typeof goodsShape>) {
    return this.db.as("search", async (tx) => {
      await this.mine(tx, store, turn)
      const places = await this.places(tx, store, goods), sold = goods.filter((g) => !g.place || places.get(g.place)?.sells !== false)
      const rows = [...new Map(sold.map((g) => [g.item, rowOf(g, currency, places.get(g.place ?? ""))])).values()].sort((a, b) => (a.item < b.item ? -1 : 1))
      const words = [...new Set(rows.flatMap((r) => r.said))].sort()
      await tx.query("insert into search.met (turn, currency, item) select $1, $2, unnest($3::text[]) on conflict do nothing", [turn, currency, rows.map((r) => r.item)])
      const changed = await tx.query(`insert into search.goods as g (store, currency, item, product, handle, title, brand, picture, place, seller_name, price, was, price_from, in_stock, words, print)
        select $1, $2, r.item, r.item, r.handle, r.title, r.brand, r.picture, r.place, r.seller_name, r.price, r.was, r.price_from, r.in_stock, r.words::tsvector, r.print
        from jsonb_to_recordset($3::jsonb) r (item text, handle text, title text, brand text, picture text, place text, seller_name text, price bigint, was bigint, price_from boolean, in_stock boolean, words text, print text)
        on conflict (store, currency, item) do update set handle = excluded.handle, title = excluded.title, brand = excluded.brand, picture = excluded.picture, place = excluded.place, seller_name = excluded.seller_name,
          price = excluded.price, was = excluded.was, price_from = excluded.price_from, in_stock = excluded.in_stock, words = excluded.words, print = excluded.print where g.print <> excluded.print returning 1`,
      [store, currency, JSON.stringify(rows.map(({ said: _, ...r }) => r))])
      if (changed.length && words.length) await tx.query("insert into search.words (word) select unnest($1::text[]) on conflict do nothing", [words])
    })
  }

  async done({ store, turn, sold }: z.infer<typeof doneShape>) {
    await this.db.as("search", async (tx) => {
      await this.mine(tx, store, turn)
      await tx.query("delete from search.goods g where store = $1 and not exists (select 1 from search.met m where m.turn = $2 and m.currency = g.currency and m.item = g.item)", [store, turn])
      await tx.query("delete from search.met where turn = $1", [turn])
      await tx.query("delete from search.sold_in where store = $1", [store])
      await tx.query("insert into search.sold_in (store, country, currency) select $1, * from unnest($2::text[], $3::text[]) on conflict do nothing", [store, sold.map((s) => s.country), sold.map((s) => s.currency)])
      await tx.query("update search.stores set read_at = now(), turn = null, turn_at = null where store = $1", [store])
    })
    // Apart, because it may take a second, and the store is read whether this works or not.
    await this.db.as("search", (tx) => tx.query("select search.count_anew()")).catch((error: Error) => console.error(JSON.stringify({ event: "search_not_counted", reason: reasonOf(error) })))
  }

  /** The seller places that these goods name. One that isn't in this store counts as not named. */
  private async places(tx: Tx, store: string, goods: Good[]) {
    const found = new Map<string, Place>()
    for (const id of new Set(goods.flatMap((g) => g.place ?? []))) {
      const place = await this.registry.place(id as PlaceId, tx)
      if (place && (await this.registry.store(place.store, tx))?.key === store) found.set(id, place)
      else console.error(JSON.stringify({ event: "search_unknown_place", store, place: id }))
    }
    return found
  }

  /** Holds the store until the end of the transaction. Its reading was given to another server when this one took too long. */
  private async mine(tx: Tx, store: string, turn: string) {
    if (!(await tx.query("select 1 from search.stores where store = $1 and turn = $2 for update", [store, turn])).length) refuse("Another server reads this store now", 409)
  }
}

function rowOf(g: Good, currency: string, place: Place | undefined) {
  const { vector, words: said } = vectorOf(g), price = g.price === undefined ? null : minorOf(g.price, currency) || null, was = g.was === undefined ? null : minorOf(g.was, currency)
  const row = { item: g.item, handle: g.handle, title: g.title, brand: g.brand ?? null, picture: g.picture ?? null, place: place?.id ?? null, seller_name: place?.name ?? g.seller ?? null,
    price, was: price !== null && was !== null && was > price ? was : null, price_from: g.from, in_stock: g.inStock, words: vector }
  return { ...row, print: createHash("md5").update(JSON.stringify(row)).digest("hex"), said }
}
