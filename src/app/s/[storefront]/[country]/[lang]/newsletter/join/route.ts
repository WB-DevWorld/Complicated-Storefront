import { notFound } from "next/navigation"
import { z } from "zod"
import { goTo, type Params, where } from "@/lib/page"
import { mayAsk } from "@/newsletter/limits"
import { passFor } from "@/newsletter/pass"
import { askToConfirm, newsletterOf, worked } from "@/newsletter/service"

const address = z.string().trim().pipe(z.email().max(200))

/** Sends an email that asks to confirm. Nothing is stored, and the answer never says whether somebody is on the list. */
export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params), n = newsletterOf(w.shop), page = `${w.url}/newsletter`
  if (!n) notFound()
  const form = await request.formData()
  if (form.get("nickname")) return goTo(`${page}?sent=1`)
  const email = address.safeParse(form.get("email"))
  if (!email.success) return goTo(`${page}?error=email`)
  // proxy.ts let this through only from the website in front, so the visitor it names is the real one.
  const visitor = w.shop.edgeKeyEnv ? request.headers.get("x-client-ip") : null
  const verdict = mayAsk(w.shop, n, email.data, visitor)
  if (verdict === "wait") return goTo(`${page}?error=wait`)
  if (verdict === "full") console.error(JSON.stringify({ event: "newsletter_full", storefront: w.shop.id, limit: n.dailyLimit }))
  const sent = verdict === "quiet" || (verdict === "send" && await worked(w.shop, "ask", () => askToConfirm(w, n, email.data, `${page}?pass=${passFor(w.shop, email.data)}`)))
  return goTo(`${page}?${sent ? "sent=1" : "error=failed"}`)
}
