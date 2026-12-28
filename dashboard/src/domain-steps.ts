import { and, eq } from "@payloadcms/db-postgres/drizzle"
import type { Payload } from "payload"
import { idOf } from "./access"
import { type Cloudflare, cloudflare, CloudflareError, stateOf } from "./cloudflare"
import { isPlatforms, platformTarget, typedHosts } from "./hosts"
import { type Lookup, pointsTo, publicLookup, seesProof } from "./proof"

/**
 * Takes brands' domains one step at a time from "waiting" to "live", and out of use when their proof
 * is gone. Run every few minutes, and by the button "Check now". Every step can be done twice without harm.
 */
export const STATUSES = { waiting: "Waiting for the proof", proven: "Proven", certificate: "Waiting for the secure connection", live: "In use", failed: "Not working", removed: "Removed" } as const
export type Status = keyof typeof STATUSES
export type Domain = {
  id: number; shop: unknown; host: string; status: Status; reason?: string | null; token: string; held?: string | null; main?: boolean | null
  provenAt?: string | null; missingSince?: string | null; checkedAt?: string | null; askedAt?: string | null; wasLive?: boolean | null; cloudflareId?: string | null; createdAt: string; updatedAt: string
}
type Patch = Partial<Omit<Domain, "id" | "shop" | "host" | "token" | "createdAt" | "updatedAt">>

const HOUR = 3_600_000, DAY = 24 * HOUR
/** How long a proof may be gone before the domain is taken out of use. */
export const GRACE = 7 * DAY
/** A domain nobody proves is not looked up for ever. "Check now" still works. */
const GIVE_UP = 30 * DAY
export const NOT_ON = "The platform's own domain service is not switched on yet"
const TAKEN = "Another shop here has already proven this domain. If it is yours, ask the platform owner."
const proven = (s: Status) => s === "proven" || s === "certificate" || s === "live"
const age = (at: string | null | undefined, now: number) => (at ? now - Date.parse(at) : Infinity)
const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })

/** Whether it is time to ask DNS again: often while the brand waits for it, then every hour, and a failed one once a day. */
const proofDue = (d: Domain, now: number) => age(d.checkedAt, now) >= (d.status === "waiting" && age(d.createdAt, now) < DAY ? 0 : d.status === "failed" ? DAY : HOUR)

/** The proof's part of a step. No network and no clock of its own, so that every case can be tried. */
export function afterLook(d: Domain, seen: "there" | "gone" | "unknown", now: number): Patch {
  const at = new Date(now).toISOString()
  if (!proven(d.status)) {
    if (seen === "there") return { checkedAt: at, status: "proven", held: d.host, provenAt: at, missingSince: null, reason: null }
    if (d.status === "failed") return { checkedAt: at }
    if (seen === "unknown") return { checkedAt: at, reason: "DNS did not answer. We try again by ourselves." }
    if (age(d.createdAt, now) > GIVE_UP) return { checkedAt: at, status: "failed", reason: "The TXT record didn't come for 30 days. Add it, then choose Check now." }
    return { checkedAt: at, reason: "We don't see the TXT record yet. After you add it, DNS can take a few minutes, sometimes some hours." }
  }
  if (seen === "there") return { checkedAt: at, missingSince: null, ...(d.missingSince ? { reason: null } : {}) }
  if (seen === "unknown") return { checkedAt: at }
  const since = d.missingSince ? Date.parse(d.missingSince) : now
  if (now - since >= GRACE) return { checkedAt: at, status: "failed", held: null, main: false, wasLive: false, provenAt: null, missingSince: null, reason: "The TXT record was gone for 7 days, so this domain is no longer in use. Put it back, then choose Check now." }
  return { checkedAt: at, missingSince: new Date(since).toISOString(), reason: `The TXT record is gone from your DNS. Put it back before ${day(since + GRACE)}, or this domain stops working here.` }
}

