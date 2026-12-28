import type { place } from "@/lib/page"
import { nameOf, PageLinks } from "../page-links"
import { NotHere } from "../wanted"

/** After a search that found nothing: asking for the product, and the ways to ask that the shop's record has. */
export function StillNot({ w, q }: { w: ReturnType<typeof place>; q: string }) {
  const { shop, t } = w, { whatsapp } = shop.brand, chat = whatsapp && `https://wa.me/${whatsapp}?${new URLSearchParams({ text: `${t.askAbout} ${q}` })}`, contact = nameOf(w, "contact")
  return <><NotHere w={w} what={q} />{(chat || contact) && <><p>{t.stillNot}</p>
    {chat && <p><a className="button quiet" href={chat} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
    <PageLinks w={w} of={["contact"]} /></>}</>
}
