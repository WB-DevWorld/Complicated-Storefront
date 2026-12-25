import { z } from "zod"
import { addressForm } from "@/auth/addresses"
import { saveAddress } from "@/lib/medusa"
import type { Params } from "@/lib/page"
import { nameIn, nameParts } from "@/lib/person"
import { regionIn } from "@/lib/regions"

const line = z.string().trim().max(200)
const need = line.min(1)
const details = z.object({ name: need, phone: need.regex(/^[+\d][\d\s().-]{6,24}$/), address_1: need, address_2: line.default(""), city: need, province: need, postal_code: line.default("") })
export async function POST(request: Request, { params }: { params: Params }) {
  const form = await request.formData(), found = details.safeParse({ ...Object.fromEntries(form), name: nameIn(form) })
  return addressForm(params, async (w, token) => {
    const province = regionIn(w.country, found.data?.province)
    if (!found.success || !province) return "details"
    const { name, ...rest } = found.data
    return saveAddress(w.shop, token, { ...rest, ...nameParts(name), province, country_code: w.country })
  })
}
