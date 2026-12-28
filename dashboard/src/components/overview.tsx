import { forStaff } from "../called"
import Link from "next/link"
import type { AdminViewServerProps, CollectionSlug } from "payload"
import { isOwner, may, sees, shopsWith } from "../access"
import { comingUp, listed, type Row, rowsOf } from "../overview"
import { EDITS } from "../permissions"
import { drafts } from "../publish"
import { orNothing, reads } from "../totals"
import { ago } from "./when"
import { Badge, Card, n, Pick, PickShop, Table, Tiles, type Tone, Work } from "./work"

/** Everything one shop has written, on one page: what customers see, what comes, what waits and what could be better. */
const DAYS = 30
const FILTERS: [string, string, (r: Row) => boolean][] = [
  ["all", "All", () => true], ["open", "Customers see it", (r) => r.state === "open"], ["waiting", "Not public yet", (r) => r.state === "draft" || r.changed], ["ready", "To be checked", (r) => r.ready],
  ["better", "Could be better", (r) => r.weak.length > 0 || r.old], ["alone", "Nothing leads there", (r) => r.state === "open" && !r.links], ["out", "Kept out of search", (r) => r.hidden],
]
const STATE: Record<Row["state"], [string, Tone]> = { draft: ["Draft", "off"], coming: ["Comes later", "part"], open: ["Public", "on"], over: ["Over", "off"] }
const when = (at: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(at))
const LANGUAGES: Record<string, string> = { en: "English", fr: "French" }

