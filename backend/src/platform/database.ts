import { Injectable, type OnApplicationShutdown } from "@nestjs/common"
import pg from "pg"
import type { Whom } from "./ids.js"
import { jobsAtOnce } from "./lanes.js"

/**
 * The business areas. Each has a schema of its own in Postgres and a role that reaches only that schema.
 * Adding one: its name here, its folder in src/ and its folder in migrations/. `registry` stays the first, because the
 * others' tables may point to its ids. The order of the rest means nothing: they never point to each other.
 */
export const AREAS = ["registry", "engine", "receiving", "plans", "opening", "ledger", "parts", "delivery", "sales", "measuring", "service", "marketing", "partners", "insight", "messages", "catalogue", "search", "sellers", "stock", "joining", "privacy"] as const
export type Area = (typeof AREAS)[number]
export const roleOf = (area: Area) => `backend_${area}`

/** One open transaction, with the rights of one area. */
export type Tx = { query<T extends pg.QueryResultRow>(sql: string, values?: unknown[]): Promise<T[]> }

export function settingsOf(url = process.env.DATABASE_URL): pg.PoolConfig {
  if (!url) throw new Error("DATABASE_URL is missing")
  // A place for every job, and beside them for requests and the regular rounds, which hold one while they ask for another.
  return { connectionString: url, max: 14 + jobsAtOnce(), connectionTimeoutMillis: 5000, statement_timeout: 15_000, idle_in_transaction_session_timeout: 60_000 }
}

@Injectable()
export class Database implements OnApplicationShutdown {
  /** For the platform's own work: jobs and health. An area never gets it. */
  readonly pool = new pg.Pool(settingsOf())
  constructor() {
    // Node ends the program when nobody listens to a lost connection, and the pool listens only while nobody uses one. So each has its own listener, from its first day to its last.
    this.pool.on("connect", (client) => client.on("error", (error) => console.error(JSON.stringify({ event: "database_lost", reason: error.message }))))
    // Of one that nobody used, the line above has told already.
    this.pool.on("error", () => {})
  }

  /**
   * All of `work` or nothing, with the rights of `area` alone, and of its rows only those that `whom` reaches: Postgres
   * refuses the rest. This is the way for everything that is done for a business, a store or a seller.
   */
  within<T>(whom: Whom, area: Area, work: (tx: Tx) => Promise<T>): Promise<T> { return this.open(area, whom, work) }

  /**
   * As `within`, for looking only: every question sees the same moment. For what is put together from several questions,
   * because otherwise a change that ends between two of them shows half of itself. Nothing can be written here.
   */
  looking<T>(whom: Whom, area: Area, work: (tx: Tx) => Promise<T>): Promise<T> { return this.open(area, whom, work, "begin isolation level repeatable read read only") }

  /** The same as `within`, for every business at once. Only for the platform's own work, such as a job or a report over all; tests/areas.test.ts lists who may. */
  as<T>(area: Area, work: (tx: Tx) => Promise<T>): Promise<T> { return this.open(area, PLATFORM, work) }

  private open<T>(area: Area, whom: For, work: (tx: Tx) => Promise<T>, begin?: string) {
    return this.whole(async (client) => { await become(client, area, whom); return work(txOf(client, area, whom)) }, begin)
  }

  /**
   * For an area that lets others change something here in THEIR transaction: `area` does its part of `tx`, for every
   * business, and then `tx` goes on with the rights it had. Both are kept or neither. Name only your own area.
   */
  async inside<T>(tx: Tx, area: Area, work: (tx: Tx) => Promise<T>): Promise<T> {
    const was = behind.get(tx)
    if (!was) throw new Error("Not a transaction of this database")
    await become(was.client, area, PLATFORM)
    try { return await work(txOf(was.client, area, PLATFORM)) } finally {
      // Refused only when the transaction is lost already. Going back to a savepoint gives the rights back too.
      await become(was.client, was.area, was.whom).catch(() => {})
    }
  }

  async whole<T>(work: (client: pg.PoolClient) => Promise<T>, begin = "begin"): Promise<T> {
    const client = await this.pool.connect()
    let broken: Error | undefined
    try {
      await client.query(begin)
      const result = await work(client)
      await client.query("commit")
      return result
    } catch (error) {
      await client.query("rollback").catch((e: Error) => { broken = e })
      throw error
    } finally { client.release(broken) }
  }

  onApplicationShutdown() { return this.pool.end() }
}

/** Every row of an area. A transaction that says neither this nor a business reaches none. */
export const PLATFORM = "platform"
type For = Whom | typeof PLATFORM
/** Until the transaction ends, or goes back to an earlier savepoint. */
export function become(client: pg.ClientBase, area: Area, whom: For) {
  const { business = "", store = "", place = "" }: Partial<Record<keyof Whom, string>> = whom === PLATFORM ? {} : whom
  if (whom !== PLATFORM && !business) throw new Error("For which business?")
  return client.query("select set_config('role', $1, true), set_config('app.scope', $2, true), set_config('app.business', $3, true), set_config('app.store', $4, true), set_config('app.place', $5, true)",
    [roleOf(area), whom === PLATFORM ? PLATFORM : "", business, store, place])
}
const behind = new WeakMap<Tx, { client: pg.ClientBase; area: Area; whom: For }>()
export function txOf(client: pg.ClientBase, area: Area, whom: For): Tx {
  const tx: Tx = { query: async (sql, values) => (await client.query(sql, values)).rows as never }
  behind.set(tx, { client, area, whom })
  return tx
}
