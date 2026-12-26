import { errorCode, goTo, type Params, where } from "@/lib/page"
import { asCustomer, hasCustomers, NoCustomer } from "./customer"
import type { Person } from "./kit/index.mjs"
import { session, signInUrl } from "./session"

type Where = Awaited<ReturnType<typeof where>>
/** A form of the address page: only for the signed-in person, and always back to that page. */
export async function addressForm(params: Params, work: (w: Where, token: string) => Promise<unknown>, /** The address whose form comes back open when something was wrong. */ changing = "") {
  const w = await where(params)
  if (!hasCustomers(w.shop)) return new Response("Page not found", { status: 404 })
  const back = `${w.url}/account/addresses`
  const s = await session(w.shop)
  if (s.state === "signed-out") return goTo(signInUrl(w, `${w.path}/account/addresses`))
  if (s.state !== "active") return goTo(back)
  return change(w, s.person, work, back, changing && `&change=${encodeURIComponent(changing)}`)
}
async function change(w: Where, person: Person, work: (w: Where, token: string) => Promise<unknown>, back: string, still: string) {
  try {
    const wrong = await asCustomer(w.shop, person, (token) => work(w, token))
    return goTo(wrong === "details" ? `${back}?error=details${still}` : back)
  } catch (error) {
    return goTo(error instanceof NoCustomer ? back : `${back}?error=${errorCode(error)}${still}`)
  }
}
