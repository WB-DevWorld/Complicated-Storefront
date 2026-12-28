// What needs no package, so the repository's own tests can hold it: names, times, places and the list of settings.

/** As a compose file's own list of settings, which reads in double quotes: a backslash before a backslash, a quote and a dollar sign. */
export const settingsOf = (env) => Object.entries(env).filter(([key, value]) => key.startsWith("KEEP_") && value).sort().map(([key, value]) => `${key.slice(5)}="${value.replace(/[\\"$]/g, "\\$&").replaceAll("\n", "\\n")}"\n`).join("")
/** FOLDERS, such as "marks=/marks pictures=/uploads". The name is the archive's, so it can't be one that a copy uses already. */
export const foldersOf = (text = "") => text.split(/\s+/).filter(Boolean).map((one) => {
  const [, name, path] = /^([a-z0-9-]+)=(\/[^\s]+)$/.exec(one) ?? []
  if (!name) throw new Error("FOLDERS looks like pictures=/uploads")
  return { name, path }
})
export const stamp = (at) => at.toISOString().replace(/[-:]|\.\d+/g, "")
/** Where this copy goes: always recent, and the first of a day or month there too. */
export const places = (at, last) => ["recent", ...(last?.slice(0, 8) === stamp(at).slice(0, 8) ? [] : ["daily"]), ...(last?.slice(0, 6) === stamp(at).slice(0, 6) ? [] : ["monthly"])]
/** The newest of these copies, or the newest made at or before `wanted`. */
export const choose = (all, wanted) => (wanted === "newest" ? all : all.filter(({ time }) => time.slice(0, wanted.length) <= wanted)).at(-1)
/**
 * Which databases to copy now. `wanted` is DATABASES, where a "?" after a name says that it may not be made yet. Any other
 * one that is missing is a fault, and so is one that was there before: copies with only the roles in them would look healthy.
 */
export function present(wanted, there, before = []) {
  const names = wanted.map((name) => name.replace(/\?$/, "")), missing = names.filter((name) => !there.includes(name))
  const lost = missing.filter((name) => wanted.includes(name) || before.includes(name))
  if (lost.length) throw new Error(`there is no database ${lost.join(" or ")}`)
  if (wanted.length && missing.length === wanted.length) throw new Error("none of the databases is there")
  return { names: names.filter((name) => there.includes(name)), missing }
}
const MB = 1024 * 1024
/** How much room a copy may take on the disk: the dumps, and once a day a whole second database for the proof, its log of changes included. */
export const roomFor = (bytes, proof) => (proof ? 2 * bytes + 300 * MB : bytes)
/** Stops before anything is written when it would take more than it may, or leave the server's disk with less than 2 GB. */
export function fits(needed, most, free) {
  const mb = (bytes) => `${Math.ceil(bytes / MB)} MB`
  if (needed > most) throw new Error(`the copy may need ${mb(needed)} of disk, and COPIES_SPACE allows ${mb(most)}`)
  if (free - needed < 2048 * MB) throw new Error(`the copy may need ${mb(needed)} of disk, and only ${mb(free)} are free`)
}
