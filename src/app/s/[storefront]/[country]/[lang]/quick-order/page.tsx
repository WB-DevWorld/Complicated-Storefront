import type { Metadata } from "next"
import Link from "next/link"
import { ownPrices } from "@/auth/trade"
import { Notice } from "@/components"
import { Away } from "@/components/away"
import { Guesses } from "@/components/catalogue/guesses"
import { linesOf, type Meant, MOST_LINES, MOST_TYPED, understand } from "@/components/catalogue/lines"
import { NewRow } from "@/components/catalogue/new-row"
import { offered } from "@/components/catalogue/offer"
import { Once } from "@/components/catalogue/once"
import { OrderRows } from "@/components/catalogue/order-rows"
import { joined, market } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { quoteLink } from "@/lib/quotes"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.quickOrder, robots: { index: false } }
}
/** For somebody who knows what they need: many products and quantities at once, typed or pasted from a spreadsheet. */
export default async function QuickOrder({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, country, t, path } = w, s = await searchParams
  const typed = (one(s.list) ?? "").trim(), m = await market(shop, country)
  if (!m) return <><h1>{t.quickOrder}</h1><Away w={w} tail="/quick-order" /></>
  if (!m.canPay) return <><h1>{t.quickOrder}</h1><p className="panel">{t.noCheckout}</p></>
  const currency = m.region.currency_code
  const { lines: read, more } = linesOf(typed)
  const lines = read.length ? await understand(shop, m.region, read, (list) => ownPrices(shop, m.region, list)) : []
  const able = new Set(lines.flatMap((l) => l.kinds.map((k) => k.p)).flatMap((p) => offered(shop, country, currency, p)).map((v) => v.id))
  // The same product on two lines is one row with both quantities, because the basket takes one number for each.
  const sure = new Map<string, Meant["kinds"][number] & { quantity: number }>()
  for (const l of lines) if (l.exact && able.has(l.kinds[0]!.v.id)) { const k = l.kinds[0]!; sure.set(k.v.id, { ...k, quantity: (sure.get(k.v.id)?.quantity ?? 0) + (l.quantity ?? 1) }) }
  const shown = new Set(sure.keys())
  // Found by words: the person looks at each of them, so none is left out for being on another line too.
  const worded = lines.filter((l) => l.said), guessed = worded.filter((l) => l.kinds.some(({ v }) => able.has(v.id)))
  const open = lines.filter((l) => !l.exact && !l.said).map((l) => ({ ...l, kinds: l.kinds.filter(({ v }) => able.has(v.id) && !shown.has(v.id) && shown.add(v.id)) }))
  const choices = open.filter((l) => l.kinds.length > 0)
  const missing = [...lines.filter((l) => l.exact && !able.has(l.kinds[0]!.v.id)).map((l) => ({ text: l.text, why: t.cannotOrder })), ...open.filter((l) => !l.kinds.length).map((l) => ({ text: l.text, why: t.notFound })),
    ...worded.filter((l) => !guessed.includes(l)).map((l) => ({ text: l.text, why: l.kinds.length ? t.cannotOrder : t.notUnderstood }))]
  // Also what is sold out: a large buyer may ask for it all the same.
  const quote = quoteLink(w, joined(lines.filter((l) => l.exact).map((l) => ({ variant_id: l.kinds[0]!.v.id, quantity: l.quantity ?? 1 }))))

  return <>
    <h1>{t.quickOrder}</h1><Notice t={t} code={one(s.error)} />
    <form className="panel lines" action={`${path}/quick-order`}>
      <label htmlFor="list">{t.orderHow}</label>
      <textarea id="list" name="list" rows={typed ? 4 : 8} required defaultValue={typed} maxLength={MOST_TYPED} placeholder={t.orderLike} spellCheck={false} aria-describedby="most" />
      <p className="soft" id="most">{t.orderMost} {MOST_LINES}.</p>
      <button className={typed ? "quiet" : undefined}>{t.findThese}</button>
    </form>
    {more && <p className="notice" role="status">{t.orderCut}</p>}
    {missing.length > 0 && <div className="notice" role="status"><h2>{t.notInList}</h2><ul>{missing.map((x, i) => <li key={i}>{x.text}: {x.why}</li>)}</ul></div>}
    {sure.size + choices.length + guessed.length > 0 && <Once className="sizes" method="post" action={guessed.length ? `${path}/quick-order/add` : `${path}/basket/add`} key={typed}>
      {sure.size > 0 && <section className="panel"><h2>{t.foundThese}</h2><OrderRows w={w} currency={currency} list={[...sure.values()]} /></section>}
      {choices.map((l, i) => <section className="panel" key={i}><h2>{t.whichOne} “{l.text}”{l.quantity ? ` (${l.quantity})` : ""}</h2><OrderRows w={w} currency={currency} list={l.kinds} /></section>)}
      {guessed.length > 0 && <input type="hidden" name="list" value={typed.slice(0, MOST_TYPED)} />}
      {guessed.length > 0 && <Guesses w={w} currency={currency} lines={guessed} able={able} />}
      <button>{t.addAll}</button>
    </Once>}
    {quote && <p className="send-on"><Link href={quote} prefetch={false}>{t.quoteOrder}</Link></p>}
    {!typed && <NewRow w={w} />}
  </>
}
