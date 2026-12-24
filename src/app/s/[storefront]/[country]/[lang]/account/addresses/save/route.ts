import { z } from "zod"
import { addressForm } from "@/auth/addresses"
import { saveAddress } from "@/lib/medusa"
import type { Params } from "@/lib/page"
import { regionIn } from "@/lib/regions"

const line = z.string().trim().max(200)
const need = line.min(1)
const details = z.object({ first_name: need, last_name: need, phone: need.regex(/^[+\d][\d\s().-]{6,24}$/), address_1: need, address_2: line, city: need, province: need, postal_code: line })
export async function POST(request: Request, { params }: { params: Params }) {
  const found = details.safeParse(Object.fromEntries(await request.formData()))
  return addressForm(params, async (w, token) => {
    const province = regionIn(w.country, found.data?.province)
    return found.success && province ? saveAddress(w.shop, token, { ...found.data, province, country_code: w.country }) : "details"
  })
}
