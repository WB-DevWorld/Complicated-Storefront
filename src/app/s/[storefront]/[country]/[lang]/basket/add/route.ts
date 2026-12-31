import { newCart } from "@/auth/trade"
import { panelOf } from "@/components/basket/panel-data"
import { addLine, type Cart, cart, joined, market, Refused } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { keep } from "@/lib/session"
import { errorText } from "@/lib/text"
import { addMany, ownCart, setAside } from "@/lib/settle"
import { countBasket } from "@/measure/tally"

const MOST = 100
/** Up to here, one line at a time is quick enough, and the basket stays the same one. */
const FEW = 4
/** One size (`variant` and `quantity`), or a table of them for bulk buyers: a field `q.<variant>` for each size. A size named twice counts once, with both quantities. */
function wanted(form: FormData) {
  const table = [...form].flatMap(([k, v]) => (k.startsWith("q.") && Number(v) !== 0 ? [{ variant: k.slice(2), quantity: Number(v) }] : []))
  const list = table.length || !form.has("variant") ? table : [{ variant: String(form.get("variant")), quantity: Number(form.get("quantity")) }]
  const good = list.length > 0 && list.length <= MOST && list.every((x) => x.variant && Number.isInteger(x.quantity) && x.quantity >= 1 && x.quantity <= 100_000)
  const all = good ? joined(list.map((x) => ({ variant_id: x.variant, quantity: x.quantity }))).map((x) => ({ variant: x.variant_id, quantity: x.quantity })) : []
  return good && all.every((x) => x.quantity <= 100_000) ? all : null
}

const pieces = (c: Cart | null, variant: string) => c?.items.reduce((n, i) => n + (i.variant_id === variant ? i.quantity : 0), 0) ?? 0

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  const list = wanted(form)
  const variant = String(form.get("variant") ?? "")
  const back = !form.get("handle") ? `${w.url}/basket` : `${w.url}/products/${encodeURIComponent(String(form.get("handle") ?? ""))}?v=${encodeURIComponent(variant)}`
  // With scripts the shopper stays on the page they are on, and it says what happened.
  const stay = request.headers.get("accept") === "application/json"
  const tell = (body: object) => Response.json(body, { headers: { "cache-control": "private, no-store" } })
  const failed = (code: string, to = back) => stay ? tell({ error: code, words: errorText(w.t, code) ?? w.t.e_refused }) : goTo(`${to}${to.includes("?") ? "&" : "?"}error=${code}`)
  if (!list) return failed("details")
  let id: string | null | undefined
  /** The basket as Medusa last told it. */
  let now: Cart | null = null
  try {
    const m = await market(w.shop, w.country)
    if (!m?.canPay) return stay ? failed("refused") : goTo(back)
    const old = await ownCart(w)
    const usable = old?.region_id === m.region.id ? old : null
    const moved = usable && (await setAside(w, usable))
    id = moved === "order" ? null : (moved ?? usable?.id)
    let refused: unknown, added = 0
    if (!id) {
      // Medusa takes all of them or none. If one of several can't be had, they go in one by one below.
      const full = await newCart(w.shop, m.region.id, w.country, list.map((x) => ({ variant_id: x.variant, quantity: x.quantity })))
        .catch((error: unknown) => { if (!(error instanceof Refused) || list.length === 1) throw error; return null })
      now = full ?? (await newCart(w.shop, m.region.id, w.country))
      if (full) added = list.length
      id = now.id
      await keep(w.shop, "cart", id, w.country)
    }
    const whole = !added && list.length > FEW ? (now ?? (await cart(w.shop, id))) : null
    if (added) { /* The new basket came with everything in it. */ }
    else if (whole) { ({ id, refused, added } = await addMany(w, whole, list)); now = null }
    else for (const x of list) {
      // One product that can't be had doesn't cost the rest of a long list. No answer does: it may be in, or not.
      try {
        now = await addLine(w.shop, id, x.variant, x.quantity)
        added++
      } catch (error) {
        if (error instanceof Refused) { refused ??= error; continue }
        // The answer may have got lost after it went in. Asked to press again, the customer would have it twice.
        const had = moved === "order" ? 0 : pieces(usable, x.variant)
        now = await cart(w.shop, id).catch(() => null)
        if (pieces(now, x.variant) >= had + x.quantity) { added++; continue }
        if (!added) throw error
        return failed(errorCode(error), `${w.url}/basket`)
      }
    }
    // The first product makes it a basket.
    if (added && (moved === "order" || !usable?.items.length)) countBasket(w, "basket", id)
    // With something in already, the basket is shown, so nothing is added twice.
    if (refused && added) return failed(errorCode(refused), `${w.url}/basket`)
    if (refused) throw refused
  } catch (error) {
    return failed(errorCode(error))
  }
  if (!stay && !form.has("now")) return goTo(`${w.url}/basket`)
  // It is in the basket already, so no answer here is not a failure.
  now ??= id ? await cart(w.shop, id).catch(() => null) : null
  // The panel opens with it, so the browser doesn't have to ask a second time.
  if (stay) return tell({ panel: now && panelOf(w, now) })
  const items = now?.items
  // Straight to the checkout only with just what was picked: nobody pays for something they forgot was there.
  const only = items?.length === list.length && list.every((x) => items.some((i) => i.variant_id === x.variant && i.quantity === x.quantity))
  if (only) return goTo(`${w.url}/checkout`)
  return goTo(`${w.url}/basket`)
}
