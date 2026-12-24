import { z } from "zod"
import { buyerOf } from "@/auth/bought"
import { market, product } from "@/lib/medusa"
import { goTo, where } from "@/lib/page"
import { askReviews, mayWrite } from "@/lib/reviews"
import { NAME, WORDS } from "@/settings/reviews"

const typed = z.object({ stars: z.coerce.number().int().min(1).max(5), words: z.string().trim().min(1).max(WORDS), name: z.string().trim().min(1).max(NAME) })
/** The form says only what the person thinks. Which shop, which product and whether they bought it are found here. */
export async function POST(request: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; handle: string }> }) {
  const w = await where(params), handle = decodeURIComponent((await params).handle)
  const here = `${w.url}/products/${encodeURIComponent(handle)}/review`, missing = () => new Response("Page not found", { status: 404 })
  if (!mayWrite(w.shop)) return missing()
  try {
    const m = await market(w.shop, w.country), p = m && (await product(w.shop, m.region.id, handle))
    if (!p) return missing()
    const buyer = await buyerOf(w, p.id)
    if (buyer.state !== "may") return goTo(here) // The page says why.
    const form = Object.fromEntries(await request.formData()), whose = { shop: w.shop.id, product: p.id, by: buyer.by, proof: buyer.proof }
    if (form.remove) { await askReviews({ do: "remove", ...whose }); return goTo(`${here}?removed=1`) }
    // Browsers send a line break as two characters, and the limit counts one.
    const said = typed.safeParse({ ...form, words: String(form.words ?? "").replace(/\r\n?/g, "\n") })
    if (!said.success) return goTo(`${here}?error=review_details`)
    if (!(await askReviews({ do: "save", ...whose, title: p.title.trim().slice(0, 300), lang: w.lang, ...said.data }))) throw new Error("The dashboard kept no review")
    return goTo(here)
  } catch (error) {
    console.error(JSON.stringify({ event: "review_not_saved", storefront: w.shop.id, reason: (error as Error).message.slice(0, 200) }))
    return goTo(`${here}?error=review`)
  }
}
