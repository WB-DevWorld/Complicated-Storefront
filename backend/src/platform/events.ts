import { Inject, Injectable } from "@nestjs/common"
import type pg from "pg"
import { type Area, become, Database, PLATFORM, type Tx, txOf } from "./database.js"
import { sayFault } from "./faults.js"

/** Something that happened, for other areas to act on. Exported by the area that says it, from its index.ts. */
export type Event<T> = { name: string; /** Only for the type. */ of?: T }
export const event = <T extends object>(name: `${Area}.${string}`): Event<T> => ({ name })

type Handler = { area: Area; run: (tx: Tx, said: never) => Promise<void> }
type Job = { id: string; handler: string; said: unknown; attempts: number }

/** After this many failures a job waits for a person. Together that is about a day and a half. */
export const MOST = 16
export const waitOf = (attempts: number) => Math.min(6 * 3600, 30 * 2 ** (attempts - 1))

/**
 * How areas speak to each other without calling each other. An event is written in the same transaction as the
 * change it tells of, one job for each listener, so neither exists without the other. The worker runs a job and marks
 * it done in one transaction too: what a listener writes to the database happens once. What it does outside, such as
 * an email, can happen again after a crash, so give the other side the job's facts as a key.
 */
@Injectable()
export class Events {
  private readonly handlers = new Map<string, Handler>()
  private readonly listeners = new Map<string, string[]>()
  constructor(@Inject(Database) private readonly db: Database) {}

  /** `name` stays the same for ever: waiting jobs carry it. */
  on<T extends object>(e: Event<T>, area: Area, name: string, run: (tx: Tx, said: T) => Promise<void>) {
    const handler = `${area}.${name}`
    if (this.handlers.has(handler)) throw new Error(`${handler} listens twice`)
    this.handlers.set(handler, { area, run: run as Handler["run"] })
    this.listeners.set(e.name, [...(this.listeners.get(e.name) ?? []), handler])
  }

  /** Call it with the transaction that makes the change. */
  async say<T extends object>(tx: Tx, e: Event<T>, said: T) {
    for (const handler of this.listeners.get(e.name) ?? []) await tx.query("select platform.add_job($1, $2)", [handler, JSON.stringify(said)])
  }

  /** Runs one job that is due. False when there is none. Several workers may do this side by side. */
  runOne(): Promise<boolean> {
    return this.db.whole(async (client) => {
      const { rows: [job] } = await client.query<Job>(`select id, handler, said, attempts from platform.jobs
        where done_at is null and gave_up_at is null and run_after <= now() and handler = any($1) order by run_after, id limit 1 for update skip locked`, [[...this.handlers.keys()]])
      if (!job) return false
      const { area, run } = this.handlers.get(job.handler)!
      await client.query("savepoint before_job")
      try {
        await become(client, area, PLATFORM)
        await run(txOf(client, area, PLATFORM), job.said as never)
        await client.query("reset role")
        await client.query("update platform.jobs set done_at = now(), attempts = attempts + 1, problem = null where id = $1", [job.id])
      } catch (error) {
        await client.query("rollback to savepoint before_job") // this gives the role back too
        await this.failed(client, job, error as Error)
      }
      return true
    })
  }

  private async failed(client: pg.PoolClient, job: Job, error: Error) {
    const attempts = job.attempts + 1, over = attempts >= MOST
    await client.query("update platform.jobs set attempts = $2, problem = $3, run_after = now() + make_interval(secs => $4), gave_up_at = case when $5 then now() end where id = $1",
      [job.id, attempts, error.message.slice(0, 500), waitOf(attempts), over])
    console.error(JSON.stringify({ event: over ? "job_gave_up" : "job_failed", job: job.id, handler: job.handler, attempts, reason: error.message }))
    if (over) sayFault("job_gave_up", error, { handler: job.handler })
  }

  /** For the health page: what waits longer than it should, and what waits for a person. */
  async waiting() {
    const { rows: [row] } = await this.db.pool.query<{ late: number; gave_up: number }>(`select count(*) filter (where gave_up_at is null and run_after < now() - interval '10 minutes')::int late,
      count(*) filter (where gave_up_at is not null)::int gave_up from platform.jobs where done_at is null`)
    return { late: row!.late, gaveUp: row!.gave_up }
  }

  /** Done jobs are kept a month, to be able to look back. */
  async tidy() { await this.db.pool.query("delete from platform.jobs where done_at < now() - interval '30 days'") }
}
