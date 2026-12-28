import { wordsOn } from "@/components/look"
import { publicBase, type Language, type Storefront } from "@/lib/config"
import { countryOpen, languagesFor } from "@/lib/countries"
import { dateName } from "@/lib/arrives"
import { lastDay, riderPaid, toRider } from "@/lib/delivery"
import { sums } from "@/lib/discount"
import { kindOf, type Order, type Parcel, type PastOrder } from "@/lib/medusa"
import { money } from "@/lib/money"
import { orderLink } from "@/lib/order-link"
import { soldLine } from "@/lib/seller"
import { placeOf } from "@/lib/signals"
import { text } from "@/lib/text"
import { fill } from "@/text/seo"

const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** The language the order was made in, if this shop speaks it. */
export const languageOf = (shop: Storefront, o: Pick<PastOrder, "metadata">): Language => shop.languages.find((l) => l === o.metadata?.locale) ?? shop.defaultLanguage

/** The order's private page. Only in a country and language the shop has, so that the link never leads nowhere. */
function followLink(shop: Storefront, o: Placed, lang: Language) {
  const country = [o.shipping_address?.country_code?.toLowerCase(), ...shop.checkoutCountries].find((c) => c && countryOpen(shop, c))
  if (!country) return null
  const spoken = languagesFor(shop, country)
  return orderLink(`${publicBase(shop)}/${country}/${spoken.includes(lang) ? lang : spoken[0]}`, shop, o.id)
}
const CELL = "padding:10px 0;border-bottom:1px solid #e3e6eb;vertical-align:top"
/** The letter's frame, the same for each kind: what it says first, its table, the way to the order, and what comes after. `rows` are ready HTML. */
function frame(shop: Storefront, lang: Language, x: { subject: string; title: string; number: number; first: string[]; /** The way to the store. */ map?: string; rows: string; follow: string | null; words: string; after: string[] }) {
  const t = text(lang, shop.brand.words), { primary } = shop.brand, button = `display:inline-block;background:${primary};color:${wordsOn(primary)};padding:12px 20px;border-radius:8px;font-weight:bold;text-decoration:none`
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(x.subject)}</title></head><body style="margin:0;background:#f4f5f7;font:16px/1.5 Arial,sans-serif;color:#1d2433"><div style="max-width:36rem;margin:0 auto;padding:24px 16px"><div style="background:#fff;border-radius:10px;padding:24px">`
      + `<p style="margin:0 0 16px;font-weight:bold">${safe(shop.name)}</p><h1 style="font-size:22px;line-height:1.3;margin:0 0 8px">${safe(x.title)}</h1><p style="margin:0 0 16px">${safe(t.orderNo)}: <strong>${x.number}</strong></p>${x.first.map((p) => `<p style="margin:0 0 16px">${safe(p)}</p>`).join("")}`
      + (x.map ? `<p style="margin:0 0 16px"><a href="${safe(x.map)}" style="color:#1d2433">${safe(t.directions)}</a></p>` : "")
      + `<table style="width:100%;border-collapse:collapse">${x.rows}</table>`
      + (x.follow ? `<p style="margin:24px 0 0"><a href="${safe(x.follow)}" style="${button}">${safe(x.words)}</a></p><p style="margin:8px 0 0;color:#566074">${safe(t.linkPrivate)}</p>` : "")
      + `${x.after.map((p) => `<p style="margin:16px 0 0;color:#566074">${safe(p)}</p>`).join("")}<p style="margin:24px 0 0"><a href="${safe(publicBase(shop))}" style="${x.follow ? "color:#1d2433" : button}">${safe(t.keepShopping)}</a></p></div></div></body></html>`
}
type Placed = Order & Pick<PastOrder, "metadata"> & Partial<Pick<PastOrder, "shipping_address">>

