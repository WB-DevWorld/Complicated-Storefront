import { Inject, Injectable } from "@nestjs/common"
import type pg from "pg"
import { type Area, become, Database, PLATFORM, type Tx, txOf } from "./database.js"
import { reasonOf, sayFault } from "./faults.js"
import { type Lane, LANES } from "./lanes.js"

/** Something that happened, for other areas to act on. Exported by the area that says it, from its index.ts. */
export type Event<T> = { name: string; /** Only for the type. */ of?: T }
export const event = <T extends object>(name: `${Area}.${string}`): Event<T> => ({ name })

type Inside = { run: (tx: Tx, said: never) => Promise<void> }
type Outside<S = never, A = never> = { ask: (said: S, signal: AbortSignal) => Promise<A>; keep: (tx: Tx, said: S, answer: A) => Promise<void>; /** The answer must be here by then. */ seconds: number }
type Handler = { area: Area; lane: Lane } & (Inside | Outside)
type Job = { id: string; handler: string; said: unknown; attempts: number }
/** A job that may run now, and whose turn it is. */
export type Due = { id: string; turn: string }

/** After this many failures a job waits for a person. Together that is about a day and a half. */
export const MOST = 16
export const waitOf = (attempts: number) => Math.min(6 * 3600, 30 * 2 ** (attempts - 1))
/** After the time for an outside answer, for writing it down. Then another worker may take the job. */
const SPARE = 30
const OPEN = "done_at is null and gave_up_at is null"

/**
 * How areas speak to each other without calling each other. An event is written in the same transaction as the
 * change it tells of, one job for each listener, so neither exists without the other. The worker runs a job and marks
 * it done in one transaction too: what a listener writes to the database happens once. What it does outside, such as
 * an email, can happen again after a crash, so give the other side the job's facts as a key.
 *
 * Whoever asks another system listens with `onAsking`: no transaction is open while that system thinks.
 */
@Injectable()
export class Events {
  private readonly handlers = new Map<string, Handler>()
  private readonly listeners = new Map<string, string[]>()
  /** In each lane, whose turn it was last. Every worker goes round by itself. */
  private readonly last = new Map<Lane, string>()
  constructor(@Inject(Database) private readonly db: Database) {}

  /** `name` stays the same for ever: waiting jobs carry it. */
  on<T extends object>(e: Event<T>, area: Area, name: string, run: (tx: Tx, said: T) => Promise<void>, lane: Lane = "usual") { this.listen(e, name, { area, lane, run }) }

  /**
   * For a job that asks another system. `ask` has no transaction and stops at the signal; `keep` writes down the answer
   * and is all or nothing. After a crash between the two, `ask` runs again.
   */
  onAsking<T extends object, A>(e: Event<T>, area: Area, name: string, { ask, keep, seconds = 30 }: Omit<Outside<T, A>, "seconds"> & { seconds?: number }, lane: Lane = "usual") { this.listen(e, name, { area, lane, ask, keep, seconds } as unknown as Handler) }

  private listen(e: Event<object>, name: string, h: Handler) {
    const handler = `${h.area}.${name}`
    if (this.handlers.has(handler)) throw new Error(`${handler} listens twice`)
    this.handlers.set(handler, h)
    this.listeners.set(e.name, [...(this.listeners.get(e.name) ?? []), handler])
  }

  /** Call it with the transaction that makes the change. The turn is the business's: `turn`, or the one that the event names. Jobs of nobody share one turn. */
  async say<T extends object>(tx: Tx, e: Event<T>, said: T, turn: string | null = "business" in said && typeof said.business === "string" ? said.business : null) {
    for (const handler of this.listeners.get(e.name) ?? []) await tx.query("select platform.add_job($1, $2, $3, coalesce($4, platform.the_business()))", [handler, JSON.stringify(said), this.handlers.get(handler)!.lane, turn])
  }

  /**
   * Up to `most` jobs that may run now, one for each turn, going on after the turn that was last. `full`: turns that
   * have enough at work here. The index finds the next turn at once, however many jobs the one before it has waiting.
   */
  async due(lane: Lane, most: number, full: string[] = [], busy: string[] = []): Promise<Due[]> {
    const found: Due[] = [], last = this.last.get(lane)
    const look = async (from: ">" | ">=", start: string, skip: string[]) => {
      const { rows } = await this.db.pool.query<Due>(`with recursive turns as (
          (select turn from platform.jobs where ${OPEN} and lane = $1 and turn ${from} $2 order by turn limit 1)
          union all select (select j.turn from platform.jobs j where ${OPEN} and j.lane = $1 and j.turn > t.turn order by j.turn limit 1) from turns t where t.turn is not null)
        select j.id, t.turn from turns t cross join lateral (select id from platform.jobs where ${OPEN} and lane = $1 and turn = t.turn and run_after <= now() and handler = any($3) and id <> all($6::bigint[])
          order by run_after, id limit 1 for update skip locked) j where t.turn is not null and t.turn <> all($4) limit $5`, [lane, start, [...this.handlers.keys()], skip, most - found.length, busy])
      found.push(...rows)
    }
    if (last !== undefined) await look(">", last, full)
    // Round again from the first turn.
    if (found.length < most) await look(">=", "", [...full, ...found.map((f) => f.turn)])
    if (found.length) this.last.set(lane, found.at(-1)!.turn)
    return found
  }

