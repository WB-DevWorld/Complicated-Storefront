// What this does with Postgres: a dump, what is in it, and a restore of it into a Postgres of its own.
import { execFile, spawn } from "node:child_process"
import { createWriteStream } from "node:fs"
import { mkdir, rm } from "node:fs/promises"
import { pipeline } from "node:stream/promises"
import { promisify } from "node:util"
import pg from "pg"

const run = promisify(execFile)
/** pg_restore and the server's log can print a customer's row, so only the kind of fault is said. */
const quiet = (what) => (error) => { throw new Error(`${what} failed${typeof error.code === "number" ? ` with ${error.code}` : ""}`) }
const connect = async (database, more = {}) => {
  const client = new pg.Client({ database, connectionTimeoutMillis: 10_000, ...more })
  client.on("error", () => {}) // the next question fails, and that is where it is handled
  await client.connect()
  return client
}
const using = async (database, work, more) => { const client = await connect(database, more); try { return await work(client) } finally { await client.end().catch(() => {}) } }
const name = (text) => `"${text.replaceAll('"', '""')}"`

/** Which of these databases exist, how large they are together, and how far the server's log of changes is. The same number means that nothing changed. */
export const look = (wanted, home) => using(home, async (db) => ({
  ...(await db.query("select coalesce(array_agg(datname::text), '{}') as there, coalesce(sum(pg_database_size(datname)), 0)::float8 as bytes from pg_database where datname = any($1)", [wanted.map((name) => name.replace(/\?$/, ""))])).rows[0],
  at: (await db.query("select pg_current_wal_lsn()::text as at")).rows[0].at,
}))

/** How many rows each table has. */
const count = async (db) => {
  const { rows } = await db.query("select n.nspname as s, c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname !~ '^pg_' and n.nspname <> 'information_schema' order by 1, 2"), counts = {}
  for (const { s, t } of rows) counts[`${s}.${t}`] = Number((await db.query(`select count(*) from ${name(s)}.${name(t)}`)).rows[0].count)
  return counts
}

/** The tables of a database that don't have the rows they should. */
export async function compare(database, counts, more) {
  const now = await using(database, count, more)
  return [...new Set([...Object.keys(counts), ...Object.keys(now)])].filter((table) => counts[table] !== now[table]).map((table) => `${database}: ${table}`)
}

/** Writes a dump, and gives back how many rows each table had at that very moment. */
export const dump = (database, file) => using(database, async (db) => {
  await db.query("begin isolation level repeatable read read only")
  const { rows: [{ id }] } = await db.query("select pg_export_snapshot() as id")
  await run("pg_dump", ["-Fc", `--snapshot=${id}`, "-f", file, "-d", database], { maxBuffer: 1e7 }).catch(quiet(`the dump of ${database}`))
  await run("pg_restore", ["-l", file], { maxBuffer: 1e8 }).catch(quiet(`reading the dump of ${database}`))
  return count(db)
})

/** The logins and roles. They belong to the whole server, so no dump of one database holds them. Without passwords. */
export async function roles(file) {
  const child = spawn("pg_dumpall", ["--roles-only", "--no-role-passwords"], { stdio: ["ignore", "pipe", "ignore"] }), ended = new Promise((done) => child.on("close", done).on("error", () => done(1)))
  await pipeline(child.stdout, createWriteStream(file, { mode: 0o600 }))
  if (await ended) throw new Error("the list of roles failed")
}

/** Restores the dumps into a new Postgres that only this program can reach, and counts every row again. Says what differs. */
export async function prove(dumps, rolesFile, folder) {
  const data = `${folder}/proof`, socket = `${folder}/proof-socket`, port = 5999, here = { host: socket, port, user: "proof", password: undefined }
  const env = { ...process.env, PGHOST: socket, PGPORT: String(port), PGUSER: "proof", PGPASSWORD: "", PGDATABASE: "postgres" }
  await rm(data, { recursive: true, force: true }); await rm(socket, { recursive: true, force: true }); await mkdir(socket, { recursive: true, mode: 0o700 })
  let up = false
  try {
    await run("initdb", ["-D", data, "-U", "proof", "--auth=trust", "--no-sync", "-E", "UTF8", "--locale=C.UTF-8"]).catch(quiet("preparing the proof"))
    await run("pg_ctl", ["-D", data, "-w", "-l", "/dev/null", "-o", `-c listen_addresses='' -k ${socket} -p ${port} -c fsync=off -c wal_level=minimal -c max_wal_senders=0 -c max_wal_size=128MB -c full_page_writes=off -c shared_buffers=32MB -c max_connections=10`, "start"]).catch(quiet("starting the proof"))
    up = true
    // A role that is there already is no fault.
    await run("psql", ["-X", "-q", "-f", rolesFile], { env, maxBuffer: 1e7 }).catch(quiet("the proof of the roles"))
    const wrong = []
    for (const { database, file, counts } of dumps) {
      await using("postgres", (db) => db.query(`create database ${name(database)}`), here)
      await run("pg_restore", ["--exit-on-error", "-d", database, file], { env, maxBuffer: 1e7 }).catch(quiet(`the restore of ${database}`))
      wrong.push(...await compare(database, counts, here))
    }
    return wrong
  } finally {
    if (up) await run("pg_ctl", ["-D", data, "-w", "-m", "immediate", "stop"]).catch(() => {})
    await rm(data, { recursive: true, force: true }); await rm(socket, { recursive: true, force: true })
  }
}
