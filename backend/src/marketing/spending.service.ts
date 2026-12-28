import { ConflictException, Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { z } from "zod"
import { Database, Events } from "../platform/index.js"
import { Registry, storeChanged } from "../registry/index.js"
import { dayOf, shareOf } from "./days.js"

/** Spelled as the shop spells it on an order (src/settings/campaigns.ts there), or the two would never meet. */
const word = z.string().transform((x) => x.trim().toLowerCase().replace(/\s+/g, "_")).pipe(z.string().regex(/^(?!.*\d{7})[a-z0-9][a-z0-9._-]{0,39}$/))
export const entryShape = z.strictObject({
  id: z.uuid(), channel: z.string().min(1).max(100), source: word, medium: word.nullable(), name: word.nullable(),
  firstDay: z.iso.date(), lastDay: z.iso.date(), currency: z.string().regex(/^[A-Z]{3}$/), amount: z.int().min(0), by: z.string().min(1).max(100),
}).refine((e) => { const days = dayOf(e.lastDay) - dayOf(e.firstDay); return days >= 0 && days < 366 }, "An entry is for a year at most, and doesn't end before it begins")
export type Entry = z.input<typeof entryShape>
export type SpentOn = { source: string; medium: string | null; name: string | null; currency: string; amount: number }

type Row = { id: string; channel: string; source: string; medium: string | null; name: string | null; first_day: string; last_day: string; currency: string; amount: string }
/** An entry as staff look at it, also one that was taken back. `by` and `takenBackBy` are numbers of staff. */
export type Written = Omit<z.output<typeof entryShape>, "channel"> & { at: string; takenBackBy: string | null; takenBackAt: string | null }
type Told = Row & { written_by: string; written_at: Date; taken_back_by: string | null; taken_back_at: Date | null }
const writtenIn = (r: Told): Written => ({ id: r.id, source: r.source, medium: r.medium, name: r.name, firstDay: r.first_day, lastDay: r.last_day, currency: r.currency, amount: Number(r.amount), by: r.written_by, at: r.written_at.toISOString(), takenBackBy: r.taken_back_by, takenBackAt: r.taken_back_at?.toISOString() ?? null })
const MOST = 200, OTHER = "This entry was written before with something else in it. Take it back and write a new one"
const COLUMNS = "id, channel, source, medium, name, first_day::text, last_day::text, currency, amount"

/** What was spent on each campaign. Amounts are whole minor units. */
@Injectable()
export class Spending implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Registry) private readonly registry: Registry) {}
  // An entry may be here before anybody says whose its channel is. The database looks again whenever a row is touched.
  onModuleInit() {
    this.events.on(storeChanged, "marketing", "whose-spending", async (tx, { store }) => {
      const channel = await this.registry.nameOf(store, "medusa", "sales_channel", tx)
      if (channel) await tx.query("update marketing.spending set channel = channel where channel = $1 and store is null", [channel])
    })
  }

  /** Keeps an entry. The same one again changes nothing. The same id with something else in it is an error. */
  async write(given: Entry): Promise<void> {
    const e = entryShape.parse(given), values = [e.id, e.channel, e.source, e.medium, e.name, e.firstDay, e.lastDay, e.currency, e.amount]
    await this.db.as("marketing", async (tx) => {
      const [fresh] = await tx.query("insert into marketing.spending (id, channel, source, medium, name, first_day, last_day, currency, amount, written_by) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict do nothing returning id", [...values, e.by])
      if (fresh) return
      const [had] = await tx.query<Row>(`select ${COLUMNS} from marketing.spending where id = $1`, [e.id])
      const same = had && JSON.stringify([had.id, had.channel, had.source, had.medium, had.name, had.first_day, had.last_day, had.currency, Number(had.amount)]) === JSON.stringify(values)
      if (!same) throw new ConflictException({ error: OTHER, message: OTHER })
    })
  }

  /** Takes a wrong entry back. It stays on record and no longer counts. False when the channel has no such entry that counts. */
  takeBack(channel: string, id: string, by: string): Promise<boolean> {
    return this.db.as("marketing", async (tx) => (await tx.query("update marketing.spending set taken_back_by = $3, taken_back_at = now() where channel = $1 and id = $2 and taken_back_at is null returning id", [channel, id, by])).length > 0)
  }

  /** Null when this channel has no such entry. */
  async one(channel: string, id: string): Promise<Written | null> {
    const [row] = await this.db.as("marketing", (tx) => tx.query<Told>(`select ${COLUMNS}, written_by, written_at, taken_back_by, taken_back_at from marketing.spending where channel = $1 and id = $2`, [channel, id]))
    return row ? writtenIn(row) : null
  }

  /** What was written down for a channel, the newest first, and whether there is more than that. */
  async list(channel: string): Promise<{ entries: Written[]; more: boolean }> {
    const rows = await this.db.as("marketing", (tx) => tx.query<Told>(`select ${COLUMNS}, written_by, written_at, taken_back_by, taken_back_at from marketing.spending where channel = $1 order by written_at desc, id limit $2`, [channel, MOST + 1]))
    return { entries: rows.slice(0, MOST).map(writtenIn), more: rows.length > MOST }
  }

  /** What each campaign of a channel cost from one day until before another. An entry for more days counts in part. */
  async spentIn(channel: string, from: string, before: string): Promise<SpentOn[]> {
    const rows = await this.db.as("marketing", (tx) => tx.query<Row>(`select ${COLUMNS} from marketing.spending where channel = $1 and first_day < $3 and last_day >= $2 and taken_back_at is null order by first_day, id`, [channel, from, before]))
    return rows.map((r) => ({ source: r.source, medium: r.medium, name: r.name, currency: r.currency, amount: shareOf({ amount: Number(r.amount), firstDay: r.first_day, lastDay: r.last_day }, from, before) }))
  }
}
