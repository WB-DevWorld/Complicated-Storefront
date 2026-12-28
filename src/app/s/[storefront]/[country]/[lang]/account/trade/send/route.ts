import { NoCustomer } from "@/auth/customer"
import { session, signInUrl } from "@/auth/session"
import { dropDraft, keepDraft, sendTrade, tradeForm } from "@/auth/trade-request"
import { NoAnswer, Refused } from "@/lib/medusa"
import { goTo, type Params, where } from "@/lib/page"
import { seal } from "@/lib/session"
import { tradeDetails } from "@/settings/trade"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params), to = tradeForm(w)
  if (!to) return new Response("Page not found", { status: 404 })
  const here = `${w.url}/account/trade`, s = await session(w.shop)
  if (s.state === "signed-out") return goTo(signInUrl(w, `${w.path}/account/trade`))
  if (s.state !== "active") return goTo(here)
  const form = await request.formData(), found = tradeDetails.safeParse(Object.fromEntries(form))
  keepDraft(w.shop, s.person, form)
  if (!found.success) return goTo(`${here}?error=details`)
  try {
    const done = await sendTrade(w.shop, to, s.person, found.data)
    dropDraft(w.shop, s.person)
    // Signed, so a link somebody else made can't show a request that was never sent.
    return goTo("kept" in done ? `${here}?kept=${encodeURIComponent(seal(`${w.shop.id}|trade-kept|${s.person.id}`, done.kept))}` : `${here}?sent=${encodeURIComponent(seal(`${w.shop.id}|trade|${s.person.id}`, done.reference))}`)
  } catch (error) {
    if (error instanceof NoCustomer) return goTo(here) // The page says why.
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    return goTo(`${here}?error=not_sent`)
  }
}
