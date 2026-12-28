import { sql } from "@payloadcms/db-postgres"
import type { CollectionConfig, Payload } from "payload"
import type { Sold, Source, Step, Totals } from "@/settings/measure"
import { nobody } from "./access"
import { Away, askBackend, backendOf, told } from "./backend"

/**
 * With BACKEND_URL set, the back end keeps these numbers and this file asks it (docs/architecture/BACK-END.md).
 * Without, they are counted here. Both give the same answers: tests/backend.test.ts.
 *
 * The way from a visit to an order: one number for each shop, day, country and name. The shop's
 * servers send what to add. Nothing here is about a person (src/settings/measure.ts).
 */
type Kind = "step" | "source" | "words" | "sold" | "reads" | "landed" | "led"
/** Words of searches are deleted after these days: the shop can't always tell a name from a product. */
export const WORDS_DAYS = 90
/** Fewer than this many searches for the same words are never shown, and could be one person's. */
export const SEEN = 3
const BATCH_DAYS = 30, WORDS_A_DAY = 1000, DAY = 86_400_000
const closed = { create: nobody, read: nobody, update: nobody, delete: nobody }

// Only `add` and `report` below touch these. They are collections so that Payload makes their tables.
export const TotalRows: CollectionConfig = {
  slug: "total-rows", timestamps: false, admin: { hidden: true }, access: closed,
  indexes: [{ fields: ["shop", "day", "country", "kind", "name"], unique: true }],
  fields: [
    { name: "shop", type: "relationship", relationTo: "shops", required: true }, { name: "day", type: "text", required: true, index: true },
    // Empty for the page where people choose a country: two NULLs would count as different.
    { name: "country", type: "text", required: true, defaultValue: "" }, { name: "kind", type: "text", required: true },
    { name: "name", type: "text", required: true }, { name: "count", type: "number", required: true },
  ],
}
export const TotalBatches: CollectionConfig = {
  slug: "total-batches", timestamps: false, admin: { hidden: true }, access: closed,
  fields: [{ name: "batch", type: "text", required: true, unique: true }, { name: "day", type: "text", required: true }],
}

type Db = { execute: (query: unknown) => Promise<{ rows: Record<string, unknown>[] }>; transaction: <T>(work: (tx: Db) => Promise<T>) => Promise<T> }
const db = (payload: Payload) => (payload.db as unknown as { drizzle: Db }).drizzle
const today = (ago = 0) => new Date(Date.now() - ago * DAY).toISOString().slice(0, 10)
const cleaned = { day: "" }
/** The back end knows shops by their short name, which never changes once a shop was public. */
const keyOf = async (payload: Payload, id: number) => (await payload.findByID({ collection: "shops", id, draft: true, depth: 0, overrideAccess: true, select: { key: true } })).key
/** Also while the back end counts: words that were kept here before it did must not stay longer for that. */
async function clean(payload: Payload) {
  if (cleaned.day === today()) return
  await db(payload).execute(sql`delete from total_rows where kind = 'words' and day < ${today(WORDS_DAYS)}`)
  await db(payload).execute(sql`delete from total_batches where day < ${today(BATCH_DAYS)}`)
  cleaned.day = today()
}

