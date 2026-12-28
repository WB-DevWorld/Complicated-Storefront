import { randomUUID } from "node:crypto"
import { sql } from "@payloadcms/db-postgres"
import type { Payload, PayloadRequest, Where } from "payload"
import { type Address, hostsNow, type Storefront } from "@/lib/config"
import { madeFor, namesAlone } from "@/lib/key-names"
import { type Card, type ChangesAnswer, type ChangesAsk, type One, type ShopsAsk } from "@/settings/on-demand"
import { type Id, idOf } from "./access"
import { shutShops } from "./brands"
import { typedHosts } from "./hosts"
import { heard, printOf, records } from "./publish"
import { withDomains } from "./record"

/**
 * For a shop's server that loads one shop at a time (SETTINGS_ON_DEMAND there): which shops changed, and the
 * records of a few, each made from that shop's own rows. What a record can clash with in other shops is looked
 * up here, because that server doesn't have them.
 */
type Db = { execute: (query: unknown) => Promise<{ rows: Record<string, unknown>[] }> }
const db = (payload: Payload) => (payload.db as unknown as { drizzle: Db }).drizzle
const all = { depth: 0, pagination: false, overrideAccess: true } as const

// ---- Whose an address is ----
type Placed = Address & { shop: Id; typed: string[] }
/** Of public shops, the address in use now. In the order of their short names, in which they come before one another in every answer. */
async function addressesOf(payload: Payload, where?: Where): Promise<Placed[]> {
  const { docs } = await payload.find({ collection: "shops", ...all, sort: "key", select: { key: true, address: true }, where: { and: [{ _status: { equals: "published" } }, ...(where ? [where] : [])] } })
  if (!docs.length) return []
  const own = Map.groupBy((await payload.find({ collection: "domains", ...all, sort: "id", select: { shop: true, host: true, status: true, main: true, wasLive: true }, where: { and: [{ status: { in: ["proven", "certificate", "live"] } }, ...(where ? [{ shop: { in: docs.map((s) => s.id) } }] : [])] } })).docs, (d) => idOf(d.shop))
  return docs.map((s) => {
    const { publicOrigin, publicPath, hosts, former } = s.address ?? {}
    const r = withDomains({ id: s.key, publicOrigin: publicOrigin ?? "", publicPath: publicPath ?? "", hosts: (hosts ?? []).map((h) => h.host), formerHosts: (former ?? []).map((h) => h.host) }, own.get(s.id) ?? [])
    return { ...r, shop: s.id, typed: typedHosts(s.address) }
  })
}
const nowAt = (a: Address) => { try { return hostsNow(a) } catch { return a.hosts } }
/** The shops that have something to do with these host names, whether they use them now or did before. With `req`: as the change under way has them. */
export async function near(payload: Payload, hosts: string[], req?: PayloadRequest): Promise<Id[]> {
  if (!hosts.length) return []
  const { docs } = await payload.find({ collection: "domains", ...all, req, select: { shop: true }, where: { host: { in: hosts } } })
  const { docs: typed } = await payload.find({ collection: "shops", ...all, req, select: { key: true }, where: { or: [{ "address.hosts.host": { in: hosts } }, { "address.former.host": { in: hosts } }, { "address.publicOrigin": { in: hosts.flatMap((h) => [`https://${h}`, `http://${h}`]) } }] } })
  return [...new Set([...docs.map((d) => idOf(d.shop)!), ...typed.map((s) => s.id)])]
}
/** Every host name that a record has anything to do with. */
export const allHosts = (r: Partial<Address>) => [...new Set([...nowAt({ ...r, hosts: r.hosts ?? [] } as Address), ...(r.formerHosts ?? [])])]
/** The public ones among them, in order. */
const around = async (payload: Payload, hosts: string[]) => { const ids = await near(payload, hosts); return ids.length ? addressesOf(payload, { id: { in: ids } }) : [] }
const keysOf = (a: { hosts: string[]; publicPath: string }) => a.hosts.map((h) => h + a.publicPath)
const plain = ({ id, publicOrigin, publicPath, hosts, formerHosts }: Address): Address => ({ id, publicOrigin, publicPath, hosts, formerHosts })

