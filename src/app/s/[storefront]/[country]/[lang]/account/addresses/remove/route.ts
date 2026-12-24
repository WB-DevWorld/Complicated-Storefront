import { addressForm } from "@/auth/addresses"
import { dropAddress } from "@/lib/medusa"
import type { Params } from "@/lib/page"

/** Medusa looks for the address among this customer's own, so another person's can't be removed. */
export async function POST(request: Request, { params }: { params: Params }) {
  const id = String((await request.formData()).get("id") ?? "")
  return addressForm(params, async (w, token) => (id ? dropAddress(w.shop, token, id) : "details"))
}
