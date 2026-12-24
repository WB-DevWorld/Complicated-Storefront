import { notFound } from "next/navigation"
import { publicBase, storefront } from "@/lib/config"
import { countryOpen, languagesFor } from "@/lib/countries"
import { goTo, place } from "@/lib/page"
import { settle } from "@/lib/settle"
import { read } from "@/lib/session"

/**
 * The one address the payment page returns to. Coming here proves nothing: Medusa is asked
 * whether the basket is paid, and the customer goes back to their own country and language.
 */
export async function GET(_: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  const [country = "", language = "", paying] = (await read(shop, "pay"))?.split("/") ?? []
  const lang = countryOpen(shop, country) ? languagesFor(shop, country).find((l) => l === language) : undefined
  if (!lang) return goTo(`${publicBase(shop)}/payment/checking`)
  return settle(place(shop, country, lang), paying)
}
