// What needs no package, so the repository's own tests can hold it: names, times, places and the list of settings.

/** As a compose file's own list of settings, which reads in double quotes: a backslash before a backslash, a quote and a dollar sign. */
export const settingsOf = (env) => Object.entries(env).filter(([key, value]) => key.startsWith("KEEP_") && value).sort().map(([key, value]) => `${key.slice(5)}="${value.replace(/[\\"$]/g, "\\$&").replaceAll("\n", "\\n")}"\n`).join("")
export const stamp = (at) => at.toISOString().replace(/[-:]|\.\d+/g, "")
/** Where this copy goes: always recent, and the first of a day or month there too. */
export const places = (at, last) => ["recent", ...(last?.slice(0, 8) === stamp(at).slice(0, 8) ? [] : ["daily"]), ...(last?.slice(0, 6) === stamp(at).slice(0, 6) ? [] : ["monthly"])]
/** The newest of these copies, or the newest made at or before `wanted`. */
export const choose = (all, wanted) => (wanted === "newest" ? all : all.filter(({ time }) => time.slice(0, wanted.length) <= wanted)).at(-1)
