import { hasCustomers, join, NoCustomer } from "@/auth/customer"
import { returnPath } from "@/auth/place"
import { session, signInUrl } from "@/auth/session"
import { errorCode, goTo, type Params, where } from "@/lib/page"

/** "Use this account in this shop": the person's own yes. Without it, no customer record is made. */
export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params), { shop } = w
  if (!shop.access || !hasCustomers(shop)) return new Response("Page not found", { status: 404 })
  const wanted = String((await request.formData()).get("returnTo") ?? ""), to = returnPath(shop, wanted)?.path ?? `${w.path}/account`
  const s = await session(shop)
  if (s.state === "signed-out") return goTo(signInUrl(w, to))
  if (s.state !== "active") return goTo(`${w.url}/account`)
  // A shop that said no in the meantime, or an email that isn't confirmed: the account page says so.
  try { await join(shop, s.person) } catch (error) { return goTo(error instanceof NoCustomer ? `${w.url}/account/orders` : `${w.url}/account?error=${errorCode(error)}`) }
  return goTo(shop.publicOrigin + to)
}
