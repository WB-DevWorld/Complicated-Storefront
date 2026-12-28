import type { Storefront } from "./config"
import type { Delivery } from "./medusa"

/** What Medusa's release of January 2027 says besides (its CM-063 and CM-064). It counts only in a shop with `delivery.fromMedusa`. */
const NEW_FACTS = ["short_name", "description_fr", "arrives", "included", "open"]
/** A choice as this shop may read it: without the new facts, unless they are switched on. */
export function factsFor(s: Pick<Storefront, "delivery">, o: Delivery): Delivery {
  const all = o.metadata?.cetech_delivery
  if (s.delivery.fromMedusa || typeof all !== "object" || all === null) return o
  return { ...o, metadata: { ...o.metadata, cetech_delivery: Object.fromEntries(Object.entries(all).filter(([k]) => !NEW_FACTS.includes(k))) } }
}
