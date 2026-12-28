import { z } from "zod"
import { hasCustomers, NoCustomer, orderOf } from "@/auth/customer"
import { session, signInUrl } from "@/auth/session"
import { goTo, where } from "@/lib/page"
import { minorOf, sellersIn, SellersRefused, tellSeller } from "@/lib/sellers"
import { ABOUT, DISPUTE_WORDS, RATING_WORDS } from "@/settings/sellers"

const dispute = z.string().regex(/^dsp_[0-9a-f-]{36}$/), words = z.string().trim().min(1).max(DISPUTE_WORDS)
const typed = z.discriminatedUnion("do", [
  z.object({ do: z.literal("open"), about: z.enum(ABOUT), words, amount: z.string().max(40) }),
  z.object({ do: z.enum(["say", "appeal"]), dispute, words }),
  z.object({ do: z.literal("accept"), dispute, minor: z.coerce.number().int().min(1).optional() }),
  z.object({ do: z.literal("withdraw"), dispute }),
  z.object({ do: z.literal("picture-drop"), dispute, picture: z.string().regex(/^pic_[0-9a-f-]{36}$/) }),
  z.object({ do: z.literal("rate"), stars: z.coerce.number().int().min(1).max(5), words: z.string().trim().max(RATING_WORDS) }),
  z.object({ do: z.literal("unrate") }),
])
/** The form says only what the person wants. Whose order it is, is found here, and the back end decides the rest. */
export async function POST(request: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; id: string; part: string }> }) {
  const w = await where(params), { id, part } = await params, page = `/account/orders/${id}/seller/${part}`, here = w.url + page
  if (!hasCustomers(w.shop) || !/^\w{1,80}$/.test(id) || !/^prt_[0-9a-f-]{36}$/.test(part)) return new Response("Page not found", { status: 404 })
  const s = await session(w.shop)
  if (s.state === "signed-out") return goTo(signInUrl(w, w.path + page))
  if (s.state !== "active") return goTo(here)
  // Browsers send a line break as two characters, and the limit counts one.
  const form = Object.fromEntries([...await request.formData()].map(([k, v]) => [k, String(v).replace(/\r\n?/g, "\n")])), x = typed.safeParse(form).data
  if (!x) return goTo(`${here}?error=to_seller_details`)
  try {
    const o = await orderOf(w.shop, s.person, id), p = o && (await sellersIn(w.shop, o))?.find((y) => y.part === part)
    if (!o || !p) return new Response("Page not found", { status: 404 })
    if (x.do === "open") {
      const amount = minorOf(x.amount, p.currency)
      if (!amount || amount > p.most) return goTo(`${here}?error=to_seller_details`)
      await tellSeller(w.shop, o, { do: "open", part, about: x.about, words: x.words, amount, country: (await params).country, lang: w.lang })
    } else if (x.do === "rate") await tellSeller(w.shop, o, { do: "rate", part, stars: x.stars, words: x.words || null })
    else if (x.do === "unrate") await tellSeller(w.shop, o, { do: "unrate", part })
    else if (!p.disputes.some((d) => d.id === x.dispute)) return new Response("Page not found", { status: 404 })
    else if (x.do === "picture-drop") await tellSeller(w.shop, o, x)
    else await tellSeller(w.shop, o, { do: "act", dispute: x.dispute, act: x.do, ...("words" in x ? { words: x.words } : {}), ...("minor" in x ? { amount: x.minor } : {}) })
    return goTo(here)
  } catch (error) {
    if (error instanceof NoCustomer) return goTo(here) // The page says why.
    // Never who wrote, or what.
    console.error(JSON.stringify({ event: "seller_not_told", storefront: w.shop.id, do: x.do, reason: (error as Error).message.slice(0, 200) }))
    return goTo(`${here}?error=${error instanceof SellersRefused && error.status === 409 ? "to_seller_changed" : "to_seller"}`)
  }
}
