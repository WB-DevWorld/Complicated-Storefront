// Sends copies to another provider, every COPIES_MINUTES when something changed and at least once a day.
//
// One copy is a folder:  recent/<COPIES_NAME>/<time>/  with a dump of each database, the roles, an archive of each folder of
// files, the settings of the service and, last of all, note.json. Without a note it isn't complete. The first copy of a day is also in daily/, the first of a month
// in monthly/, and the bucket's own rules delete each at its age. Once a day a copy is proven before it goes: restored into a
// new Postgres in this container, every row counted.
//
//   DATABASES       names with a space between; may be empty, then only folders and settings are kept. "backend?" may not be made yet;
//                   any other name that is missing is a fault
//   FOLDERS         folders of files to keep too, as name=/path with a space between. Mounted read-only
//   COPIES_NAME     which service this is, such as staging/dashboard
//   COPIES_TO       public keys (age1…) with a space between. Any one of their private keys opens the copies
//   COPIES_ENDPOINT, COPIES_BUCKET, COPIES_REGION, COPIES_KEY_ID, COPIES_KEY    the bucket, with a key that may only write
//   COPIES_SPACE    how many MB of the server's disk a copy may take while it is made, 2000 when left out
//   COPIES_PING     an address that hears of every good copy and complains when it hears nothing (healthchecks.io)
//   KEEP_<NAME>     a setting of the service, kept as <NAME>
import { mkdir, rm, statfs, writeFile } from "node:fs/promises"
import { setTimeout as wait } from "node:timers/promises"
import { pathToFileURL } from "node:url"
import { fromEnvironment } from "./bucket.mjs"
import { dump, look, prove, roles } from "./databases.mjs"
import { lock } from "./lock.mjs"
import { archive, lookInto } from "./folders.mjs"
import { fits, foldersOf, places, present, roomFor, settingsOf, stamp } from "./plan.mjs"

/** One copy. Gives back what to remember, or the same as before when nothing changed. */
export async function round({ store, name, databases, folders = [], keys, folder, settings, home, space }, was = {}, at = new Date()) {
  const found = databases.length ? await look(databases, home) : { there: [], bytes: 0, at: "" }, where = places(at, was.time), daily = where.includes("daily")
  const { names, missing } = present(databases, found.there, was.names)
  const kept = await lookInto(folders), now = [found.at, ...kept.map((k) => k.at)].join(" ")
  if (!daily && now === was.at) return { ...was, same: true }
  await rm(folder, { recursive: true, force: true }); await mkdir(folder, { recursive: true, mode: 0o700 })
  const disk = await statfs(folder)
  fits(roomFor(found.bytes, daily) + kept.reduce((sum, k) => sum + k.bytes, 0), space, disk.bavail * disk.bsize)
  const files = [], dumps = []
  for (const database of names) {
    const file = `${folder}/${database}.dump`
    dumps.push({ database, file, counts: await dump(database, file) }); files.push(`${database}.dump`)
  }
  if (databases.length) { await roles(`${folder}/roles.sql`); files.push("roles.sql") }
  if (daily && dumps.length) { const wrong = await prove(dumps, `${folder}/roles.sql`, folder); if (wrong.length) throw new Error(`the proof found other rows in ${wrong.slice(0, 5).join(", ")}`) }
  const held = {}
  for (const { name, path } of folders) { held[name] = await archive(path, `${folder}/${name}.tar`); files.push(`${name}.tar`) }
  if (settings) { await writeFile(`${folder}/settings.env`, settings, { mode: 0o600 }); files.push("settings.env") }
  if (!files.length) throw new Error("there is nothing to copy")
  const time = stamp(at), proven = daily && dumps.length + folders.length > 0
  await writeFile(`${folder}/note.json`, JSON.stringify({ time, name, files, missing, proven, folders: held, rows: Object.fromEntries(dumps.map((d) => [d.database, d.counts])) }), { mode: 0o600 })
  let bytes = 0
  for (const file of [...files, "note.json"]) {
    await lock(`${folder}/${file}`, `${folder}/${file}.age`, keys); await rm(`${folder}/${file}`)
    for (const place of where) bytes += await store.put(`${place}/${name}/${time}/${file}.age`, `${folder}/${file}.age`)
    await rm(`${folder}/${file}.age`)
  }
  return { time, at: now, names, missing, bytes, proven, files: files.length }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const env = process.env, say = (event, more) => console.log(JSON.stringify({ event, ...more }))
  if (!/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(env.COPIES_NAME ?? "")) throw new Error("Set COPIES_NAME, such as staging/dashboard")
  const job = { store: fromEnvironment(), name: env.COPIES_NAME, databases: (env.DATABASES ?? "").split(/\s+/).filter(Boolean), home: env.PGDATABASE, folders: foldersOf(env.FOLDERS), keys: (env.COPIES_TO ?? "").split(/\s+/).filter(Boolean), folder: "/work/copy", settings: settingsOf(env), space: (Number(env.COPIES_SPACE) || 2000) * 1024 * 1024 }
  const every = Math.round((Number(env.COPIES_MINUTES) || 15) * 60_000)
  const ping = (path = "") => env.COPIES_PING ? fetch(`${env.COPIES_PING}${path}`, { method: "POST", signal: AbortSignal.timeout(10_000) }).then(() => {}, () => {}) : undefined
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => process.exit(0))
  for (let was; ;) {
    const began = Date.now()
    try {
      was = await round(job, was)
      if (!was.same) say("copy_sent", { time: was.time, files: was.files, bytes: was.bytes, proven: was.proven, ...(was.missing.length ? { missing: was.missing } : {}), seconds: Math.round((Date.now() - began) / 1000) })
      await writeFile("/tmp/sent", ""); await ping()
    } catch (error) { say("copy_failed", { reason: error.message, cause: error.cause?.code }); await ping("/fail") }
    await rm(job.folder, { recursive: true, force: true })
    // Much slower than its own pace means that whole dumps no longer fit: docs/operations/RECOVERY.md says what comes next.
    if (Date.now() - began > every / 2) say("copy_slow", { seconds: Math.round((Date.now() - began) / 1000) })
    await wait(Math.max(5000, every - (Date.now() - began)))
  }
}
