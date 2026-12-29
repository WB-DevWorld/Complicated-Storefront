/**
 * Sends a fault to the place where faults are collected (GlitchTip, or anything else that speaks Sentry's protocol), when
 * ERRORS_DSN names one. docs/operations/OPERATIONS.md. Written out here, because Sentry's own package would also send
 * addresses, headers and what a customer typed. Only this goes: what a log line may hold, and where in the code it was.
 *
 * This file imports nothing. The dashboard uses it from here, and the back end has the same file (a test compares them).
 */
type Said = { event: string; error?: string; reason?: string; [more: string]: unknown }

/** An error's message without what could be about a person: quoted text, emails, phone numbers and what follows a "?". */
export const clean = (text: string) => text
  .replace(/"[^"]*"?/g, '"…"').replace(/\S+@\S+/g, "…").replace(/\?\S*/g, "").replace(/\+?\d[\d ()-]{6,}\d/g, "…").slice(0, 200)

type Loud = Error & { digest?: string; code?: string; query?: unknown; params?: unknown; severity?: unknown; routine?: unknown }
const inPostgres = (e: Loud) => typeof e.severity === "string" && "routine" in e
/** Names of tables and rules help whoever repairs it. Values stand in the message itself when an input was wrong (class 22), or when a rule of ours speaks (P0). */
const wordsOf = (e: Loud) => { const words = e.message.split("\nparams: ")[0]!; return inPostgres(e) && !/^(22|P0)/.test(e.code ?? "22") ? words : clean(words) }
/** What follows the message in a stack. A message can hold lines that look like steps, so without finding it there are none. */
const stepsOf = ({ stack = "", message }: Loud) => { const at = stack.indexOf(message); return message && at < 0 ? "" : stack.slice(at + message.length) }
/**
 * The same fault, fit for a log. When Postgres refuses something, the error repeats what somebody typed: in its message, in
 * `detail` and `where`, and in the list of values that Drizzle adds. The question, the code and the place in the program stay.
 */
export function quiet(error: unknown, deep = 0): unknown {
  if (!(error instanceof Error) || deep > 5) return error
  const e = error as Loud, asked = typeof e.query === "string" && "params" in e
  if (!asked && !inPostgres(e) && !(e.cause instanceof Error)) return error
  const cause = quiet(e.cause, deep + 1)
  if (!asked && !inPostgres(e) && cause === e.cause) return error
  // Whoever wraps an error often repeats its words, so nothing of the old message is kept but its beginning, cleaned.
  const said = new Error(asked ? `Failed query: ${e.query as string}` : wordsOf(e), cause === undefined ? undefined : { cause })
  said.name = e.name
  said.stack = [`${e.name}: ${said.message}`, ...stepsOf(e).split("\n").filter((line) => /^\s+at .+:\d+:\d+\)?$/.test(line))].join("\n")
  return Object.assign(said, e.digest === undefined ? {} : { digest: e.digest }, typeof e.code === "string" ? { code: e.code } : {})
}

/** Where to send, from an address such as https://<key>@errors.example/3. Null when it is empty or would travel readable. */
export function targetOf(dsn = "") {
  if (!URL.canParse(dsn)) return null
  const { protocol, host, hostname, username, pathname } = new URL(dsn), project = /^\/(\d+)\/?$/.exec(pathname)?.[1]
  if (!username || !project || !(protocol === "https:" || (protocol === "http:" && (hostname === "127.0.0.1" || /^[a-z0-9-]+$/i.test(hostname))))) return null
  return { url: `${protocol}//${host}/api/${project}/envelope/`, key: username }
}

/** The steps of a stack as function, file and line, the newest last as the protocol wants it. Never the message on top of it. */
export const framesOf = (stack = "") => stack.split("\n").flatMap((line) => {
  const [, name, file, row, column] = /^\s+at (?:(.+?) \()?(?:file:\/\/)?([^()]+?):(\d+):(\d+)\)?$/.exec(line) ?? []
  if (!file || !row) return []
  const short = file.replace(/\?.*/, "").replace(/^.*?\/(node_modules|\.next|dist|src|dashboard|backend)\//, "$1/")
  return [{ filename: short, function: name ?? "?", lineno: Number(row), colno: Number(column), in_app: !/node_modules|^node:/.test(short) }]
}).slice(0, 50).reverse()

const id = () => crypto.randomUUID().replaceAll("-", "")
export function envelopeOf({ event, error = event, reason = "", ...more }: Said, stack: string | undefined, app: string, at = new Date()) {
  const frames = framesOf(stack), tags = Object.fromEntries(Object.entries({ app, event, ...more }).filter(([, v]) => v !== undefined && v !== null && typeof v !== "object").map(([k, v]) => [k, String(v).slice(0, 200)]))
  const body = {
    event_id: id(), timestamp: at.toISOString(), platform: "node", level: "error", release: process.env.RELEASE, environment: process.env.ERRORS_ENVIRONMENT || undefined, tags,
    exception: { values: [{ type: error, value: reason, ...(frames.length ? { stacktrace: { frames } } : {}) }] },
  }
  return [{ event_id: body.event_id, sent_at: at.toISOString() }, { type: "event" }, body].map((x) => JSON.stringify(x)).join("\n")
}

const MOST = 20 // a minute: a fault on every page must not become a flood of its own
const sent = { since: 0, count: 0 }
/** Never waits, never throws, and forgets a fault that can't be sent: the log has it anyway. */
export function collect(said: Said, error: unknown, app: string) {
  const to = targetOf(process.env.ERRORS_DSN)
  if (!to) return
  if (Date.now() - sent.since > 60_000) Object.assign(sent, { since: Date.now(), count: 0 })
  if (++sent.count > MOST) return
  void fetch(to.url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(5000), body: envelopeOf(said, error instanceof Error ? error.stack : undefined, app),
    headers: { "content-type": "application/x-sentry-envelope", "x-sentry-auth": `Sentry sentry_version=7, sentry_client=storefront/1, sentry_key=${to.key}` },
  }).then((answer) => answer.body?.cancel()).catch(() => {})
}
