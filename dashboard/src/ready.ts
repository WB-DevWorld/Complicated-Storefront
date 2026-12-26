import { lookup } from "node:dns/promises"
import { BlockList, isIP } from "node:net"
import type { Endpoint, Payload } from "payload"
import { countryName } from "@/lib/countries"
import { inShopsWith, isOwner } from "./access"
import { READS } from "./permissions"
import { deliveriesIn, KeyRefused, productsIn, providersIn, regionOf, regionsIn, type Store, storeOf } from "./medusa"
import { recordOf, type Standing, standing } from "./publish"
import { stepLink, stepsOf } from "./todo"

/**
 * Can this shop open? One line for each thing, with what to do and who does it. It never says "ok"
 * for something nobody looked at. deploy/ready-to-sell.mjs asks the open shop itself afterwards,
 * page by page and product by product; this asks before that, from the settings and Medusa.
 */
type Doc = Record<string, any>
export type Line = { id: string; say: string; state: "ok" | "missing" | "not checked"; /** Nobody has to do anything about it: the shop opens without it, or this dashboard just can't see it. */ fine?: boolean; what?: string; who?: "The brand's staff" | "The platform owner" | "Medusa's team"; to?: string }
export type Ready = { standing: Standing; lines: Line[] }
const STAFF = "The brand's staff", OWNER = "The platform owner", MEDUSA = "Medusa's team"
/** With a basket for each, Medusa is asked about no more than these. */
const MOST = 10

const inside = new BlockList()
// The first two numbers of each network, and its size.
for (const [a, b, bits] of [[0, 0, 8], [10, 0, 8], [100, 64, 10], [127, 0, 8], [169, 254, 16], [172, 16, 12], [192, 168, 16], [224, 0, 3]] as const) inside.addSubnet(`${a}.${b}.0.0`, bits)
for (const [net, bits] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) inside.addSubnet(net, bits, "ipv6")
/** Whether the shop's address answers. Never asks an address inside our own network, whoever typed it. */
export async function answers(origin: string, path: string, open: boolean, get: typeof fetch = fetch, find: (host: string) => Promise<{ address: string; family: number }[]> = (h) => lookup(h, { all: true })): Promise<Pick<Line, "state" | "what">> {
  const { protocol, hostname, port } = new URL(origin)
  if (protocol !== "https:" || port || isIP(hostname.replace(/[[\]]/g, ""))) return { state: "not checked", what: "Only a normal https address can be tried from here." }
  let found: { address: string; family: number }[]
  try { found = await find(hostname) } catch { return { state: "missing", what: `Nobody can find ${hostname} yet. Its DNS record is missing, or is still spreading.` } }
  if (!found.length || found.some((a) => inside.check(a.address, a.family === 6 ? "ipv6" : "ipv4"))) return { state: "not checked", what: `${hostname} leads to a place that can't be tried from here.` }
  try {
    const { status, body } = await get(`${origin}${path || "/"}`, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(5000), headers: { "user-agent": "shop-dashboard-check" } })
    void body?.cancel()
    if (status >= 500) return { state: "missing", what: `${hostname} answers with an error (${status}). Its DNS record or the way to the shop's server is not right yet.` }
    // Before the first publishing the shop's server doesn't know the address, so any answer is a good one.
    if (open && status >= 400 && ![401, 403, 429].includes(status)) return { state: "missing", what: `${hostname} answers, but not with the shop (${status}).` }
    return { state: [401, 403, 429].includes(status) ? "not checked" : "ok", ...([401, 403, 429].includes(status) ? { what: `${hostname} answers, but doesn't let this dashboard look (${status}).` } : {}) }
  } catch { return { state: "missing", what: `${hostname} doesn't answer.` } }
}