// ---- Records ----
type Told = { shop: Id; record: Record<string, unknown> & { id: string; closed?: boolean }; others: Address[]; names: [string, string][] }
/** What is public of these shops now, exactly as `published` has it, and what each has to be compared with in the others. */
export async function publicOf(payload: Payload, shops: unknown[]): Promise<Told[]> {
  const open = await records({ payload, draft: false, shop: shops }), shut = await shutShops(payload)
  const near = await around(payload, open.flatMap((x) => allHosts(x.record))), names = await namesOf(payload, open)
  return open.map(({ shop, record }) => {
    const former = record.formerHosts as string[] | undefined, path = record.publicPath as string, hosts = (record.hosts ?? []) as string[]
    const place = near.findIndex((x) => x.shop === shop), before = near.slice(0, Math.max(0, place)), others = near.filter((x) => x.shop !== shop)
    // An address that another shop uses now no longer leads to the shop that had it.
    const used = new Set(others.flatMap(keysOf)), left = former?.filter((h) => !used.has(h + path)), r = former ? { ...record, formerHosts: left } : record
    const mine = new Set(hosts.map((h) => h + path)), had = new Set(left?.map((h) => h + path))
    const clash = new Set([...before.filter((x) => keysOf(x).some((k) => mine.has(k)) || x.formerHosts.some((h) => had.has(h + x.publicPath))), ...others.filter((x) => nowAt(x).some((h) => left?.includes(h)))])
    return { shop, record: (shut.has(shop) ? { ...r, closed: true } : r) as Told["record"], others: others.filter((x) => clash.has(x)).map(plain), names: names(record) }
  })
}
/** Whose the names of keys in these records are, where they are another shop's: the shop's that the name is made for, or else the first one's that uses it. */
async function namesOf(payload: Payload, open: { shop: Id; record: object }[]) {
  const used = [...new Set(open.flatMap((x) => namesAlone(x.record as Storefront)))], owners = new Map<string, string>()
  // Nobody else can have a name that is made for the shop itself, so most shops ask nothing here.
  const foreign = used.filter((n) => !open.some((x) => (x.record as Storefront).id === madeFor(n)))
  if (foreign.length) {
    const { docs: made } = await payload.find({ collection: "shops", ...all, select: { key: true }, where: { key: { in: foreign.flatMap((n) => madeFor(n) ?? []) } } })
    const { docs: users } = await payload.find({ collection: "shops", ...all, sort: "key", select: { key: true, connection: true }, where: { and: [{ _status: { equals: "published" } }, { or: (["connection.publishableKeyEnv", "connection.customerKeyEnv", "connection.signIn.privateKeyEnv", "connection.orderEmails.passwordEnv"] as const).map((f) => ({ [f]: { in: foreign } })) }] } })
    for (const s of made) for (const n of foreign) if (madeFor(n) === s.key) owners.set(n, s.key!)
    for (const s of users) { const c = s.connection; for (const n of [c?.publishableKeyEnv, c?.customerKeyEnv, c?.signIn?.privateKeyEnv, c?.orderEmails?.passwordEnv]) if (n && !owners.has(n)) owners.set(n, s.key) }
  }
  for (const n of used) { const id = madeFor(n); if (id && open.some((x) => (x.record as Storefront).id === id)) owners.set(n, id) }
  return (record: object): [string, string][] => namesAlone(record as Storefront).flatMap((n) => { const id = owners.get(n); return id && id !== (record as Storefront).id ? [[n, id]] : [] })
}

/** The records that a shop's server asks for. One that can't be made says so and holds back none of the others. */
export async function shopsFor(payload: Payload, { shops, drafts }: ShopsAsk) {
  const { at, line } = await moment(payload), wanted = Object.keys(shops), looked = Object.keys(drafts)
  const numbers = wanted.length ? (await payload.find({ collection: "shops", ...all, select: { key: true }, where: { key: { in: wanted } } })).docs : []
  const draftNumbers = looked.length ? (await payload.find({ collection: "shops", ...all, draft: true, select: { key: true }, where: { key: { in: looked } } })).docs : []
  const oneByOne = async <T extends { record: object }>(ids: Id[], read: (ids: Id[]) => Promise<T[]>): Promise<(T | Id)[]> => {
    try { return ids.length ? await read(ids) : [] } catch (error) {
      if (ids.length === 1) { console.error(JSON.stringify({ event: "record_not_made", shop: ids[0], reason: (error as Error).message.slice(0, 300) })); return ids }
      const each: (T | Id)[] = []; for (const id of ids) each.push(...await oneByOne([id], read)); return each
    }
  }
  const open = await oneByOne(numbers.map((s) => s.id), (ids) => publicOf(payload, ids))
  const seen = await oneByOne(draftNumbers.map((s) => s.id), async (ids) => { const list = await records({ payload, draft: true, shop: ids }), names = await namesOf(payload, list); return list.map((x) => ({ ...x, others: [] as Address[], names: names(x.record) })) })
  const answer = (id: string, tag: string, found: Told | (typeof seen)[number] | undefined, draft?: true): One => {
    if (typeof found === "number") return { id, draft, at, failed: true, tag, print: "", record: null, others: [], names: [] }
    if (!found) return { id, draft, at, tag: "", print: "", record: null, others: [], names: [] }
    const { record, others, names } = found as Told, print = printOf(record), whole = printOf([print, others, names])
    return { id, draft, at, tag: whole, print, others, names, ...(whole === tag ? { same: true, record: null } : { record }) }
  }
  const of = (list: typeof seen, numbers: { id: Id; key?: string | null }[], id: string) => { const n = numbers.find((s) => s.key === id)?.id; return list.find((x) => (typeof x === "number" ? x === n : (x as Told).shop === n && (x as Told).record.id === id)) }
  return { line, shops: [...wanted.map((id) => answer(id, shops[id]!, of(open as typeof seen, numbers, id))), ...looked.map((id) => answer(id, drafts[id]!, of(seen, draftNumbers, id), true))] }
}

