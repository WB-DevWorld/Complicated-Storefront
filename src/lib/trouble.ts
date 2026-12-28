/**
 * Counts what goes wrong here, for /health/alerts, which the monitoring reads. A single failure is a line in the log;
 * this many within ten minutes are worth waking somebody.
 */
const MOST = { serverErrors: 5, ordersNotMade: 3, signInFailures: 10 }, WINDOW = 10 * 60_000
export type Trouble = keyof typeof MOST
// Next.js bundles each route apart, so the count must be one for the whole process.
const seen = ((globalThis as { __trouble?: Partial<Record<Trouble, number[]>> }).__trouble ??= {})

/** Only as many as decide are remembered, so a flood of failures costs nothing. */
export const trouble = (what: Trouble, now = Date.now()) => { seen[what] = [...(seen[what] ?? []), now].slice(-MOST[what]) }
export const often = (what: Trouble, now = Date.now()) => { const times = seen[what] ?? []; return times.length === MOST[what] && now - times[0]! < WINDOW }
/** A person who isn't allowed, changed their mind or was too slow is no trouble of ours, and nobody can ring the bell that way. */
export const signInFailed = (kind: string) => { if (["unavailable", "setup", "busy"].includes(kind)) trouble("signInFailures") }

type Check = "ok" | "attention" | "unknown" | "off"
export const checkOf = (what: Trouble): Check => (often(what) ? "attention" : "ok")
/** Everybody may read this, so it says that something is wrong and never what, how often or where. */
export const alerts = (checks: Record<string, Check>) =>
  Response.json({ status: Object.values(checks).includes("attention") ? "attention" : "ok", checks }, { headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } })
