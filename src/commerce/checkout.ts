import { redirect } from "next/navigation"
import { canSignIn, checkoutPerson } from "@/auth/checkout"
import { signInPath } from "@/auth/session"
import { chargedIn, toldAbroad, waysToPay } from "@/lib/abroad"
import { addressDone, ahead, checkoutBasket, choicesFor, daysPromised, stillToChoose } from "@/lib/basket"
import { buyerOf } from "@/lib/buyer"
import { MOMO } from "@/lib/config"
import { countryName } from "@/lib/countries"
import { byBus, clockOf, riderPaid, shortFor, stationOf, toRider } from "@/lib/delivery"
import { deliveries, taxes, waysOn } from "@/lib/medusa"
import { currencyName, money } from "@/lib/money"
import { one, type Params, type place, type Search } from "@/lib/page"
import { hasPostcodes, needsPostcode, provinceWord } from "@/lib/regions"
import { soldLine } from "@/lib/seller"
import { type Box, BOXES, typedBefore } from "@/lib/typed"
import { countBasket } from "@/measure/tally"
import { fill } from "@/text/seo"
import { waysOf } from "./delivery"
import { summaryOf } from "./summary"

/*
 * What each step of the checkout says and asks, and where its form goes. A step that can't be taken yet, or no
 * more, sends the customer where they have to be before any page is drawn. What the forms do stands in the
 * route.ts beside each page, and no view changes it: it sends exactly the fields named here.
 */

type Basket = Omit<Awaited<ReturnType<typeof checkoutBasket>>, "more">
/** One box of the address form. `wrong` says what is wrong with what was typed, in words. */
export type AddressBox = { name: Box; label: string; type: "text" | "tel" | "email"; value: string; fill: string; required: boolean; wrong?: string; /** The first wrong one, where the cursor belongs. */ first: boolean }

const whereOf = ({ shop, country, lang, t, path, url }: Basket): ReturnType<typeof place> => ({ shop, country, lang, t, path, url })
/** Whom the goods go to, for the steps after the address. */
const toOf = (b: Basket) => ({ address: b.c.shipping_address!, email: b.c.email, buyer: buyerOf(b.c) })

