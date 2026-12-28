import { buyable, type Held } from "../stock/index.js"

/** One line of an order, as the area with the order parts will say it. Amounts are whole minor units, after discounts and without tax. */
export type SoldLine = {
  order: string; placedAt: string; currency: string; product: string; variant: string; title: string; pieces: number; goods: number
  /** The seller's place in the store. */ place: string | null
  /** Not paid yet, paid, or cancelled and never paid. */ state: "waiting" | "paid" | "lost"
  piecesReturned: number; refunded: number; /** The refund was an amount and not for certain pieces, so this line's part of it is an estimate. */ spread?: boolean | undefined
}
export type Amount = { currency: string; amount: number }
/** What was sold of a product. Without `amounts` nobody knows what it brought. */
export type SoldOf = { title: string | null; pieces: number; amounts: Amount[] | null; variants: Map<string, number> | null }
export type SoldGoods = Map<string, SoldOf>

/** From order lines: what was paid for and not brought back. An unpaid line is no sale yet. */
export function soldFrom(lines: SoldLine[]): SoldGoods {
  const all: SoldGoods = new Map()
  for (const l of lines) {
    if (l.state !== "paid") continue
    const one = all.get(l.product) ?? { title: l.title, pieces: 0, amounts: [] as Amount[], variants: new Map<string, number>() }, kept = l.pieces - l.piecesReturned, sum = one.amounts?.find((a) => a.currency === l.currency)
    all.set(l.product, one)
    one.pieces += kept; one.variants!.set(l.variant, (one.variants!.get(l.variant) ?? 0) + kept)
    if (sum) sum.amount += l.goods - l.refunded; else one.amounts!.push({ currency: l.currency, amount: l.goods - l.refunded })
  }
  for (const one of all.values()) one.amounts!.sort((a, b) => a.currency.localeCompare(b.currency))
  return all
}
/** From pieces that the shop counted, which say nothing about money. */
export const soldCounted = (pieces: ReadonlyMap<string, number>): SoldGoods => new Map([...pieces].map(([product, n]) => [product, { title: null, pieces: n, amounts: null, variants: null }]))

/** Somebody asked to hear when this is back. `variant` null: which kind isn't known. */
export type Asked = { product: string; variant: string | null; people: number }
export type Given = {
  /** Days of the period. */ days: number; /** Its first day. */ from: string
  now: SoldGoods; /** The same number of days before it. */ earlier: SoldGoods
  /** The products this report is about: a store's, or only those of one seller. Null: never read. */ kinds: Held[] | null
  asked: Asked[]
}

type Named = { product: string; title: string | null; handle: string | null }
export type Best = Named & { pieces: number; earlier: number; amounts: Amount[] | null; /** Whether all kinds can be bought, some, or none. Null: not known, or no longer in the shop. */ stock: "all" | "some" | "none" | null }
export type Slow = Named & { pieces: number; /** Of its fullest kind. */ available: number; /** How long the stock lasts at this pace. Null: none was sold. */ lasts: number | null }
export type Gone = Named & { /** The kinds that nobody can buy. */ kinds: string[]; /** No kind can be bought. */ whole: boolean; pieces: number; earlier: number; people: number; /** Days of the period on which one of these was out, the longest. */ days: number }
/** "none": no kind at all, so nobody can buy it. "place": counted, and no count was ever entered where the shop sells from. "never": counted, and never there since we look. "mixed": some kinds are counted and others are not. */
export type Doubt = Named & { why: "none" | "place" | "never" | "mixed"; kinds: string[] }
export type Goods = {
  /** Products on sale, and those of which nothing can be bought. Null: stock was never read. */ onSale: number | null; soldOut: number | null
  pieces: number; earlier: number
  best: Best[]; categories: { name: string; pieces: number; amounts: Amount[] | null }[]
  slow: Slow[]; gone: Gone[]; doubts: Doubt[]
  /** How many each list would have. */ all: { best: number; categories: number; slow: number; gone: number; doubts: number }
}

/** At most so many lines in a list. */
const MOST = 50
/** Stock that lasts longer than this at the pace of the period is slow. */
export const SLOW_DAYS = 180
/** So long nobody must have seen a kind in stock before we say that it never was. */
export const NEVER_DAYS = 30
const DAY = 86_400_000, WHY: Doubt["why"][] = ["none", "place", "never", "mixed"]
const sums = (list: Amount[][]) => { const all = new Map<string, number>(); for (const { currency, amount } of list.flat()) all.set(currency, (all.get(currency) ?? 0) + amount); return [...all].sort().map(([currency, amount]) => ({ currency, amount })) }

