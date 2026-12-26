import { open } from "@/lib/vault"
import { vaultOn } from "./sealed"

/** What Medusa says about a shop, asked with the shop's own publishable key: what a customer could see there. */
type Doc = Record<string, any>
/** Medusa did not take the key. Anything else that goes wrong only means that nobody knows. */
export class KeyRefused extends Error {}
export type Region = { id: string; currency_code: string; countries: { iso_2: string }[] }
export type Store = <T>(path: string, body?: object) => Promise<T>

/** The way to ask, or why this dashboard can't. The key goes only to the address typed on this server. */
export function storeOf(record: Doc): Store | string {
  const { urlEnv, publishableKeyEnv: name } = record.medusa ?? {}, sealed = record.keys?.[name]
  if (!name) return "The shop has no Medusa key yet."
  if (!sealed) return "The key is on the shop's server, where it belongs. Only that server can try it, so there is nothing to do here."
  const url = /^([A-Z0-9_]+_)?MEDUSA_URL$/.test(urlEnv ?? "") ? process.env[urlEnv] : undefined
  if (!url) return `This dashboard doesn't know Medusa's address. ${urlEnv ?? "MEDUSA_URL"} is not set on its server.`
  if (!vaultOn()) return "This dashboard has no VAULT_KEY, so it can't use the key."
  let key: string
  try { key = open(record.id, name, sealed) } catch { return "The key can't be opened with this dashboard's VAULT_KEY. Put the key in again." }
  return async (path, body) => {
    const answer = await fetch(new URL(path, url), { method: body ? "POST" : "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4000), headers: { "x-publishable-api-key": key, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) })
    const text = await answer.text()
    // Something in front of Medusa can say no as well, so the answer must speak of the key.
    if ([400, 401].includes(answer.status) && /publishable/i.test(text)) throw new KeyRefused("Medusa doesn't take this key")
    if (!answer.ok) throw new Error(`Medusa answered ${answer.status}`)
    return JSON.parse(text)
  }
}

export const regionsIn = async (store: Store) => (await store<{ regions: Region[] }>("/store/regions?limit=100&fields=id,currency_code,*countries")).regions
export const regionOf = (regions: Region[], country: string) => regions.find((r) => r.countries.some((c) => c.iso_2 === country))
export const providersIn = async (store: Store, region: string) => (await store<{ payment_providers: { id: string }[] }>(`/store/payment-providers?region_id=${encodeURIComponent(region)}`)).payment_providers.map((p) => p.id)
export const productsIn = async (store: Store) => (await store<{ count: number }>("/store/products?limit=1&fields=id")).count

/** Medusa tells the choices only for a basket. One empty basket for each shop and country is kept while this runs, as the shop does (src/lib/delivery-ahead.ts). */
const baskets = new Map<string, string>()
export async function deliveriesIn(store: Store, shop: string, region: string, country: string, province?: string) {
  const at = `${shop}|${region}|${country}|${province ?? ""}`, ask = async (id: string) => (await store<{ shipping_options: unknown[] }>(`/store/shipping-options?cart_id=${encodeURIComponent(id)}`)).shipping_options.length
  const had = baskets.get(at)
  if (had) try { return await ask(had) } catch { baskets.delete(at) }
  const { cart } = await store<{ cart: { id: string } }>("/store/carts", { region_id: region, shipping_address: { country_code: country, ...(province ? { province } : {}) } })
  baskets.set(at, cart.id)
  return ask(cart.id)
}

/** Of these countries, the ones where Medusa surely lets nobody pay. Empty as well when it can't be asked. */
export async function cantPayIn(record: Doc, countries: string[]): Promise<string[]> {
  const store = countries.length ? storeOf(record) : ""
  if (typeof store === "string") return []
  try {
    const regions = await regionsIn(store), ids = [...new Set(countries.flatMap((c) => regionOf(regions, c)?.id ?? []))]
    const offered = new Map(await Promise.all(ids.map(async (id) => [id, (await providersIn(store, id)).length] as const)))
    return countries.filter((c) => !offered.get(regionOf(regions, c)?.id ?? ""))
  } catch { return [] }
}
