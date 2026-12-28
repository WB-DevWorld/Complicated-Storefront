import { Inject, Injectable } from "@nestjs/common"
import { Database, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import type { Batch, Carried, Kind, SoldIn } from "./shapes.js"

/** Words of searches are deleted after these days: the shop can't always tell a name from a product. */
const WORDS_DAYS = 90
/** Fewer than this many searches for the same words are never shown, and could be one person's. */
const SEEN = 3
const BATCH_DAYS = 30, WORDS_A_DAY = 1000, DAY = 86_400_000
const today = (ago = 0) => new Date(Date.now() - ago * DAY).toISOString().slice(0, 10)
type Row = Carried[number]
type Sum = { kind: Kind; name: string; n: number }
type Asked = { shop: string; days: number; country?: string | undefined }

/** The way from a visit to an order, as totals of a day. It came from the dashboard, and answers what the dashboard's pages show. */
@Injectable()
export class Totals {
  private cleaned = ""
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry) {}

  /** Adds a batch, all of it or nothing, and once however often it comes. Two servers may send at the same time. */
  async add({ batch, totals }: Batch) {
    // The same line twice in one batch is one line, and always in one order, so that two batches can't wait for each other.
    const all = new Map<string, Row>()
    for (const r of totals) for (const [kind, counts] of [["step", r.steps], ["source", r.sources], ["words", r.emptyFor], ["sold", r.sold], ["reads", r.reads], ["landed", r.landed], ["led", r.led]] as [Kind, Record<string, number> | undefined][])
      for (const [name, count] of Object.entries(counts ?? {})) {
        const x = { shop: r.shop, day: r.day, country: r.country ?? "", kind, name, count }, key = JSON.stringify([x.shop, x.day, x.country, kind, name]), had = all.get(key)
        if (had) had.count += count; else all.set(key, x)
      }
    const rows = [...all.keys()].sort().map((key) => all.get(key)!)
    await this.db.as("measuring", async (tx) => {
      if (!(await tx.query("insert into measuring.batches (batch) values ($1) on conflict do nothing returning batch", [batch])).length) return
      await this.write(tx, await this.withoutFlood(tx, rows), false)
    })
    if (this.cleaned === today()) return
    await this.db.as("measuring", async (tx) => {
      await tx.query("delete from measuring.totals where kind = 'words' and day < $1", [today(WORDS_DAYS)])
      await tx.query("delete from measuring.batches where came_at < now() - make_interval(days => $1)", [BATCH_DAYS])
    })
    this.cleaned = today()
  }

  /** Takes what the dashboard counted before. It says what the number is, not what to add, so it may come again. */
  carry(rows: Carried) {
    const old = today(WORDS_DAYS), one = new Map(rows.filter((r) => r.kind !== "words" || r.day >= old).map((r) => [JSON.stringify([r.shop, r.day, r.country, r.kind, r.name]), r]))
    return this.db.as("measuring", (tx) => this.write(tx, [...one.keys()].sort().map((key) => one.get(key)!), true))
  }

  /** A robot that searches for made-up words must not fill the table: beyond so many on a day, new ones are left out. */
  private async withoutFlood(tx: Tx, rows: Row[]) {
    const words = rows.filter((r) => r.kind === "words")
    if (!words.length) return rows
    const had = await tx.query<{ shop: string; day: string; n: number }>("select shop, day::text, count(*)::int n from measuring.totals where kind = 'words' and shop = any($1) and day = any($2::date[]) group by shop, day", [[...new Set(words.map((w) => w.shop))], [...new Set(words.map((w) => w.day))]])
    const room = new Map(had.map((h) => [`${h.shop}|${h.day}`, WORDS_A_DAY - h.n]))
    return rows.filter((r) => {
      if (r.kind !== "words") return true
      const at = `${r.shop}|${r.day}`, left = room.get(at) ?? WORDS_A_DAY
      room.set(at, left - 1)
      return left > 0
    })
  }

  private async write(tx: Tx, rows: Row[], carried: boolean) {
    if (!rows.length) return
    const all = <K extends keyof Row>(k: K) => rows.map((r) => r[k])
    await tx.query(`insert into measuring.totals (shop, day, country, kind, name, count, carried) select *, $7::boolean from unnest($1::text[], $2::date[], $3::text[], $4::text[], $5::text[], $6::bigint[])
      on conflict (shop, day, country, kind, name, carried) do update set count = excluded.count + case when $7 then 0 else measuring.totals.count end`, [all("shop"), all("day"), all("country"), all("kind"), all("name"), all("count"), carried])
  }

  /** The numbers of one shop for the last `days` days, today included. */
  async report({ shop, days, country }: Asked) {
    const from = today(days - 1), values = [shop, from, country ?? null]
    return this.registry.inShop(shop, "measuring", async (tx) => {
      const sums = await tx.query<Sum>("select kind, name, sum(count)::float8 n from measuring.totals where shop = $1 and day >= $2 and ($3::text is null or country = $3) and kind in ('step', 'source', 'words') group by kind, name order by n desc, name", values)
      const daily = await tx.query<{ day: string; name: "visit" | "basket" | "order"; n: number }>("select day::text, name, sum(count)::float8 n from measuring.totals where shop = $1 and day >= $2 and ($3::text is null or country = $3) and kind = 'step' and name in ('visit', 'basket', 'order') group by day, name", values)
      const places = await tx.query<{ country: string }>("select distinct country from measuring.totals where shop = $1 and day >= $2 and country <> '' order by country", [shop, from])
      const of = (kind: Kind) => sums.filter((r) => r.kind === kind).map((r) => [r.name, r.n] as [string, number])
      const list = Array.from({ length: days }, (_, i) => ({ day: today(i), visit: 0, basket: 0, order: 0 })), byDay = new Map(list.map((x) => [x.day, x]))
      for (const r of daily) { const x = byDay.get(r.day); if (x) x[r.name] = r.n }
      return { steps: Object.fromEntries(of("step")), sources: of("source"), words: of("words").filter(([, n]) => n >= SEEN).slice(0, 50), days: list, countries: places.map((r) => r.country) }
    })
  }

  /** The shop's own texts that were opened, the most read one first. `landed`: the visits that began there, by what brought them. */
  async reads({ shop, days, country }: Asked) {
    const rows = await this.registry.inShop(shop, "measuring", (tx) => tx.query<Sum>("select kind, name, sum(count)::float8 n from measuring.totals where shop = $1 and day >= $2 and ($3::text is null or country = $3) and kind in ('reads', 'landed', 'led') group by kind, name order by n desc, name", [shop, today(days - 1), country ?? null]))
    const all = new Map<string, { name: string; reads: number; led: number; landed: [string, number][] }>()
    for (const r of rows) {
      const [source, text] = r.kind === "landed" ? r.name.split(" ") : [undefined, r.name], one = all.get(text!) ?? { name: text!, reads: 0, led: 0, landed: [] }
      all.set(text!, one)
      if (source) one.landed.push([source, r.n]); else one[r.kind as "reads" | "led"] = r.n
    }
    return [...all.values()].sort((a, b) => b.reads - a.reads || a.name.localeCompare(b.name)).slice(0, 100)
  }

  /** Pieces ordered of each product, from as many as each shop shows. */
  async sold(asked: { shop: string; days: number; least: number }[]) {
    const rows = await this.db.as("measuring", (tx) => tx.query<{ shop: string; name: string; n: number }>(`select a.shop, t.name, sum(t.count)::float8 n from unnest($1::text[], $2::date[], $3::int[]) a (shop, since, least)
      join measuring.totals t on t.shop = a.shop and t.day >= a.since and t.kind = 'sold' group by a.shop, a.least, t.name having sum(t.count) >= a.least`, [asked.map((a) => a.shop), asked.map((a) => today(a.days - 1)), asked.map((a) => a.least)]))
    const shops = Object.fromEntries(asked.map((a) => [a.shop, {} as Record<string, number>]))
    for (const r of rows) shops[r.shop]![r.name] = r.n
    return { shops }
  }

  /** Pieces of each product in the orders that one shop counted. `insight` asks: no address gives this. */
  async soldIn({ shop, from, before }: SoldIn): Promise<Map<string, number>> {
    return new Map((await this.registry.inShop(shop, "measuring", (tx) => tx.query<{ name: string; n: number }>("select name, sum(count)::float8 n from measuring.totals where shop = $1 and day >= $2 and day < $3 and kind = 'sold' group by name", [shop, from, before]))).map((r) => [r.name, r.n]))
  }

  /** Everything of one shop, for its own copy. Searches that few people made stay out: one could be a person's name. */
  all(shop: string) {
    return this.registry.inShop(shop, "measuring", (tx) => tx.query<Row>(`select day::text, country, kind, name, sum(count)::float8 count from measuring.totals t where shop = $1
      and (kind <> 'words' or (select sum(count) from measuring.totals w where w.shop = t.shop and w.kind = 'words' and w.name = t.name) >= $2) group by day, country, kind, name order by day, country, kind, name`, [shop, SEEN]))
  }
}