export async function OverviewPage(props: AdminViewServerProps) {
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req, mine = shopsWith(user, EDITS)
  const frame = (inside: React.ReactNode, of = "") => <Work props={props} title={`All texts${of}`}>{inside}</Work>
  const shops = isOwner(user) || mine.length ? forStaff((await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, overrideAccess: true, select: { name: true, called: true, key: true }, where: isOwner(user) ? {} : { id: { in: mine } } })).docs) : []
  const asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? ""), shop = shops.find((s) => s.key === asked("shop")) ?? shops[0]
  if (!shop) return frame(<p>You don’t work on the texts of any shop. Ask the person who runs yours.</p>)
  const show = FILTERS.find(([k]) => k === asked("show")) ?? FILTERS[0]!, link = (more: Record<string, string>) => `/admin/texts?${new URLSearchParams({ shop: shop.key!, ...(show[0] === "all" ? {} : { show: show[0] }), ...more })}`

  // The caller may see this shop, and the shop's number keeps every other shop's texts out.
  const ask = { depth: 0, pagination: false, overrideAccess: true, locale: "all", where: { shop: { equals: shop.id } }, sort: "-updatedAt" } as const, of = async (collection: "pages" | "articles", draft: boolean) => (await payload.find({ ...ask, collection, draft })).docs
  const [pages, articles, openPages, openArticles, records] = [await of("pages", true), await of("articles", true), await of("pages", false), await of("articles", false), await drafts(payload)]
  const record = (records.get(shop.id) ?? {}) as Record<string, any>, rows = rowsOf({ drafts: { pages, articles }, open: { pages: openPages, articles: openArticles }, record })
  const texts = sees(user, shop.id, "reports.see") ? await orNothing(reads(payload, shop.id, DAYS)) : null, opened = texts && new Map(texts.map((r) => [r.name, r])), people = new Map<string, number>()
  if (opened) for (const [name, r] of opened) people.set(name, r.landed.filter(([s]) => s === "search" || s === "ai").reduce((x, [, y]) => x + y, 0))
  const base = record.publicOrigin ? `${record.publicOrigin}${record.publicPath ?? ""}` : null, countries = (record.seo?.indexedCountries ?? []) as string[], coming = comingUp(rows), seen = rows.filter(show[2]), count = (f: (r: Row) => boolean) => rows.filter(f).length
  const inSearch = count((r) => listed(r, countries)), writes = may(user, shop.id, "content.edit"), edit = (r: Row) => `/admin/collections/${r.kind}/${r.id}`

  return frame(<>
    <div className="work-bar"><PickShop shops={shops.map((s) => ({ key: s.key!, name: s.name! }))} now={shop.key!} page="/admin/texts" link={(key) => `/admin/texts?shop=${key}`} />
      {writes && <p className="work-on">{([["articles", "Write an article"], ["pages", "Make a page"]] as [CollectionSlug, string][]).map(([to, say]) => <Link key={to} className="desk-act" href={`/admin/collections/${to}/create`}>{say}</Link>)}</p>}</div>
    {!rows.length ? <p className="work-none">{shop.name} has no pages or articles yet. A new one can begin with the parts of a guide, a buying guide, a page of questions, a brand story or a landing page.</p> : <>
      <Tiles list={[{ name: "Customers see", value: n(count((r) => r.state === "open")), more: `${n(count((r) => r.state === "open" && r.kind === "articles"))} articles, ${n(count((r) => r.state === "open" && r.kind === "pages"))} pages` }, { name: "Not public yet", value: n(count((r) => r.state === "draft" || r.changed)), more: count((r) => r.ready) ? `${n(count((r) => r.ready))} ready to be checked` : undefined }, { name: "Offered to search engines", value: n(inSearch), more: countries.length ? undefined : "No country may be listed yet" }, { name: "Could be better", value: n(count(FILTERS[4]![2])) }]} />
      {coming.length > 0 && <Card title="What happens by itself"><ol className="told">{coming.slice(0, 12).map((m) => <li key={`${m.row.kind}${m.row.id}${m.what}`}><time dateTime={m.at}>{when(m.at)}</time>: <Link href={edit(m.row)}>{m.row.title}</Link> {m.what === "appears" ? "appears" : "disappears"}</li>)}</ol><p className="soft">Times are in UTC.</p></Card>}
      <Pick label="Which texts" list={FILTERS.filter(([k, , f]) => k === "all" || k === show[0] || count(f)).map(([k, name, f]) => ({ name: `${name} (${n(count(f))})`, to: link({ show: k }), now: k === show[0] }))} />
      {seen.length ? <Table columns={[{ name: "Text" }, ...(opened ? [{ name: `Opened, ${DAYS} days`, num: true, label: true }, { name: "From search and AI", num: true, label: true }] : []), { name: "Links to it", num: true, label: true }, { name: "What could be better" }, { name: "Now" }]} rows={seen.map((r) => {
        const at = `${r.kind}/${r.name}`, hints = [...(r.missing.length ? [`Not written in ${r.missing.map((l) => LANGUAGES[l] ?? l).join(" or ")}`] : []), ...r.weak, ...(r.old ? ["Older than a year. Is it still true?"] : []), ...(r.state === "open" && !r.links ? ["No page or menu leads to it"] : [])]
        return { key: `${r.kind}${r.id}`, cells: [<><Link href={edit(r)}>{r.title}</Link><br /><small>{r.kind === "pages" ? "Page" : "Article"} · changed {ago(r.updatedAt)}</small></>, ...(opened ? [n(opened.get(at)?.reads ?? 0), n(people.get(at) ?? 0)] : []), n(r.links),
          hints.length ? <details><summary>{hints.length === 1 ? "1 thing" : `${hints.length} things`}</summary><ul className="hints">{hints.map((x) => <li key={x}>{x}</li>)}</ul></details> : <span className="soft">Nothing found</span>,
          <span className="states" key="s"><Badge tone={STATE[r.state][1]}>{STATE[r.state][0]}</Badge>{r.changed && <Badge tone="part">New draft</Badge>}{r.ready && <Badge tone="part">To be checked</Badge>}{r.hidden && <Badge tone="off">Not in search</Badge>}</span>] }
      })} /> : <p className="work-none">None of the texts is like that.</p>}
      <Card title="What search engines and AI assistants get"><p>{!countries.length ? "Nothing yet: no country of this shop may be listed. The platform owner opens it to search engines under Countries and payment." : `${n(inSearch)} of ${n(rows.length)} texts are offered. A draft, one outside its time and one that is kept out are not. To keep a text out, open it and tick “Keep out of search engines”.`}</p>
        {base && <ul className="work-on">{[["sitemap.xml", "Sitemap"], ["robots.txt", "Rules for search engines"], ["llms.txt", "Guide for AI assistants"]].map(([to, name]) => <li key={to}><a className="desk-act" href={`${base}/${to}`} target="_blank" rel="noopener">{name}</a></li>)}</ul>}
        <p className="soft">They change by themselves when something is published. They belong to {shop.name} alone: no other shop’s texts are in them.</p></Card>
    </>}
  </>, ` of ${shop.name}`)
}