// ---- What changed ----
const KEEP = 48 * 3_600_000, GOOD = 12 * 3_600_000, HOUR = 3_600_000
const here = ((globalThis as { __onDemand?: { start: string; cleaned: number } }).__onDemand ??= { start: randomUUID().slice(0, 8), cleaned: 0 })
/** Every change with a smaller number than `at` can be seen now. The line is another one after a restart here, which can bring new code, and in a database that was put back from a copy. */
async function moment(payload: Payload) {
  const { rows: [r] } = await db(payload).execute(sql`select pg_snapshot_xmin(pg_current_snapshot())::text as at, (select oid::text from pg_database where datname = current_database()) as base, extract(epoch from pg_postmaster_start_time())::bigint::text as up`)
  return { at: Number(r!.at), line: `${here.start}-${r!.base}-${r!.up}` }
}
/**
 * Changes that were being written at the last question get their number before they can be seen. So this
 * goes on from the oldest one that was still open then, and names some twice rather than one never.
 */
export async function changesSince(payload: Payload, ask: ChangesAsk): Promise<ChangesAnswer> {
  const { at, line } = await moment(payload), [before, since, when] = ask.since?.split("/") ?? [], whole = before !== line || !/^\d+$/.test(since ?? "") || !(Date.now() - Number(when) < GOOD)
  const { rows } = await db(payload).execute(sql`select shop_id, max(xid::text::bigint)::text as v from shop_changes ${whole ? sql`` : sql`where shop_id in (select shop_id from shop_changes where xid >= ${since}::text::xid8)`} group by shop_id`)
  const changed = new Map(rows.map((r) => [Number(r.shop_id), Number(r.v)]))
  if (Date.now() - here.cleaned > HOUR) { here.cleaned = Date.now(); await db(payload).execute(sql`delete from shop_changes where at < ${new Date(Date.now() - KEEP).toISOString()}::timestamptz`) }
  const shops = whole || changed.size ? await cards(payload, whole ? undefined : [...changed.keys()], changed) : [], there = new Set(shops.map((s) => s.shop))
  const tell = note(ask), look = [...heard.look].slice(0, 20); heard.look.clear()
  return { mark: `${line}/${at}/${Date.now()}`, line, whole, shops, gone: whole ? [] : [...changed.keys()].filter((id) => !there.has(id)), look, tell, dashboard: process.env.DASHBOARD_ORIGIN }
}
async function cards(payload: Payload, ids: Id[] | undefined, v: Map<number, number>): Promise<Card[]> {
  const shops = await addressesOf(payload, ids && { id: { in: ids } }), shut = await shutShops(payload)
  // Only these may be named by others, and only for them is it asked where they are open.
  const rules = (await payload.find({ collection: "shop-access", ...all, select: { shop: true, found: true }, where: ids ? { shop: { in: ids } } : {} })).docs, found = new Map(rules.map((r) => [idOf(r.shop), r.found === true])), open = shops.filter((s) => found.get(s.shop)).map((s) => s.shop)
  const excluded = new Map(open.length ? (await payload.find({ collection: "shops", ...all, select: { selling: { excludedCountries: true } }, where: { id: { in: open } } })).docs.map((s) => [s.id, (s.selling?.excludedCountries ?? []) as string[]]) : [])
  return shops.map(({ shop, typed: _, ...s }) => ({ ...s, shop: shop as number, v: v.get(shop as number) ?? 0, ...(shut.has(shop) ? { closed: true } : {}), ...(found.has(shop) ? { found: found.get(shop)! } : {}), ...(excluded.get(shop as number)?.length ? { excluded: excluded.get(shop as number)! } : {}) }))
}

/** Remembers what this server has. True when it has to say all of it, because nobody here knows. */
function note({ server, holds, refused }: ChangesAsk) {
  const had = heard.servers.get(server), known = holds ?? had?.holds
  heard.servers.delete(server)
  heard.servers.set(server, { at: Date.now(), holds: known ?? {}, refused })
  // A server that was stopped or replaced says nothing any more.
  for (const [name, s] of heard.servers) if (Date.now() - s.at > 10 * 60_000 || heard.servers.size > 50) heard.servers.delete(name)
  return !known
}
