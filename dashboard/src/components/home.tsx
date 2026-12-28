import { forStaff, staffName } from "../called"
import Link from "next/link"
import type { ServerProps } from "payload"
import { Suspense } from "react"
import { DESIGNS, type Design } from "@/settings/brand"
import { idOf, isOwner, isStopped, may, opensShops, sees, shopsWith } from "../access"
import { shutShops } from "../brands"
import { EDITS, type Permission, PUBLISHES, READS } from "../permissions"
import { ON_PEOPLE } from "./people"
import { connected as readsMedusa, glanceOf, Say, shopOf } from "../orders"
import { draftLink, drafts as latest, heard, openRecords, standing } from "../publish"
import { setupLink } from "../setup"
import { stepLink, stepsOf, weakIn } from "../todo"
import { Advice } from "./advice"
import { Checks } from "./checks"
import { Front } from "./front"
import { price } from "./orders"
import { SetUp } from "./setup-list"
import { Tasks } from "./tasks"
import { ago } from "./when"
import { n } from "./work"

/** The first page: what waits for this person, each of their shops, and what changed last. */
const STATE = { new: ["Not published", "off"], same: ["Published", "on"], changed: ["Published, with changes that are not public yet", "part"] } as const
type Doc = Record<string, any>
const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`)

export async function Home({ payload, user }: ServerProps) {
  if (!user) return null
  const owner = isOwner(user)
  const settings = shopsWith(user, READS), all = Object.keys((user as { can?: object }).can ?? {}).map(Number)
  // Somebody who only sees orders or numbers may not read a shop's settings. All they are told of it is its name.
  const others = owner ? [] : all.filter((id) => !settings.includes(id))
  const named = others.length ? forStaff((await payload.find({ collection: "shops", where: { id: { in: others } }, draft: true, depth: 0, pagination: false, select: { name: true, called: true, key: true }, overrideAccess: true })).docs) : []
  const rest = named.map((s) => <section key={s.id}>{(named.length > 1 || settings.length > 0) && <h2>{s.name}</h2>}{sees(user, s.id, "orders.see") && <Glance payload={payload} user={user} id={s.id} />}<p className="desk-shop__do"><Ways user={user} id={s.id} shop={s.key} /></p></section>)
  if (!owner && !settings.length && named.length) return <Page>
    <header className="desk-top"><h1>Your work</h1></header>
    <Tasks payload={payload} user={user} shops={named.map((s) => ({ id: s.id, key: s.key, name: s.name, open: true }))} />
    <div className="desk-empty">
    <h2>{named.length > 1 ? "Your shops" : named[0]!.name}</h2>
    <p>{named.every((s) => sees(user, s.id, "orders.see")) ? "You look after the orders of" : "You work in"} {named.map((s) => s.name).join(", ")}.</p>
    {rest}
  </div></Page>
  if (!owner && !settings.length && opensShops(user)) return <Page><div className="desk-empty">
    <h1>Open your first shop</h1>
    <p>Your company is approved. Choose a name and a plan, and you get a shop of your own. Nobody sees it until you publish it.</p>
    <p><Link className="btn btn--style-primary btn--size-medium" href="/admin/open">Open a shop</Link></p>
  </div></Page>
  if (!owner && !settings.length) return <Page><div className="desk-empty">
    <h1>No shop is open to you</h1>
    <p>You are signed in, but you have no access to a shop now. Whoever runs your shop gives it: they invite you, or switch you on again.</p>
    <p>Ask them, then load this page again.</p>
  </div></Page>

  const ask = { depth: 0, pagination: false, overrideAccess: false, user } as const
  const LAST = 8, texts = { ...ask, draft: true, limit: LAST, sort: "-updatedAt", select: { title: true, name: true, shop: true, _status: true, updatedAt: true, changedBy: true } } as const
  // Every text that is not public yet, however many there are: a shop's count would be too low if this stopped somewhere.
  const waiting = { ...ask, draft: true, where: { _status: { not_equals: "published" } }, select: { shop: true } } as const
  const [shops, main, pages, articles, menus, records, shut, now, ...drafts] = await Promise.all([
    payload.find({ ...ask, collection: "shops", sort: "name", draft: true }), payload.find({ ...ask, collection: "shops", draft: false }),
    payload.find({ ...texts, collection: "pages" }), payload.find({ ...texts, collection: "articles" }), payload.find({ ...texts, collection: "menus", select: { name: true, shop: true, _status: true, updatedAt: true, changedBy: true } }), latest(payload), shutShops(payload), openRecords(payload),
    payload.find({ ...waiting, collection: "pages" }), payload.find({ ...waiting, collection: "articles" }), payload.find({ ...waiting, collection: "menus" }),
  ])
  const troubled = (await payload.find({ ...ask, collection: "domains", where: { or: [{ missingSince: { exists: true } }, { status: { equals: "failed" } }] } })).docs
  const marks = shops.docs.flatMap((s) => idOf(s.look?.logo) ?? [])
  const logos = new Map(marks.length ? (await payload.find({ ...ask, collection: "pictures", where: { id: { in: marks } } })).docs.map((p) => [p.id as unknown, p.url ?? undefined]) : [])
  const nameOf = new Map(shops.docs.map((s) => [s.id as unknown, staffName(s)]))
  const changes = [
    ...shops.docs.map((d) => ({ what: "Shop", name: staffName(d), href: `/admin/collections/shops/${d.id}`, shop: "", ...of(d) })),
    ...pages.docs.map((d) => ({ what: "Page", name: d.title || d.name || "No title yet", href: `/admin/collections/pages/${d.id}`, shop: nameOf.get(idOf(d.shop)) ?? "", ...of(d) })),
    ...articles.docs.map((d) => ({ what: "Article", name: d.title || d.name || "No title yet", href: `/admin/collections/articles/${d.id}`, shop: nameOf.get(idOf(d.shop)) ?? "", ...of(d) })),
    ...menus.docs.map((d) => ({ what: "Menu", name: d.name || "No name yet", href: `/admin/collections/menus/${d.id}`, shop: nameOf.get(idOf(d.shop)) ?? "", ...of(d) })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, LAST)
  // Only the names of the people behind the changes this person may see.
  const by = [...new Set(changes.flatMap((c) => c.by ?? []))]
  const people = new Map(by.length ? (await payload.find({ collection: "staff", where: { id: { in: by } }, depth: 0, pagination: false, overrideAccess: true, select: { name: true } })).docs.map((p) => [p.id as unknown, p.name]) : [])
  const asked = heard.at ? Math.round((Date.now() - heard.at) / 1000) : null, connected = asked !== null && asked <= 60
  const [ofPages, ofArticles, ofMenus] = drafts.map(({ docs }) => Map.groupBy(docs as Doc[], (d) => idOf(d.shop) as unknown)), begun = (of: typeof ofPages, shop: unknown) => of?.get(shop)?.length ?? 0

  return <Page>
    <header className="desk-top"><h1>Your work</h1></header>
    <SetUp payload={payload} user={user} records={records} shops={shops.docs.filter((s) => !shut.has(s.id) && !main.docs.some((m) => m.id === s.id && m._status === "published")).map((s) => ({ id: s.id, key: s.key, name: staffName(s) }))} />
    <Tasks payload={payload} user={user} shops={[...shops.docs.map((s) => ({ id: s.id, key: s.key, name: staffName(s), open: main.docs.some((m) => m.id === s.id && m._status === "published") })), ...named.map((s) => ({ id: s.id, key: s.key, name: s.name, open: true }))]} />
    <Checks payload={payload} user={user} />
    <header className="desk-top">
      <h2 className="desk-h">Your shops</h2>
      <p className="desk-live" data-on={connected}>{asked === null ? "The shop's server has not asked for settings yet. Until it does, it uses its own file." : connected ? "The shop's server is connected." : `The shop's server last asked for settings ${Math.round(asked / 60)} minutes ago. It keeps its last settings.`}</p>
    </header>
    {shops.docs.length === 0 && <div className="desk-empty"><h2>There is no shop yet</h2><p>Begin with its name. Five steps lead you to a shop that customers can open, and nobody sees anything until you publish.</p><p><Link className="btn btn--style-primary btn--size-medium" href="/admin/setup?new=1">Make the first shop</Link></p></div>}
    <ul className="desk-shops">
      {shops.docs.map((s) => {
        const open = main.docs.find((m) => m.id === s.id)?._status === "published", state = !open ? "new" : s._status === "published" ? "same" : "changed"
        const stands = standing(now.find((r) => r.id === s.key)), link = draftLink(s, undefined), record = records.get(s.id) as Doc | undefined
        const address = record?.publicOrigin ? record.publicOrigin + (record.publicPath ?? "") : null
        const steps = record ? stepsOf(record, owner) : [], open_ = steps.filter((x) => !x.done), done = steps.length - open_.length
        const notYet = new Intl.ListFormat("en").format([begun(ofPages, s.id) && count(begun(ofPages, s.id), "page", "pages"), begun(ofArticles, s.id) && count(begun(ofArticles, s.id), "article", "articles"), begun(ofMenus, s.id) && count(begun(ofMenus, s.id), "menu", "menus")].filter((x) => typeof x === "string"))
        return <li key={s.id} className="desk-shop">
          <Front name={s.name} logo={logos.get(idOf(s.look?.logo)) ?? s.look?.logoUrl ?? undefined} colours={s.look} design={s.look?.design as Design} />
          <div className="desk-shop__body">
            <div className="desk-shop__head">
              <h2><Link href={`/admin/collections/shops/${s.id}`}>{staffName(s)}</Link></h2>
              <span className="desk-state" data-state={STATE[state][1]}>{state === "same" && (stands.state === "open" || stands.state === "closed") ? stands.name : STATE[state][0]}</span>
            </div>
            <p className="desk-shop__where">{address ? (open ? <a href={address} target="_blank" rel="noopener">{address.replace(/^https?:\/\//, "")}</a> : address.replace(/^https?:\/\//, "")) : "No address yet"} · {DESIGNS[s.look?.design as Design]?.split(":")[0] ?? "No"} design</p>
            {shut.has(s.id) && <p className="desk-bad">{isStopped(user, s.id) ? "The platform has suspended this brand. Customers find the shop closed, and you can look but not change anything." : shut.get(s.id) === "brand" ? "Closed for customers, because its brand is suspended or closed." : "Closed for now. Open it again under People and shops."}</p>}
            {stands.state === "refused" && <p role="alert" className="desk-bad">The shop's server did not take all of what you published. {stands.say}</p>}
            {troubled.filter((d) => idOf(d.shop) === s.id).map((d) => <p key={d.id} role="alert" className="desk-bad"><Link href={`/admin/collections/domains/${d.id}`}>{d.host}</Link>: {d.reason}</p>)}
            {(stands.state === "waiting" || stands.state === "unheard") && <p className="desk-shop__note">{stands.say}</p>}
            {open && sees(user, s.id, "orders.see") && <Glance payload={payload} user={user} id={s.id} />}
            <p className="desk-shop__do">
              {sees(user, s.id, "shop.edit") && <><Link className="desk-act" href={`/admin/collections/shops/${s.id}#look`}>Change the look</Link><Link className="desk-act" href={`/admin/collections/shops/${s.id}#words:content__home`}>Arrange the home page</Link></>}
              {link && <a className="desk-act" href={link} target="_blank" rel="noopener">See the latest draft</a>}
              <Ways user={user} id={s.id} shop={s.key} />
            </p>
            {notYet && <p className="desk-shop__note">{notYet} not public yet.{!may(user, s.id, "content.publish") && " Somebody who may publish has to look at them."}</p>}
            {(!open || state === "changed" || notYet) && may(user, s.id, [...EDITS, ...PUBLISHES]) && <p><Link className="btn btn--style-primary btn--size-small" href={setupLink(s.key, open ? "publish" : undefined)}>{open ? "Look at the changes and publish" : "Set up and publish"}<span className="hide">: {staffName(s)}</span></Link></p>}
            {open && open_.length > 0 && <details className="desk-steps" open={shops.docs.length < 4}>
              <summary><span>{open_.length === 1 ? "One more thing" : `${open_.length} more things`} you can fill in</span> <meter min={0} max={steps.length} value={done} aria-label="Filled in">{done} of {steps.length}</meter> <small>{done} of {steps.length} done</small></summary>
              <ul>{open_.map((x) => <li key={x.say}><Link href={stepLink(s.id, x)}>{x.say}</Link></li>)}</ul>
            </details>}
            <Advice found={record ? weakIn(record) : []} />
          </div>
        </li>
      })}
    </ul>
    {rest.length > 0 && <div className="desk-empty">{rest}</div>}
    {changes.length > 0 && <section className="desk-last">
      <h2>Last changes</h2>
      <ol>{changes.map((c) => <li key={c.href}>
        <span className="desk-last__what">{c.what}</span>
        <Link href={c.href}>{c.name}</Link>
        <span className="desk-last__who">{[c.shop, c.by && (c.by === user.id ? "you" : people.get(c.by))].filter(Boolean).join(", ")}</span>
        <span className="desk-state" data-state={c.open ? "on" : "off"}>{c.open ? "Published" : "Draft"}</span>
        <time dateTime={c.at}>{ago(c.at)}</time>
      </li>)}</ol>
    </section>}
  </Page>
}
const of = (d: Doc) => ({ at: String(d.updatedAt), by: idOf(d.changedBy), open: d._status === "published" })
const Page = ({ children }: { children: React.ReactNode }) => <div className="desk">{children}</div>

/** The other pages about a shop that this person may open. */
const WAYS: [string, string, Permission | readonly Permission[]][] = [["requests", "Questions", "support.answer"], ["wants", "Asked for", ["wants.manage", "support.answer"]], ["orders", "Orders", "orders.see"], ["customers", "Customers", "customers.see"], ["shop-products", "Products", "products.see"], ["totals", "From visits to orders", "reports.see"], ["people", "People and closing", ON_PEOPLE]]
const Ways = ({ user, id, shop }: { user: unknown; id: number; shop: string }) => <>{WAYS.filter(([, , need]) => sees(user, id, need)).map(([page, name]) => <Link key={page} className="desk-act" href={`/admin/${page}?shop=${shop}`}>{name}</Link>)}</>

/** What a shop did this week. Medusa may be slow or away: then the rest of the page is there already, and this says so. */
const Glance = (x: { payload: ServerProps["payload"]; user: ServerProps["user"]; id: number }) => (readsMedusa() ? <Suspense fallback={<p className="desk-glance soft" role="status">Counting the orders…</p>}><Week {...x} /></Suspense> : null)
async function Week({ payload, user, id }: Parameters<typeof Glance>[0]) {
  let g: Awaited<ReturnType<typeof glanceOf>>
  try { g = await glanceOf(await shopOf(payload, user, id)) } catch (error) {
    if (!(error instanceof Say)) throw error
    return <p className="desk-shop__note">The orders can’t be counted now. {error.message}</p>
  }
  const sums = g.money && Object.entries(g.money)
  return <dl className="desk-glance" aria-label="Orders, the last 7 days">
    <div><dt>Orders, 7 days</dt><dd>{n(g.orders)}</dd><dd className="soft">{n(g.before)} the 7 days before</dd></div>
    {sums && <div><dt>Ordered for, 7 days</dt>{sums.length ? sums.map(([c, x]) => <dd key={c}>{price(x, c)}</dd>) : <dd>–</dd>}</div>}
  </dl>
}