const countriesOf = (record: Doc) => (record.checkoutCountries ?? []) as string[]
const named = (codes: string[]) => codes.map((c) => countryName(c, "en")).join(", ")
/** What Medusa says. `store` is the way to ask, or the reason there is none. */
export async function medusaLines(record: Doc, store: Store | string): Promise<Line[]> {
  const countries = countriesOf(record), key: Line = { id: "key", say: "Medusa takes the shop's key", state: "ok" }
  const lines: Line[] = [
    { id: "products", say: "Products are in the shop's sales channel", state: "not checked" },
    ...(countries.length ? [{ id: "regions", say: "Each country that may pay has a region", state: "not checked" as const }, { id: "providers", say: "Medusa offers the shop's ways to pay there", state: "not checked" as const }, { id: "choices", say: "Medusa offers delivery there", state: "not checked" as const }] : []),
  ]
  const none = (why: string) => [key, ...lines.map((l) => ({ ...l, what: why }))]
  if (!record.medusa?.publishableKeyEnv) { Object.assign(key, { state: "missing", what: "Make a sales channel and a publishable key for this shop in Medusa, and put the key in under Keys.", who: OWNER, to: "/admin/collections/keys/create" }); return none("The shop has no key yet.") }
  if (typeof store === "string") { Object.assign(key, { state: "not checked", fine: true, what: store }); return none("Only the shop's server can ask Medusa about this shop.").map((l) => ({ ...l, fine: true })) }
  let regions
  try { regions = await regionsIn(store) } catch (error) {
    if (error instanceof KeyRefused) { Object.assign(key, { state: "missing", what: "Medusa doesn't take this key. Copy it again from Medusa and replace it under Keys.", who: OWNER, to: "/admin/collections/keys" }); return none("Medusa doesn't take the key.") }
    key.state = "not checked"; key.what = "Medusa did not answer. Try again in a minute."; return none(key.what)
  }
  const put = async (id: string, look: () => Promise<Partial<Line>>) => {
    const line = lines.find((l) => l.id === id)
    if (line) try { Object.assign(line, { state: "ok" }, await look()) } catch { line.what = "Medusa did not answer this." }
  }
  const at = countries.map((c) => ({ c, region: regionOf(regions, c) })), placed = at.flatMap(({ c, region }) => (region ? [{ c, region: region.id }] : []))
  await Promise.all([
    put("products", async () => (await productsIn(store) > 0 ? {} : { state: "missing", what: "Nobody would see a product. Add products to this shop's sales channel, and check that the key belongs to that channel.", who: MEDUSA })),
    put("regions", async () => { const without = at.filter((x) => !x.region).map((x) => x.c); return without.length ? { state: "missing", what: `Make a region with ${named(without)}, or take it out of the countries that may pay.`, who: MEDUSA } : {} }),
    put("providers", async () => {
      const wanted = ((record.payments ?? []) as Doc[]).map((p) => p.provider as string)
      if (!wanted.length) return { state: "missing", what: "Add at least one way to pay, under Countries and payment.", who: OWNER, to: stepLink(record.number, { tab: "selling", field: "selling__payments" }) }
      const offered = new Map(await Promise.all([...new Set(placed.map((x) => x.region))].map(async (r) => [r, await providersIn(store, r)] as const)))
      const wrong = placed.flatMap(({ c, region }) => { const not = wanted.filter((p) => !offered.get(region)!.includes(p)); return not.length ? [`${countryName(c, "en")}: ${not.join(", ")}`] : [] })
      return wrong.length ? { state: "missing", what: `Medusa doesn't offer these there. ${wrong.join(". ")}. Switch them on for the region, or take them out of the shop's ways to pay.`, who: MEDUSA } : placed.length ? {} : { state: "not checked", what: "There is no region to ask about." }
    }),
    put("choices", async () => {
      if (!placed.length) return { state: "not checked", what: "There is no region to ask about." }
      const asked = placed.slice(0, MOST), counts = await Promise.all(asked.map(async ({ c, region }) => [c, await deliveriesIn(store, record.id, region, c, record.delivery?.riderRegions?.[0])] as const)), without = counts.filter(([, n]) => !n).map(([c]) => c)
      return without.length ? { state: "missing", what: `Nothing can be delivered or picked up in ${named(without)}. Add a delivery choice there in Medusa.`, who: MEDUSA } : placed.length > MOST ? { state: "not checked", what: `Good in the first ${MOST} countries. The others were not asked.` } : {}
    }),
  ])
  return [key, ...lines]
}

