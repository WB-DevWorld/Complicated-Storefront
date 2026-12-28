/**
 * The alarm. Every minute, from Cloudflare and not from the shop's server, it reads the shop as a
 * customer would and sends a message to a phone when something stops answering. It only reads: no
 * basket, no order. docs/runbooks/HOSTING.md, "The alarm".
 *
 * SHOP_NAME, HOME, HEALTH   the shop's name, its home page, and /healthz on the hosting name
 * MEDUSA_HEALTH             secret, may be missing: an address of Medusa that answers 200 when it is well
 * STARTED                   changes with each run of the workflow "Alarm", so that each sends its test message
 * ALARM_TOPIC, ALARM_TOKEN  secrets: the ntfy topic the phones listen to, and the key of the ntfy account that sends
 */
const LOOKS = 3, BETWEEN_MS = 20_000, PATIENCE_MS = 10_000, COPIES_READ = 4
const MINUTE = 60_000, AGAIN = [15 * MINUTE, 60 * MINUTE]
/** The hour (UTC) of the daily "all is well". If it doesn't come, the alarm itself is broken. */
const DAILY_HOUR = 7
/** What a woken person does, step by step. */
const STEPS = "https://github.com/WB-DevWorld/Complicated-Storefront/blob/main/docs/runbooks/TROUBLE.md"
/** What the shop says about itself at /health/alerts (src/lib/trouble.ts): it answers, but something in it keeps failing. */
const KEEPS_FAILING = { ordersNotMade: "Orders that aren't made", serverErrors: "Pages or forms that fail", signInFailures: "Signing in" }
const isAway = (names) => names.some((n) => !Object.values(KEEPS_FAILING).includes(n))

export default {
  // One object remembers what was said, so an alarm is one message and not one for each minute.
  async scheduled(_, env) { await env.WATCH.get(env.WATCH.idFromName("one")).fetch("https://watch/") },
}

export class Watch {
  constructor(state, env) { this.store = state.storage; this.env = env }
  async fetch() {
    // A look at a shop that is away can take longer than a minute.
    if (this.busy) return new Response("busy")
    this.busy = true
    try {
      const was = (await this.store.get("was")) ?? {}
      const { next, messages } = decide(was, await faults(this.env), Date.now(), this.env.SHOP_NAME, this.env.STARTED)
      for (const m of messages) await send(this.env, m)
      // Only after the messages went out. What could not be sent is tried again in a minute.
      if (JSON.stringify(next) !== JSON.stringify(was)) await this.store.put("was", next)
      return new Response("looked")
    } finally { this.busy = false }
  }
}

/** What does not answer, in words, after three looks in a row. One slow answer or a restart is no alarm. */
export async function faults(env, { get = fetch, pause = (ms) => new Promise((done) => setTimeout(done, ms)) } = {}) {
  let still = await look(env, get)
  for (let n = 1; n < LOOKS && still.length; n++) {
    await pause(BETWEEN_MS)
    // Only what failed every time.
    const now = await look(env, get), before = still
    still = now.filter((f) => before.some((s) => s.what === f.what))
  }
  return still
}