/** Adds a batch, all of it or nothing, and once however often it comes. Two servers may send at the same time. */
export async function add(payload: Payload, { batch, totals }: Totals) {
  const { docs } = await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, overrideAccess: true, where: { key: { in: [...new Set(totals.map((r) => r.shop))] } } })
  const shops = new Map(docs.map((s) => [s.key, s.id as number]))
  // A shop this dashboard doesn't know has no place here. The others still count.
  if (backendOf()) {
    const known = totals.filter((r) => shops.has(r.shop))
    if (known.length) await askBackend("measuring/add", { batch, totals: known })
    return clean(payload)
  }
  const all = totals.flatMap((r) => {
    const shop = shops.get(r.shop)
    const of = (kind: Kind, counts: Record<string, number>) => Object.entries(counts).map(([name, count]) => ({ shop, day: r.day, country: r.country ?? "", kind, name, count }))
    return shop === undefined ? [] : [...of("step", r.steps as Record<string, number>), ...of("source", r.sources as Record<string, number>), ...of("words", r.emptyFor), ...of("sold", r.sold ?? {}), ...of("reads", r.reads ?? {}), ...of("landed", r.landed ?? {}), ...of("led", r.led ?? {})]
  })
  // Always in one order, so that two batches can't wait for each other.
  const key = (x: (typeof all)[number]) => JSON.stringify([x.shop, x.day, x.country, x.kind, x.name])
  all.sort((a, b) => (key(a) < key(b) ? -1 : 1))
  await db(payload).transaction(async (tx) => {
    const { rows } = await tx.execute(sql`insert into total_batches (batch, day) values (${batch}, ${today()}) on conflict do nothing returning id`)
    if (!rows.length) return
    const full = new Map<string, boolean>()
    for (const x of all) {
      if (x.kind === "words") {
        const where = `${x.shop}|${x.day}`
        if (!full.has(where)) full.set(where, Number((await tx.execute(sql`select count(*) n from total_rows where shop_id = ${x.shop} and day = ${x.day} and kind = 'words'`)).rows[0]!.n) >= WORDS_A_DAY)
        if (full.get(where)) continue
      }
      await tx.execute(sql`insert into total_rows (shop_id, day, country, kind, name, count) values (${x.shop}, ${x.day}, ${x.country}, ${x.kind}, ${x.name}, ${x.count})
        on conflict (shop_id, day, country, kind, name) do update set count = total_rows.count + excluded.count`)
    }
  })
  await clean(payload)
}

export type Report = { steps: Partial<Record<Step, number>>; sources: [Source, number][]; words: [string, number][]; days: { day: string; visit: number; basket: number; order: number }[]; countries: string[] }
/** The numbers of one shop for the last `days` days, today included. The caller has checked that the person may see this shop. */
export async function report(payload: Payload, shop: number, days: number, country?: string): Promise<Report> {
  if (backendOf()) return askBackend<Report>("measuring/report", { shop: await keyOf(payload, shop), days, country })
  const from = today(days - 1), place = country ? sql`and country = ${country}` : sql``
  const [sums, daily, places] = [
    await db(payload).execute(sql`select kind, name, sum(count)::float8 n from total_rows where shop_id = ${shop} and day >= ${from} and kind in ('step', 'source', 'words') ${place} group by kind, name order by n desc, name`),
    await db(payload).execute(sql`select day, name, sum(count)::float8 n from total_rows where shop_id = ${shop} and day >= ${from} and kind = 'step' and name in ('visit', 'basket', 'order') ${place} group by day, name`),
    await db(payload).execute(sql`select distinct country from total_rows where shop_id = ${shop} and day >= ${from} and country <> '' order by country`),
  ]
  const of = (kind: Kind) => sums.rows.filter((r) => r.kind === kind).map((r) => [String(r.name), Number(r.n)] as [string, number])
  const list = Array.from({ length: days }, (_, i) => ({ day: today(i), visit: 0, basket: 0, order: 0 })), byDay = new Map(list.map((x) => [x.day, x]))
  for (const r of daily.rows) { const x = byDay.get(String(r.day)); if (x) x[r.name as "visit" | "basket" | "order"] = Number(r.n) }
  return { steps: Object.fromEntries(of("step")), sources: of("source") as [Source, number][], words: of("words").filter(([, n]) => n >= SEEN).slice(0, 50), days: list, countries: places.rows.map((r) => String(r.country)) }
}

