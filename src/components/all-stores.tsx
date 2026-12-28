import { originalId } from "@/lib/preview"
import { money } from "@/lib/money"
import { neighbours } from "@/lib/neighbours"
import type { place } from "@/lib/page"
import { show } from "@/media/pictures"
import type { Offer } from "@/settings/all-stores"

type Where = ReturnType<typeof place>
/** The stores a page may name, by their short names: this one and those that chose to be found, each with the way there. */
export function storesFor(w: Where) {
  const own = { id: originalId(w.shop.id), name: w.shop.name, url: w.path, language: w.lang, shop: w.shop, own: true }
  return new Map([own, ...neighbours(w).map((s) => ({ ...s, own: false }))].map((s) => [s.id, s]))
}
export type Stores = ReturnType<typeof storesFor>

/** 1250 in a money with two decimals is 12.50. */
const whole = (minor: number, currency: string) => minor / 10 ** new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits!
export function Price({ w: { t, lang }, x }: { w: Where; x: Pick<Offer, "price" | "was" | "from" | "currency"> }) {
  if (x.price === null) return <span className="soft">{t.noPrice}</span>
  return <span className="price">{x.from && <span className="soft">{t.from} </span>}{x.was !== null && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{money(whole(x.was, x.currency), x.currency, lang)}</s> </>}{money(whole(x.price, x.currency), x.currency, lang)}</span>
}
/** The picture as the store that sells it shows it. */
export const pictureOf = (stores: Stores, x: Pick<Offer, "store" | "picture">) => { const s = stores.get(x.store); return s && x.picture ? show(s.shop, x.picture) : undefined }
export const wayTo = (stores: Stores, x: Pick<Offer, "store" | "handle">) => `${stores.get(x.store)!.url}/products/${encodeURIComponent(x.handle)}`