async function look(env, get) {
  // The cookie keeps it out of the robot check that Cloudflare gets during a flood: HOSTING.md, "Too many requests".
  const read = async (url) => {
    try {
      const r = await get(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(PATIENCE_MS), headers: { "user-agent": "storefront-release-check", cookie: "sf_watch=1" } })
      const body = await r.text()
      return { body, why: r.status === 200 ? "" : `status ${r.status}` }
    } catch { return { body: "", why: "no answer" } }
  }
  const products = async () => {
    const list = await read(`${env.HOME}/products`)
    if (list.why) return ["The product list", list.why]
    const path = new URL(env.HOME).pathname
    const one = list.body.match(new RegExp(`href="(${path}/products/[^"?#]+)"`))?.[1]
    return one ? ["A product page", (await read(new URL(one, env.HOME).href)).why] : ["The product list", "it shows no product"]
  }
  // A shop that can't say it, as one from before this page, is no alarm. Whether it answers at all is asked beside it.
  // Each copy of the shop counts its own trouble, and the router asks them in turn. So it is read several times, one after
  // the other, and one copy that says it is enough.
  const inside = async () => {
    const said = new Set()
    for (let n = 0; n < COPIES_READ; n++) {
      const { body, why } = await read(new URL("/health/alerts", env.HEALTH).href)
      if (why) break
      try { const { checks } = JSON.parse(body); for (const k in KEEPS_FAILING) if (checks[k] === "attention") said.add(k) } catch { break }
    }
    return Object.keys(KEEPS_FAILING).filter((k) => said.has(k)).map((k) => [KEEPS_FAILING[k], "several times in ten minutes"])
  }
  const failing = inside()
  const checks = await Promise.all([
    read(env.HEALTH).then((r) => ["The shop's server", r.why]),
    read(env.HOME).then((r) => ["The shop's front page", r.why]),
    products(),
    env.MEDUSA_HEALTH ? read(env.MEDUSA_HEALTH).then((r) => ["Medusa, the shop system", r.why]) : ["", ""],
  ])
  return [...checks, ...await failing].filter(([, why]) => why).map(([what = "", why = ""]) => ({ what, why }))
}

/** What to say now, and what to remember. */
export function decide(was, found, now, shop, started = "once") {
  const next = { ...was }, messages = [], day = new Date(now).toISOString().slice(0, 10)
  const names = found.map((f) => f.what), list = found.map((f) => `${f.what}: ${f.why}`).join("\n")
  if (was.on !== started) {
    next.on = started; next.day = day
    messages.push({ title: `${shop}: the alarm is on`, message: "This is the test message. From now on you hear when something stops answering.", priority: 3 })
  }
  if (found.length) {
    const since = was.since ?? now, told = was.told ?? 0
    const more = names.some((n) => !(was.names ?? []).includes(n))
    // At once, after 15 minutes, and then every hour. Also when something else stops.
    if (more || now - was.last >= AGAIN[Math.min(told - 1, 1)]) {
      messages.push({ title: `${shop}: ${isAway(names) ? "not answering" : "something keeps failing"}`, message: `${list}\nSince ${clock(since)} UTC.`, priority: 5, click: true })
      Object.assign(next, { since, names: [...new Set([...(was.names ?? []), ...names])], told: more ? 1 : told + 1, last: now })
    }
  } else if (was.since) {
    const minutes = Math.max(1, Math.round((now - was.since) / MINUTE))
    messages.push({ title: `${shop}: ${isAway(was.names) ? "answers again" : "works again"}`, message: `It ${isAway(was.names) ? "was away" : "went wrong"} for about ${minutes} minute${minutes === 1 ? "" : "s"}, since ${clock(was.since)} UTC.`, priority: 4 })
    for (const k of ["since", "names", "told", "last"]) delete next[k]
  } else if (was.on && was.day !== day && new Date(now).getUTCHours() >= DAILY_HOUR) {
    next.day = day
    messages.push({ title: `${shop}: all is well`, message: "The daily sign that the alarm itself works.", priority: 2 })
  }
  return { next, messages }
}

const clock = (ms) => new Date(ms).toISOString().slice(11, 16)

async function send(env, { title, message, priority, click }) {
  const r = await fetch("https://ntfy.sh", {
    method: "POST", signal: AbortSignal.timeout(PATIENCE_MS),
    headers: { "content-type": "application/json", authorization: `Bearer ${env.ALARM_TOKEN}` },
    body: JSON.stringify({ topic: env.ALARM_TOPIC, title, message, priority, ...(click ? { click: STEPS, actions: [{ action: "view", label: "What to do", url: STEPS }, { action: "view", label: "Open the shop", url: env.HOME }] } : {}) }),
  })
  // Never the topic or the key in the log.
  if (!r.ok) throw new Error(`The message was not taken: status ${r.status}`)
}
