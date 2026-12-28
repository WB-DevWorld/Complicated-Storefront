import { z } from "zod"
import type { Area, Database, Tx } from "./database.js"
import { refuse } from "./refuse.js"

const print = z.string().min(1).max(500)
/** What the dashboard says while it moves what it has. */
export const carrySchema = z.discriminatedUnion("do", [
  z.strictObject({ do: z.literal("ask"), print }), z.strictObject({ do: z.literal("begin"), print }),
  z.strictObject({ do: z.literal("rows"), print, table: z.string().max(50), rows: z.array(z.record(z.string(), z.unknown())).min(1).max(500) }),
  z.strictObject({ do: z.literal("done"), print, counts: z.record(z.string(), z.int().min(0)) }),
])

/**
 * Takes over what the dashboard had, with every number as it was, so that links and what ERPNext knows go on fitting.
 * All of it or nothing: nobody uses this area before "done", and a move that stopped in the middle begins anew.
 * `tables`: those it fills, each after the ones it points to. Their names and columns come from here and from Postgres.
 */
export const carryFor = (db: Database, area: Area, tables: readonly string[]) => (ask: z.infer<typeof carrySchema>): Promise<{ done: boolean }> => db.as(area, async (tx: Tx) => {
  await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`carry ${area}`])
  const [had] = await tx.query<{ print: string; done_at: Date | null }>(`select print, done_at from ${area}.carried`), same = had?.print === ask.print
  if (ask.do === "ask") return { done: Boolean(same && had?.done_at) }
  if (ask.do === "begin") {
    if (same && had?.done_at) return { done: true }
    if (had?.done_at) refuse("Something else was moved here before. A person has to look at both lists.", 409)
    // Without the mark, whatever is here came from people and not from a move.
    if (!had) for (const table of tables) if ((await tx.query(`select 1 from ${area}.${table} limit 1`)).length) refuse("This is kept here already. A person has to look at both lists.", 409)
    for (const table of tables.toReversed()) await tx.query(`delete from ${area}.${table}`)
    await tx.query(`insert into ${area}.carried (print) values ($1) on conflict (the_one) do update set print = excluded.print`, [ask.print])
    return { done: false }
  }
  if (!same || had?.done_at) refuse("No such move is going on", 409)
  if (ask.do === "rows") {
    if (!tables.includes(ask.table)) refuse("No such list")
    await tx.query(`insert into ${area}.${ask.table} select * from jsonb_populate_recordset(null::${area}.${ask.table}, $1::jsonb)`, [JSON.stringify(ask.rows)])
    return { done: false }
  }
  for (const table of tables) {
    if ((await tx.query<{ n: number }>(`select count(*)::int n from ${area}.${table}`))[0]!.n !== ask.counts[table]) refuse(`Not all of ${table} arrived`, 409)
    // The next new row gets a number of its own.
    await tx.query(`select setval(pg_get_serial_sequence($1, 'id'), (select coalesce(max(id), 0) + 1 from ${area}.${table}), false)`, [`${area}.${table}`])
  }
  await tx.query(`update ${area}.carried set done_at = now()`)
  return { done: true }
})
