import { z } from "zod"
import { keepAddress } from "@/auth/checkout"
import { attachCustomer } from "@/auth/customer"
import { stationOf, withStation } from "@/lib/delivery"
import { cart, setAddress } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { nameIn, nameParts } from "@/lib/person"
import { marksOf } from "@/lib/campaign"
import { postcodeFits, regionIn } from "@/lib/regions"
import { ownCart, setAside } from "@/lib/settle"
import { type Box, BOXES, type Fault, forgetTyped, keepTyped } from "@/lib/typed"

const line = z.string().trim().max(200)
const need = line.min(1)
const details = z.object({
  email: z.email().max(200), name: need, phone: need.regex(/^[+\d][\d\s().-]{6,24}$/),
  address_1: need, address_2: line.default(""), city: need, province: need, postal_code: line.default(""),
  business: line.default(""), tin: line.default(""),
}).refine((d) => d.business || !d.tin, { path: ["business"] })
const valueOf = (form: FormData, box: Box) => box === "name" ? nameIn(form) : String(form.get(box) ?? "").trim()
/** Which boxes are wrong, and how. */
function faults(form: FormData, issues: z.core.$ZodIssue[], region: boolean, postcode: boolean) {
  const wrong: Partial<Record<Box, Fault>> = {}
  for (const { path: [name], code } of issues) {
    const box = BOXES.find((b) => b === name)
    if (box) wrong[box] ??= !valueOf(form, box) ? "empty" : code === "too_big" ? "long" : box === "phone" || box === "email" ? box : "empty"
  }
  if (!region) wrong.province = "region"
  if (!postcode) wrong.postal_code = "postcode"
  return wrong
}
export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  if (!w.shop.buyerDetails) { form.delete("business"); form.delete("tin") }
  const found = details.safeParse({ ...Object.fromEntries(form), name: nameIn(form) })
  const province = regionIn(w.country, String(form.get("province") ?? ""))
  const postcode = postcodeFits(w.country, String(form.get("postal_code") ?? ""))
  if (!found.success || !province || !postcode) {
    const values = Object.fromEntries(BOXES.map((b) => [b, valueOf(form, b)]))
    await keepTyped(w.shop, w.country, { values, wrong: faults(form, found.error?.issues ?? [], Boolean(province), postcode), keep: form.get("keep") === "1" })
    return goTo(`${w.url}/checkout?error=details`)
  }
  const { email, name, business, tin, ...typed } = found.data, address = { ...typed, ...nameParts(name), province }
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
    await setAddress(w.shop, id, email, { ...address, address_2, country_code: w.country }, w.lang, business ? { business_name: business, tin } : undefined, await marksOf(w.shop))
    await forgetTyped(w.shop, w.country)
    if (form.get("keep") === "1") await keepAddress(w, { ...address, address_2: stationOf(address.address_2).rest, country_code: w.country })
    // Medusa takes a delivery off that isn't offered at the new address.
    if (c.shipping_methods.length && !(await cart(w.shop, id))?.shipping_methods.length) return goTo(`${w.url}/checkout/delivery?error=delivery_again`)
  } catch (error) {
    return goTo(`${w.url}/checkout?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/checkout/delivery`)
}
