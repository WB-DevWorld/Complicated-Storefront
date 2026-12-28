import { Inject, Injectable } from "@nestjs/common"
import { Database } from "./database.js"
import { sayFault } from "./faults.js"

type Round = { name: string; seconds: () => number; run: () => Promise<void> }

/** Work that comes again and again, such as asking another system for news. Of several workers one does it. */
@Injectable()
export class Rounds {
  private readonly all: Round[] = []
  constructor(@Inject(Database) private readonly db: Database) {}

  /** `seconds` between two beginnings; 0 or less switches it off. `run` looks after its own transactions. */
  every(name: string, seconds: () => number, run: () => Promise<void>) { this.all.push({ name, seconds, run }) }

  names() { return this.all.map((r) => r.name) }

  /** Does what is due, of all rounds or of one. A round that takes longer than its pause is never begun a second time beside itself. */
  async due(only?: string) {
    for (const { name, seconds, run } of this.all) {
      if (only !== undefined && name !== only) continue
      if (!(seconds() > 0)) continue
      const client = await this.db.pool.connect()
      let fine = false
      try {
        if ((await client.query("select pg_try_advisory_lock(hashtextextended($1, 0)) mine", [`round ${name}`])).rows[0].mine) {
          try {
            const { rowCount } = await client.query(`insert into platform.rounds as r (name, began_at) values ($1, now())
              on conflict (name) do update set began_at = now() where r.began_at <= now() - make_interval(secs => $2)`, [name, seconds()])
            if (rowCount) await run().catch((error: Error) => { console.error(JSON.stringify({ event: "round_failed", round: name, reason: error.name })); sayFault("round_failed", error, { round: name }) })
          } finally { await client.query("select pg_advisory_unlock(hashtextextended($1, 0))", [`round ${name}`]) }
        }
        fine = true
      } finally { client.release(!fine) }
    }
  }
}
