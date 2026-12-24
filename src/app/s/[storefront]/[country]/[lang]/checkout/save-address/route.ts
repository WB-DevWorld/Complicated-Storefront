import { z } from "zod"
import { keepAddress } from "@/auth/checkout"
import { attachCustomer } from "@/auth/customer"
import { stationOf, withStation } from "@/lib/delivery"
import { setAddress } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { ownCart, setAside } from "@/lib/settle"

const line = z.string().trim().max(200)
const need = line.min(1)
const details = z.object({
  email: z.email().max(200), first_name: need, last_name: need, phone: need.regex(/^[+\d][\d\s().-]{6,24}$/),
  address_1: need, address_2: line, city: need, province: need, postal_code: line,
})
export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  const found = details.safeParse(Object.fromEntries(form))
  if (!found.success) return goTo(`${w.url}/checkout?error=details`)
  const { email, ...address } = found.data
  try {
    const c = await ownCart(w)
    if (!c) return goTo(`${w.url}/basket`)
    const moved = await setAside(w, c)
    if (moved === "order") return goTo(`${w.url}/order`)
    const id = moved ?? c.id
    if (!moved) await attachCustomer(w.shop, id)
    // The country is the page's, never the form's: it decides the prices.
    // A bus station chosen earlier stays with the order.
    const address_2 = withStation(stationOf(address.address_2).rest, stationOf(c.shipping_address?.address_2).station)
    await setAddress(w.shop, id, email, { ...address, address_2, country_code: w.country }, w.lang)
    if (form.get("keep") === "1") await keepAddress(w, { ...address, address_2: stationOf(address.address_2).rest, country_code: w.country })
  } catch (error) {
    return goTo(`${w.url}/checkout?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/checkout/delivery`)
}