  /** Runs one job that is due, of any lane. False when there is none. */
  async runOne(): Promise<boolean> {
    for (const lane of LANES) for (const { id } of await this.due(lane, 1)) { await this.run(id); return true }
    return false
  }

  /** Runs this job, unless another worker has it. */
  async run(id: string): Promise<void> {
    const asks = await this.db.whole(async (client) => {
      const { rows: [job] } = await client.query<Job>(`select id, handler, said, attempts from platform.jobs where id = $1 and ${OPEN} and run_after <= now() for update skip locked`, [id]), h = job && this.handlers.get(job.handler)
      if (!h) return
      if ("ask" in h) {
        // It counts as a try from now on, and comes back by itself if this worker dies.
        if (job.attempts >= MOST) return void await this.failed(client, { ...job, attempts: MOST - 1 }, new Error("It never came to an end"))
        const { rows: [lease] } = await client.query<{ until: string }>("update platform.jobs set attempts = attempts + 1, run_after = clock_timestamp() + make_interval(secs => $2) where id = $1 returning run_after::text until", [id, h.seconds + SPARE])
        return { job, h, until: lease!.until }
      }
      await client.query("savepoint before_job")
      try {
        await this.keep(client, h.area, job, (tx) => h.run(tx, job.said as never))
        await client.query("update platform.jobs set attempts = attempts + 1 where id = $1", [id])
      } catch (error) {
        await client.query("rollback to savepoint before_job") // this gives the role back too
        await this.failed(client, job, error as Error)
      }
    })
    if (asks) await this.outside(asks.job, asks.h, asks.until)
  }

  private async keep(client: pg.PoolClient, area: Area, job: Job, work: (tx: Tx) => Promise<void>) {
    await become(client, area, PLATFORM)
    await work(txOf(client, area, PLATFORM))
    await client.query("reset role")
    await client.query("update platform.jobs set done_at = now(), problem = null where id = $1", [job.id])
  }

  private async outside(job: Job, h: { area: Area } & Outside, until: string) {
    // Only while the job is still ours: after its time another worker may have it.
    const ours = (client: pg.PoolClient) => client.query(`select 1 from platform.jobs where id = $1 and ${OPEN} and run_after = $2::timestamptz for update`, [job.id, until]).then((r) => Boolean(r.rowCount))
    let clock: NodeJS.Timeout | undefined
    try {
      const stop = new AbortController(), late = new Promise<never>((_, no) => { clock = setTimeout(() => { const e = new Error(`No answer in ${h.seconds} seconds`); stop.abort(e); no(e) }, h.seconds * 1000) })
      const answer = await Promise.race([h.ask(job.said as never, stop.signal), late])
      await this.db.whole(async (client) => { if (await ours(client)) await this.keep(client, h.area, job, (tx) => h.keep(tx, job.said as never, answer)) })
    } catch (error) {
      await this.db.whole(async (client) => { if (await ours(client)) await this.failed(client, job, error as Error) })
    } finally { clearTimeout(clock) }
  }

  private async failed(client: pg.PoolClient, job: Job, error: Error) {
    const attempts = job.attempts + 1, over = attempts >= MOST
    await client.query("update platform.jobs set attempts = $2, problem = $3, run_after = now() + make_interval(secs => $4), gave_up_at = case when $5 then now() end where id = $1",
      [job.id, attempts, reasonOf(error).slice(0, 500), waitOf(attempts), over])
    console.error(JSON.stringify({ event: over ? "job_gave_up" : "job_failed", job: job.id, handler: job.handler, attempts, reason: reasonOf(error) }))
    if (over) sayFault("job_gave_up", error, { handler: job.handler })
  }

  /** For the health page: what waits longer than it should and in how many turns, since when the oldest has waited, and what waits for a person. */
  async waiting() {
    const { rows: [row] } = await this.db.pool.query<{ late: number; turns: number; oldest: number; gave_up: number }>(`select count(*) filter (where gave_up_at is null and run_after < now() - interval '10 minutes')::int late,
      count(distinct turn) filter (where gave_up_at is null and run_after < now() - interval '10 minutes')::int turns,
      coalesce(greatest(0, extract(epoch from now() - min(run_after) filter (where gave_up_at is null))), 0)::int oldest,
      count(*) filter (where gave_up_at is not null)::int gave_up from platform.jobs where done_at is null`)
    return { late: row!.late, lateFor: row!.turns, oldestSeconds: row!.oldest, gaveUp: row!.gave_up }
  }

  /** Done jobs are kept a month, to be able to look back. */
  async tidy() { await this.db.pool.query("delete from platform.jobs where done_at < now() - interval '30 days'") }
}
