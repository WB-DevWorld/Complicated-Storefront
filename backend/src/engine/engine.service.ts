import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, Events, type Tx } from "../platform/index.js"
import { done, refused, wanted } from "./events.js"
import { signKey } from "./kinds/core.js"
import { KINDS } from "./kinds/index.js"
import type { Kind, Made } from "./kinds/kind.js"
import { MedusaAdmin, NotTaken } from "./medusa.js"

type Link = { medusa: string | null; version: string }
type Wish = { kind: string; id: string; business: string; about: string; facts: object }
type Wanted = Wish & { version: string }
/** `late`: a newer wish is done already. `why`: Medusa understood and refused. */
type Answer = { made: Made } | { why: string } | { late: true }

/** All questions for one thing together. An offer with many versions needs the most, and each question ends by itself after 8. */
const SECONDS = 120
/** After that time, for writing the answer down. No shorter than what a job gets (platform/events.ts). */
const SPARE = 40
/** How long one waits for another at the same thing, in thousandths of a second. */
const WAIT = 5000

/** Makes in Medusa what the other areas want there, and remembers which of our ids is which of Medusa's. */
@Injectable()
export class Engine implements OnModuleInit {
  private readonly kinds = new Map<string, Kind>()
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(MedusaAdmin) private readonly medusa: MedusaAdmin) {
    for (const k of KINDS) { if (this.kinds.has(k.name)) throw new Error(`Two kinds are called ${k.name}`); this.kinds.set(k.name, k) }
  }
  onModuleInit() {
    // A wrong key is said at the start, and not in the middle of a store.
    signKey()
    this.events.onAsking(wanted, "engine", "put", { ask: (w, signal) => this.ask(w, signal), keep: (tx, w, answer: Answer) => this.keep(tx, w, answer), seconds: SECONDS })
  }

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

  /** Without a transaction, because Medusa may think for long. It can run again after a crash, and each kind looks for what is there first. */
  private async ask(w: Wanted, signal: AbortSignal): Promise<Answer> {
    const kind = this.kindOf(w.kind)
    await this.take(w, signal)
    try {
      const link = await this.link(w.kind, w.id)
      if (link && BigInt(link.version) > BigInt(w.version)) return { late: true }
      const linked = async (k: string, id: string) => (await this.link(k, id))?.medusa ?? null
      return { made: await kind.put({ id: w.id, business: w.business, facts: kind.facts.parse(w.facts), had: link?.medusa ?? null, linked, version: Number(w.version), medusa: this.medusa.until(signal) }) }
    } catch (error) {
      if (error instanceof NotTaken) return { why: error.message }
      // Whatever we asked last has ended by now, so the next one may begin.
      await this.db.as("engine", (tx) => this.leave(tx, w))
      throw error
    }
  }
  private async keep(tx: Tx, w: Wanted, answer: Answer) {
    await this.leave(tx, w)
    if ("late" in answer) return
    const of = { kind: w.kind, id: w.id, business: w.business, about: w.about }
    const link = (medusa: string | null, why: string | null, { kind, id }: { kind: string; id: string } = w) => tx.query(`insert into engine.links as l (kind, id, business, medusa, version, refused) values ($1, $2, $3, $4, $5, $6)
      on conflict (kind, id) do update set medusa = coalesce(excluded.medusa, l.medusa), version = excluded.version, refused = excluded.refused, changed_at = now()`, [kind, id, w.business, medusa, w.version, why])
    if ("why" in answer) {
      await link(null, answer.why)
      console.error(JSON.stringify({ event: "engine_refused", kind: w.kind, id: w.id, reason: answer.why }))
      return this.events.say(tx, refused, { ...of, why: answer.why })
    }
    const { made } = answer
    await link(made.medusa, null)
    for (const p of made.parts ?? []) await link(p.medusa, null, p)
    await this.events.say(tx, done, { ...of, medusa: made.medusa, gave: made.gave ?? {} })
  }

  private link(kind: string, id: string) { return this.db.as("engine", async (tx) => (await tx.query<Link>("select medusa, version::text from engine.links where kind = $1 and id = $2", [kind, id]))[0]) }

  /** One at a time for each thing, so that two workers never make it twice. The second waits a little, and otherwise its job comes back later. */
  private async take(w: Wanted, signal: AbortSignal) {
    for (const end = Date.now() + WAIT; ; await new Promise((r) => setTimeout(r, 100))) {
      signal.throwIfAborted()
      const mine = await this.db.as("engine", (tx) => tx.query(`insert into engine.at_work as a (kind, id, business, version, until) values ($1, $2, $3, $4, clock_timestamp() + make_interval(secs => $5))
        on conflict (kind, id) do update set version = excluded.version, business = excluded.business, until = excluded.until where a.version = excluded.version or a.until < clock_timestamp() returning kind`, [w.kind, w.id, w.business, w.version, SECONDS + SPARE]))
      if (mine.length) return
      if (Date.now() > end) throw new Error("Another worker is at the same thing")
    }
  }
  private leave(tx: Tx, w: Wanted) { return tx.query("delete from engine.at_work where kind = $1 and id = $2 and version = $3", [w.kind, w.id, w.version]) }
}
