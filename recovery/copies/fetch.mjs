// Finds a copy, brings it back and opens it. For the owner's computer or the new server, with a key that may read the bucket.
//   list  <name>                          the complete copies there are
//   fetch <name> [newest|<time>] <folder> the newest copy, or the newest one made at or before that time (20280118T0915)
// Settings as for keep.mjs: COPIES_ENDPOINT, COPIES_BUCKET, COPIES_REGION, COPIES_KEY_ID, COPIES_KEY.
// COPIES_IDENTITY is the file with the private key, /key.txt when left out.
import { mkdir, readFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import { fromEnvironment } from "./bucket.mjs"
import { keysIn, open } from "./lock.mjs"
import { choose } from "./plan.mjs"

const TIERS = ["recent", "daily", "monthly"]
/** Every complete copy, by its time. The same copy can be in several places. */
export async function copies(store, name) {
  const found = new Map()
  for (const tier of TIERS) for (const path of await store.list(`${tier}/${name}/`)) {
    const [, time] = path.match(/\/(\d{8}T\d{6}Z)\/note\.json\.age$/) ?? []
    if (time && !found.has(time)) found.set(time, path.slice(0, -"note.json.age".length))
  }
  return [...found].sort(([a], [b]) => (a < b ? -1 : 1)).map(([time, path]) => ({ time, path }))
}
export async function bring(store, name, wanted, folder, keys) {
  const copy = choose(await copies(store, name), wanted)
  if (!copy) throw new Error(`no copy of ${name} ${wanted === "newest" ? "" : `from ${wanted} or before`}`)
  await mkdir(folder, { recursive: true, mode: 0o700 })
  const one = async (file) => open(await store.get(`${copy.path}${file}.age`), `${folder}/${file}`, keys)
  await one("note.json")
  const note = JSON.parse(await readFile(`${folder}/note.json`, "utf8"))
  if (note.time !== copy.time || note.name !== name || note.files.some((f) => !/^[a-z0-9_.-]+$/i.test(f))) throw new Error("the note belongs to another copy")
  for (const file of note.files) await one(file)
  return note
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [action, name, ...rest] = process.argv.slice(2), store = fromEnvironment()
  if (action === "list" && name) for (const { time, path } of await copies(store, name)) console.log(time, path.split("/")[0])
  else if (action === "fetch" && name && rest.length) {
    const folder = rest.at(-1), wanted = rest.length > 1 ? rest[0] : "newest"
    if (wanted !== "newest" && !/^\d{8}(T\d{0,6}Z?)?$/.test(wanted)) throw new Error("a time looks like 20280118T0915, in UTC")
    const keys = keysIn(await readFile(process.env.COPIES_IDENTITY ?? "/key.txt", "utf8"))
    if (!keys.length) throw new Error("no private key in that file")
    const note = await bring(store, name, wanted, folder, keys)
    console.log(`copy of ${note.time}: ${note.files.join(", ")}`)
  } else throw new Error("list <name>, or fetch <name> [newest|<time>] <folder>")
}