/** The order in words. `unpaid`: it waits for Mobile Money sent by hand, so the letter thanks for nothing and leads to where that is done. No address or phone number: an email passes through more hands than the shop. */
export function letter(shop: Storefront, o: Placed, sellers: string[], { unpaid = false, by }: { unpaid?: boolean; /** Who sells each line, when several do. */ by?: Map<string, string> } = {}) {
  const lang = languageOf(shop, o), t = text(lang, shop.brand.words), m = (n: number) => money(n, o.currency_code, lang)
  const { phone, email } = shop.brand, home = publicBase(shop), link = followLink(shop, o, lang), follow = link && unpaid ? `${link}/pay` : link
  const title = unpaid ? t.momoMail : t.thanks, words = unpaid ? t.momoOpen : t.follow, first = unpaid ? [t.momoMailBody] : []
  const lines = o.items.map((i) => ({ name: [i.product_title, kindOf(i)].filter(Boolean).join(", "), count: `${i.quantity} × ${m(i.unit_price)}${by?.has(i.id) ? `, ${t.soldBy.toLowerCase()} ${by.get(i.id)}` : ""}`, total: m(i.original_total ?? i.total) })), s = sums(o, true)
  const totals = [[t.subtotal, m(s.goods)], [t.delivery, riderPaid(o) ? `${t.toRider} ${t.riderApart}` : m(s.delivery)], ...(s.off > 0 ? [[s.codes.length ? `${t.discount} (${s.codes.join(", ")})` : t.discount, `−${m(s.off)}`] as const] : []), [t.total, m(o.total)]] as const
  const ask = [phone, email].filter(Boolean).join(", ")
  const subject = `${shop.name}: ${t.orderNo} ${o.display_id}`
  const after = [...(sellers.length ? [soldLine({ shop, t }, sellers)] : []), t.mailKeep, ...(ask ? [`${t.mailAsk} ${ask}`] : [])]
  return {
    subject,
    text: [title, `${t.orderNo}: ${o.display_id}`, ...first, "", ...lines.map((l) => `${l.name}\n${l.count} = ${l.total}`), "", ...totals.map(([k, v]) => `${k}: ${v}`), "", ...(follow ? [`${words}: ${follow}`, t.linkPrivate, ""] : []), ...after, "", home].join("\n"),
    html: frame(shop, lang, { subject, title, number: o.display_id, first, follow, words, after,
      rows: `${lines.map((l) => `<tr><td style="${CELL}">${safe(l.name)}<br><span style="color:#566074">${safe(l.count)}</span></td><td style="${CELL};text-align:right;white-space:nowrap">${safe(l.total)}</td></tr>`).join("")}${totals.map(([k, v]) => `<tr><th scope="row" style="${CELL};text-align:left">${safe(k)}</th><td style="${CELL};text-align:right;white-space:nowrap;font-weight:bold">${safe(v)}</td></tr>`).join("")}` }),
  }
}

/** Staff set goods aside for somebody who comes for them. All that waits for them now, and until when it is kept. */
export function readyLetter(shop: Storefront, o: Placed & { fulfillments?: Parcel[] | null }, sellers: string[]) {
  const lang = languageOf(shop, o), t = text(lang, shop.brand.words), { phone, email } = shop.brand, follow = followLink(shop, o, lang)
  const here = (o.fulfillments ?? []).filter((f) => !f.canceled_at && !f.delivered_at), day = lastDay(here)
  // Packed by hand and not called ready: then nobody can tell which of the packed goods are.
  const sure = here.every((f) => f.metadata?.cetech_ready_to_collect)
  const lines = sure ? o.items.map((i) => ({ name: [i.product_title, kindOf(i)].filter(Boolean).join(", "), count: (i.detail?.fulfilled_quantity ?? 0) - (i.detail?.delivered_quantity ?? 0) })).filter((l) => l.count > 0) : []
  const title = sure && o.items.every((i) => (i.detail?.fulfilled_quantity ?? i.quantity) >= i.quantity) ? t.mailReady : t.mailReadyPart
  // The store's address and hours come from the shop's record, whatever country the customer looks from: they come to it. The choice's name is English only, so other languages get it when there is no address.
  const spot = placeOf({ shop, country: (shop.medusa.shipsFrom ?? shop.priceCountry)!, lang }), [way, other] = o.shipping_methods ?? [], choice = (lang === "en" || !spot) && !other ? way?.name : undefined
  const hours = spot ? [...spot.hours.map((h) => `${h.days}: ${h.time}`), ...(spot.closed ? [`${spot.closed}: ${t.closed}`] : [])] : []
  const first = [...(choice ? [`${choice}.`] : []), ...(spot ? [`${t.mailReadyAt}: ${spot.address}`] : []), ...(hours.length ? [hours.join("; ")] : []), ...(day ? [fill(t.collectBy, { day: dateName(day, lang) })] : []), t.mailReadyBring], ask = [phone, email].filter(Boolean).join(", ")
  const after = [...(sellers.length ? [soldLine({ shop, t }, sellers)] : []), ...(ask ? [`${t.mailAsk} ${ask}`] : [])], subject = `${shop.name}: ${title} (${o.display_id})`
  return {
    subject,
    text: [title, `${t.orderNo}: ${o.display_id}`, ...first, ...(spot ? [`${t.directions}: ${spot.map}`] : []), "", ...(lines.length ? [`${t.mailReadyGoods}:`, ...lines.map((l) => `${l.count} × ${l.name}`), ""] : []), ...(follow ? [`${t.follow}: ${follow}`, t.linkPrivate, ""] : []), ...after, "", publicBase(shop)].join("\n"),
    html: frame(shop, lang, { subject, title, number: o.display_id, first, map: spot?.map, follow, words: t.follow, after,
      rows: lines.map((l) => `<tr><td style="${CELL}">${safe(l.name)}</td><td style="${CELL};text-align:right;white-space:nowrap">${l.count} ×</td></tr>`).join("") }),
  }
}