/** What sells, what doesn't, what is missing, and where the stock says two things. It only compares: Medusa and ERPNext own stock. */
export function goodsReport({ days, from, now, earlier, kinds, asked }: Given, today = new Date()): Goods {
  const held = Map.groupBy(kinds ?? [], (k) => k.product), nameOf = (product: string): Named => { const k = held.get(product)?.[0]; return { product, title: k?.title ?? now.get(product)?.title ?? earlier.get(product)?.title ?? null, handle: k?.handle ?? null } }
  const pieces = (of: SoldGoods, product: string) => of.get(product)?.pieces ?? 0, byName = (a: Named, b: Named) => (a.title ?? a.product).localeCompare(b.title ?? b.product) || a.product.localeCompare(b.product)
  const inKind = (of: SoldGoods, product: string, out: Held[]) => { const v = of.get(product)?.variants; return v ? out.reduce((n, k) => n + (v.get(k.variant) ?? 0), 0) : pieces(of, product) }

  const best = [...now].filter(([, s]) => s.pieces > 0).map(([product, s]): Best => {
    const list = held.get(product) ?? [], can = list.filter(buyable).length
    return { ...nameOf(product), pieces: s.pieces, earlier: pieces(earlier, product), amounts: s.amounts, stock: !list.length ? null : can === list.length ? "all" : can ? "some" : "none" }
  }).sort((a, b) => b.pieces - a.pieces || byName(a, b))

  const groups = new Map<string, SoldOf[]>()
  for (const [product, s] of now) if (s.pieces > 0) for (const name of new Set(held.get(product)?.[0]!.categories ?? [])) groups.set(name, [...(groups.get(name) ?? []), s])
  const categories = [...groups].map(([name, list]) => ({ name, pieces: list.reduce((n, s) => n + s.pieces, 0), amounts: list.every((s) => s.amounts) ? sums(list.map((s) => s.amounts!)) : null })).sort((a, b) => b.pieces - a.pieces || a.name.localeCompare(b.name))

  const slow: Slow[] = [], gone: Gone[] = [], doubts: Doubt[] = []
  let onSale = 0, soldOut = 0
  for (const [product, all] of held) {
    if (!all[0]!.on_sale) continue
    onSale++
    const named = nameOf(product), sold = pieces(now, product), before = pieces(earlier, product), kindName = (k: Held) => k.variant_title ?? k.sku ?? k.variant
    const real = all.filter((k) => k.variant !== ""), out = real.filter((k) => !buyable(k)), whole = out.length === real.length
    if (whole) soldOut++
    // Two kinds can be cut from the same stock, such as a box and a single piece, so what there is of a product is its fullest kind and never a sum.
    const most = Math.max(0, ...real.map((k) => k.available ?? 0)), lasts = sold > 0 ? Math.floor((most / sold) * days) : null
    // New in this period: nobody can tell yet.
    if (most > 0 && all[0]!.made_at < new Date(`${from}T00:00:00Z`) && (lasts === null || lasts > SLOW_DAYS)) slow.push({ ...named, pieces: sold, available: most, lasts })
    if (out.length) {
      const people = asked.filter((a) => a.product === product && (a.variant === null || out.some((k) => k.variant === a.variant))).reduce((n, a) => n + a.people, 0), was = { pieces: inKind(now, product, out), earlier: inKind(earlier, product, out) }
      if (was.pieces > 0 || was.earlier > 0 || people > 0) gone.push({ ...named, kinds: out.map(kindName), whole, ...was, people, days: Math.max(...out.map((k) => k.out_days)) })
    }
    const empty = real.filter((k) => k.counted && !k.backorder && !k.placed), never = real.filter((k) => k.counted && !k.backorder && k.placed && !k.seen_in_stock && today.getTime() - Date.parse(k.first_day) >= NEVER_DAYS * DAY), free = real.filter((k) => !k.counted)
    if (!real.length) doubts.push({ ...named, why: "none", kinds: [] })
    if (empty.length) doubts.push({ ...named, why: "place", kinds: empty.map(kindName) })
    if (never.length) doubts.push({ ...named, why: "never", kinds: never.map(kindName) })
    if (free.length && free.length < real.length) doubts.push({ ...named, why: "mixed", kinds: free.map(kindName) })
  }
  slow.sort((a, b) => a.pieces - b.pieces || b.available - a.available || byName(a, b))
  gone.sort((a, b) => b.pieces + b.earlier - a.pieces - a.earlier || b.people - a.people || byName(a, b))
  doubts.sort((a, b) => WHY.indexOf(a.why) - WHY.indexOf(b.why) || byName(a, b))
  const total = (of: SoldGoods) => [...of.values()].reduce((n, s) => n + s.pieces, 0)
  return { onSale: kinds && onSale, soldOut: kinds && soldOut, pieces: total(now), earlier: total(earlier), best: best.slice(0, MOST), categories: categories.slice(0, MOST), slow: slow.slice(0, MOST), gone: gone.slice(0, MOST), doubts: doubts.slice(0, MOST),
    all: { best: best.length, categories: categories.length, slow: slow.length, gone: gone.length, doubts: doubts.length } }
}
