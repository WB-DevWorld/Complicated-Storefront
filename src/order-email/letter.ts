import { wordsOn } from "@/components/look"
import { publicBase, type Language, type Storefront } from "@/lib/config"
import { countryOpen, languagesFor } from "@/lib/countries"
import { riderPaid } from "@/lib/delivery"
import { sums } from "@/lib/discount"
import { kindOf, type Order, type PastOrder } from "@/lib/medusa"
import { money } from "@/lib/money"
import { orderLink } from "@/lib/order-link"
import { soldLine } from "@/lib/seller"
import { text } from "@/lib/text"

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
type Placed = Order & Pick<PastOrder, "metadata"> & Partial<Pick<PastOrder, "shipping_address">>

/** The order in words. `unpaid`: it waits for Mobile Money sent by hand, so the letter thanks for nothing and leads to where that is done. No address or phone number: an email passes through more hands than the shop. */
export function letter(shop: Storefront, o: Placed, sellers: string[], { unpaid = false } = {}) {
  const lang = languageOf(shop, o), t = text(lang, shop.brand.words), m = (n: number) => money(n, o.currency_code, lang)
  const { primary, phone, email } = shop.brand, home = publicBase(shop), link = followLink(shop, o, lang), follow = link && unpaid ? `${link}/pay` : link
  const title = unpaid ? t.momoMail : t.thanks, words = unpaid ? t.momoOpen : t.follow, first = unpaid ? [t.momoMailBody] : []
  const lines = o.items.map((i) => ({ name: [i.product_title, kindOf(i)].filter(Boolean).join(", "), count: `${i.quantity} × ${m(i.unit_price)}`, total: m(i.original_total ?? i.total) })), s = sums(o, true)
  const totals = [[t.subtotal, m(s.goods)], [t.delivery, riderPaid(o) ? `${t.toRider} ${t.riderApart}` : m(s.delivery)], ...(s.off > 0 ? [[s.codes.length ? `${t.discount} (${s.codes.join(", ")})` : t.discount, `−${m(s.off)}`] as const] : []), [t.total, m(o.total)]] as const
  const ask = [phone, email].filter(Boolean).join(", ")
  const subject = `${shop.name}: ${t.orderNo} ${o.display_id}`
  const after = [...(sellers.length ? [soldLine({ shop, t }, sellers)] : []), t.mailKeep, ...(ask ? [`${t.mailAsk} ${ask}`] : [])]
  const cell = "padding:10px 0;border-bottom:1px solid #e3e6eb;vertical-align:top"
  const button = `display:inline-block;background:${primary};color:${wordsOn(primary)};padding:12px 20px;border-radius:8px;font-weight:bold;text-decoration:none`
  return {
    subject,
    text: [title, `${t.orderNo}: ${o.display_id}`, ...first, "", ...lines.map((l) => `${l.name}\n${l.count} = ${l.total}`), "", ...totals.map(([k, v]) => `${k}: ${v}`), "", ...(follow ? [`${words}: ${follow}`, t.linkPrivate, ""] : []), ...after, "", home].join("\n"),
    html: `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(subject)}</title></head><body style="margin:0;background:#f4f5f7;font:16px/1.5 Arial,sans-serif;color:#1d2433"><div style="max-width:36rem;margin:0 auto;padding:24px 16px"><div style="background:#fff;border-radius:10px;padding:24px">`
      + `<p style="margin:0 0 16px;font-weight:bold">${safe(shop.name)}</p><h1 style="font-size:22px;line-height:1.3;margin:0 0 8px">${safe(title)}</h1><p style="margin:0 0 16px">${safe(t.orderNo)}: <strong>${o.display_id}</strong></p>${first.map((x) => `<p style="margin:0 0 16px">${safe(x)}</p>`).join("")}`
      + `<table style="width:100%;border-collapse:collapse">${lines.map((l) => `<tr><td style="${cell}">${safe(l.name)}<br><span style="color:#566074">${safe(l.count)}</span></td><td style="${cell};text-align:right;white-space:nowrap">${safe(l.total)}</td></tr>`).join("")}`
      + `${totals.map(([k, v]) => `<tr><th scope="row" style="${cell};text-align:left">${safe(k)}</th><td style="${cell};text-align:right;white-space:nowrap;font-weight:bold">${safe(v)}</td></tr>`).join("")}</table>`
      + (follow ? `<p style="margin:24px 0 0"><a href="${safe(follow)}" style="${button}">${safe(words)}</a></p><p style="margin:8px 0 0;color:#566074">${safe(t.linkPrivate)}</p>` : "")
      + `${after.map((x) => `<p style="margin:16px 0 0;color:#566074">${safe(x)}</p>`).join("")}<p style="margin:24px 0 0"><a href="${safe(home)}" style="${follow ? "color:#1d2433" : button}">${safe(t.keepShopping)}</a></p></div></div></body></html>`,
  }
}
