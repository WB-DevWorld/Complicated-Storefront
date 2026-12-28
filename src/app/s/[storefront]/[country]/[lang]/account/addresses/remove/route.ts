import { addressForm } from "@/auth/addresses"
import { dropAddress, Refused, savedAddresses } from "@/lib/medusa"
import type { Params } from "@/lib/page"

/** Only an address this shop shows this customer. Medusa alone would also remove one the same person saved at another brand. */
export async function POST(request: Request, { params }: { params: Params }) {
  const id = String((await request.formData()).get("id") ?? "")
  return addressForm(params, async (w, token) => {
    if (!id) return "details"
    if (!(await savedAddresses(w.shop, token)).some((a) => a.id === id)) throw new Refused(404, "not_found", "Not an address of this shop")
    return dropAddress(w.shop, token, id)
  })
}
