import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, Events, type Tx } from "../platform/index.js"
import { done, refused, wanted } from "./events.js"
import { KINDS } from "./kinds/index.js"
import type { Kind } from "./kinds/kind.js"
import { MedusaAdmin, NotTaken } from "./medusa.js"

type Link = { medusa: string | null; version: string }
type Wish = { kind: string; id: string; business: string; about: string; facts: object }

/** Makes in Medusa what the other areas want there, and remembers which of our ids is which of Medusa's. */
@Injectable()
export class Engine implements OnModuleInit {
  private readonly kinds = new Map<string, Kind>()
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(MedusaAdmin) private readonly medusa: MedusaAdmin) {
    for (const k of KINDS) { if (this.kinds.has(k.name)) throw new Error(`Two kinds are called ${k.name}`); this.kinds.set(k.name, k) }
  }
  onModuleInit() { this.events.on(wanted, "engine", "put", (tx, w) => this.put(tx, w)) }

  /** Ask for something with the transaction that made it necessary. What doesn't fit its kind is a mistake in our code, and said at once. */
  async want(tx: Tx, w: Wish) {
    this.kindOf(w.kind).facts.parse(w.facts)
    const [now] = await tx.query<{ at: string }>("select (extract(epoch from clock_timestamp()) * 1000000)::bigint::text at")
    await this.events.say(tx, wanted, { ...w, version: now!.at })
  }

  /** Our id of a thing in Medusa, such as the store of a sales channel. Null when we didn't make it. */
  async ours(kind: string, medusa: string) { return (await this.db.as("engine", (tx) => tx.query<{ id: string; business: string }>("select id, business from engine.links where kind = $1 and medusa = $2", [kind, medusa])))[0] ?? null }

  /** What Medusa calls everything of one kind that this business has there. */
  async allOf(kind: string, business: string) { return new Set((await this.db.as("engine", (tx) => tx.query<{ medusa: string }>("select medusa from engine.links where kind = $1 and business = $2 and medusa is not null", [kind, business]))).map((r) => r.medusa)) }

  private kindOf(name: string) { const k = this.kinds.get(name); if (!k) throw new Error(`The engine knows no kind ${name}`); return k }

  private async put(tx: Tx, w: Wish & { version: string }) {
    const kind = this.kindOf(w.kind), of = { kind: w.kind, id: w.id, business: w.business, about: w.about }
    // One at a time for each thing, so that two workers never make it twice.
    await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`engine ${w.kind} ${w.id}`])
    const [link] = await tx.query<Link>("select medusa, version::text from engine.links where kind = $1 and id = $2", [w.kind, w.id])
    if (link && BigInt(link.version) > BigInt(w.version)) return
    const linked = async (k: string, id: string) => (await tx.query<{ medusa: string | null }>("select medusa from engine.links where kind = $1 and id = $2", [k, id]))[0]?.medusa ?? null
    const keep = (medusa: string | null, why: string | null, { kind, id } = w as { kind: string; id: string }) => tx.query(`insert into engine.links as l (kind, id, business, medusa, version, refused) values ($1, $2, $3, $4, $5, $6)
      on conflict (kind, id) do update set medusa = coalesce(excluded.medusa, l.medusa), version = excluded.version, refused = excluded.refused, changed_at = now()`, [kind, id, w.business, medusa, w.version, why])
    try {
      const made = await kind.put({ id: w.id, business: w.business, facts: kind.facts.parse(w.facts), had: link?.medusa ?? null, linked, medusa: this.medusa })
      await keep(made.medusa, null)
      for (const p of made.parts ?? []) await keep(p.medusa, null, p)
      await this.events.say(tx, done, { ...of, medusa: made.medusa, gave: made.gave ?? {} })
    } catch (error) {
      if (!(error instanceof NotTaken)) throw error
      await keep(null, error.message)
      console.error(JSON.stringify({ event: "engine_refused", kind: w.kind, id: w.id, reason: error.message }))
      await this.events.say(tx, refused, { ...of, why: error.message })
    }
  }
}
