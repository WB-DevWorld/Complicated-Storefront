import { ahead, choicesFor, looked, outOfDate } from "@/lib/basket"
import { byBus, withStation } from "@/lib/delivery"
import { deliveries, reprice, setDelivery, setSecondLine } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { read } from "@/lib/session"
import { ownCart, setAside } from "@/lib/settle"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  // One answer for each seller: "option" and "station", then "option1" and "station1". Which seller it is for, the choice itself says.
  const said = (name: string) => String(form.get(name) ?? "").trim().replace(/\s+/g, " ").slice(0, 80)
  const stations = new Map([...form.keys()].flatMap((k) => { const n = k.match(/^option(\d{0,2})$/)?.[1]; return n !== undefined && said(k) ? [[said(k), said(`station${n}`)] as const] : [] }))
  if (!stations.size) return goTo(`${w.url}/checkout/delivery?error=details`)
  try {
    const kept = await read(w.shop, "cart", w.country), asked = kept ? ahead(deliveries(w.shop, kept)) : null
    const c = await ownCart(w)
    if (!c) return goTo(`${w.url}/basket`)
    // Only a choice the page offers: Medusa would also take the old, cheaper one.
    const choices = await choicesFor(w.shop, c, await looked(w.shop, w.country, c), asked), chosen = choices.map((x) => x.options.find((o) => stations.has(o.id)))
    // The page may have been open since before the hour of a delivery today.
    if (!chosen.length || !chosen.every((o) => o !== undefined)) return goTo(`${w.url}/checkout/delivery?error=delivery_again`)
    // One order has one address, so stations of several sellers stand side by side on it.
    const buses = chosen.filter(byBus).map((o) => stations.get(o.id)!), station = [...new Set(buses)].join(" / ")
    if (buses.includes("")) return goTo(`${w.url}/checkout/delivery?error=station`)
    const moved = await setAside(w, c)
    if (moved === "order") return goTo(`${w.url}/order`)
    const id = moved ?? c.id
    const before = c.shipping_address?.address_2 ?? "", line = withStation(before, station)
    if (line !== before) await setSecondLine(w.shop, c, id, w.country, line)
    for (const o of chosen) await setDelivery(w.shop, id, o.id)
    // Medusa takes off the delivery of a seller with nothing left in the basket only when it looks at the basket again.
    if (w.shop.marketplace && outOfDate(w.shop, c, choices)) await reprice(w.shop, { id, region_id: c.region_id })
  } catch (error) {
    return goTo(`${w.url}/checkout/delivery?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/checkout/pay`)
}
