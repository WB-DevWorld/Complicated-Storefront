import { z } from "zod"
import { addressForm } from "@/auth/addresses"
import { changeAddress, Refused, saveAddress, savedAddresses } from "@/lib/medusa"
import type { Params } from "@/lib/page"
import { nameIn, nameParts } from "@/lib/person"
import { postcodeFits, regionIn } from "@/lib/regions"

const line = z.string().trim().max(200)
const need = line.min(1)
const details = z.object({ name: need, phone: need.regex(/^[+\d][\d\s().-]{6,24}$/), address_1: need, address_2: line.default(""), city: need, province: need, postal_code: line.default("") })
export async function POST(request: Request, { params }: { params: Params }) {
  const form = await request.formData(), id = String(form.get("id") ?? ""), found = details.safeParse({ ...Object.fromEntries(form), name: nameIn(form) })
  return addressForm(params, async (w, token) => {
    const province = regionIn(w.country, found.data?.province)
    if (!found.success || !province || !postcodeFits(w.country, found.data.postal_code)) return "details"
    const { name, ...rest } = found.data
    const body = { ...rest, ...nameParts(name), province, country_code: w.country }
    if (!id) return saveAddress(w.shop, token, body)
    // Only one that this shop shows this customer, as in ../remove.
    if (!(await savedAddresses(w.shop, token)).some((a) => a.id === id && a.country_code === w.country)) throw new Refused(404, "not_found", "Not an address of this shop")
    return changeAddress(w.shop, token, id, body)
  }, id)
}
