// A pretend dashboard for a server that loads one shop at a time: what dashboard/src/on-demand.ts answers, from records in memory. The real one is tried in dashboard/tests/on-demand.test.ts.
import { createHash } from "node:crypto"
import { hostsNow, type Storefront } from "@/lib/config"
import { madeFor, namesAlone } from "@/lib/key-names"
import type { Card, ChangesAnswer, ChangesAsk, Kept, One, ShopsAnswer, ShopsAsk } from "@/settings/on-demand"
import type { Store } from "@/lib/shared-cache"

type Raw = Record<string, unknown> & { id: string; hosts: string[]; publicOrigin: string; publicPath: string; formerHosts?: string[]; access?: { found?: boolean }; excludedCountries?: string[]; closed?: boolean }
const print = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("base64url")
const under = (r: Raw) => r.hosts.map((h) => h + (r.publicPath ?? ""))
const short = (r: Raw) => ({ id: r.id, publicOrigin: r.publicOrigin, publicPath: r.publicPath ?? "", hosts: r.hosts, formerHosts: r.formerHosts ?? [] })

/** As the dashboard tells all records at once: an earlier domain that another shop uses now is left out already. */
export const told = (all: Raw[]) => all.map((r) => (r.formerHosts ? { ...r, formerHosts: r.formerHosts.filter((h) => !all.some((x) => x.id !== r.id && under(x).includes(h + (r.publicPath ?? "")))) } : r))
export function pretendBoard(records: Raw[] = []) {
  let at = 100, line = "one"
  const shops = new Map<string, Raw>(), drafts = new Map<string, Raw>(), numbers = new Map<string, number>(), changed = new Map<string, number>()
  const said = { changes: [] as ChangesAsk[], shops: [] as ShopsAsk[], away: false as boolean | "slow", look: [] as string[], tell: false, /** Waits before the records are read, and before they are sent. */ before: async () => {}, after: async () => {} }
  const touch = (id: string) => { changed.set(id, at++); if (!numbers.has(id)) numbers.set(id, numbers.size + 1) }
  const publish = (...all: Raw[]) => { for (const r of all) { shops.set(r.id, r); touch(r.id) } }
  publish(...records)
  const inOrder = () => [...shops.values()].sort((a, b) => (a.id < b.id ? -1 : 1))
  const card = (r: Raw): Card => ({ ...short(r), shop: numbers.get(r.id)!, v: changed.get(r.id) ?? 0, ...(r.closed ? { closed: true } : {}), ...(r.access ? { found: r.access.found === true } : {}), ...(r.excludedCountries?.length ? { excluded: r.excludedCountries } : {}) })
  function one(id: string, tag: string, raw: Raw | undefined, draft?: true): One {
    if (!raw) return { id, draft, at, tag: "", print: "", record: null, others: [], names: [] }
    const order = inOrder(), place = order.findIndex((x) => x.id === id), rest = order.filter((x) => x.id !== id), record = draft ? raw : told(order).find((x) => x.id === id)!, former = record.formerHosts
    const mine = new Set(under(raw))
    const others = draft ? [] : rest.filter((x) => (order.indexOf(x) < place && (under(x).some((a) => mine.has(a)) || x.formerHosts?.some((h) => former?.includes(h) && x.publicPath === raw.publicPath))) || hostsNow(x).some((h) => former?.includes(h))).map(short)
    const names = namesAlone(raw as unknown as Storefront).flatMap((n): [string, string][] => { const owner = shops.has(madeFor(n) ?? "") ? madeFor(n)! : order.find((x) => namesAlone(x as unknown as Storefront).includes(n))?.id; return owner && owner !== id ? [[n, owner]] : [] })
    const whole = print([record, others, names])
    return { id, draft, at, tag: whole, print: print(record), others, names, ...(whole === tag ? { same: true, record: null } : { record }) }
  }
  const answers = async () => { if (said.away === true) throw new Error("away"); if (said.away === "slow") await new Promise(() => {}) }
  const asks = {
    changes: async (ask: ChangesAsk): Promise<ChangesAnswer> => {
      await answers(); said.changes.push(structuredClone(ask))
      const [had, since] = ask.since?.split("/") ?? [], whole = had !== line, news = [...changed].filter(([, v]) => whole || v >= Number(since)).map(([id]) => id)
      return { mark: `${line}/${at}`, line, whole, shops: (whole ? inOrder() : news.flatMap((id) => shops.get(id) ?? [])).map(card), gone: whole ? [] : news.filter((id) => !shops.has(id)).map((id) => numbers.get(id)!), look: said.look.splice(0), tell: said.tell, dashboard: "https://staff.test" }
    },
    shops: async (ask: ShopsAsk): Promise<ShopsAnswer> => {
      await answers(); said.shops.push(structuredClone(ask)); await said.before()
      // As over a network: nobody shares an object.
      const answer = JSON.parse(JSON.stringify({ line, shops: [...Object.entries(ask.shops).map(([id, tag]) => one(id, tag, shops.get(id))), ...Object.entries(ask.drafts).map(([id, tag]) => one(id, tag, drafts.get(id), true))] })) as ShopsAnswer
      await said.after()
      return answer
    },
  }
  return { asks, said, shops, drafts, publish, takeBack: (id: string) => { shops.delete(id); touch(id) }, restart: () => { line += "x" }, /** Every record asked for so far. */ asked: () => said.shops.flatMap((x) => [...Object.keys(x.shops), ...Object.keys(x.drafts).map((id) => `${id}--draft`)]) }
}

/** A shared cache and files, in memory. */
export function pretendStore() {
  const cache = new Map<string, Kept>(), files = new Map<string, Kept>(), more = { list: null as unknown }
  const copy = (x: Kept | undefined) => (x ? structuredClone(x) : null)
  const store: Store = { shared: async (id) => copy(cache.get(id)), last: async (id) => copy(cache.get(id) ?? files.get(id)), keep: async (id, kept) => { cache.set(id, structuredClone(kept)); files.set(id, structuredClone(kept)) }, drop: async (id) => { cache.delete(id); files.delete(id) }, readList: async () => more.list, keepList: async (list) => { more.list = structuredClone(list) } }
  return { store, cache, files, more }
}
