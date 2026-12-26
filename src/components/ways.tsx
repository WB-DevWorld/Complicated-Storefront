import Link from "next/link"
import type { ReactNode } from "react"
import { leads, today } from "@/lib/leads"
import { neighbours } from "@/lib/neighbours"
import type { place } from "@/lib/page"
import { flat, type MenuItem, type MenuPlace, type ShopMenu } from "@/settings/menus"
import { contentText } from "@/text/content"
import { type Branch, menuCategories, trail, tree } from "./catalogue/tree"
import { Here, Opens } from "./menu"

/**
 * What stands in a shop's menus: what staff arranged (src/settings/menus.ts), or else the shop's categories.
 * A design draws both the same way, so it asks `navOf` what to draw and never looks at the settings itself.
 */
type Where = ReturnType<typeof place>
export type Way = { id: string; name: string; /** A word or two after it, such as New. */ mark?: string; /** None: a heading for what is under it. */ href?: string; lang?: string; /** Of a category. */ handle?: string; /** Staff put it here, so nothing under it is left out. */ own?: boolean; children: Way[] }
/** `on`: only for that kind of screen (styles/menus.css). */
type On = "computer" | "phone" | undefined
export type Side = { on: On; ways: Way[]; /** Staff made this list: the design adds no links of its own to it. */ own: boolean; /** The links of the shop's form still stand after it. */ links: boolean }
export type Foot = { id: string; on: On; title?: string; lang?: string; ways: Way[] }

