import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import pg from "pg"
import { AREAS, roleOf, settingsOf } from "./platform/database.js"

const FOLDER = new URL("../migrations/", import.meta.url), LOCK = 7_403_300

/**
 * Brings the database up to date: a schema and a role for each area, then each area's own files in order. A file
 * that has run is never changed; write a new one. Safe to run again, and from two copies at once.
 */
export async function migrate(url = process.env.DATABASE_URL, say: (line: string) => void = console.log) {
  const client = new pg.Client(settingsOf(url))
  await client.connect()
  try {
    await client.query("select pg_advisory_lock($1)", [LOCK])
    await client.query("create schema if not exists platform")
    await client.query("create table if not exists platform.migrations (name text primary key, print text not null, ran_at timestamptz not null default now())")
    const files = (area: string) => { const at = new URL(`${area}/`, FOLDER); return existsSync(at) ? readdirSync(at).filter((f) => f.endsWith(".sql")).sort().map((f) => ({ name: `${area}/${f}`, at: new URL(f, at) })) : [] }
    for (const f of files("platform")) await once(f)
    // All roles first: an area may let in one that comes after it.
    for (const role of AREAS.map(roleOf)) {
      // Roles belong to the whole server, so another database may have made it already, even in this moment.
      await client.query(`do $$ begin create role ${role} nologin; exception when duplicate_object or unique_violation then null; end $$`)
      await client.query(`grant ${role} to current_user with inherit false, set true`)
    }
    for (const area of AREAS) {
      const role = roleOf(area)
      await client.query(`create schema if not exists ${area}`)
      await client.query(`grant usage on schema ${area}, platform to ${role}`)
      await client.query(`grant execute on function platform.add_job(text, jsonb), platform.add_job(text, jsonb, text, text) to ${role}`)
      // Rows, not tables: only a migration changes how a table is made.
      await client.query(`alter default privileges in schema ${area} grant select, insert, update, delete on tables to ${role}`)
      await client.query(`alter default privileges in schema ${area} grant usage on sequences to ${role}`)
      for (const f of files(area)) await once(f)
    }
  } finally { await client.end() }

  async function once({ name, at }: { name: string; at: URL }) {
    const sql = readFileSync(at, "utf8"), print = createHash("sha256").update(sql).digest("hex")
    const { rows: [ran] } = await client.query<{ print: string }>("select print from platform.migrations where name = $1", [name])
    if (ran && ran.print !== print) throw new Error(`${name} has run already and was changed since. Write a new file instead`)
    if (ran) return
    await client.query("begin")
    try {
      await client.query(sql)
      await client.query("insert into platform.migrations (name, print) values ($1, $2)", [name, print])
      await client.query("commit")
    } catch (error) { await client.query("rollback"); throw error }
    say(`Ran ${name}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await migrate()
