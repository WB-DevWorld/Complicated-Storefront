import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { Icon, Notice, Pending } from "@/components"
import { Buy } from "@/components/catalogue/buy"
import { choices, pick } from "@/components/catalogue/choices"
import { Description } from "@/components/catalogue/description"
import { attachments, sellerOf, specifications, wordsFor } from "@/components/catalogue/facts"
import { Gallery } from "@/components/catalogue/gallery"
import { Products, type Selling, WaitingRail } from "@/components/catalogue/product-card"
import { Trail } from "@/components/catalogue/trail"
import { trail, tree } from "@/components/catalogue/tree"
import { brandOf, categories, listing } from "@/lib/catalogue"
import { isAvailable, market, type Product, product, type Region, type Variant } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { about, one, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { Picture } from "@/media/picture"
import { productMetadata } from "@/seo/metadata"
import { ProductData } from "@/seo/structured"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }
const MOST = 100_000, FEW = 5
/** As many kinds as one form of the basket takes. */
const KINDS = 100

async function find({ params }: Props) {
  const w = await where(params)
  const m = await market(w.shop, w.country)
  const handle = decodeURIComponent((await params).handle)
  const p = m && (await product(w.shop, m.region.id, handle))
  if (!m || !p) notFound()
  return { ...w, m, p, handle }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const w = await find(props)
  return productMetadata(w, w.p)
}

/** The version's own pictures first, then the product's, each once. */
function pictures(p: Product, own: unknown) {
  const mine = Array.isArray(own) ? own.filter((x): x is string => typeof x === "string" && x.startsWith("https://")) : []
  return [...new Set([...mine, ...(p.thumbnail ? [p.thumbnail] : []), ...(p.images ?? []).map((i) => i.url)])]
}

