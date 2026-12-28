import { Injectable, type OnApplicationShutdown } from "@nestjs/common"
import pg from "pg"

/**
 * The business areas. Each has a schema of its own in Postgres and a role that reaches only that schema.
 * Adding one: its name here, its folder in src/ and its folder in migrations/.
 */
export const AREAS = ["sales", "measuring", "service", "marketing", "partners", "insight", "messages", "catalogue"] as const
export type Area = (typeof AREAS)[number]
export const roleOf = (area: Area) => `backend_${area}`

/** One open transaction, with the rights of one area. */
export type Tx = { query<T extends pg.QueryResultRow>(sql: string, values?: unknown[]): Promise<T[]> }

export function settingsOf(url = process.env.DATABASE_URL): pg.PoolConfig {
  if (!url) throw new Error("DATABASE_URL is missing")
  return { connectionString: url, max: 10, connectionTimeoutMillis: 5000, statement_timeout: 15_000, idle_in_transaction_session_timeout: 60_000 }
}

@Injectable()
export class Database implements OnApplicationShutdown {
  /** For the platform's own work: jobs and health. An area never gets it. */
  readonly pool = new pg.Pool(settingsOf())
  constructor() { this.pool.on("error", (error) => console.error(JSON.stringify({ event: "database_lost", reason: error.message }))) }

  /** All of `work` or nothing, with the rights of `area` alone: Postgres refuses every other area's tables. */
  as<T>(area: Area, work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.whole(async (client) => { await become(client, area); return work(txOf(client)) })
  }

  async whole<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect()
    let broken: Error | undefined
    try {
      await client.query("begin")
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

/** Until the transaction ends, or goes back to an earlier savepoint. */
export const become = (client: pg.ClientBase, area: Area) => client.query(`set local role ${roleOf(area)}`)
export const txOf = (client: pg.ClientBase): Tx => ({ query: async (sql, values) => (await client.query(sql, values)).rows as never })