type Read = { name: string; reads: number; led: number; landed: [Source, number][] }
/** The shop's own texts that were opened, the most read one first. `landed`: the visits that began there, by what brought them. The caller has checked that the person may see this shop. */
export async function reads(payload: Payload, shop: number, days: number, country?: string): Promise<Read[]> {
  if (backendOf()) return askBackend<Read[]>("measuring/reads", { shop: await keyOf(payload, shop), days, country })
  const place = country ? sql`and country = ${country}` : sql``
  const { rows } = await db(payload).execute(sql`select kind, name, sum(count)::float8 n from total_rows where shop_id = ${shop} and day >= ${today(days - 1)} and kind in ('reads', 'landed', 'led') ${place} group by kind, name order by n desc, name`)
  const all = new Map<string, Read>()
  for (const r of rows) {
    const [source, text] = r.kind === "landed" ? String(r.name).split(" ") : [undefined, String(r.name)], one = all.get(text!) ?? { name: text!, reads: 0, led: 0, landed: [] }
    all.set(text!, one)
    if (source) one.landed.push([source as Source, Number(r.n)]); else one[r.kind as "reads" | "led"] = Number(r.n)
  }
  return [...all.values()].sort((a, b) => b.reads - a.reads || a.name.localeCompare(b.name)).slice(0, 100)
}

/** Pieces ordered of each product over the days staff chose, only for published shops that show them. */
export async function sold(payload: Payload): Promise<Sold> {
  const { docs } = await payload.find({ collection: "shops", draft: false, depth: 0, pagination: false, overrideAccess: true, where: { and: [{ _status: { equals: "published" } }, { "signals.sold.on": { equals: true } }] } })
  if (backendOf()) return askBackend<Sold>("measuring/sold", { shops: docs.map((s) => ({ shop: s.key, days: Number(s.signals!.sold!.days ?? 30), least: s.signals!.sold!.least ?? 1 })) })
  const shops: Sold["shops"] = {}
  for (const s of docs) {
    const { least, days } = s.signals!.sold!, from = today(Number(days ?? 30) - 1)
    const { rows } = await db(payload).execute(sql`select name, sum(count)::float8 n from total_rows where shop_id = ${s.id} and kind = 'sold' and day >= ${from} group by name having sum(count) >= ${least ?? 1}`)
    shops[s.key] = Object.fromEntries(rows.map((r) => [String(r.name), Number(r.n)]))
  }
  return { shops }
}

type Counted = { day: string; country: string; kind: Kind; name: string; count: number }
/** Everything of one shop, for its own copy. Searches that few people made stay out, as on the page: one could be a person's name. */
export async function allOf(payload: Payload, shop: number): Promise<Counted[]> {
  if (backendOf()) return askBackend<Counted[]>("measuring/all", { shop: await keyOf(payload, shop) })
  return (await db(payload).execute(sql`select day, country, kind, name, count::float8 count from total_rows t where shop_id = ${shop}
    and (kind <> 'words' or (select sum(count) from total_rows w where w.shop_id = t.shop_id and w.kind = 'words' and w.name = t.name) >= ${SEEN}) order by day, country, kind, name`)).rows as Counted[]
}

// ---- The move to the back end ----
const AT_ONCE = 2000, AGAIN = 60_000, LATER = 600_000
/** Hands over what was counted here. The back end sets these numbers and never adds them, so this may run at every start. */
export async function handOver(payload: Payload) {
  await clean(payload)
  for (let after = 0, all = 0; ; ) {
    const { rows } = await db(payload).execute(sql`select t.id, s.key as shop, t.day, t.country, t.kind, t.name, t.count::float8 count from total_rows t join shops s on s.id = t.shop_id where t.id > ${after} order by t.id limit ${AT_ONCE}`)
    if (!rows.length) return all
    await askBackend("measuring/carry", { rows: rows.map(({ id: _, ...r }) => r) }, 30_000)
    after = Number(rows.at(-1)!.id); all += rows.length
  }
}
/** Once at the start, and again when a copy of this server that still counted here has surely stopped. */
export function followHandOver(ready: () => Promise<Payload>) {
  if (!backendOf()) return
  const go = (wait: number, last: boolean) => void setTimeout(async () => {
    try { console.log(JSON.stringify({ event: "totals_handed_over", rows: await handOver(await ready()) })) } catch (error) {
      console.error(JSON.stringify({ event: "totals_not_handed_over", reason: told(error) }))
      return go(AGAIN, last)
    }
    if (!last) go(LATER, true)
  }, wait).unref()
  go(1000, false)
}
/** Nothing instead of an answer while the back end is away, so that the rest of a page still shows. */
export const orNothing = <T>(answer: Promise<T>) => answer.catch((error): null => { if (error instanceof Away) return null; throw error })
