import type { place } from "@/lib/page"
import { fill } from "@/text/seo"
import { Icon } from "../icons"
import { CopyLink } from "./copy-link"

/** The link that puts these goods in somebody else's basket. Closed until it is wanted, and without scripts the link can be copied by hand. */
export function ShareBasket({ w: { shop, t }, link }: { w: Pick<ReturnType<typeof place>, "shop" | "t">; link: string }) {
  return <details className="send-on"><summary>{t.shareBasket}<Icon name="next" /></summary>
    <p className="soft">{t.shareBasketWhy}</p>
    <p><a className="button" href={`https://wa.me/?text=${encodeURIComponent(`${fill(t.shareWords, { shop: shop.name })} ${link}`)}`} rel="noopener">{t.shareWhatsapp}</a></p>
    <CopyLink link={link} words={{ label: t.shareBasketLink, copy: t.shareCopy, copied: t.shareCopied }} />
  </details>
}