export async function addressFacts(params: Params, searchParams: Search) {
  const b = await checkoutBasket(params), w = whereOf(b), { c } = b, { shop, country, lang, t, path } = w
  countBasket(w, "address", c.id)
  const asked = await searchParams
  const { canSignIn, canSave, email, saved, stranger } = await checkoutPerson(w)
  // The address picked here, or the order's own, or the one saved last.
  const picked = saved.find((s) => s.id === one(asked.address))
  const typed = one(asked.error) === "details" ? await typedBefore(shop, country) : undefined, wrong = typed?.wrong ?? {}, first = BOXES.find((x) => wrong[x])
  const a = picked ?? (c.shipping_address?.address_1 ? c.shipping_address : saved.at(-1)) ?? c.shipping_address ?? {}
  // Without postcodes one box takes the address, a landmark or both. A second line is there only for an address that has one.
  const postal = hasPostcodes(country), more = stationOf(a.address_2).rest, second = postal || Boolean(typed?.values.address_2 || more), code = needsPostcode(country)
  const labels: Record<Box, string> = { name: t.fullName, phone: t.phone, email: t.email, address_1: second ? t.street : t.streetOnly, address_2: code ? t.street2Abroad : t.street2, city: t.city, province: provinceWord(country, t), postal_code: code ? t.postcode : t.postal, business: t.buyerName, tin: t.buyerTin }
  const box = (name: Box, value: string | null | undefined, fill: string, required = true, type: AddressBox["type"] = "text"): AddressBox =>
    ({ name, label: labels[name], type, value: typed?.values[name] ?? value ?? "", fill, required, wrong: wrong[name] && t[`w_${wrong[name]}`], first: name === first })
  const buyer = buyerOf(c)
  return {
    step: "address" as const, w,
    error: first ? undefined : one(asked.error), /** The names of the boxes to look at again, in place of `error`. */ wrong: BOXES.filter((x) => wrong[x]).map((x) => labels[x]),
    /** Whether to offer signing in, for `<SignInAtCheckout>`, and becoming a customer here, for `<JoinAtCheckout>`. */
    signIn: canSignIn ? `${path}/checkout` : null, join: Boolean(stranger),
    /** Addresses of the account, when there is something to choose. */
    saved: saved.length > 1 ? saved.map((s) => ({ id: s.id, words: `${s.first_name} ${s.last_name}, ${s.address_1}, ${s.city}`, href: `${path}/checkout?address=${encodeURIComponent(s.id)}`, here: picked?.id === s.id })) : [],
    order: summaryOf(w, c, { chosen: false }),
    form: {
      action: `${path}/checkout/save-address`, /** Changes with the address picked, so that the boxes are drawn afresh. */ key: picked?.id,
      /** In the order to ask. The region is a list where the country has one, so draw it with `<RegionField>`. */
      boxes: [
        box("name", [a.first_name, a.last_name].filter(Boolean).join(" "), "name"), box("phone", a.phone, "tel", true, "tel"), box("email", c.email ?? email, "email", true, "email"), box("address_1", a.address_1, "address-line1"),
        ...(second ? [box("address_2", more, "address-line2", false)] : []), box("city", a.city, "address-level2"), box("province", a.province, "address-level1"), ...(postal ? [box("postal_code", a.postal_code, "postal-code", code)] : []),
      ],
      country: countryName(country, lang),
      /** For a business that needs its name on the invoice. Null where the shop doesn't ask. */
      business: shop.buyerDetails ? { open: Boolean(buyer || typed?.values.business || typed?.values.tin || wrong.business || wrong.tin), boxes: [box("business", buyer?.business_name, "organization", false), box("tin", buyer?.tin, "off", false)] } : null,
      /** A tick, `keep`, to save this address in the account. Null for a guest. */
      keep: canSave ? { on: Boolean(typed?.keep) } : null,
    },
  }
}

export async function deliveryFacts(params: Params, searchParams: Search) {
  const b = await checkoutBasket(params, (s, id) => ahead(deliveries(s, id))), w = whereOf(b), { c, collect, sellers, by } = b, { shop, t, path, url } = w
  if (!addressDone(c)) redirect(`${url}/checkout`)
  countBasket(w, "delivery", c.id)
  const choices = await choicesFor(shop, c, b, b.more), several = choices.length > 1, error = one((await searchParams).error), station = error === "station"
  return {
    step: "delivery" as const, w, error, now: Date.now(), to: toOf(b), order: summaryOf(w, c, { chosen: false, by }),
    /** The customer comes for all of it, or nothing can bring it. Said in place of the form or before it. */
    collect: collect && !several, none: !several && !choices[0]!.options.length,
    sold: sellers.length ? soldLine(w, sellers) : null,
    form: {
      action: `${path}/checkout/save-delivery`, /** Everybody's goods can be sent, so there is a button. */ open: choices.every((x) => x.options.length),
      /** One choice for each seller. `seller` is null when there is one only. */
      groups: choices.map((x, i) => {
        const n = several ? i || "" : "", ways = waysOf(w, x.options, c.currency_code, several ? x.seller ? [x.seller] : [] : sellers)
        // Sent back for the bus station only: "by bus" stays chosen.
        const chosen = (station && x.options.find(byBus)?.id) || x.chosen?.id
        return {
          key: x.place ?? "", seller: several ? x.seller ?? t.sellerOther : null, goods: c.items.filter((l) => x.lines.includes(l.id)).map((l) => `${l.quantity} × ${l.product_title}`), collect: several && x.collect, days: ways.days,
          /** The names of the fields: which way, and which bus station where the way asks for one. */
          field: `option${n}`, station: { field: `station${n}`, value: stationOf(c.shipping_address?.address_2).station, wrong: station, first: station && n === "" },
          ways: ways.list.map((o) => ({ ...o, on: o.id === chosen })),
        }
      }),
    },
  }
}