type About = { kind: "paid" } | { kind: "sent"; tracking?: { number?: string | null; url?: string | null }[] }
  | { kind: "refunded"; /** All that was paid back so far. */ back: number } | { kind: "cancelled"; paid: number; back: number; /** Money sent by hand that nobody confirmed. */ byHand: boolean }
const website = (s: string | null | undefined) => (s && /^https?:\/\//i.test(s) && URL.canParse(s) ? new URL(s).href : undefined)
/** What happened to an order after it was placed. */
export function newsLetter(shop: Storefront, o: Placed & { shipping_methods?: Order["shipping_methods"] }, about: About) {
  const lang = languageOf(shop, o), t = text(lang, shop.brand.words), m = (n: number) => money(n, o.currency_code, lang), { phone, email } = shop.brand, follow = followLink(shop, o, lang), ask = [phone, email].filter(Boolean).join(", ")
  const sent = (i: Order["items"][number]) => i.detail?.shipped_quantity ?? 0
  // What is on its way now, in however many parcels: Medusa doesn't tell a shop which goods are in one.
  const lines = about.kind === "sent" ? o.items.map((i) => ({ name: [i.product_title, kindOf(i)].filter(Boolean).join(", "), count: sent(i) - (i.detail?.delivered_quantity ?? 0) })).filter((l) => l.count > 0) : []
  const tracking = about.kind === "sent" ? (about.tracking ?? []).map((x) => ({ number: x.number ?? "", url: website(x.url) })).filter((x) => x.number || x.url) : []
  const title = about.kind === "paid" ? t.mailPaid : about.kind === "cancelled" ? t.mailCancelled : about.kind === "refunded" ? t.mailRefunded : o.items.every((i) => sent(i) >= i.quantity) ? t.mailSent : t.mailSentPart
  const back = "back" in about && about.back > 0 ? [fill(t.mailBack, { amount: m(about.back) }), t.mailBackWhen] : []
  const first = about.kind === "paid" ? [t.mailPaidBody] : about.kind === "refunded" ? back
    : about.kind === "cancelled" ? [...back, ...(about.paid > about.back ? [t.mailOwed] : about.paid ? [] : [about.byHand ? t.mailByHand : t.mailNotCharged])]
    : o.shipping_methods?.some(toRider) ? [t.mailRider] : []
  const subject = `${shop.name}: ${title} (${o.display_id})`, after = ask ? [`${t.mailAsk} ${ask}`] : []
  const rows = [...lines.map((l) => [safe(l.name), `${l.count} ×`]), ...tracking.map((x) => [safe(t.mailTracking), x.url ? `<a href="${safe(x.url)}" style="color:#1d2433">${safe(x.number || t.mailTrack)}</a>` : safe(x.number)])]
  return {
    subject,
    text: [title, `${t.orderNo}: ${o.display_id}`, ...first, "", ...lines.map((l) => `${l.count} × ${l.name}`), ...tracking.map((x) => `${t.mailTracking}: ${[x.number, x.url].filter(Boolean).join(" ")}`), ...(lines.length || tracking.length ? [""] : []), ...(follow ? [`${t.follow}: ${follow}`, t.linkPrivate, ""] : []), ...after, "", publicBase(shop)].join("\n"),
    html: frame(shop, lang, { subject, title, number: o.display_id, first, follow, words: t.follow, after, rows: rows.map(([k, v]) => `<tr><td style="${CELL}">${k}</td><td style="${CELL};text-align:right">${v}</td></tr>`).join("") }),
  }
}