export default async function ProductPage(props: Props) {
  const w = await find(props)
  const { shop, country, lang, t, path, m, p, handle } = w
  const s = await props.searchParams
  const [rates, all] = await Promise.all([ratesFor(shop), categories(shop)])
  const v = pick(p.variants, one(s.v))
  const here = `${path}/products/${encodeURIComponent(handle)}`
  const currency = m.region.currency_code
  const price = v?.calculated_price?.calculated_amount
  const local = price === undefined ? null : about(rates, price, currency, country, lang)
  const steps = quantitySteps(v?.prices, currency).map(({ from, to, amount }) => ({ from, to, pieces: to === null ? `${from} ${t.andMore}` : from === to ? `${from}` : `${from} – ${to}`, price: money(amount, currency, lang) }))
  const words = wordsFor(p, country, lang), brand = brandOf(p), seller = sellerOf(p)
  const specs = specifications(p), files = attachments(p, "documents"), videos = attachments(p, "videos")
  const shown = pictures(p, v?.metadata?.cetech_variant_pictures)
  const stock = v && isAvailable(v)
  const most = (x: Variant) => Math.min(MOST, x.manage_inventory && !x.allow_backorder ? x.inventory_quantity ?? 0 : MOST)
  const kinds = p.variants.filter((x) => x.calculated_price && isAvailable(x)).slice(0, KINDS)
  const left = v?.manage_inventory && !v.allow_backorder ? v.inventory_quantity ?? 0 : undefined
  // The longest way down the tree says most about the product.
  const way = (p.categories ?? []).map((c) => trail(tree(all), c.handle)).sort((a, b) => b.length - a.length)[0] ?? []
  const whatsapp = shop.brand.whatsapp && `https://wa.me/${shop.brand.whatsapp}?${new URLSearchParams({ text: `${t.askAbout} ${words.title}${v?.sku ? ` (${v.sku})` : ""} ${w.url}/products/${encodeURIComponent(handle)}` })}`
  return <>
    <ProductData where={w} product={p} variant={v} />
    <Trail label={t.youAreHere} steps={[{ name: t.home, href: path }, ...way.map((c) => ({ name: c.name, href: `${path}/categories/${encodeURIComponent(c.handle)}` })), { name: words.title }]} />
    <article className="product">
      <Gallery key={shown[0]} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close }}
        slides={shown.length ? shown.map((src, i) => <Picture key={src} src={src} alt={i ? `${words.title}, ${t.picture.toLowerCase()} ${i + 1}` : words.title} first={i === 0} />) : [<Picture key="none" src={null} alt="" />]}
        thumbs={shown.map((src) => <Picture key={src} src={src} alt="" />)} />
      <div>
        <Notice t={t} code={one(s.error)} />
        {brand && <p className="soft maker">{brand}</p>}
        <h1>{words.title}</h1>
        <div className="big">
          {price === undefined ? <p>{t.noPrice}</p> : <span className="price">{money(price, currency, lang)}</span>}
          {local && rates && <p className="soft">{t.about} {local}. {t.rateAt} {rates.at.toLocaleString(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC. {t.yourBank}</p>}
        </div>
        {words.summary && <p>{words.summary}</p>}
        {v && <p className={`stock ${stock ? "yes" : "no"}`}>{!stock ? t.outOfStock : left !== undefined && left <= FEW ? `${t.onlyLeft} ${left}` : t.inStock}{seller && <span> · {t.soldBy} {seller}</span>}</p>}
        {choices(p, v).map((g, i) => <div className="option" key={i}>
          <h2>{g.title ?? t.choices}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={`${here}?v=${c.variant}`} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{c.value}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        <Buy key={v?.id} steps={steps} form={v && price !== undefined && stock && m.canPay ? { action: `${path}/basket/add`, variant: v.id, handle, max: most(v) } : undefined}
          words={{ bulk: t.bulk, pieces: t.pieces, priceEach: t.priceEach, quantity: t.quantity, add: t.add, adding: t.adding, fewer: t.fewer, more: t.more }} />
        {m.canPay && kinds.length > 1 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={`${path}/basket/add`}><input type="hidden" name="handle" value={handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{kinds.map((x) => <tr key={x.id}><td>{x.title}</td><td>{money(x.calculated_price!.calculated_amount, currency, lang)}</td>
              <td><input type="number" name={`q.${x.id}`} aria-label={`${t.quantity}, ${x.title}`} min={0} max={most(x)} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        {!m.canPay && <p className="panel">{t.noCheckout}</p>}
        {whatsapp && <p className="ask"><a className="button quiet" href={whatsapp} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
        {specs.length > 0 && <section className="facts"><h2>{t.specs}</h2>{specs.map((g) => <table key={g.group}>{g.group && <caption>{g.group}</caption>}
          <tbody>{g.specs.map((x, i) => <tr key={i}><th scope="row">{x.name}</th><td>{x.value}</td></tr>)}</tbody></table>)}</section>}
        {words.description && <section className="facts"><h2>{t.description}</h2><Description source={words.description} /></section>}
        {[{ name: t.files, list: files }, { name: t.videos, list: videos }].map(({ name, list }) => list.length > 0 && <section className="facts" key={name}><h2>{name}</h2>
          <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul></section>)}
        {v?.sku && <p className="soft facts">{t.code}: {v.sku}</p>}
      </div>
    </article>
    {way.length > 0 && <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}>
      <Related to={p} category={way.at(-1)!.id} region={m.region} selling={{ w, currency, rates }} />
    </Suspense>}
  </>
}

async function Related({ to, category, region, selling }: { to: Product; category: string; region: Region; selling: Selling }) {
  // Never a reason to lose the page.
  const found = await listing(selling.w.shop, region, { categoryIds: [category], filters: { inStock: true }, sort: "newest", limit: 7, offset: 0 }).catch(() => null)
  const list = found?.products.filter((p) => p.id !== to.id).slice(0, 6) ?? []
  return list.length ? <section className="section"><h2>{selling.w.t.related}</h2><Products list={list} rail {...selling} /></section> : null
}
