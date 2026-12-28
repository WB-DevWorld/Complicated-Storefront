import type { Payload } from "payload"
import { idOf } from "./access"
import { askBackend, backendOf, told } from "./backend"
import { shutShops } from "./brands"

/**
 * Tells the back end's registry which brands and shops there are (docs/architecture/BACK-END.md): it gives each its
 * lasting id, and says whose every order and number is. All at once, soon after the start, whenever something of it
 * changed, and once an hour. Off until BACKEND_PARTS names `registry`.
 */
const on = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("registry") && backendOf() !== null
const all = { overrideAccess: true, depth: 0, pagination: false } as const
const HOUR = 3_600_000, wait = () => (process.env.REGISTRY_SECONDS ? Number(process.env.REGISTRY_SECONDS) || 60 : 60) * 1000

/** As they are now. The brand counts as soon as it is saved, also in a draft. The rest is what customers have, or the draft of a shop they never saw. */
export async function listed(payload: Payload) {
  const wanted = { collection: "shops", ...all, sort: "id", select: { key: true, name: true, brand: true, connection: { salesChannelId: true }, selling: { shipsFrom: true, checkoutCountries: true } } } as const
  const { docs: brands } = await payload.find({ collection: "brands", ...all, sort: "id", select: { name: true, company: true, status: true } })
  const { docs: drafts } = await payload.find({ ...wanted, draft: true })
  const open = new Map((await payload.find({ ...wanted, draft: false, where: { _status: { equals: "published" } } })).docs.map((s) => [s.id, s]))
  const rest = drafts.flatMap((s) => (open.has(s.id) ? [] : s.id))
  const before = new Set(rest.length ? (await payload.findVersions({ collection: "shops", ...all, where: { and: [{ parent: { in: rest } }, { "version._status": { equals: "published" } }] }, select: { parent: true } })).docs.map((v) => idOf(v.parent)) : [])
  const shut = await shutShops(payload), rules = new Set((await payload.find({ collection: "shop-access", ...all, where: { found: { equals: true } }, select: { shop: true } })).docs.map((r) => idOf(r.shop)))
  const shops = drafts.map((draft) => {
    const s = open.get(draft.id) ?? draft
    // A suspended brand is not a pause: the registry knows it from the brand itself.
    const status = open.has(s.id) ? (shut.get(s.id) === "shop" ? "paused" : "open") : before.has(s.id) ? "paused" : "preparing"
    return { id: s.id, key: s.key, name: s.name, brand: (idOf(draft.brand) as number | undefined) ?? null, status, found: rules.has(s.id), channel: s.connection?.salesChannelId?.trim() || null }
  })
  // A brand's form doesn't ask for its country. The first of its shops that says where the goods leave from tells it.
  const countryOf = (brand: number) => { for (const d of drafts) if (idOf(d.brand) === brand) { const c = d.selling?.shipsFrom ?? d.selling?.checkoutCountries?.[0]; if (c) return c.toUpperCase() } return null }
  return { brands: brands.map((b) => ({ id: b.id, name: b.name, legalName: b.company?.trim() || null, country: countryOf(b.id), status: b.status === "suspended" || b.status === "closed" ? b.status : "active" })), shops }
}

export function followListed(ready: () => Promise<Payload>) {
  if (!on()) return
  let sent = "", at = 0
  const next = (ms: number) => void setTimeout(async () => {
    try {
      const list = await listed(await ready()), now = JSON.stringify(list)
      if (now !== sent || Date.now() - at > HOUR) {
        const { left } = await askBackend<{ left: object[] }>("registry/listed", list, 20_000)
        if (left.length) console.error(JSON.stringify({ event: "registry_left_out", left }))
        else if (!sent) console.log(JSON.stringify({ event: "registry_listed", brands: list.brands.length, shops: list.shops.length }))
        sent = now; at = Date.now()
      }
    } catch (error) { console.error(JSON.stringify({ event: "registry_not_listed", reason: told(error) })) }
    next(wait())
  }, ms).unref()
  next(1000)
}