/** Everything but Medusa and the address, from the settings alone. `texts` are the pages that are public. */
export function settingLines(record: Doc, shop: number, texts: string[], stands: Standing): Line[] {
  const opening = stepsOf(record, false).filter((s) => s.opening).map((s): Line => {
    const isPage = s.to !== undefined, isPublic = !isPage || texts.includes(s.opening!) || (s.opening === "privacy" && texts.includes("privacy-policy"))
    if (s.done && isPublic) return { id: s.opening!, say: s.say, state: "ok" }
    return { id: s.opening!, say: s.say, state: "missing", what: s.done ? "It is written, but not public yet. Publish the page." : isPage ? `Write the page and give it the name ${s.opening}.` : "Fill it in under Look and contact.", who: STAFF, to: s.done ? "/admin/collections/pages" : stepLink(shop, s) }
  })
  const connections = (field: string) => stepLink(shop, { tab: "connections", field })
  const waits = stands.state === "waiting" || stands.state === "unheard"
  return [...opening,
    ...(countriesOf(record).length ? [] : [{ id: "countries", say: "Customers may pay in at least one country", state: "missing" as const, what: "Choose the countries where customers may pay. Until then people can only look.", who: OWNER as Line["who"], to: stepLink(shop, { tab: "selling", field: "selling__checkoutCountries" }) }]),
    { id: "server", say: "The shop's server has taken the shop", state: stands.state === "open" || stands.state === "closed" ? "ok" : waits ? "not checked" : "missing", ...(stands.state === "open" ? {} : { what: stands.state === "draft" ? "Publish the shop." : stands.say, ...(waits ? {} : { who: OWNER }) }) },
    record.orderEmails ? { id: "orderEmails", say: "Customers get an email for their order", state: "ok" } : { id: "orderEmails", say: "Customers get an email for their order", state: "missing", fine: true, what: "Not set here. The shop sends none, unless its server's own file says so. Read the warning at Order emails first.", who: OWNER, to: connections("connection__orderEmails__host") },
    record.signIn ? { id: "signIn", say: "Customers can sign in", state: "ok", ...(record.medusa?.customerKeyEnv ? {} : { what: "Their account shows no orders or addresses yet: that needs a customer key, under Keys." }) } : { id: "signIn", say: "Customers can sign in", state: "missing", fine: true, what: "Not needed to open: without it customers order as guests.", who: OWNER, to: connections("connection__signIn__clientId") },
  ]
}

/** `shop` is a shop this person may see. */
export async function readyOf(payload: Payload, shop: number): Promise<Ready | null> {
  const now = await recordOf(payload, shop, false), record = await recordOf(payload, shop, true)
  if (!record) return null
  const { docs } = await payload.find({ collection: "pages", where: { and: [{ shop: { equals: shop } }, { _status: { equals: "published" } }] }, draft: false, depth: 0, pagination: false, overrideAccess: true, select: { name: true } })
  const stands = standing(now), address: Line = { id: "address", say: "The shop's address answers", state: "missing", what: "Give the shop its address.", who: OWNER, to: stepLink(shop, { tab: "address" }) }
  const [medusa, reached] = await Promise.all([medusaLines({ ...record, number: shop }, storeOf(record)), record.publicOrigin ? answers(record.publicOrigin, record.publicPath, stands.state === "open") : null])
  if (reached) { delete address.what; delete address.to; Object.assign(address, reached); if (reached.state !== "missing") delete address.who }
  const own = settingLines(record, shop, docs.map((d) => d.name!), stands), first = own.findIndex((l) => l.id === "countries" || l.id === "server")
  return { standing: stands, lines: [...own.slice(0, first), address, ...medusa, ...own.slice(first)] }
}

/** For the people of the shop. A short memory, so that a page opened again and again doesn't ask Medusa each time. */
const kept = new Map<number, { until: number; answer: Promise<Ready | null> }>()
export const readiness: Endpoint = {
  path: "/:id/ready", method: "get",
  handler: async (req) => {
    const none = (status: number) => new Response(null, { status })
    if (!req.user) return none(401)
    const id = Number(req.routeParams?.id)
    if (!Number.isSafeInteger(id) || !(await inShopsWith("id", READS)({ req }))) return none(404)
    const mine = await req.payload.find({ collection: "shops", where: { id: { equals: id } }, limit: 1, depth: 0, draft: true, overrideAccess: false, req, select: { key: true } })
    if (!mine.docs.length) return none(404)
    let had = kept.get(id)
    if (!had || had.until < Date.now()) { kept.set(id, had = { until: Date.now() + 3000, answer: readyOf(req.payload, id) }); had.answer.catch(() => kept.delete(id)) }
    const answer = await had.answer
    if (!answer) return none(404)
    // Only the platform owner can open those places.
    return Response.json(isOwner(req.user) ? answer : { ...answer, lines: answer.lines.map(({ to, ...l }) => (l.who === STAFF && to ? { ...l, to } : l)) }, { headers: { "cache-control": "no-store" } })
  },
}
