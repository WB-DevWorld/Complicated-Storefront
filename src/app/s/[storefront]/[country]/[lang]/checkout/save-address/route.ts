import { z } from "zod"
import { attachCustomer } from "@/auth/customer"
import { setAddress } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { read } from "@/lib/session"

const line = z.string().trim().max(200)
const need = line.min(1)
const details = z.object({
  email: z.email().max(200), first_name: need, last_name: need, phone: need.regex(/^[+\d][\d\s().-]{6,24}$/),
  address_1: need, address_2: line, city: need, province: need, postal_code: line,
})
export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const id = await read(w.shop, "cart", w.country)
  if (!id) return goTo(`${w.url}/basket`)
  const found = details.safeParse(Object.fromEntries(await request.formData()))
  if (!found.success) return goTo(`${w.url}/checkout?error=details`)
  const { email, ...address } = found.data
  try {
    await attachCustomer(w.shop, id)
    // The country is the page's, never the form's: it decides the prices.
    await setAddress(w.shop, id, email, { ...address, country_code: w.country })
  } catch (error) {
    return goTo(`${w.url}/checkout?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/checkout/delivery`)
}
