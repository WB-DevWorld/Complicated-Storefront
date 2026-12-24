import type { Region } from "@/lib/medusa"
import { priceOf, wordsFor } from "@/lib/delivery"
import { deliveryAhead } from "@/lib/delivery-ahead"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { Icon } from "../icons"

/** What delivery costs and when it comes, from Medusa, before anything is in the basket. Nothing when Medusa offers no choice. */
export async function Sending({ w: { shop, country, lang, t }, region }: { w: ReturnType<typeof place>; region: Region }) {
  const list = await deliveryAhead(shop, region.id, country)
  return list.length > 0 && <section className="panel sending" aria-labelledby="sending">
    <h2 id="sending">{t.delivery}</h2>
    <ul>{list.map((o) => {
      const amount = priceOf(o)!, words = wordsFor(o, t, lang)
      const line = <><strong>{words.name}</strong><span className="price">{amount === 0 ? t.free : money(amount, region.currency_code, lang)}</span></>
      // Medusa's words are long: until what time, where, free from how much. They open one by one.
      return <li key={o.id}>{words.description ? <details><summary>{line}<Icon name="next" /></summary><p className="soft">{words.description}</p></details> : <div>{line}</div>}</li>
    })}</ul>
    <p className="soft">{t.deliveryAhead}</p>
  </section>
}
