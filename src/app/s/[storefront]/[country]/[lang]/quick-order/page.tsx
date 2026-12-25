import type { Metadata } from "next"
import Link from "next/link"
import { ownPrices } from "@/auth/trade"
import { Notice } from "@/components"
import { Away } from "@/components/away"
import { type Meant, MOST_LINES, understand } from "@/components/catalogue/lines"
import { mostOf, offered } from "@/components/catalogue/offer"
import { Once } from "@/components/catalogue/once"
import { shownCode } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { one, type Params, type Search, where } from "@/lib/page"
import { productWords } from "@/seo/words"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.quickOrder, robots: { index: false } }
}
/** For somebody who knows what they need: many products and quantities at once, typed or pasted from a spreadsheet. */
export default async function QuickOrder({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, country, lang, t, path } = w, s = await searchParams
  const typed = (one(s.list) ?? "").trim(), m = await market(shop, country)
  if (!m) return <><h1>{t.quickOrder}</h1><Away w={w} tail="/quick-order" /></>
  if (!m.canPay) return <><h1>{t.quickOrder}</h1><p className="panel">{t.noCheckout}</p></>
  const currency = m.region.currency_code
  const lines = typed ? await understand(shop, m.region, typed, (list) => ownPrices(shop, m.region, list)) : []
  const able = new Set(lines.flatMap((l) => l.kinds.map((k) => k.p)).flatMap((p) => offered(shop, country, currency, p)).map((v) => v.id))
  // The same product on two lines is one row with both quantities, because the basket takes one number for each.
  const sure = new Map<string, Meant["kinds"][number] & { quantity: number }>()
  for (const l of lines) if (l.exact && able.has(l.kinds[0]!.v.id)) { const k = l.kinds[0]!; sure.set(k.v.id, { ...k, quantity: (sure.get(k.v.id)?.quantity ?? 0) + (l.quantity ?? 1) }) }
  const shown = new Set(sure.keys())
  const open = lines.filter((l) => !l.exact).map((l) => ({ ...l, kinds: l.kinds.filter(({ v }) => able.has(v.id) && !shown.has(v.id) && shown.add(v.id)) }))
  const choices = open.filter((l) => l.kinds.length > 0)
  const missing = [...lines.filter((l) => l.exact && !able.has(l.kinds[0]!.v.id)).map((l) => ({ text: l.text, why: t.cannotOrder })), ...open.filter((l) => !l.kinds.length).map((l) => ({ text: l.text, why: t.notFound }))]

  const Rows = ({ list }: { list: (Meant["kinds"][number] & { quantity?: number })[] }) => <table>
    <thead><tr><th scope="col">{t.product}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
    <tbody>{list.map(({ p, v, quantity }) => {
      const title = productWords(p, country, lang).title, name = p.variants.length > 1 ? `${title}, ${v.title}` : title, amount = v.calculated_price!.calculated_amount
      const best = quantitySteps(v.prices, currency).filter((x) => x.amount < amount).sort((a, b) => a.amount - b.amount || a.from - b.from)[0]
      return <tr key={v.id}><td><Link href={`${path}/products/${encodeURIComponent(p.handle)}?v=${encodeURIComponent(v.id)}`} prefetch={false}>{name}</Link>{shownCode(v) && <div className="soft">{shownCode(v)}</div>}</td>
        <td>{money(amount, currency, lang)}{best && <div><span className="bulk">{money(best.amount, currency, lang)} {t.bulkFrom} {best.from}{best.to === null ? "+" : ` – ${best.to}`}</span></div>}</td>
        <td><input type="number" name={`q.${v.id}`} aria-label={`${t.quantity}, ${name}`} min={0} max={mostOf(v)} inputMode="numeric" placeholder="0" defaultValue={quantity} />
          {quantity !== undefined && quantity > mostOf(v) && <div className="short">{t.onlyLeft} {mostOf(v)}</div>}</td></tr>
    })}</tbody></table>

  return <>
    <h1>{t.quickOrder}</h1><Notice t={t} code={one(s.error)} />
    <form className="panel lines" action={`${path}/quick-order`}>
      <label htmlFor="list">{t.orderHow}</label>
      <textarea id="list" name="list" rows={typed ? 4 : 8} required defaultValue={typed} placeholder={"ABC-123, 5\nABC-456, 20"} spellCheck={false} aria-describedby="most" />
      <p className="soft" id="most">{t.orderMost} {MOST_LINES}.</p>
      <button className={typed ? "quiet" : undefined}>{t.findThese}</button>
    </form>
    {missing.length > 0 && <div className="notice" role="status"><h2>{t.notInList}</h2><ul>{missing.map((x, i) => <li key={i}>{x.text}: {x.why}</li>)}</ul></div>}
    {sure.size + choices.length > 0 && <Once className="sizes" method="post" action={`${path}/basket/add`} key={typed}>
      {sure.size > 0 && <section className="panel"><h2>{t.foundThese}</h2><Rows list={[...sure.values()]} /></section>}
      {choices.map((l, i) => <section className="panel" key={i}><h2>{t.whichOne} “{l.text}”{l.quantity ? ` (${l.quantity})` : ""}</h2><Rows list={l.kinds} /></section>)}
      <button>{t.addAll}</button>
    </Once>}
  </>
}
