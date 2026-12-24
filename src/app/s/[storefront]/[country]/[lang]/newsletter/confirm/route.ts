import { notFound } from "next/navigation"
import { goTo, type Params, where } from "@/lib/page"
import { emailIn } from "@/newsletter/pass"
import { add, newsletterOf, worked } from "@/newsletter/service"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params), n = newsletterOf(w.shop), page = `${w.url}/newsletter`
  if (!n) notFound()
  const pass = String((await request.formData()).get("pass") ?? ""), email = emailIn(w.shop, pass)
  if (!email) return goTo(`${page}?error=old`)
  // After a failure the same button is there to press again.
  return goTo(await worked(w.shop, "add", () => add(w, n, email)) ? `${page}?done=1` : `${page}?error=failed&pass=${encodeURIComponent(pass)}`)
}
