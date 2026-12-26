import { hasCustomers } from "@/auth/customer"
import { session } from "@/auth/session"
import { type Params, where } from "@/lib/page"
import { quotesTo, takeQuote } from "@/lib/quotes"
import { visitorOf } from "@/lib/visitor-address"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params), { shop } = w
  if (!quotesTo(shop)) return new Response("Page not found", { status: 404 })
  const form = await request.formData(), s = hasCustomers(shop) ? await session(shop) : null
  return takeQuote(w, form, s?.state === "active" && s.person.emailVerified ? s.person.email ?? null : null, visitorOf(shop, request.headers))
}
