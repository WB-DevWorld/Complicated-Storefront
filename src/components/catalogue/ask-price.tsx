import Link from "next/link"
import type { place } from "@/lib/page"
import { quoteLink } from "@/lib/quotes"

/** On a product's page: the way to ask for a price for many, also of what is sold out. Nothing while the shop takes no such requests. */
export function AskPrice({ w, variant }: { w: Pick<ReturnType<typeof place>, "shop" | "path" | "t">; variant: string | undefined }) {
  const to = variant ? quoteLink(w, [{ variant_id: variant, quantity: 1 }]) : null
  return to && <p className="ask-price"><Link href={to} prefetch={false} rel="nofollow">{w.t.quoteProduct}</Link></p>
}