const words = (w: Where, all: Partial<Record<string, string>>) => {
  for (const l of [w.lang, w.shop.defaultLanguage, ...w.shop.languages]) if (all[l]) return { name: all[l], lang: l === w.lang ? undefined : l }
  return null
}
const ofCategories = (w: Where, list: Branch[], own?: boolean): Way[] => list.map((c) => ({ id: c.id, name: c.name, href: `${w.path}/categories/${c.handle}`, handle: c.handle, own, children: ofCategories(w, c.children, own) }))
/** No deeper than a menu goes: what fills itself could. */
const cut = (ways: Way[], levels: number): Way[] => (levels ? ways.map((x) => ({ ...x, children: cut(x.children, levels - 1) })) : [])
function ofItems(w: Where, items: MenuItem[], categories: Branch[], at: string, levels = 3): Way[] {
  return items.flatMap((item, i): Way[] => {
    const said = words(w, item.label), id = `${at}.${i}`, handle = /^\/categories\/([^/?#]+)$/.exec(item.to ?? "")?.[1]
    if (!said) return []
    const filled = !item.fill ? [] : handle ? trail(categories, decodeURIComponent(handle)).at(-1)?.children ?? [] : categories
    const children = [...ofItems(w, item.items ?? [], categories, id, levels - 1), ...cut(ofCategories(w, filled, true), levels - 1)]
    // A page outside its time, or a topic without articles, isn't there now: only its words stay, above what is under it.
    const to = item.to && leads(w.shop, item.to) ? today(w.shop, item.to) : undefined
    // A heading with nothing under it: nothing there is written in a language of the shop, or it all leads nowhere now.
    if (!to && !children.length) return []
    return [{ id, ...said, mark: item.mark && words(w, item.mark)?.name, href: to && (to.startsWith("/") ? w.path + to : to), handle, own: true, children }]
  })
}

/** The menu for one kind of screen: one made for it alone comes before one for all. */
const chosen = ({ shop }: Where, place: MenuPlace, on: "computer" | "phone") => { const all = shop.content.menus.filter((m) => m.place === place); return all.find((m) => m.on === on) ?? all.find((m) => m.on === "all") }
const everyScreen = <T,>(of: (on: "computer" | "phone") => { key: unknown; value: T | null }): { on: On; value: T }[] => {
  const [computer, phone] = [of("computer"), of("phone")]
  if (computer.key === phone.key) return computer.value === null ? [] : [{ on: undefined, value: computer.value }]
  return [{ on: "computer" as const, ...computer }, { on: "phone" as const, ...phone }].flatMap(({ on, value }) => (value === null ? [] : [{ on, value }]))
}

/** Where the shop names other shops, its own columns at the bottom lead there too, unless staff put that link in one of them. */
export function withOthers(foot: Foot[], others: Way): Foot[] {
  const has = (ways: Way[]): boolean => ways.some((x) => x.href === others.href || has(x.children))
  const missing = (["computer", "phone"] as const).flatMap((on) => {
    const seen = foot.filter((f) => !f.on || f.on === on)
    return seen.length && !seen.some((f) => has(f.ways)) ? [seen.at(-1)!.id] : []
  })
  return foot.map((f) => (missing.includes(f.id) ? { ...f, ways: [...f.ways, others] } : f))
}

export function navOf(w: Where, categories: Branch[]) {
  const menus = w.shop.content.menus, usual = ofCategories(w, categories)
  const waysOf = (m: ShopMenu) => ofItems(w, m.items, categories, `${m.place}${menus.indexOf(m)}`)
  const header = chosen(w, "header", "computer"), bar = header ? waysOf(header) : []
  /** The header's links stand in the menu that opens too: a phone has no other place for them. */
  const withHeader = (m: ShopMenu) => {
    const all = waysOf(m).filter((x) => !(usual.length && x.href === `${w.path}/categories` && x.children.length)), known = new Set(usual.map((x) => x.href))
    return [...usual.map((c) => all.find((x) => x.href === c.href) ?? c), ...all.filter((x) => !x.href || !known.has(x.href))]
  }
  const side = everyScreen((on) => {
    const own = chosen(w, "side", on), above = own ? undefined : chosen(w, "header", on)
    return { key: own ?? above, value: own ? { ways: waysOf(own), own: true, links: false } : above ? { ways: withHeader(above), own: false, links: false } : { ways: usual, own: false, links: true } }
  }).map(({ on, value }): Side => ({ on, ...value }))
  /** Without a menu of its own a shop says what it always said. */
  const holds = (s: Side) => s.links || (usual.length > 0 && !s.own)
  const foot = menus.flatMap((m, i): Foot[] => {
    const title = words(w, m.title), ways = m.place === "footer" ? waysOf(m) : []
    // One whose links all lead nowhere now would be a title over nothing.
    return ways.length ? [{ id: `f${i}`, on: m.on === "all" ? undefined : m.on, title: title?.name, lang: title?.lang, ways }] : []
  })
  return {
    /** In the header of a computer. Null: the design's own links, also when all of its own lead nowhere now. */
    bar: bar.length ? bar : null,
    /** In the menu that opens: one list, or one for computers and one for phones. */
    side,
    /** What the menu that opens is called: the design's word for categories, or "Menu" where it holds only links of staff. `on`: for a button that only one kind of screen shows. */
    called: (categories: string, on?: "computer" | "phone") => (side.filter((s) => !on || !s.on || s.on === on).every(holds) ? categories : w.t.menu),
    /** Whether there is anything to open. */
    opens: side.some((s) => s.ways.length > 0),
    /** The columns at the bottom. Null: the design's own. */
    foot: !foot.length ? null : neighbours(w).length ? withOthers(foot, { id: "others", name: w.t.otherShops, href: `${w.path}/shops`, children: [] }) : foot,
  }
}

/** The same for the bar at the thumb, which doesn't know the categories. */
export const calledAtThumb = (w: Where, categories: string) => (chosen(w, "side", "phone") ?? chosen(w, "header", "phone") ? w.t.menu : categories)

/** The words of a link, with its mark. */
export const Named = ({ way: { name, mark } }: { way: Way }) => mark ? <>{name} <small className="waymark">{mark}</small></> : name
/** One link. Without a place to go it is a heading, still an `a` so that every design's look fits it. */
export function WayLink({ way, way: { href, lang }, className, now, children = <Named way={way} /> }: { way: Way; className?: string; /** The page that is open. */ now?: boolean; children?: ReactNode }) {
  if (!href?.startsWith("/")) return <a href={href} rel={href && "noopener"} lang={lang} className={className}>{children}</a>
  return <Link href={href} prefetch={false} lang={lang} className={className} aria-current={now ? "page" : undefined}>{children}</Link>
}
/** The third level, in a design that shows two of the shop's categories by itself. */
export const Deeper = ({ way }: { way: Way }) => way.own && way.children.length > 0 && <ul className="deeper">{way.children.map((x) => <li key={x.id}><WayLink way={x} /></li>)}</ul>

/** A drawing before each, by where it leads. */
type Drawn = (to: string) => ReactNode
function Row({ w, ways, drawn }: { w: Where; ways: Way[]; drawn?: Drawn }) {
  const link = (x: Way) => <WayLink way={x}>{drawn?.(x.href ?? "")}<Named way={x} /></WayLink>
  return <ul className="waybar">{ways.map((x) => x.children.length === 0 ? <li key={x.id}>{link(x)}</li>
    : <Opens key={x.id} name={<Named way={x} />} lang={x.lang} label={`${w.t.seeAll}: ${x.name}`} link={x.href ? link(x) : undefined}>
      <ul className={x.children.filter((y) => y.children.length).length > 1 ? "under wide" : "under"}>{x.children.map((y) => <li key={y.id}><WayLink way={y} /><Deeper way={y} /></li>)}</ul>
    </Opens>)}</ul>
}
/** The shop's own menu in the header of a computer. On a phone it stands in the menu that opens. */
export const WayBar = ({ w, ways, within, drawn }: { w: Where; ways: Way[]; drawn?: Drawn; /** A `nav` is around it already. */ within?: boolean }) => within ? <div className="wayline"><Row w={w} ways={ways} drawn={drawn} /><Here /></div> : <nav className="wayline" aria-label={w.t.mainMenu}><Row w={w} ways={ways} drawn={drawn} /><Here /></nav>
/** The list of one column at the bottom. */
export const FootWays = ({ ways }: { ways: Way[] }) => ways.map((x) => <li key={x.id}><WayLink way={x} />{x.children.length > 0 && <ul className="deeper">{x.children.map((y) => <li key={y.id}><WayLink way={y} /><Deeper way={y} /></li>)}</ul>}</li>)
export const FootColumns = ({ foot }: { foot: Foot[] }) => foot.map((f) => <div key={f.id} data-on={f.on}>{f.title && <h2 lang={f.lang}>{f.title}</h2>}<ul><FootWays ways={f.ways} /></ul></div>)

/** A menu that stands outside the header, with its categories when a link asks for them. */
async function standing(w: Where, at: MenuPlace) {
  const found = everyScreen((on) => { const m = chosen(w, at, on); return { key: m, value: m ?? null } })
  if (!found.length) return null
  const categories = found.some(({ value }) => flat(value.items).some((i) => i.fill)) ? tree(await menuCategories(w.shop)) : []
  return found.map(({ on, value }) => ({ on, title: words(w, value.title), ways: ofItems(w, value.items, categories, `${at}${on ?? ""}`) })).filter((m) => m.ways.length)
}
/** Above the header of every design. */
export async function TopLine({ w }: { w: Where }) {
  return (await standing(w, "top"))?.map(({ on, title, ways }) => <nav key={on ?? "all"} className="topline" data-on={on} aria-label={title?.name ?? contentText(w.lang).information}><div className="wrap"><Row w={w} ways={ways} /><Here /></div></nav>)
}
/** What staff put beside pages and articles, for a design that draws that place itself. Null: nothing. */
export const besideOf = (w: Where) => standing(w, "beside")
/** A page of the shop's own or an article, with the menu that stands beside it. Without one, only the page. */
export async function WithBeside({ w, children }: { w: Where; children: ReactNode }) {
  const menus = await besideOf(w)
  if (!menus?.length) return children
  return <div className="withside"><div>{children}</div>{menus.map(({ on, title, ways }) => <nav key={on ?? "all"} className="beside-page" data-on={on} aria-label={title?.name ?? contentText(w.lang).information}>
    {title && <h2 lang={title.lang}>{title.name}</h2>}<ul><FootWays ways={ways} /></ul><Here /></nav>)}</div>
}