// ---- The database ----
type Table = Record<string, never>
type Db = { drizzle: { update: (t: Table) => { set: (v: object) => { where: (w: unknown) => { returning: (what: object) => Promise<{ id: number }[]> } } } }; tables: Record<string, Table>; pool: { connect: () => Promise<{ query: (q: string, v?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>; release: (broken?: boolean) => void }> } }
const db = (payload: Payload) => payload.db as unknown as Db
const read = async (payload: Payload, id: number) => (await payload.find({ collection: "domains", where: { id: { equals: id } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as Domain | undefined
/** Writes only if nobody changed the domain since it was read: somebody may remove it while we wait for DNS or Cloudflare. */
async function save(payload: Payload, d: Domain, patch: Patch): Promise<Domain | undefined> {
  const { drizzle, tables } = db(payload), t = tables.domains!, updatedAt = new Date(Math.max(Date.now(), Date.parse(d.updatedAt) + 1)).toISOString()
  const done = await drizzle.update(t).set({ ...patch, updatedAt }).where(and(eq(t.id!, d.id), eq(t.updatedAt!, d.updatedAt))).returning({ id: t.id })
  if (done.length && patch.status && patch.status !== d.status) say("domain_changed", d, { from: d.status, to: patch.status })
  return done.length ? { ...d, ...patch, updatedAt } : undefined
}
const taken = (error: unknown) => [error, (error as { cause?: unknown }).cause].some((e) => (e as { code?: string } | undefined)?.code === "23505")
const say = (event: string, d: Domain, more: object) => console.error(JSON.stringify({ event, domain: d.host, shop: idOf(d.shop), ...more }))

/** Another shop is public with this address because the platform owner typed it. */
export async function typedElsewhere(payload: Payload, host: string, shop: unknown) {
  const { docs } = await payload.find({ collection: "shops", draft: false, where: { _status: { equals: "published" } }, depth: 0, pagination: false, overrideAccess: true, select: { address: true } })
  return docs.some((s) => s.id !== shop && typedHosts(s.address).includes(host))
}

// ---- One step ----
export type Tools = { dns: Lookup; cloudflare: Cloudflare | null; now?: number }
const tools = (): Tools => ({ dns: publicLookup(), cloudflare: cloudflare() })

/** Only one thing at a time happens to the domains of one shop. On globalThis, because Next.js bundles the round and the buttons apart. */
const lines = ((globalThis as { __domainLines?: Map<unknown, Promise<unknown>> }).__domainLines ??= new Map())
export function inLine<T>(shop: unknown, work: () => Promise<T>): Promise<T> {
  const mine = (lines.get(shop) ?? Promise.resolve()).then(work, work), end = mine.catch(() => undefined)
  lines.set(shop, end)
  void end.then(() => { if (lines.get(shop) === end) lines.delete(shop) })
  return mine
}

/** Takes one domain as far as it can go now. Call it inside `inLine`. `asked`: a person wants to know now. */
export async function step(payload: Payload, id: number, { dns, cloudflare: cf, now = Date.now() }: Tools = tools(), asked = false): Promise<Domain | undefined> {
  let d = await read(payload, id)
  if (!d) return undefined
  if (d.status === "removed") { await takeDown(payload, d, cf); return d }
  const looks = asked || proofDue(d, now)
  if (looks) {
    let patch = afterLook(d, await seesProof(dns, d.host, d.token), now)
    // The address may have become somebody else's since this domain was added.
    if (patch.status === "proven" && (isPlatforms(d.host) || await typedElsewhere(payload, d.host, idOf(d.shop)))) patch = { checkedAt: patch.checkedAt, reason: TAKEN }
    let next: Domain | undefined
    try { next = await save(payload, d, patch) } catch (error) {
      // The database lets one proven domain have a host name, whoever is quicker.
      if (!taken(error)) throw error
      next = await save(payload, d, { checkedAt: patch.checkedAt, reason: TAKEN })
    }
    if (!next) return read(payload, id)
    d = next
  }
  if (d.status === "failed") { await takeDown(payload, d, cf); return d }
  if (!proven(d.status)) return d
  return certificate(payload, d, { dns, cloudflare: cf, now }, looks)
}

const warned = (d: Domain, reason: string | null) => (d.missingSince ? d.reason : reason)
async function certificate(payload: Payload, d: Domain, { dns, cloudflare: cf, now = Date.now() }: Tools, looks: boolean) {
  const change = async (patch: Patch) => (Object.entries(patch).some(([k, v]) => (d[k as keyof Domain] ?? null) !== v) ? await save(payload, d, patch) ?? await read(payload, d.id) : d)
  // One that is in use stays in use, whether the platform owner marked it by hand or the service was switched off later.
  if (!cf) return d.status === "live" ? d : change({ status: "proven", reason: warned(d, NOT_ON) })
  if (d.status === "live" && (!d.cloudflareId || !looks)) return d
  try {
    if (!d.cloudflareId) {
      const made = await cf.create(d.host), kept = await save(payload, d, { cloudflareId: made.id, askedAt: new Date(now).toISOString(), status: "certificate", reason: warned(d, addCname(cf.target)) })
      if (kept) return kept
      // Somebody changed the domain meanwhile. If they removed it, nothing would ever take this one down.
      const fresh = await read(payload, d.id)
      if (!fresh || fresh.status === "removed" || fresh.status === "failed") await takeDown(payload, { ...(fresh ?? d), cloudflareId: made.id }, cf)
      return fresh
    }
    const found = await cf.read(d.cloudflareId)
    // Gone at Cloudflare: the next step makes it again.
    if (!found) return change({ cloudflareId: null, askedAt: null, status: "certificate", reason: warned(d, "The secure connection is being set up again.") })
    const s = stateOf(found)
    if (s.live) return change({ status: "live", wasLive: true, reason: warned(d, null) })
    if (d.status === "live" && !s.lost) return d
    const here = await pointsTo(dns, d.host, cf.target)
    if (s.stuck || (here && s.waits)) if (age(d.askedAt, now) >= HOUR) { await cf.again(d.cloudflareId); d = await save(payload, d, { askedAt: new Date(now).toISOString() }) ?? d }
    if (s.says) say("domain_waits", d, { cloudflare: found.status, certificate: found.ssl?.status, reason: s.says })
    return change({ status: "certificate", reason: warned(d, s.blocked ? "Cloudflare doesn't accept this domain. Ask the platform owner." : here ? "Your domain points here. The secure connection is being made, which usually takes a few minutes." : d.wasLive ? `Your domain no longer points here. ${addCname(cf.target)}` : addCname(cf.target)) })
  } catch (error) {
    if (!(error instanceof CloudflareError)) throw error
    say("domain_service_failed", d, { status: error.status, reason: error.message })
    return d.status === "live" ? d : change({ reason: warned(d, "The domain service did not answer as it should. We try again by ourselves.") })
  }
}
const addCname = (target: string) => `Now let your domain point here: add the CNAME record to ${target}. If you have, it can take a few minutes, sometimes some hours.`

/** After a domain is out of use: gives its certificate back, unless the name is in use again, here or in another shop. Tried again at the next round when Cloudflare doesn't answer. */
export async function takeDown(payload: Payload, d: Domain, cf: Cloudflare | null) {
  if (!d.cloudflareId || !cf) return
  const again = await payload.count({ collection: "domains", overrideAccess: true, where: { and: [{ cloudflareId: { equals: d.cloudflareId } }, { status: { in: ["proven", "certificate", "live"] } }] } })
  try {
    if (!again.totalDocs) await cf.remove(d.cloudflareId)
    await save(payload, d, { cloudflareId: null })
  } catch (error) { if (!(error instanceof CloudflareError)) throw error; say("domain_service_failed", d, { status: error.status, reason: error.message }) }
}

// ---- The round ----
/** Any number; the same for every dashboard on this database. */
const LOCK = 7_204_113
/** All domains, a few shops at a time. While another dashboard does it, such as the old one during a release, this one leaves it. The lock ends with its connection, so a crash can't keep it. */
export async function round(payload: Payload, how: Tools = tools()) {
  const line = await db(payload).pool.connect()
  let fine = false
  try {
    if (!(await line.query("select pg_try_advisory_lock($1) as mine", [LOCK])).rows[0]?.mine) { fine = true; return false }
    try {
      const { docs } = await payload.find({ collection: "domains", overrideAccess: true, depth: 0, pagination: false, sort: "checkedAt", where: { or: [{ status: { not_equals: "removed" } }, { cloudflareId: { exists: true } }] } })
      const todo = (docs as Domain[]).filter((d) => d.status === "removed" || d.status === "proven" || d.status === "certificate" || d.cloudflareId && d.status === "failed" || proofDue(d, how.now ?? Date.now()))
      await Promise.all(Array.from({ length: 4 }, async () => {
        for (let d = todo.shift(); d; d = todo.shift()) {
          const one = d
          await inLine(idOf(one.shop), () => step(payload, one.id, how)).catch((error) => say("domain_step_failed", one, { reason: (error as Error).message.slice(0, 200) }))
        }
      }))
    } finally { await line.query("select pg_advisory_unlock($1)", [LOCK]) }
    fine = true
    return true
  } finally { line.release(!fine) }
}

/** Starts the rounds. DOMAIN_SECONDS=0 switches them off. */
export function followDomains(ready: () => Promise<Payload>) {
  const seconds = Number(process.env.DOMAIN_SECONDS || 180)
  if (!(seconds > 0)) return
  const next = () => void setTimeout(async () => {
    try { await round(await ready()) } catch (error) { console.error(JSON.stringify({ event: "domain_round_failed", reason: (error as Error).message.slice(0, 200) })) }
    next()
  }, seconds * 1000).unref()
  next()
}
export const serviceOn = () => cloudflare() !== null
export const target = platformTarget