export async function paymentFacts(params: Params, searchParams: Search) {
  const b = await checkoutBasket(params, (s, id) => ({ tax: ahead(taxes(s, id)), ways: ahead(deliveries(s, id)) })), w = whereOf(b), { c, sellers, by } = b, { shop, country, lang, t, path, url } = w
  if (!addressDone(c)) redirect(`${url}/checkout`)
  if (!c.shipping_methods.length) redirect(`${url}/checkout/delivery`)
  const [tax, choices] = await Promise.all([b.more!.tax, choicesFor(shop, c, b, b.more!.ways)])
  const again = stillToChoose(shop, c, choices)
  // A setting, the region or the basket changed after it was chosen.
  if (again) redirect(url + again)
  countBasket(w, "pay", c.id)
  const error = one((await searchParams).error), price = c.original_shipping_total ?? c.shipping_total
  const now = Date.now(), day = daysPromised(w, choices, now), several = choices.length > 1, m = (n: number) => money(n, c.currency_code, lang)
  const ways = choices.map((x) => {
    const way = waysOn(shop, c).find((s) => s.shipping_option_id === x.chosen!.id)!
    // Of one delivery the whole amount, as in the order in short beside it.
    const rider = several ? toRider(way) : riderPaid(c), cost = several ? way.amount : price
    return { key: x.place ?? "delivery", seller: several ? x.seller ?? t.sellerOther : null, name: shortFor(x.chosen!, t, lang, several ? x.seller ? [x.seller] : [] : sellers).name, price: rider ? t.toRider : cost === 0 ? t.free : m(cost), clock: clockOf(shop, x.chosen!, t, lang, x.options) }
  })
  return {
    step: "payment" as const, w, error, /** The hour that `day` below was worked out with. `<Arrives>` needs the same one. */ now, to: toOf(b),
    signIn: await canSignIn(w) ? `${path}/checkout/pay` : null, /** Signing in anew, when the shop was told that somebody else's prices are on this basket. */ ownSignIn: error === "own_sign_in" ? signInPath(w, `${path}/checkout/pay`, false, true) : null,
    order: summaryOf(w, c, { chosen: true, by, delivery: several ? fill(t.sellersCount, { count: String(ways.length) }) : ways[0]!.name }), /** A code was refused, so the order in short is open and shows its box. */ code: Boolean(error?.startsWith("code")),
    /** The delivery chosen, one for each seller. */
    ways,
    /** Who sells, taxes, and what buyers abroad have to know. A page says all of it where the customer pays, never folded away. */
    sold: sellers.length ? soldLine(w, sellers) : null, taxes: tax.map((x) => `${x.name} ${x.rate}% ${m(x.amount)}`), told: toldAbroad(w, c.currency_code),
    /** Null when there is no way to pay here. The hidden fields say what the customer has seen, so nobody pays another amount or for another day: send them as they are. */
    form: ((pays) => pays.length ? {
      action: `${path}/checkout/start`, hidden: [["total", String(c.total)], ...(day ? [["day", day]] : [])] as [name: string, value: string][], total: m(c.total),
      /** One field, `provider`. The first is chosen. */
      ways: pays.map((p) => { const other = chargedIn(p, c.currency_code); return { provider: p.provider, name: p.label[lang] ?? p.label[shop.defaultLanguage], /** What to know about it. */ notes: [...(p.provider === MOMO ? [t.momoNote] : []), ...(other ? [fill(t.chargedNote, { currency: currencyName(other, lang) })] : [])] } }),
    } : null)(waysToPay(shop, c.currency_code, country)),
  }
}
export type AddressFacts = Awaited<ReturnType<typeof addressFacts>>
export type DeliveryFacts = Awaited<ReturnType<typeof deliveryFacts>>
export type PaymentFacts = Awaited<ReturnType<typeof paymentFacts>>
export type CheckoutFacts = AddressFacts | DeliveryFacts | PaymentFacts
